/* guanshi v2 · research workbench page */
function Banner({ run, api }) {
  if (run.state === 'scope') {
    const rows = [['资料来源', '内置合成资料', '内置合成资料 + 网页补充搜索'], ['搜索上限', '0 次', '最多 4 次'],
      ['数据请求', `${run.usage.data} / ${run.plan.budget} 次`, `${run.usage.data} / ${run.plan.budget} 次，不重置`], ['供应商费用', '未核实', '增加搜索费用，未核实']];
    return <section className="banner scope" aria-labelledby="bn-h">
      <div><h2 id="bn-h">需要你确认：扩大研究范围</h2><p>易清洗、静音两个方向需要泵仓与滤芯的结构规格，商品快照里没有。补上需要新增网页补充搜索，这是收费来源。执行计时已暂停。</p></div>
      <div className="acts"><button type="button" className="btn" onClick={() => api.decide(run.id, 'decline')}>保持原范围</button>
        <button type="button" className="btn plan" onClick={() => api.decide(run.id, 'approve')}>批准变更，形成计划 v{run.planVersion + 1}</button></div>
      <div className="diff" role="table" aria-label="扩围前后对比">
        <div role="row" style={{ display: 'contents' }}><span role="columnheader" className="hd">项目</span><span role="columnheader" className="hd">当前 v{run.planVersion}</span><span role="columnheader" className="hd">批准后 v{run.planVersion + 1}</span></div>
        {rows.map(r => <div key={r[0]} role="row" style={{ display: 'contents' }}><span role="rowheader">{r[0]}</span><span role="cell">{r[1]}</span><span role="cell" className="new">{r[2]}</span></div>)}
      </div>
    </section>;
  }
  if (run.state === 'done') return <section className="banner done" aria-labelledby="bn-h">
    <div><h2 id="bn-h">报告已生成 · 部分覆盖 · {run.gaps.length} 项缺口</h2><p>固定为报告 v1，用量按发布时快照记录。缺口与影响在报告第 6 部分逐项列出。</p></div>
    <div className="acts"><a className="btn" href="#/">新研究</a><a className="btn primary" href={'#/reports/' + run.id}>查看报告<Icon name="arrow" /></a></div></section>;
  if (run.state === 'cancelling') return <section className="banner grey" aria-live="polite"><div><h2>正在停止</h2><p>已不再授权新的调用，已发出的请求正在收尾。</p></div></section>;
  if (run.state === 'cancelled') return <section className="banner grey"><div><h2>{run.discarded ? '已放弃这次研究' : '研究已取消'}</h2><p>{run.discarded ? '计划未确认，没有发出数据请求。' : '已取得的资料与用量保留，没有生成报告。'}</p></div>
    <div className="acts"><a className="btn primary" href="#/">新研究</a></div></section>;
  if (run.state === 'queued') return <section className="banner grey"><div><h2>已确认计划 v{run.approvedVersion}，等待执行槽位</h2><p>排队时间不计入执行时长。</p></div></section>;
  return null;
}
function PlanSkeleton() {
  return <section className="pe" aria-busy="true" aria-label="正在起草研究计划"><div className="top"><h2>正在起草研究计划</h2><span className="chip plan-o">规划中</span></div>
    <div className="grid">{[0, 1, 2, 3].map(k => <div key={k} className="cell"><span className="sk" style={{ width: 80, marginBottom: 10 }} /><span className="sk" style={{ width: '90%' }} /></div>)}</div></section>;
}

function WorkspacePage({ api, id }) {
  const run = api.store.runs[id];
  const [tab, setTab] = React.useState(null), [evFocus, setEvFocus] = React.useState(null);
  const [only, setOnly] = React.useState(0), [pop, setPop] = React.useState(null);
  const mobile = useMedia('(max-width: 720px)');
  if (!run) return <Placeholder title="找不到这次研究" intro="它可能保存在另一个浏览器，或本地演示记录已清空。" items={['从“我的研究”打开已有记录', '或新建一次研究']} />;
  const pre = isPre(run), P = GS.model.products;
  const toSide = sel => setTimeout(() => {
    if (mobile) { const s = document.querySelector('.side'); if (s) s.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' }); }
    scrollInBox('.side .body', sel);
  }, 60);
  const onCode = c => {
    const k = c[0];
    if (k === 'E') { if (!run.evidence.includes(c)) return false; setTab('evidence'); setEvFocus(c); toSide('#ev-' + c); return true; }
    if (k === 'G') { if (!run.gaps.includes(c)) return false; setTab('gaps'); api.updateRun(run.id, r => ({ ...r, unseen: r.unseen.filter(g => g !== c) })); toSide('#gap-' + c); return true; }
    if (k === 'P') { const i = P.findIndex(p => p.code === c); if (i < 0) return false; setOnly(i); setTimeout(() => scrollToEl('#panel-' + c, 'jumped'), 60); return true; }
    if ((k === 'C' || k === 'O') && run.state === 'done') { api.navigate('#/reports/' + run.id, c); return true; }
    return false;
  };
  const ctx = run.state === 'planning' && !run.planVersion ? { mode: 'skeleton' } : pre ? { mode: 'plan', plan: run.draft } : { mode: 'run', run };
  const canCancel = ['planning', 'awaiting', 'queued', 'running', 'scope'].includes(run.state);
  const sub = `Amazon US · ${P.length} 个商品 · 请求近 ${run.window} 天` + (run.planVersion ? ` · 计划 v${run.planVersion}${pre ? ' 待确认' : ' 已确认'}` : '');
  return <GS.CodeCtx.Provider value={onCode}>
    <Topbar title={run.title} back="#/research" chips={<StateChip run={run} />} sub={sub}>
      <JumpField onJump={onCode} />
      <Meters run={run} onOpen={a => setPop({ kind: 'usage', a })} />
      <span className="demo-badge">合成演示</span>
      {canCancel && <button type="button" className="btn sm danger" onClick={e => setPop({ kind: 'cancel', a: e.currentTarget })}>{pre ? '放弃研究' : '取消研究'}</button>}
    </Topbar>
    <PlanStrip run={run} />
    <div className="ws">
      <div className="ws-main">
        <Banner run={run} api={api} />
        {pre && (run.planVersion ? <PlanEditor run={run} api={api} /> : <PlanSkeleton />)}
        {mobile && <div className="ws-mobile-switch" role="group" aria-label="切换商品">{P.map((p, i) => <button key={p.code} type="button" aria-pressed={only === i} onClick={() => setOnly(i)}>
          <span className="pc" style={{ background: p.series.cap }}>{p.code}</span>{ctx.mode === 'run' && run.cells[i + ':price'] ? p.name : p.asin}</button>)}</div>}
        <Panels ctx={ctx} only={mobile ? only : null} />
        {!pre && <section className="card axis-card" aria-labelledby="ax-h"><h2 id="ax-h">最新标价对照<span>各取 1 次观测，不代表期间走势</span></h2><PriceAxis run={run} onPick={onCode} /></section>}
        {!pre && <section className="card" aria-labelledby="gp-h"><h2 id="gp-h">覆盖缺口<span>{run.gaps.length ? run.gaps.length + ' 项 · 报告会逐项写明影响哪些结论' : '暂无'}</span></h2><GapChips run={run} /></section>}
      </div>
      <SideColumn run={run} api={api} tab={tab} setTab={setTab} evFocus={evFocus} onReplan={a => setPop({ kind: 'replan', a })} />
    </div>
    {pop && pop.kind === 'usage' && <UsagePopover run={run} anchor={pop.a} onClose={() => setPop(null)} />}
    {pop && pop.kind === 'cancel' && <Popover anchor={pop.a} onClose={() => setPop(null)} label={pre ? '放弃研究' : '取消研究'}>
      <h3>{pre ? '放弃这次研究？' : '取消这次研究？'}</h3>
      <p>{pre ? '计划还没确认，没有发出数据请求。已用的规划调用保留在用量里。' : '不再授权新的调用；已发出的请求可能继续完成并产生消耗。已取得的资料和用量都会保留。'}</p>
      <div className="actions"><button type="button" className="btn" onClick={() => setPop(null)}>继续研究</button>
        <button type="button" className="btn danger" onClick={() => { setPop(null); api.cancel(run.id); }}>{pre ? '放弃' : '确认取消'}</button></div>
    </Popover>}
    {pop && pop.kind === 'replan' && <Popover anchor={pop.a} onClose={() => setPop(null)} label="重新规划">
      <h3>重新规划？</h3><p>会再使用 1 次规划调用（还剩 {GS.limits.plan - run.usage.plan} 次）。你的手动修改会保留，计划版本加一。</p>
      <div className="actions"><button type="button" className="btn" onClick={() => setPop(null)}>不用了</button>
        <button type="button" className="btn primary" onClick={() => { setPop(null); api.replan(run.id); }}>重新规划</button></div>
    </Popover>}
  </GS.CodeCtx.Provider>;
}
