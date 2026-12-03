/* guanshi v2 · research fact panel, price axis, gap chips */
const FP_ROWS = [
  { f: 'price', k: '当前价格' }, { f: 'rating', k: '评分', star: true }, { f: 'rating_count', k: '评分数' },
  { f: 'review_count', k: '评论数' }, { f: 'sales', k: '月销量估算', parentNote: true },
  { f: 'change', k: '价格变化（首末观测）', cls: 'sec change' }, { f: 'reviews', k: '评论样本', small: '分析 / 去重' },
  { f: 'specs', k: '结构规格', small: '泵仓、滤芯' },
];
const STAGE_FIELDS = { snapshot: GS.snapFields, history: ['change'], reviews: ['reviews'], search: ['specs'] };

function stepFor(plan, f) { const s = GS.planSteps(plan).find(x => (STAGE_FIELDS[x.key] || []).includes(f)); return s && s.n; }
function isFetching(run, i, f) {
  if (run.state !== 'running') return false;
  const fs = STAGE_FIELDS[run.stage];
  if (!fs || !fs.includes(f)) return false;
  if (run.stage === 'search') return true;
  return GS.model.products.findIndex((p, j) => fs.some(x => !run.cells[j + ':' + x])) === i;
}
function cellFor(ctx, i, f) {
  if (ctx.mode === 'skeleton') return { kind: 'skeleton' };
  if (ctx.mode === 'plan') { const pc = GS.planCell(ctx.plan, i, f); return { kind: pc.status, step: pc.step, reason: pc.reason }; }
  const run = ctx.run;
  if (ctx.mode === 'report') { const c = GS.effCell(run, i, f); return c.out ? { kind: 'out' } : c.miss ? { kind: 'missing', c } : { kind: 'value', c }; }
  const c = run.cells[i + ':' + f];
  if (c) return c.out ? { kind: 'out' } : c.miss ? { kind: 'missing', c, unseen: run.unseen.includes(c.gap) } : { kind: 'value', c, flash: c.at && Date.now() - c.at < 1100 };
  if (run.state === 'cancelling' || run.state === 'cancelled') return { kind: 'cancelled' };
  if ((f === 'change' && !run.plan.history) || (f === 'reviews' && !run.plan.reviews)) return { kind: 'out' };
  if (f === 'specs' && run.state === 'scope') return { kind: 'awaiting' };
  if (f === 'specs' && !run.plan.search) return { kind: 'expected', reason: 'snapshot_lacks' };
  if (isFetching(run, i, f)) return { kind: 'fetching' };
  return { kind: 'pending', step: stepFor(run.plan, f) };
}
function rowView(cell) {
  switch (cell.kind) {
    case 'value': return { cls: cell.flash ? 'flash' : '', v: cell.c.v, ev: cell.c.ev, size: cell.c.size };
    case 'missing': {
      const m = cell.c.reason === 'single_point' ? ['不计算变化', '仅 1 个观测点'] : ['未取得', GS.reasons[cell.c.reason] || '原因未知'];
      return { cls: 'missing' + (cell.unseen ? ' unseen' : ''), t: m[0], s: m[1], ev: cell.c.gap ? [cell.c.gap] : [], sticker: cell.unseen };
    }
    case 'out': return { cls: 'out', t: '本次未纳入' };
    case 'planned': return { cls: 'planned', t: '第 ' + cell.step + ' 步' };
    case 'expected': return { cls: 'expected', t: '预计缺口', s: cell.reason === 'budget' ? '预算不足' : '快照不含' };
    case 'fetching': return { cls: 'fetching', t: '正在取得' };
    case 'awaiting': return { cls: 'awaiting', t: '待你批准', s: '扩围后取得' };
    case 'cancelled': return { cls: 'cancelled', t: '已取消', s: '未执行' };
    case 'skeleton': return { cls: 'pending', sk: true };
    default: return { cls: 'pending', t: '待取得', s: cell.step ? '第 ' + cell.step + ' 步' : null };
  }
}
const relText = p => (p.rel === 'variant' ? '子体 · 父体 ' + p.parent : p.rel === 'parent' ? '父体' : '父子关系未知');

function FactRow({ row, p, cell, known, remap }) {
  const v = rowView(cell), sig = cell.kind + (cell.step || '') + (cell.reason || '');
  const last = React.useRef(sig), gen = React.useRef(0);
  if (last.current !== sig) { last.current = sig; gen.current += 1; }
  const small = row.f === 'change' && cell.kind === 'value' ? cell.c.note : row.parentNote ? (known && p.parent ? '父体统计' : null) : row.small;
  const vc = (v.t || v.sk ? 'v t' : 'v num' + (v.size ? ' ' + v.size : '')) + (remap && gen.current ? ' remap' : '');
  return <div className={'fr ' + (row.cls || '') + ' ' + v.cls} data-row={p.code + '-' + row.f}>
    <dt className="k">{row.k}{row.star && cell.kind === 'value' && cell.c.star ? ' *' : ''}{v.sticker && <span className="sticker">新</span>}{small && <small>{small}</small>}</dt>
    <dd key={gen.current} className={vc}>{v.sk ? <span className="sk" style={{ width: 70 }} /> : v.t ? <>{v.t}{v.s && <small>{v.s}</small>}</> : v.v}</dd>
    <dd className="e">{(v.ev || []).map(c => <Code key={c} c={c} />)}</dd>
  </div>;
}

function FactPanel({ p, ctx, hide }) {
  const known = ctx.mode === 'report' || (ctx.mode === 'run' && !!ctx.run.cells[p.idx + ':price']);
  const rating = known ? (ctx.mode === 'report' ? GS.effCell(ctx.run, p.idx, 'rating') : ctx.run.cells[p.idx + ':rating']) : null;
  const foot = !known ? null : rating && !rating.miss && rating.star ? '* 评分归属父体或子体未知' : p.parent ? '同父体子体分行比较，共享统计只汇总一次' : null;
  const cells = FP_ROWS.map(r => cellFor(ctx, p.idx, r.f));
  const tally = ctx.mode === 'skeleton' ? null : ctx.mode === 'plan'
    ? ['计划取得', cells.filter(c => c.kind === 'planned').length] : ['已取得', cells.filter(c => c.kind === 'value').length];
  return <article className={'fp' + (hide ? ' m-hide' : '')} id={'panel-' + p.code} tabIndex={-1} aria-label={'商品 ' + p.code + ' 研究成分表'}>
    <header className="cap" style={{ background: p.series.cap }}>
      <div className="l1"><span className="pc">{p.code}</span><span className="nm" title={known ? p.name : undefined}>{known ? p.name : '名称待取得'}</span>
        {tally && <span className="cnt" data-count={tally[1]}><small>{tally[0]}</small><b className="num">{tally[1]}/{FP_ROWS.length}</b></span>}</div>
      <div className="id mono">{p.asin}{known ? ' · ' + relText(p) : ''}</div>
    </header>
    <div className="r6" />
    <p className="basis">{known ? `依据：Amazon US 标价，${p.observedAt} 观测；税费与运费未知` : '依据：Amazon US；观测时间待取得'}</p>
    <div className="r3" />
    <div className="heads" aria-hidden="true"><span>项目</span><span>数值</span><span>证据</span></div>
    <dl>{FP_ROWS.map((r, k) => <FactRow key={r.f} row={r} p={p} cell={cells[k]} known={known} remap={ctx.mode === 'plan'} />)}</dl>
    <footer className="foot">{foot}<span className="mono">{known ? '取得 ' + p.retrieved : '取得时间待记录'}</span></footer>
  </article>;
}

function Panels({ ctx, only }) {
  const P = GS.model.products;
  return <div className="panels" style={{ '--cols': P.length }}>{P.map(p => <FactPanel key={p.code} p={p} ctx={ctx} hide={only != null && only !== p.idx} />)}</div>;
}

function PriceAxis({ run, mode, onPick }) {
  const [tip, setTip] = React.useState(null);
  const box = React.useRef(null), w = useWidth(box);
  const pts = GS.model.products.map((p, i) => ({ p, c: mode === 'report' ? GS.effCell(run, i, 'price') : run.cells[i + ':price'] })).filter(x => x.c && !x.c.miss);
  const vals = pts.map(x => parseFloat(String(x.c.v).replace(/[^0-9.]/g, '')));
  const lo = pts.length ? Math.floor((Math.min(...vals) - 1) / 5) * 5 : 0, hi = pts.length ? Math.ceil((Math.max(...vals) + 1) / 5) * 5 : 1;
  const pos = v => ((v - lo) / (hi - lo)) * 100, ticks = [];
  for (let v = lo; v <= hi && pts.length; v += 5) ticks.push(v);
  return <div ref={box}>
    {!pts.length ? <p className="empty"><b>还没有价格观测</b>快照取得后，这里按同一坐标对照各商品的最新标价。</p> :
      <div className="axis" role="group" aria-label="最新标价对照">
        <div className="ln" />
        {ticks.map(v => <span key={v} className="tk" style={{ left: pos(v) + '%' }}>${v}</span>)}
        {pts.map((x, k) => {
          const l = pos(vals[k]) + '%';
          return <React.Fragment key={x.p.code}>
            {w >= 520 && <span className="lab" style={{ left: l }} aria-hidden="true"><b>{x.p.code}</b><span className="num">{x.c.v}</span></span>}
            <button type="button" className="pt" style={{ left: l }} aria-label={`${x.p.code} ${x.p.name} ${x.c.v}，${x.p.observedAt} 观测，证据 ${x.c.ev.join(' ')}`}
              onMouseEnter={() => setTip(k)} onMouseLeave={() => setTip(null)} onFocus={() => setTip(k)} onBlur={() => setTip(null)} onClick={() => onPick && onPick(x.c.ev[0])}>
              <i style={{ background: x.p.series.mark }} /></button>
            {tip === k && <span className="tip" style={{ left: l }}><b className="num">{x.c.v}</b> · {x.p.code} · {GS.md(x.p.observedAt)} · {x.c.ev.join(' ')}</span>}
          </React.Fragment>;
        })}
      </div>}
    <div className="legend">{GS.model.products.map(p => <span key={p.code}><i className="dk" style={{ background: p.series.mark }} />{p.code} {mode === 'plan' ? p.asin : p.name}</span>)}</div>
  </div>;
}

function GapChips({ run, mode }) {
  const cellOf = mode === 'report' ? (i, f) => GS.effCell(run, i, f) : (i, f) => run.cells[i + ':' + f];
  if (!run.gaps.length) return <p className="empty">{run.state === 'awaiting' || run.state === 'planning' ? '确认计划后，取不到的数据会在这里逐项列出。' : '目前没有缺口。'}</p>;
  return <div className="gaps">{run.gaps.map(g => {
    const d = GS.gapDetail(g, cellOf);
    return <span key={g} className="gapchip"><Code c={g} /><span>{GS.gapDefs[g].title}{d.products.length ? ' · ' + d.products.join('、') : ''}</span>{mode !== 'report' && run.unseen.includes(g) && <span className="sticker">新</span>}</span>;
  })}</div>;
}

function Bracket() {
  const P = GS.model.products;
  const i = P.findIndex((p, k) => k < P.length - 1 && p.parent && P[k + 1].parent === p.parent);
  if (i < 0) return null;
  return <div className="bracket" style={{ '--cols': P.length }} aria-hidden="true"><div className="b" style={{ gridColumn: (i + 1) + ' / span 2' }}>{P[i].code} 与 {P[i + 1].code} 同属父体 {P[i].parent} · 共享统计只汇总一次</div></div>;
}
