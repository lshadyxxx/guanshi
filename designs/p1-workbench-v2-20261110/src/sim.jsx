/* guanshi v2 · plan allocation, simulated run timeline and state transitions.
   Every call, delay, token and duration here is a demo parameter, not a measured value. */
(function (GS) {
  GS.speedScale = 15;
  GS.limits = { plan: 2, model: 8, tokens: 32000, reserve: 6000, activeMs: 600000 };
  GS.tiers = { lean: 12, standard: 20, full: 32 };
  const SNAP = ['price', 'rating', 'rating_count', 'review_count', 'sales'];
  GS.snapFields = SNAP;
  const OUT = { out: true, miss: false, v: null, ev: [] };
  const SHORT = gap => ({ miss: true, reason: 'budget', gap, text: null, v: null, ev: [] });

  GS.defaultPlan = budget => ({ objective: GS.sampleObjective, history: true, reviews: true, search: false, budget: budget || 20 });

  GS.allocate = plan => {
    const n = GS.model.products.length;
    let left = plan.budget;
    const take = want => { const t = Math.max(0, Math.min(want, left)); left -= t; return t; };
    const snapshot = take(n), history = plan.history ? take(n) : 0, reviews = plan.reviews ? take(n) : 0, followup = take(1);
    return { n, snapshot, history, reviews, followup, spare: left, used: snapshot + history + reviews + followup };
  };

  GS.planSteps = plan => {
    const a = GS.allocate(plan), s = [];
    const short = got => (got === 0 ? '预算不够，这一步不执行' : got < a.n ? `预算只够 ${got} 个商品` : null);
    const search = { key: 'search', role: 'collect', label: '网页补充', desc: '查泵仓、滤芯等结构规格，最多 4 次搜索，费用未核实', search: 4 };
    s.push({ key: 'snapshot', role: 'collect', label: '取得快照', desc: '每个商品 1 次：价格、评分、评分数、评论数、销量估算', cost: a.snapshot, short: short(a.snapshot) });
    if (plan.history) s.push({ key: 'history', role: 'collect', label: '取得历史', desc: '每个商品 1 次；同口径至少 2 个观测点才计算变化', cost: a.history, short: short(a.history) });
    if (plan.reviews) s.push({ key: 'reviews', role: 'collect', label: '取得评论', desc: '每个商品首页，最多 10 条，按内容去重', cost: a.reviews, short: short(a.reviews) });
    if (plan.search && !plan.searchLate) s.push(search);
    s.push({ key: 'compare', role: 'analyze', label: '比较与补查', desc: `同口径比较；按缺口在范围内补查，最多 ${a.followup + a.spare} 次`, cost: a.followup });
    if (plan.search && plan.searchLate) s.push(search);
    s.push({ key: 'verify', role: 'verify', label: '核验引用', desc: '核对引用、数值和原文片段' });
    s.push({ key: 'write', role: 'write', label: '整理报告', desc: '只用已核验内容整理六部分报告' });
    return s.map((x, i) => ({ ...x, n: i + 1 }));
  };

  GS.planCell = (plan, i, f) => {
    const a = GS.allocate(plan), steps = GS.planSteps(plan), n = k => (steps.find(s => s.key === k) || {}).n;
    if (SNAP.includes(f)) return i < a.snapshot ? { status: 'planned', step: n('snapshot') } : { status: 'expected', reason: 'budget' };
    if (f === 'change') return !plan.history ? { status: 'out' } : i < a.history ? { status: 'planned', step: n('history') } : { status: 'expected', reason: 'budget' };
    if (f === 'reviews') return !plan.reviews ? { status: 'out' } : i < a.reviews ? { status: 'planned', step: n('reviews') } : { status: 'expected', reason: 'budget' };
    if (f === 'specs') return plan.search ? { status: 'planned', step: n('search') } : { status: 'expected', reason: 'snapshot_lacks' };
    return { status: 'planned' };
  };

  /* ---- run log helpers (mutate the cloned run) ---- */
  const use = (r, k, n) => { r.usage[k] += n; };
  const log = (r, e) => r.log.push({ status: 'done', t: r.activeMs, ...e });
  const start = (r, stage, role, title, detail) => { r.stage = stage; r.log.push({ role, title, detail, status: 'now', t: r.activeMs }); };
  const done = (r, detail, ev) => { const e = [...r.log].reverse().find(l => l.status === 'now'); if (e) { e.status = 'done'; if (detail) e.detail = detail; if (ev) e.ev = ev; } };
  const reveal = (r, i, f, extra) => {
    const c = { ...GS.clone(GS.model.products[i].cells[f]), ...(extra || {}), at: r.quiet ? 0 : Date.now() };
    r.cells[i + ':' + f] = c;
    if (c.miss && c.gap && !r.gaps.includes(c.gap)) {
      r.gaps.push(c.gap); r.unseen.push(c.gap);
      const d = GS.gapDefs[c.gap];
      r.log.push({ role: 'verify', title: `新缺口 ${c.gap}：${d.title}`, detail: d.impact, status: 'gap', t: r.activeMs, gap: c.gap });
    }
    (c.miss || c.out ? [] : c.ev || []).forEach(code => { if (!r.evidence.includes(code)) r.evidence.push(code); });
  };

  GS.mainEvents = plan => {
    const a = GS.allocate(plan), P = GS.model.products, ev = [];
    let t = 0;
    const at = (dt, fn) => { t += dt; ev.push({ t, fn }); };
    const fam = P.filter(p => p.parent && P.some(q => q !== p && q.parent === p.parent)).map(p => p.code);
    const unk = P.filter(p => p.rel === 'unknown').map(p => p.code);
    const relText = [fam.length > 1 ? fam.join(' 与 ') + ' 属同一父体，保留独立比较行' : '', unk.length ? unk.join('、') + ' 父子关系未知' : ''].filter(Boolean).join('；') + '。';
    at(300, r => { r.state = 'running'; log(r, { role: 'plan', title: `计划 v${r.planVersion} 已确认，开始执行`, detail: `${a.n} 个商品；数据请求上限 ${plan.budget} 次。范围内补查自动进行。` }); });
    at(400, r => start(r, 'snapshot', 'collect', `取得 ${a.snapshot} 个商品的快照`, '每个商品 1 次请求：价格、评分、评分数、评论数、销量估算。'));
    for (let i = 0; i < a.snapshot; i++) {
      at(700, r => { use(r, 'data', 1); reveal(r, i, 'price'); });
      at(450, r => SNAP.slice(1).forEach(f => reveal(r, i, f)));
    }
    at(350, r => done(r, relText, P.slice(0, a.snapshot).map(p => p.evSnapshot[0])));
    if (plan.history) {
      at(500, r => start(r, 'history', 'collect', '取得历史价格', '原因：判断价格变化需要同口径至少 2 个观测点。'));
      P.forEach((p, i) => {
        if (i >= a.history) return at(200, r => reveal(r, i, 'change', SHORT('G4')));
        const unknown = p.cells.change.reason === 'unknown_outcome';
        at(unknown ? 1500 : 650, r => { use(r, 'data', 1); if (unknown) use(r, 'unknown', 1); reveal(r, i, 'change'); });
      });
      const ht = (P.slice(0, a.history).map(p => { const c = p.cells.change; return c.miss ? (c.reason === 'unknown_outcome' ? `${p.code} 请求超时、结果不明，占用额度，不自动重发` : `${p.code} 只有 1 个观测点`) : `${p.code} 取得 ${p.prices.length} 个观测点`; }).join('；') || '预算不足，没有取历史价格') + '。';
      at(300, r => done(r, ht, [].concat(...P.slice(0, a.history).map(p => p.evHistory))));
    } else P.forEach((p, i) => at(60, r => reveal(r, i, 'change', OUT)));
    if (plan.reviews) {
      at(500, r => start(r, 'reviews', 'collect', '取得首页评论', '每个商品 1 次请求，最多 10 条；按内容去重。'));
      P.forEach((p, i) => {
        if (i >= a.reviews) return at(200, r => reveal(r, i, 'reviews', SHORT('G5')));
        at(650, r => { use(r, 'data', 1); reveal(r, i, 'reviews'); });
      });
      const got = P.slice(0, a.reviews).filter(p => p.sample), none = P.slice(0, a.reviews).filter(p => !p.sample);
      const rt = ([got.length ? got.map(p => p.code).join('、') + ` 取得 ${got.reduce((n, p) => n + p.sample.deduplicated_count, 0)} 条去重评论` : '', none.length ? none.map(p => p.code).join('、') + ' 未返回评论' : ''].filter(Boolean).join('；') || '预算不足，没有取评论') + '。';
      at(300, r => done(r, rt, [].concat(...got.map(p => p.evReviews))));
    } else P.forEach((p, i) => at(60, r => reveal(r, i, 'reviews', OUT)));
    if (plan.search) {
      at(500, r => start(r, 'search', 'collect', '网页补充搜索结构规格', '原因：快照不含泵仓与滤芯结构；最多 4 次搜索。'));
      at(700, r => use(r, 'search', 1));
      at(700, r => { use(r, 'search', 1); P.forEach((p, i) => reveal(r, i, 'specs')); });
      at(300, r => done(r, '用了 2 / 4 次搜索，没有找到可核实的结构规格。'));
    }
    at(500, r => { start(r, 'compare', 'analyze', '比较证据，识别当前边界', '同口径比较价格与评分，计算价格变化。'); use(r, 'model', 1); use(r, 'tokens', 3900); });
    if (a.followup > 0 && plan.reviews) at(1100, r => { use(r, 'data', 1); log(r, { role: 'collect', title: '范围内补查：P1 评论第 2 页', detail: '原因：确认“清洗费力”是否反复出现。没有返回新评论，停止补查。' }); });
    at(900, r => done(r, '完成 1 项价格变化与 2 项同口径比较。'));
    if (!plan.search) at(600, r => { r.state = 'scope'; r.stage = 'scope'; r.log.push({ role: 'analyze', title: '申请扩大范围：网页补充搜索', detail: '易清洗、静音两个方向需要结构规格，快照里没有。新增收费来源，需要你确认。', status: 'ask', t: r.activeMs }); });
    else tail(at);
    return ev;
  };

  GS.postEvents = run => {
    const ev = [], P = GS.model.products;
    let t = 0;
    const at = (dt, fn) => { t += dt; ev.push({ t, fn }); };
    if (run.decision === 'approve') {
      at(400, r => start(r, 'search', 'collect', '网页补充搜索结构规格', `计划 v${r.planVersion}：最多 4 次搜索，费用未核实。`));
      at(800, r => use(r, 'search', 1));
      at(800, r => { use(r, 'search', 1); P.forEach((p, i) => reveal(r, i, 'specs')); });
      at(300, r => done(r, '用了 2 / 4 次搜索，没有找到可核实的结构规格。'));
    } else at(300, r => P.forEach((p, i) => reveal(r, i, 'specs', { reason: 'scope_declined', text: null })));
    tail(at);
    return ev;
  };

  function tail(at) {
    at(500, r => { start(r, 'verify', 'verify', '核验引用、数值与原文', '核对每条引用的来源、对象和时间范围。'); use(r, 'model', 1); use(r, 'tokens', 2800); });
    at(1500, r => done(r, '6 条引用与 3 项数值事实通过；1 条推断、2 条假设保留限制说明。'));
    at(400, r => { start(r, 'write', 'write', '整理六部分报告', '只使用已核验的内容。'); use(r, 'model', 1); use(r, 'tokens', 3320); });
    at(1700, r => { done(r, '报告 v1 已发布，覆盖状态：部分。'); r.state = 'done'; r.stage = 'done'; r.coverage = 'partial'; r.usageAsOf = GS.clone(r.usage); r.publishedAt = new Date().toISOString(); r.reportId = r.id; });
  }

  /* ---- run lifecycle ---- */
  let seq = 0;
  GS.newRun = o => {
    o = o || {};
    return {
      id: 'r' + Date.now().toString(36) + (seq++), title: o.title || '宠物饮水机竞品研究', mode: o.mode || 'demo', createdAt: new Date().toISOString(),
      inputAsins: o.inputAsins || GS.sampleAsins, window: o.window || 90, state: 'planning', planT: 0, planVersion: 0, plan: null,
      draft: { ...GS.defaultPlan(o.budget), objective: o.objective || GS.sampleObjective }, approvedVersion: null, decision: null,
      phase: 'main', mainCur: 0, postCur: 0, simT: 0, postT: 0, activeMs: 0, cancelT: 0, stage: 'plan', coverage: null,
      cells: {}, gaps: [], unseen: [], evidence: [], usage: { data: 0, search: 0, plan: 1, model: 0, tokens: 1300, unknown: 0 },
      log: [{ role: 'plan', title: '正在起草研究计划', detail: '根据目标与商品拟定范围、来源和预算；确认前不取数。', status: 'now', t: 0, pre: true }],
    };
  };
  const finishPlanning = r => {
    const first = r.planVersion === 0;
    r.planVersion += 1; r.plan = GS.clone(r.draft); r.state = 'awaiting';
    done(r);
    const a = GS.allocate(r.plan);
    r.log.push({ role: 'plan', title: `计划 v${r.planVersion} 已生成，等待你确认`, detail: first ? `${a.n} 个商品，预计数据请求 ${a.used} 次；确认前不取数。` : '重新规划没有改变范围，你的修改已保留。', status: 'done', t: 0, pre: true });
  };
  const finishCancel = r => { r.state = 'cancelled'; done(r); r.log.push({ role: 'plan', title: '研究已取消', detail: '已取得的资料与用量保留；未执行的步骤不再进行。', status: 'done', t: r.activeMs }); };

  GS.tick = (run, dt) => {
    const r = GS.clone(run);
    if (r.state === 'planning') { r.planT += dt; if (r.planT >= 1500) { r.planT = 0; finishPlanning(r); } return r; }
    if (r.state === 'cancelling') { r.cancelT += dt; if (r.cancelT >= 1800) finishCancel(r); return r; }
    if (r.state !== 'queued' && r.state !== 'running') return r;
    if (r.state === 'running') r.activeMs += dt * GS.speedScale;
    const live = () => r.state === 'queued' || r.state === 'running';
    if (r.phase === 'main') {
      r.simT += dt;
      const ev = GS.mainEvents(r.plan);
      while (r.mainCur < ev.length && ev[r.mainCur].t <= r.simT && live()) { ev[r.mainCur].fn(r); r.mainCur++; }
    } else if (r.phase === 'post') {
      r.postT += dt;
      const ev = GS.postEvents(r);
      while (r.postCur < ev.length && ev[r.postCur].t <= r.postT && live()) { ev[r.postCur].fn(r); r.postCur++; }
    }
    return r;
  };

  GS.diffPlan = (a, b) => {
    if (!a || !b) return [];
    const out = [];
    if (a.objective.trim() !== b.objective.trim()) out.push('研究目标已改');
    if (a.history !== b.history) out.push(b.history ? '加入历史趋势' : '去掉历史趋势');
    if (a.reviews !== b.reviews) out.push(b.reviews ? '加入评论痛点' : '去掉评论痛点');
    if (a.search !== b.search) out.push(b.search ? '加入网页补充搜索' : '去掉网页补充搜索');
    if (a.budget !== b.budget) out.push(`数据预算 ${a.budget} → ${b.budget} 次`);
    return out;
  };
  GS.approve = run => {
    const r = GS.clone(run), ch = GS.diffPlan(r.plan, r.draft);
    if (ch.length) { r.planVersion += 1; r.plan = GS.clone(r.draft); r.log.push({ role: 'plan', title: `你修改了计划，形成 v${r.planVersion}`, detail: ch.join('；') + '。', status: 'done', t: 0, pre: true }); }
    r.approvedVersion = r.planVersion; r.state = 'queued'; r.stage = 'queued'; r.simT = 0; r.mainCur = 0; r.phase = 'main';
    return r;
  };
  GS.replan = run => {
    const r = GS.clone(run);
    if (r.usage.plan >= GS.limits.plan) return r;
    r.usage.plan += 1; r.usage.tokens += 1200; r.state = 'planning'; r.planT = 0;
    r.log.push({ role: 'plan', title: '重新规划中', detail: '使用 1 次规划调用；你的手动修改会保留。', status: 'now', t: 0, pre: true });
    return r;
  };
  GS.cancel = run => {
    const r = GS.clone(run);
    if (r.state === 'awaiting' || r.state === 'planning') {
      r.state = 'cancelled'; r.discarded = true; done(r);
      r.log.push({ role: 'plan', title: '已放弃这次研究', detail: '计划未确认，没有发出数据请求。', status: 'done', t: 0, pre: true });
      return r;
    }
    r.state = 'cancelling'; r.cancelT = 0;
    r.log.forEach(l => { if (l.status === 'now' || l.status === 'ask') l.status = 'stopped'; });
    r.log.push({ role: 'plan', title: '已提交取消', detail: '不再授权新的调用；已发出的请求正在收尾。', status: 'now', t: r.activeMs });
    return r;
  };
  GS.decide = (run, choice) => {
    const r = GS.clone(run), ask = [...r.log].reverse().find(l => l.status === 'ask');
    r.decision = choice;
    if (choice === 'approve') {
      r.planVersion += 1; r.plan = { ...r.plan, search: true, searchLate: true }; r.approvedVersion = r.planVersion;
      if (ask) Object.assign(ask, { status: 'done', title: `你批准了扩围，形成计划 v${r.planVersion}`, detail: '新增网页补充搜索，最多 4 次；已有额度与用量不重置。' });
    } else if (ask) Object.assign(ask, { status: 'done', title: '你选择保持原范围', detail: '不做网页补充搜索，结构规格记为缺口。' });
    r.state = 'running'; r.phase = 'post'; r.postT = 0; r.postCur = 0;
    return r;
  };

  /* ---- views and demo helpers ---- */
  GS.effCell = (run, i, f) => run.cells[i + ':' + f] || GS.model.products[i].cells[f];
  GS.clock = ms => { const s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  GS.sectionStatus = run => {
    const has = c => run.gaps.includes(c), P = GS.model.products;
    const anyVal = f => P.some((p, i) => { const c = GS.effCell(run, i, f); return !c.miss && !c.out; });
    return {
      summary: run.gaps.length ? 'partial' : 'available', comparison: ['G1', 'G2', 'G3', 'G6'].some(has) ? 'partial' : 'available',
      trends: !anyVal('change') ? 'unavailable' : has('G4') ? 'partial' : 'available', reviews: !anyVal('reviews') ? 'unavailable' : has('G5') ? 'partial' : 'available',
      opportunities: 'partial', evidence: 'available',
    };
  };
  GS.advance = (run, until, max) => {
    let r = { ...run, quiet: true };
    for (let k = 0; k < (max || 5000) && !until(r); k++) r = GS.tick(r, 100);
    delete r.quiet;
    return r;
  };
  GS.demoAt = target => {
    let r = GS.newRun({ mode: 'demo' });
    if (target === 'planning') return r;
    r = GS.advance(r, x => x.state === 'awaiting');
    if (target === 'awaiting') return r;
    r = GS.approve(r);
    if (target === 'running') return GS.advance(r, x => x.stage === 'history' && !!x.cells['0:change']);
    if (target === 'cancelled') return GS.advance(GS.cancel(GS.advance(r, x => x.stage === 'reviews')), x => x.state === 'cancelled');
    r = GS.advance(r, x => x.state === 'scope');
    if (target === 'scope') return r;
    return GS.advance(GS.decide(r, 'approve'), x => x.state === 'done');
  };
  GS.reportRun = () => {
    if (!GS._reportRun) GS._reportRun = { ...GS.demoAt('done'), id: 'demo', reportId: 'demo', publishedAt: '2026-11-10T02:08:00.000Z' };
    return GS._reportRun;
  };
})(window.GS);
