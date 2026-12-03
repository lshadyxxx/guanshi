/* guanshi v2 · report page, header, evidence margin / sheet, export */
const SECS = ['summary', 'comparison', 'trends', 'reviews', 'opportunities', 'evidence'];
const SEC_EV = { summary: ['E1', 'E2', 'E3', 'E4', 'E5'], comparison: ['E1', 'E2', 'E3'], trends: ['E4', 'E1'], reviews: ['E5', 'E6'], opportunities: ['E5', 'E6'] };

function ReportHead({ run }) {
  const M = GS.model, P = M.products, k = n => M.claims.filter(c => c.kind === n).length;
  const from = new Date(Date.parse(GS.genDate + 'T00:00:00Z') - run.window * 864e5).toISOString().slice(0, 10);
  const basis = [['商品', P.length, '个'], ['证据', run.evidence.length, '条'], ['指标观测', M.counts.observations, '项'], ['评论分析', M.counts.reviews, '条'], ['缺口', run.gaps.length, '项']];
  return <header className="rhead">
    <h1>{run.title}</h1>
    <p className="meta"><span>报告版本 v1</span><span>执行 <span className="mono">{run.id}</span></span><span>计划 v{run.approvedVersion}</span><span>站点 Amazon US</span><span>生成 {run.publishedAt ? GS.stamp(run.publishedAt) : '—'}</span></p>
    <div className="badges"><span className="chip gap">部分覆盖 · {run.gaps.length} 项缺口</span><span className="demo-badge">合成演示 · 不代表真实商品</span></div>
    <div className="windows"><div>请求窗口<b>{from} 至 {GS.genDate}（{run.window} 天）</b></div><div>实际资料时段<b>{M.win.actual}</b></div></div>
    <dl className="basis-strip" aria-label="研究依据">{basis.map(([t, v, u]) => <div key={t}><dt>{t}</dt><dd>{v}<small>{u}</small></dd></div>)}
      {['fact', 'inference', 'hypothesis'].map(n => <div key={n}><dt><Kind k={n} /></dt><dd>{k(n)}<small>条</small></dd></div>)}</dl>
  </header>;
}

function RunNotice({ run }) {
  if (run.id === 'demo') return null;
  const a = GS.allocate(run.plan), notes = [];
  if (!run.plan.history) notes.push('未纳入历史趋势');
  if (!run.plan.reviews) notes.push('未纳入评论');
  if (run.plan.history && a.history < a.n) notes.push('历史价格预算不足');
  if (run.plan.reviews && a.reviews < a.n) notes.push('评论预算不足');
  if (run.decision === 'decline') notes.push('扩围选择了保持原范围');
  if (run.plan.objective.trim() !== GS.sampleObjective) notes.push('研究目标与样例不同');
  if (!notes.length) return null;
  return <div className="notice warn rnotice"><Icon name="info" /><span>原型的结论文字来自固定样例；成分表、缺口与用量按这次执行生成。本次与样例的差异：{notes.join('；')}。</span></div>;
}

function EvidenceSheet({ code, onClose }) {
  const ref = React.useRef(null), back = React.useRef(document.activeElement);
  React.useEffect(() => {
    const d = ref.current, c = () => onClose();
    d.showModal(); d.addEventListener('close', c);
    return () => { d.removeEventListener('close', c); if (back.current && back.current.isConnected) back.current.focus(); };
  }, []);
  return <dialog ref={ref} className="sheet" aria-labelledby="sheet-h" onClick={e => { if (e.target === ref.current) ref.current.close(); }}>
    <div className="sh"><b id="sheet-h">证据 {code}</b><button type="button" className="icon-btn" onClick={() => ref.current.close()} aria-label="关闭证据"><Icon name="x" /></button></div>
    <div className="sb"><EvidenceList codes={[code]} prefix="sev" /></div>
  </dialog>;
}

function ReportPage({ api, id }) {
  const run = id === 'demo' ? GS.reportRun() : api.store.runs[id];
  const [cur, setCur] = React.useState('summary'), [focus, setFocus] = React.useState(null), [sheet, setSheet] = React.useState(null), [prog, setProg] = React.useState(0);
  const narrow = useMedia('(max-width: 1100px)'), ready = !!run && run.state === 'done', curRef = React.useRef('summary');
  const onCode = c => {
    const k = c[0];
    if (k === 'E') {
      if (!GS.model.evidence.some(e => e.code === c)) return false;
      if (narrow) setSheet(c);
      else { setFocus(c); const box = document.querySelector('.margin'); if (box) box.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' }); api.announce('边栏显示证据 ' + c); }
      return true;
    }
    const sel = { G: '#gaprow-', C: '#claim-', O: '#opp-', P: '#panel-' }[k];
    return sel ? scrollToEl(sel + c, 'jumped') : false;
  };
  React.useEffect(() => {
    if (!ready) return;
    const vis = {};
    const io = new IntersectionObserver(es => {
      es.forEach(e => { vis[e.target.dataset.sec] = e.isIntersecting; });
      const s = SECS.find(x => vis[x]);
      if (s && s !== curRef.current) { curRef.current = s; setCur(s); setFocus(null); }
    }, { rootMargin: '-110px 0px -55% 0px' });
    SECS.forEach(s => { const n = document.getElementById('sec-' + s); if (n) io.observe(n); });
    const sc = () => { const h = document.documentElement; setProg(Math.min(1, h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight))); };
    addEventListener('scroll', sc, { passive: true }); sc();
    return () => { io.disconnect(); removeEventListener('scroll', sc); };
  }, [ready, id]);
  React.useEffect(() => { if (ready && api.pending) { const c = api.pending; api.clearPending(); setTimeout(() => onCode(c), 150); } }, [ready]);
  if (!run) return <Placeholder title="找不到这份报告" intro="它可能保存在另一个浏览器，或本地演示记录已清空。" items={['打开固定样例报告：#/reports/demo', '或从“我的研究”打开已有记录']} />;
  if (!ready) return <Placeholder title="报告还没有生成" intro="研究完成并通过核验后才会发布报告。" items={['回到工作台查看进度：#/runs/' + run.id]} />;
  const st = GS.sectionStatus(run);
  const base = cur === 'evidence' ? run.evidence : (SEC_EV[cur] || []).filter(c => run.evidence.includes(c));
  const codes = focus ? [focus].concat(base.filter(c => c !== focus)) : base;
  const toSec = (e, s) => { e.preventDefault(); const n = document.getElementById('sec-' + s); if (!n) return; n.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' }); n.focus({ preventScroll: true }); curRef.current = s; setCur(s); setFocus(null); };
  const tocLinks = chips => SECS.map(s => <a key={s} href={'#sec-' + s} aria-current={cur === s ? 'true' : undefined} onClick={e => toSec(e, s)}>
    <span className={'st-sq ' + st[s]} aria-hidden="true" /><span>{GS.sectionNames[s]}</span>{!chips && <small>{ST_LABEL[st[s]][0]}</small>}</a>);
  return <GS.CodeCtx.Provider value={onCode}>
    <Topbar title={run.title} titleAs="p" back="#/research" chips={<span className="chip ok">报告 v1</span>} sub={'执行 ' + run.id + ' · 部分覆盖'}>
      <JumpField onJump={onCode} />
      <span className="demo-badge">合成演示</span>
      <button type="button" className="btn sm exp" onClick={() => GS.exportReport(run, 'md')}><Icon name="download" />Markdown</button>
      <button type="button" className="btn sm exp" onClick={() => GS.exportReport(run, 'json')}><Icon name="download" />JSON</button>
    </Topbar>
    <nav className="toc-chips" aria-label="报告目录（紧凑）">{tocLinks(true)}</nav>
    <div className="rp">
      <nav className="toc" aria-label="报告目录"><p className="lbl">六部分</p>{tocLinks(false)}<div className="prog" aria-hidden="true"><i style={{ width: prog * 100 + '%' }} /></div></nav>
      <div className="rmain">
        <ReportHead run={run} /><RunNotice run={run} />
        <SecSummary run={run} st={st.summary} /><SecComparison run={run} st={st.comparison} /><SecTrends run={run} st={st.trends} />
        <SecReviews run={run} st={st.reviews} /><SecOpps run={run} st={st.opportunities} /><SecEvidence run={run} st={st.evidence} />
      </div>
      <aside className="margin" aria-label="证据边栏"><div className="mh"><b>{focus ? '证据 ' + focus : GS.sectionNames[cur] + ' · 证据'}</b>
        <p>{focus ? <button type="button" className="linkish" onClick={() => setFocus(null)}>显示本节全部证据</button> : '点正文里的 E 编号，在这里查看原文'}</p></div>
        <div className="body"><EvidenceList codes={codes} focus={focus} prefix="mev" /></div></aside>
    </div>
    {sheet && <EvidenceSheet code={sheet} onClose={() => setSheet(null)} />}
  </GS.CodeCtx.Provider>;
}

GS.exportReport = (run, fmt) => {
  const M = GS.model, P = M.products, cell = (i, f) => GS.effCell(run, i, f), show = c => (c.out ? '本次未纳入' : c.miss ? GS.missText(c) + (c.gap ? '（' + c.gap + '）' : '') : c.v + ' [' + c.ev.join(' ') + ']');
  const gaps = run.gaps.map(g => ({ code: g, title: GS.gapDefs[g].title, detail: GS.gapDetail(g, cell).text, impact: GS.gapDefs[g].impact }));
  let body, type, ext;
  if (fmt === 'json') {
    body = JSON.stringify({ synthetic: true, notice: '合成演示，不代表真实商品', report: { version: 1, run_id: run.id, plan_version: run.approvedVersion, marketplace: 'amazon_us', generated_at: run.publishedAt, coverage: run.coverage, window: M.win },
      sections: GS.sectionStatus(run), products: P.map((p, i) => ({ code: p.code, asin: p.asin, name: p.name, cells: Object.fromEntries(FP_ROWS.map(r => [r.f, cell(i, r.f)])) })),
      claims: M.claims, opportunities: M.opps, gaps, evidence: M.evidence.filter(e => run.evidence.includes(e.code)), usage_as_of: run.usageAsOf }, null, 2);
    type = 'application/json'; ext = 'json';
  } else {
    const L = ['# ' + run.title, '', '> 合成演示，不代表真实商品。报告 v1 · 执行 ' + run.id + ' · 覆盖：部分', '', '实际资料时段：' + M.win.actual, '', '## 研究摘要', ''];
    M.summary.forEach(code => { const c = M.claims.find(x => x.code === code); L.push(`- ${{ fact: '事实', inference: '推断', hypothesis: '假设' }[c.kind]} · ${c.text} 证据 ${c.ev.join(' ')}`); });
    L.push('', '## 商品对比', '', '| 项目 | ' + P.map(p => p.code + ' ' + p.name).join(' | ') + ' |', '|' + ' --- |'.repeat(P.length + 1));
    FP_ROWS.forEach(r => L.push('| ' + r.k + ' | ' + P.map((p, i) => show(cell(i, r.f))).join(' | ') + ' |'));
    L.push('', '## 历史趋势', '', '虚线只连接实际观测点；单点不计算变化。');
    P.forEach(p => L.push(`- ${p.code}：` + p.prices.map(o => GS.day(o.observed_at) + ' ' + GS.money(o.value, o.currency)).join('，')));
    L.push('', '## 评论洞察', '', `取得 ${M.reviews.returned}、去重 ${M.reviews.dedup}、分析 ${M.reviews.analyzed} 条（${M.reviews.product.code}）。`);
    M.topics.forEach(t => L.push(`- ${t.name} ${t.matched}/${t.of}：“${t.quote}”（${t.ev.join(' ')}）`));
    L.push('', '## 差异化机会', '');
    M.opps.forEach(o => L.push(`- ${o.title}：${o.hyp}。验证：${o.check}。限制：${o.lim}。`));
    L.push('', '## 证据与限制', '');
    M.evidence.filter(e => run.evidence.includes(e.code)).forEach(e => L.push(`- ${e.code} ${e.about} · ${e.retrieved} · ${e.locator}`));
    gaps.forEach(g => L.push(`- ${g.code} ${g.title}：${g.detail}。${g.impact}`));
    body = L.join('\n'); type = 'text/markdown'; ext = 'md';
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + body], { type: type + ';charset=utf-8' }));
  a.download = `guanshi-report-${run.id}-synthetic.${ext}`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
