/* guanshi v2 · routing, local persistence, simulation ticker, announcements */
function parseRoute() {
  const p = (location.hash.replace(/^#/, '') || '/').split('?')[0].split('/').filter(Boolean);
  if (!p.length) return { name: 'create' };
  if (p[0] === 'research') return { name: 'research' };
  if (p[0] === 'runs' && p[1]) return { name: 'run', id: p[1] };
  if (p[0] === 'reports' && p[1]) return { name: 'report', id: p[1] };
  if (p[0] === 'admin' || p[0] === 'login') return { name: p[0] };
  return { name: 'notfound' };
}
const loadStore = () => { try { const s = JSON.parse(localStorage.getItem(GS.storageKey)); if (s && s.runs) return s; } catch (e) { /* ignore */ } return { runs: {} }; };
const STATE_SAY = { awaiting: '研究计划已生成，等待你确认', running: '研究开始执行', scope: '需要你确认是否扩大研究范围', done: '报告已生成', cancelled: '研究已取消' };
const TITLES = { create: '新研究', research: '我的研究', run: '研究工作台', report: '研究报告', admin: '后台设置', login: '登录' };

function App() {
  const [ready, setReady] = React.useState(false), [err, setErr] = React.useState('');
  const [route, setRoute] = React.useState(parseRoute), [store, setStore] = React.useState(loadStore);
  const [toast, setToast] = React.useState(''), [live, setLive] = React.useState(''), [speed, setSpeed] = React.useState(1);
  const pending = React.useRef(null), toastT = React.useRef(null), prev = React.useRef(null);

  React.useEffect(() => {
    fetch('data/sample.json').then(r => { if (!r.ok) throw new Error('样例文件读取失败'); return r.json(); })
      .then(s => { GS.model = GS.buildModel(s); setReady(true); }).catch(e => setErr(e.message));
    const on = () => { setRoute(parseRoute()); scrollTo(0, 0); requestAnimationFrame(() => { const m = document.getElementById('main'); if (m) m.focus({ preventScroll: true }); }); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  React.useEffect(() => { try { localStorage.setItem(GS.storageKey, JSON.stringify(store)); } catch (e) { /* ignore */ } }, [store]);
  React.useEffect(() => { document.title = 'guanshi · ' + (TITLES[route.name] || '页面不存在') + '（合成演示）'; }, [route.name]);

  const runId = route.name === 'run' ? route.id : null, run = ready && runId ? store.runs[runId] : null;
  const ticking = !!run && ['planning', 'queued', 'running', 'cancelling'].includes(run.state);
  React.useEffect(() => {
    if (!ticking) return;
    const t = setInterval(() => setStore(s => (s.runs[runId] ? { ...s, runs: { ...s.runs, [runId]: GS.tick(s.runs[runId], 100 * speed) } } : s)), 100);
    return () => clearInterval(t);
  }, [ticking, runId, speed]);
  React.useEffect(() => {
    if (!run) { prev.current = null; return; }
    const p = prev.current;
    prev.current = { id: run.id, state: run.state, gaps: run.gaps.length };
    if (!p || p.id !== run.id) return;
    const msg = [p.state !== run.state ? STATE_SAY[run.state] : null, run.gaps.length > p.gaps ? '新增缺口 ' + run.gaps.slice(p.gaps).join('、') : null].filter(Boolean).join('；');
    if (msg) setLive(msg);
  });

  const say = m => { clearTimeout(toastT.current); setToast(m); setLive(m); toastT.current = setTimeout(() => setToast(''), 4000); };
  const put = (id, f) => setStore(s => (s.runs[id] ? { ...s, runs: { ...s.runs, [id]: f(s.runs[id]) } } : s));
  const add = r => setStore(s => ({ ...s, runs: { ...s.runs, [r.id]: r } }));
  const api = {
    store, speed, pending: pending.current,
    clearPending: () => { pending.current = null; },
    navigate: (h, code) => { pending.current = code || null; location.hash = h; },
    announce: setLive, toast: say, updateRun: put, setSpeed,
    createRun: o => { const r = GS.newRun(o); add(r); location.hash = '#/runs/' + r.id; },
    approve: id => { put(id, GS.approve); say('计划已确认，开始执行'); },
    replan: id => put(id, GS.replan),
    cancel: id => put(id, GS.cancel),
    decide: (id, c) => { put(id, r => GS.decide(r, c)); say(c === 'approve' ? '已批准扩围，继续执行' : '已保持原范围，继续执行'); },
    demo: k => { const r = GS.demoAt(k); add(r); location.hash = '#/runs/' + r.id; },
    reset: () => { setStore({ runs: {} }); GS._reportRun = null; location.hash = '#/'; say('本地演示记录已清空'); },
  };

  if (err) return <Placeholder title="原型资料载入失败" intro={err + '。请按 README 用本地 HTTP 服务打开，不能直接双击 index.html。'} items={['在项目根目录运行：python -m http.server 4312 --bind 127.0.0.1 --directory designs']} />;
  if (!ready) return <p className="boot" role="status">正在载入合成样例…</p>;
  const immersive = route.name === 'run' || route.name === 'report';
  const confirmBar = route.name === 'run' && run && (run.state === 'awaiting' || run.state === 'planning');
  let page;
  if (route.name === 'create') page = <CreatePage api={api} />;
  else if (route.name === 'research') page = <ResearchPage api={api} />;
  else if (route.name === 'run') page = <WorkspacePage key={route.id} api={api} id={route.id} />;
  else if (route.name === 'report') page = <ReportPage key={route.id} api={api} id={route.id} />;
  else if (route.name === 'admin') page = <Placeholder title="后台设置" intro="后台在视觉方向确认后补齐，这一轮只放说明。" items={['账号开通与停用', '模型与数据源配置、能力测试', '实例与用户额度、汇总用量', '保存配置与测试调用分开，密钥只显示遮罩']} />;
  else if (route.name === 'login') page = <Placeholder title="登录" intro="登录页在视觉方向确认后补齐。" items={['管理员创建账号，首版不开放注册', '服务端会话；原型不做真实认证']} />;
  else page = <Placeholder title="页面不存在" intro="这个地址没有对应的页面。" items={['回到新研究或我的研究']} />;
  return <div className={'app' + (immersive ? ' immersive' : '') + (confirmBar ? ' has-confirm' : '')}>
    <a className="skip" href="#main" onClick={e => { e.preventDefault(); const m = document.getElementById('main'); if (m) m.focus(); }}>跳到主要内容</a>
    <Rail route={route} />
    <main id="main" className="main" tabIndex={-1}>{page}</main>
    <TabBar route={route} />
    <DemoControls api={api} speed={speed} />
    {toast && <div className="toast" aria-hidden="true">{toast}</div>}
    <div className="sr" role="status" aria-live="polite">{live}</div>
  </div>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
