/* guanshi v2 · shared primitives: icons, codes, labels, tabs, popover, hooks */
GS.CodeCtx = React.createContext(null);

const ICON_PATHS = {
  plus: 'M12 5v14M5 12h14',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  upload: 'M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  download: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  x: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5 9.5 17 19 7',
  back: 'M15 5l-7 7 7 7',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  info: 'M12 11v6M12 7.5v.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  flask: 'M9 3h6M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3',
  plan: 'M6 3h12v18H6zM9.5 8h5M9.5 12h5M9.5 16h3',
  collect: 'M4 7.5 12 3.5l8 4-8 4-8-4zM4 12l8 4 8-4M4 16.5l8 4 8-4',
  analyze: 'M5 20v-8M10.5 20V5M16 20v-6M3 20h18',
  verify: 'M12 3 19 6v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3zM8.8 12l2.3 2.3 4.2-4.6',
  write: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4',
};
function Icon({ name, size }) {
  const s = size || 20;
  return <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={ICON_PATHS[name]} /></svg>;
}

const ROLES = { plan: '规划', collect: '采集', analyze: '分析', verify: '核验', write: '撰写' };
function RoleTag({ role }) { return <span className="role"><Icon name={role} size={14} />{ROLES[role]}</span>; }

const STATES = {
  planning: ['规划中', 'plan-o'], awaiting: ['等待确认', 'plan'], queued: ['排队中', 'plan-o'], running: ['执行中', 'plan'],
  scope: ['扩围待确认', 'plan'], cancelling: ['停止中', 'neutral'], cancelled: ['已取消', 'neutral'], done: ['已完成', 'ok'],
};
function StateChip({ run }) {
  const s = STATES[run.state] || [run.state, 'neutral'];
  return <span className={'chip ' + s[1]}>{run.discarded ? '已放弃' : s[0]}{run.state === 'done' && run.coverage === 'partial' ? ' · 部分覆盖' : ''}</span>;
}

const KINDS = { fact: '事实', inference: '推断', hypothesis: '假设' };
function Kind({ k }) { return <span className={'kind ' + k}>{KINDS[k]}</span>; }

const CODE_NAMES = { E: '证据', G: '缺口', C: '结论', P: '商品', O: '机会' };
function Code({ c, plain }) {
  const on = React.useContext(GS.CodeCtx), k = c[0];
  const cls = 'code' + (k === 'G' ? ' g' : k === 'C' || k === 'O' ? ' c' : '');
  if (!on || plain) return <span className={cls}>{c}</span>;
  return <button type="button" className={cls} onClick={e => on(c, e.currentTarget)} aria-label={'查看' + (CODE_NAMES[k] || '') + ' ' + c}>{c}</button>;
}

function Tabs({ tabs, value, onChange, label, idBase }) {
  const refs = React.useRef([]);
  const idx = Math.max(0, tabs.findIndex(t => t.id === value));
  const key = e => {
    const n = e.key === 'ArrowRight' ? (idx + 1) % tabs.length : e.key === 'ArrowLeft' ? (idx - 1 + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (n === null) return;
    e.preventDefault(); onChange(tabs[n].id);
    if (refs.current[n]) refs.current[n].focus();
  };
  return <div className="tabs" role="tablist" aria-label={label}>
    {tabs.map((t, i) => <button key={t.id} ref={el => (refs.current[i] = el)} type="button" role="tab" id={idBase + '-tab-' + t.id}
      aria-selected={t.id === value} aria-controls={idBase + '-panel'} tabIndex={t.id === value ? 0 : -1}
      onClick={() => onChange(t.id)} onKeyDown={key}>{t.label}{t.count != null && <span className="cnt">{t.count}</span>}{t.badge && <span className="sticker">{t.badge}</span>}</button>)}
  </div>;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
function Popover({ anchor, onClose, label, width, children }) {
  const ref = React.useRef(null), close = React.useRef(onClose);
  close.current = onClose;
  const [pos, setPos] = React.useState(null);
  React.useLayoutEffect(() => {
    const place = () => {
      if (!anchor || !ref.current) return;
      const a = anchor.getBoundingClientRect(), h = ref.current.offsetHeight, w = ref.current.offsetWidth;
      let top = a.bottom + 8;
      if (top + h > innerHeight - 8) top = Math.max(8, a.top - h - 8);
      setPos({ top, left: Math.max(12, Math.min(a.right - w, innerWidth - w - 12)) });
    };
    place();
    addEventListener('resize', place); addEventListener('scroll', place, true);
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true); };
  }, [anchor]);
  React.useEffect(() => {
    const box = ref.current, first = box && box.querySelector(FOCUSABLE);
    if (first) first.focus();
    const down = e => { if (box && !box.contains(e.target) && !(anchor && anchor.contains(e.target))) close.current(); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); close.current(); return; }
      if (e.key !== 'Tab' || !box) return;
      const f = [...box.querySelectorAll(FOCUSABLE)];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); if (anchor && anchor.isConnected) anchor.focus(); };
  }, []);
  const style = pos ? { top: pos.top, left: pos.left, width } : { top: -9999, left: -9999, width };
  return ReactDOM.createPortal(<div ref={ref} className="popover" role="dialog" aria-label={label} style={style}>{children}</div>, document.body);
}

function useWidth(ref) {
  const [w, setW] = React.useState(0);
  React.useLayoutEffect(() => {
    if (!ref.current) return;
    setW(Math.round(ref.current.getBoundingClientRect().width));
    const ro = new ResizeObserver(es => setW(Math.round(es[0].contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return w;
}
function useMedia(q) {
  const [m, setM] = React.useState(() => matchMedia(q).matches);
  React.useEffect(() => { const mq = matchMedia(q), f = () => setM(mq.matches); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Scroll only inside a scrolling container, so the page itself does not jump. */
/* Path-like locators ("JSON Pointer /evidence/0/content") may wrap only before a "/" or at a space. */
function Locator({ s }) {
  const parts = String(s).split(/(?=\/)/);
  return <span className="locator">{parts.map((x, k) => <React.Fragment key={k}>{k > 0 && <wbr />}{x}</React.Fragment>)}</span>;
}

function scrollInBox(boxSel, sel) {
  const b = document.querySelector(boxSel), el = document.querySelector(sel);
  if (!b || !el) return false;
  b.scrollTo({ top: el.getBoundingClientRect().top - b.getBoundingClientRect().top + b.scrollTop - 12, behavior: reduceMotion() ? 'auto' : 'smooth' });
  el.focus({ preventScroll: true });
  return true;
}
function scrollToEl(sel, cls, focus) {
  const n = document.querySelector(sel);
  if (!n) return false;
  n.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
  if (focus !== false) n.focus({ preventScroll: true });
  if (cls) { n.classList.add(cls); setTimeout(() => n.classList.remove(cls), 1600); }
  return true;
}
