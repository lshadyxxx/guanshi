/* guanshi v2 · plan review: editor (budget remaps every panel live) and confirm block */
function Tog({ on, onClick, disabled, children }) {
  return <button type="button" className="tog" aria-pressed={!!on} onClick={onClick} disabled={disabled}><span className="box">{on && <Icon name="check" size={11} />}</span>{children}</button>;
}

function PlanEditor({ run, api }) {
  const d = run.draft, a = GS.allocate(d), editable = run.state === 'awaiting';
  const set = patch => api.updateRun(run.id, r => ({ ...r, draft: { ...r.draft, ...patch } }));
  const short = [];
  if (d.history && a.history < a.n) short.push(a.history ? `历史只够 ${a.history} 个商品` : '预算不够取历史');
  if (d.reviews && a.reviews < a.n) short.push(a.reviews ? `评论只够 ${a.reviews} 个商品` : '预算不够取评论');
  return <section className="pe" aria-labelledby="pe-h">
    <div className="top"><h2 id="pe-h">审阅研究计划 v{run.planVersion}</h2><span className="chip plan-o">确认前不取数</span><span className="spacer" />
      <span className="muted" style={{ fontSize: 12 }}>修改不消耗调用；拖动预算，下方各商品会标出能取到哪些行</span></div>
    <div className="grid">
      <div className="cell"><label className="lb" htmlFor="pe-obj">研究目标</label>
        <textarea id="pe-obj" className="field" value={d.objective} disabled={!editable} onChange={e => set({ objective: e.target.value })} aria-invalid={!d.objective.trim()} aria-describedby={!d.objective.trim() ? 'pe-obj-err' : undefined} />
        {!d.objective.trim() && <p id="pe-obj-err" style={{ color: 'var(--err)', fontSize: 12, fontWeight: 700, marginTop: 4 }}>研究目标不能为空。</p>}</div>
      <div className="cell"><span className="lb" id="pe-dim">研究重点</span>
        <div className="togs" role="group" aria-labelledby="pe-dim">
          <Tog on disabled>商品规格<small>必选</small></Tog><Tog on disabled>价格对比<small>必选</small></Tog>
          <Tog on={d.history} disabled={!editable} onClick={() => set({ history: !d.history })}>历史趋势</Tog>
          <Tog on={d.reviews} disabled={!editable} onClick={() => set({ reviews: !d.reviews })}>评论痛点</Tog></div></div>
      <div className="cell"><label className="lb" htmlFor="pe-budget">数据预算 · 数据请求次数</label>
        <div className="budget"><span className="muted num">{a.n}</span>
          <input id="pe-budget" type="range" min={a.n} max={40} step={1} value={d.budget} disabled={!editable} onChange={e => set({ budget: +e.target.value })} aria-describedby="pe-alloc" aria-valuetext={d.budget + ' 次数据请求'} />
          <output htmlFor="pe-budget" className="num">{d.budget}</output></div>
        <p className="alloc" id="pe-alloc"><span>快照 <b>{a.snapshot}</b></span>{d.history && <span>历史 <b>{a.history}</b></span>}{d.reviews && <span>评论 <b>{a.reviews}</b></span>}<span>补查余量 <b>{a.followup + a.spare}</b></span>{short.map(s => <span key={s} className="short">{s}</span>)}</p></div>
      <div className="cell"><span className="lb" id="pe-src">资料来源</span>
        <div className="togs" role="group" aria-labelledby="pe-src">
          <Tog on disabled>内置合成资料<small>演示</small></Tog>
          <Tog on={d.search} disabled={!editable} onClick={() => set({ search: !d.search })}>网页补充搜索<small>最多 4 次 · 费用未核实</small></Tog></div></div>
    </div>
    <p className="fixed">模型调用最多 {GS.limits.model} 次 · token 最多 {GS.int(GS.limits.tokens)}（含报告预留 {GS.int(GS.limits.reserve)}）· 主动执行最多 10 分钟 · 均为演示参数</p>
  </section>;
}

function ConfirmBlock({ run, api, onReplan }) {
  const ch = GS.diffPlan(run.plan, run.draft), next = run.planVersion + (ch.length ? 1 : 0);
  const left = GS.limits.plan - run.usage.plan, bad = !run.draft.objective.trim();
  if (run.state === 'planning') return <div className="confirm" aria-busy="true"><p className="lines">{run.planVersion ? '正在重新规划…' : '正在起草研究计划…'}</p><span className="sk" style={{ width: '70%' }} /></div>;
  return <div className="confirm" role="region" aria-label="确认计划">
    {ch.length > 0 && <div className="chg"><b>相对 v{run.planVersion}：</b>{ch.map(c => <span key={c}>{c}</span>)}
      <button type="button" className="linkish" style={{ fontSize: 12 }} onClick={() => api.updateRun(run.id, r => ({ ...r, draft: GS.clone(r.plan) }))}>撤销修改</button></div>}
    <p className="lines">确认后开始取数。范围内补查自动进行；增加商品、收费来源或预算时会先请你确认。</p>
    <div className="acts">
      <button type="button" className="btn" disabled={left <= 0} onClick={e => onReplan(e.currentTarget)}>{left > 0 ? '重新规划' : '规划调用已用完'}</button>
      <button type="button" className="btn plan" disabled={bad} onClick={() => api.approve(run.id)}>确认计划 v{next} 并开始<Icon name="arrow" /></button>
    </div>
    <p className="lines muted" style={{ fontSize: 11 }}>{ch.length ? `会先保存为 v${next}，再确认这一版。` : `确认的是当前版本 v${run.planVersion}。`}重新规划还剩 {left} 次。</p>
  </div>;
}
