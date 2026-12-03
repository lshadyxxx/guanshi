/* guanshi v2 · navigation, topbar, jump field, usage meters, plan strip, demo controls */
function navCur(route, name) {
  if (route.name === name) return 'page';
  if (name === 'research' && (route.name === 'run' || route.name === 'report')) return 'true';
  return undefined;
}
const NAV = [['create', '#/', 'plus', '新研究'], ['research', '#/research', 'list', '我的研究'], ['admin', '#/admin', 'sliders', '后台']];

function Rail({ route }) {
  return <nav className="rail" aria-label="主导航">
    <a className="mark" href="#/" aria-label="guanshi 新研究">gs</a>
    {NAV.map(([n, h, i, l]) => <a key={n} className="nav" href={h} aria-current={navCur(route, n)}><Icon name={i} />{l}</a>)}
    <div className="foot"><span className="avatar" role="img" aria-label="当前账号：演示研究员">演</span></div>
  </nav>;
}
function TabBar({ route }) {
  return <nav className="tabbar" aria-label="主导航">{NAV.map(([n, h, i, l]) => <a key={n} href={h} aria-current={navCur(route, n)}><Icon name={i} />{l}</a>)}</nav>;
}

function Topbar({ title, titleAs, sub, chips, back, children }) {
  const H = titleAs || 'h1';
  return <header className="topbar">
    {back && <a className="icon-btn back" href={back} aria-label="返回我的研究"><Icon name="back" /></a>}
    <div className="ttl"><div className="line1"><H className="tt">{title}</H>{chips}</div>{sub && <p className="sub">{sub}</p>}</div>
    <div className="tools">{children}</div>
  </header>;
}

function JumpField({ onJump }) {
  const [v, setV] = React.useState(''), [err, setErr] = React.useState('');
  const go = e => {
    e.preventDefault();
    const c = v.trim().toUpperCase();
    if (!/^[PEGCO]\d{1,2}$/.test(c)) { setErr('格式如 P1、E4、G2、C3'); return; }
    const ok = onJump(c);
    setErr(ok ? '' : c + ' 在当前页面还没有出现');
    if (ok) setV('');
  };
  return <form className="jump" onSubmit={go} role="search" aria-label="按编号跳转">
    <label className="sr" htmlFor="jump-in">跳转编号</label>
    <input id="jump-in" value={v} onChange={e => { setV(e.target.value); setErr(''); }} placeholder="跳转编号，如 E4" autoComplete="off" aria-describedby={err ? 'jump-err' : undefined} />
    {err && <span className="err" id="jump-err" role="status">{err}</span>}
  </form>;
}

const isPre = run => run.state === 'planning' || run.state === 'awaiting';
function Meters({ run, onOpen }) {
  const pre = isPre(run), plan = pre ? run.draft : run.plan, a = GS.allocate(plan);
  const items = pre
    ? [{ k: '规划调用', v: `${run.usage.plan} / ${GS.limits.plan}`, r: run.usage.plan / GS.limits.plan }, { k: '预计数据请求', v: `${a.used} / ${plan.budget}`, r: a.used / plan.budget }]
    : [{ k: '数据请求', v: `${run.usage.data} / ${plan.budget}`, r: run.usage.data / plan.budget }, { k: '执行时长', v: `${GS.clock(run.activeMs)} / 10:00`, r: run.activeMs / GS.limits.activeMs }];
  return <button type="button" className="meters" onClick={e => onOpen(e.currentTarget)} aria-haspopup="dialog" aria-label={'用量：' + items.map(x => x.k + ' ' + x.v).join('，') + '。查看明细'}>
    {items.map(x => <span key={x.k} className={'meter' + (pre ? ' plan' : '')}><span className="top"><span>{x.k}</span><b className="num">{x.v}</b></span><span className="track"><i style={{ width: Math.min(100, x.r * 100) + '%' }} /></span></span>)}
  </button>;
}
function UsageLedger({ run, snap }) {
  const u = snap && run.usageAsOf ? run.usageAsOf : run.usage, plan = run.plan || run.draft;
  const rows = [
    ['数据请求', `${u.data} / ${plan.budget} 次`], ['网页搜索', plan.search ? `${u.search} / 4 次` : '未启用'],
    ['规划调用', `${u.plan} / ${GS.limits.plan} 次`], ['模型调用 · 执行', `${u.model} / ${GS.limits.model} 次`],
    ['模型 token', `${GS.int(u.tokens)} / ${GS.int(GS.limits.tokens)}`], ['报告生成预留', `${GS.int(GS.limits.reserve)} token`],
    ['结果不明的调用', `${u.unknown} 次 · 占用额度`], ['供应商费用', '未核实'], ['主动执行时长', `${GS.clock(run.activeMs)} / 10:00`],
  ];
  return <dl className="ledger">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
function UsagePopover({ run, anchor, onClose }) {
  return <Popover anchor={anchor} onClose={onClose} label="用量明细" width={340}>
    <h3>本次用量</h3><UsageLedger run={run} />
    <p className="ledger-note">均为原型演示参数。排队与等待确认不计入执行时长；结果不明的调用占用额度，不自动重发。</p>
    <div className="actions"><button type="button" className="btn sm" onClick={onClose}>关闭</button></div>
  </Popover>;
}

function PlanStrip({ run }) {
  const pre = isPre(run);
  if (run.planVersion === 0) return <div className="strip" aria-label="研究计划"><span className="pv">计划起草中</span><span className="sk" style={{ width: 380 }} /></div>;
  const plan = pre ? run.draft : run.plan, steps = GS.planSteps(plan), keys = steps.map(s => s.key);
  const ci = run.stage === 'scope' ? keys.indexOf('compare') + .5 : keys.indexOf(run.stage);
  const st = k => pre ? 'draft' : run.state === 'done' ? 'done' : run.state === 'queued' ? '' : k < ci ? 'done' : k === ci && run.state === 'running' ? 'now' : '';
  const edited = pre && GS.diffPlan(run.plan, run.draft).length > 0;
  const note = pre ? '确认后才开始取数' : run.state === 'done' ? '报告已发布' : run.state === 'cancelled' ? '研究已取消，剩余步骤不再执行' : '范围内补查自动进行；增加商品、来源或预算会先请你确认';
  return <div className="strip" aria-label="研究计划">
    <span className="pv">计划 v{run.planVersion}{edited ? ' · 有未确认修改' : ''}</span>
    <ol>{steps.map((s, k) => <li key={s.key} className={'st ' + st(k)} aria-current={st(k) === 'now' ? 'step' : undefined}><span className="n">{s.n}</span>{s.label}</li>)}
      {run.state === 'scope' && <li className="st draft">+ 网页补充 · 待你批准</li>}</ol>
    <span className="note">{note}</span>
  </div>;
}

function DemoControls({ api, speed }) {
  const [open, setOpen] = React.useState(false), btn = React.useRef(null);
  React.useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === 'Escape') { setOpen(false); if (btn.current) btn.current.focus(); } };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open]);
  const items = [['planning', '规划中'], ['awaiting', '等待确认'], ['running', '执行中'], ['scope', '扩围确认'], ['done', '完成'], ['cancelled', '已取消']];
  return <>
    <button ref={btn} type="button" className="demo-fab" aria-label="原型演示控制" title="原型演示控制（评审用，不属于产品界面）" aria-expanded={open} aria-controls="demo-panel" onClick={() => setOpen(o => !o)}><Icon name="flask" size={16} />演示</button>
    {open && <section className="demo-panel" id="demo-panel" aria-label="原型演示控制">
      <h2>原型演示控制</h2><p>评审用，不属于产品界面。跳转会新建一条合成研究。</p>
      <div className="grid">{items.map(([k, l]) => <button key={k} type="button" className="btn sm" onClick={() => { setOpen(false); api.demo(k); }}>{l}</button>)}
        <a className="btn sm" href="#/reports/demo" onClick={() => setOpen(false)}>样例报告</a></div>
      <div className="speed">执行速度{[1, 2, 4].map(s => <button key={s} type="button" className="btn sm" aria-pressed={speed === s} onClick={() => api.setSpeed(s)}>{s}×</button>)}</div>
      <div className="speed"><button type="button" className="btn sm danger" onClick={() => { setOpen(false); api.reset(); }}>清空本地演示记录</button></div>
    </section>}
  </>;
}

function Placeholder({ title, intro, items }) {
  return <div className="page-wrap"><section className="placeholder">
    <h1>{title}</h1><p>{intro}</p><ul>{items.map(x => <li key={x}>{x}</li>)}</ul>
    <p style={{ marginTop: 18 }}><a className="btn" href="#/">返回新研究</a></p>
  </section></div>;
}
