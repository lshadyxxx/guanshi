/* guanshi v2 · the six report sections */
const ST_LABEL = { available: ['完整', 'ok'], partial: ['部分', 'gap'], unavailable: ['缺失', 'neutral'] };
function StatusChip({ st }) { const s = ST_LABEL[st] || ST_LABEL.partial; return <span className={'chip ' + s[1]}>{s[0]}</span>; }
const claimsOf = sec => GS.model.claims.filter(c => c.sec === sec);
function ClaimRow({ c, anchor }) {
  return <div className="claim" id={anchor ? 'claim-' + c.code : undefined} tabIndex={anchor ? -1 : undefined}>
    <span><Kind k={c.kind} /></span>
    <div><p className="tx">{c.text}</p>{c.lim && <p className="lim">限制：{c.lim}</p>}{c.check && <p className="lim">验证方式：{c.check}</p>}</div>
    <div className="refs">{c.ev.map(e => <Code key={e} c={e} />)}<Code c={c.code} plain={anchor} /></div>
  </div>;
}
function Section({ id, title, st, desc, children }) {
  return <section className="rsec" id={'sec-' + id} data-sec={id} aria-labelledby={'h-' + id} tabIndex={-1}>
    <h2 id={'h-' + id}>{title}<StatusChip st={st} /></h2>{desc && <p className="desc">{desc}</p>}{children}</section>;
}
function ViewSeg({ value, set, opts }) {
  return <span className="seg" role="group" aria-label="显示方式">{opts.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => set(k)}>{l}</button>)}</span>;
}

function SecSummary({ run, st }) {
  const M = GS.model, P = M.products;
  const has = f => P.filter((p, i) => { const c = GS.effCell(run, i, f); return !c.miss && !c.out; }).map(p => p.code);
  const snap = has('price'), hist = has('change'), rev = has('reviews');
  return <Section id="summary" title="研究摘要" st={st}>
    <div className="objects">{P.map(p => <span key={p.code} className="pchip"><b style={{ background: p.series.cap }}>{p.code}</b>{p.name}<span className="mono muted">{p.asin}</span></span>)}</div>
    <p className="objective"><b>研究目标</b>　{run.plan.objective}</p>
    <div className="claims">{M.summary.map(code => M.claims.find(c => c.code === code)).map(c => <ClaimRow key={c.code} c={c} />)}</div>
    <div className="coverage"><b>本次覆盖：部分。</b>快照 {snap.length} / {P.length} 个商品；可比较的历史价格 {hist.length} / {P.length}{hist.length ? '（' + hist.join('、') + '）' : ''}；评论样本 {rev.length} / {P.length}{rev.length ? '（' + rev.join('、') + '，' + M.reviews.analyzed + ' 条）' : ''}。
      <GapChips run={run} mode="report" /></div>
  </Section>;
}

function CompareTable({ run }) {
  const P = GS.model.products, rows = FP_ROWS;
  return <div className="ctable-wrap" tabIndex={0} role="region" aria-label="商品对比表"><table className="ctable">
    <thead><tr><th scope="col">项目</th>{P.map(p => <th key={p.code} scope="col"><span className="ph"><span className="swatch" style={{ background: p.series.mark }} />{p.code} {p.name}</span></th>)}</tr></thead>
    <tbody>{rows.map(r => <tr key={r.f}><th scope="row">{r.k}</th>{P.map((p, i) => {
      const c = GS.effCell(run, i, r.f);
      if (c.out) return <td key={p.code} className="miss">本次未纳入</td>;
      if (c.miss) return <td key={p.code} className="miss">{GS.missText(c)} {c.gap && <Code c={c.gap} />}</td>;
      return <td key={p.code} className="n">{c.v} {c.ev.map(e => <Code key={e} c={e} />)}</td>;
    })}</tr>)}</tbody></table></div>;
}
function SecComparison({ run, st }) {
  const [view, setView] = React.useState('panels');
  return <Section id="comparison" title="商品对比" st={st} desc="每个有值的单元格都能点开证据；取不到的写明原因。同父体的子体分行比较，共享统计只汇总一次。">
    <div className="tools"><span className="muted" style={{ fontSize: 12 }}>快照观测 {GS.model.products[0].observedAt} · 标价不含税费与运费</span><ViewSeg value={view} set={setView} opts={[['panels', '成分表'], ['table', '对比表']]} /></div>
    {view === 'panels' ? <div className="panels-wrap" style={{ marginTop: 12 }}><Bracket /><Panels ctx={{ mode: 'report', run }} /></div> : <CompareTable run={run} />}
    <div className="claims" style={{ marginTop: 16 }}>{claimsOf('comparison').map(c => <ClaimRow key={c.code} c={c} anchor />)}</div>
  </Section>;
}

const POINT_NOTE = { single_point: '只有这一个观测点', unknown_outcome: '历史请求结果不明，已跳过', budget: '预算不足，未取历史' };
function TrendChart({ run }) {
  const on = React.useContext(GS.CodeCtx), box = React.useRef(null), w = useWidth(box);
  const [view, setView] = React.useState('chart'), [tip, setTip] = React.useState(null);
  const evOf = ids => ids.map(id => (GS.model.evidence.find(e => e.id === id) || {}).code).filter(Boolean);
  const series = GS.model.products.map((p, i) => {
    const c = GS.effCell(run, i, 'change'), src = run.plan.history && !c.out ? p.prices : p.prices.slice(-1);
    return { p, c, pts: src.map(o => ({ t: Date.parse(o.observed_at), v: Number(o.value), date: GS.day(o.observed_at), ev: evOf(o.evidence_ids) })) };
  });
  const all = [].concat(...series.map(s => s.pts)), H = 260, wide = w >= 560;
  const m = { t: 18, r: wide ? 120 : 18, b: 30, l: 46 }, iw = Math.max(10, w - m.l - m.r), ih = H - m.t - m.b;
  const t0 = Math.min(...all.map(q => q.t)) - 6 * 864e5, t1 = Math.max(...all.map(q => q.t)) + 6 * 864e5;
  const v0 = Math.floor((Math.min(...all.map(q => q.v)) - 2) / 5) * 5, v1 = Math.ceil((Math.max(...all.map(q => q.v)) + 2) / 5) * 5;
  const x = t => m.l + (t - t0) / (t1 - t0) * iw, y = v => m.t + (1 - (v - v0) / (v1 - v0)) * ih;
  const yt = []; for (let v = v0; v <= v1; v += 5) yt.push(v);
  const xt = [...new Set(all.map(q => q.date))].sort();
  const summary = series.map(s => s.p.code + ' ' + s.pts.map(q => '$' + q.v.toFixed(2) + '（' + q.date + '）').join('、')).join('；');
  const show = (s, q, k) => setTip({ id: s.p.code + k, s, q });
  return <div>
    <div className="tools"><div className="legend">{series.map(s => <span key={s.p.code}>{s.pts.length > 1 ? <i className="lk" style={{ borderColor: s.p.series.mark }} /> : <i className="dk" style={{ background: s.p.series.mark }} />}{s.p.code} {s.p.name} · {s.pts.length} 个观测点</span>)}</div>
      <ViewSeg value={view} set={setView} opts={[['chart', '图表'], ['table', '观测表']]} /></div>
    {view === 'chart' ? <div className="chart" ref={box}>
      {w > 0 && <svg width={w} height={H} role="img" aria-label={'价格观测点：' + summary}>
        <g className="grid">{yt.map(v => <line key={v} x1={m.l} x2={m.l + iw} y1={y(v)} y2={y(v)} />)}</g>
        {yt.map(v => <text key={v} x={m.l - 8} y={y(v) + 4} textAnchor="end">${v}</text>)}
        {xt.map(d => <text key={d} x={x(Date.parse(d + 'T00:00:00Z'))} y={H - 8} textAnchor="middle">{d.slice(5)}</text>)}
        <line className="base" x1={m.l} x2={m.l + iw} y1={m.t + ih} y2={m.t + ih} />
        {series.filter(s => s.pts.length > 1).map(s => <path key={s.p.code} d={s.pts.map((q, k) => (k ? 'L' : 'M') + x(q.t) + ' ' + y(q.v)).join(' ')} fill="none" stroke={s.p.series.mark} strokeWidth="2" strokeDasharray="6 5" strokeLinecap="round" />)}
        {series.map(s => s.pts.map((q, k) => <g key={s.p.code + k}>
          <circle cx={x(q.t)} cy={y(q.v)} r="5" fill={s.p.series.mark} stroke="#fff" strokeWidth="2" className={'ring' + (tip && tip.id === s.p.code + k ? ' on' : '')} />
          <circle cx={x(q.t)} cy={y(q.v)} r="14" className="hit" tabIndex={0} role="button" aria-label={`${s.p.code} ${q.date} $${q.v.toFixed(2)}，证据 ${q.ev.join(' ')}`}
            onMouseEnter={() => show(s, q, k)} onMouseLeave={() => setTip(null)} onFocus={() => show(s, q, k)} onBlur={() => setTip(null)}
            onClick={() => on && q.ev[0] && on(q.ev[0])} onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && on && q.ev[0]) { e.preventDefault(); on(q.ev[0]); } }} /></g>))}
        {wide && series.map(s => { const q = s.pts[s.pts.length - 1]; return <g key={s.p.code + 'l'} aria-hidden="true">
          <text className="lbl" x={x(q.t) + 14} y={y(q.v) + 4}>{s.p.code} ${q.v.toFixed(2)}</text>
          {!s.c.miss && !s.c.out && <text className="sub" x={x(q.t) + 14} y={y(q.v) + 19}>首末 {s.c.v}</text>}</g>; })}
      </svg>}
      {tip && <div className="ctip" style={{ left: x(tip.q.t), top: y(tip.q.v) }}><b>${tip.q.v.toFixed(2)}</b><i className="k" style={{ borderColor: tip.s.p.series.mark }} />{tip.s.p.code} · {tip.q.date} · {tip.q.ev.join(' ')}</div>}
    </div> : <div className="ctable-wrap" tabIndex={0} role="region" aria-label="价格观测表"><table className="ctable">
      <thead><tr><th scope="col">商品</th><th scope="col">观测日期</th><th scope="col">标价</th><th scope="col">证据</th><th scope="col">说明</th></tr></thead>
      <tbody>{series.map(s => s.pts.map((q, k) => <tr key={s.p.code + k}><td><span className="ph"><span className="swatch" style={{ background: s.p.series.mark }} />{s.p.code} {s.p.name}</span></td>
        <td className="mono">{q.date}</td><td className="n">${q.v.toFixed(2)}</td><td>{q.ev.map(e => <Code key={e} c={e} />)}</td>
        <td>{s.pts.length === 1 ? (s.c.out ? '本次未纳入历史' : POINT_NOTE[s.c.reason] || '') : k === s.pts.length - 1 ? '末次观测 · 首末变化 ' + s.c.v : '首次观测'}</td></tr>))}</tbody></table></div>}
  </div>;
}
function SecTrends({ run, st }) {
  if (!run.plan.history) return <Section id="trends" title="历史趋势" st="unavailable" desc="本次计划未纳入历史趋势，相关结论未生成。" />;
  return <Section id="trends" title="历史趋势" st={st} desc="只用实际观测点。同口径至少两个时点才计算变化；单点只列值和时点。">
    <TrendChart run={run} />
    <p className="note">虚线只连接两个实际观测点，不代表期间的真实走势；统计只用原始观测。</p>
    <div className="claims">{claimsOf('trends').map(c => <ClaimRow key={c.code} c={c} anchor />)}</div>
  </Section>;
}

function SecReviews({ run, st }) {
  const R = GS.model.reviews, T = GS.model.topics;
  if (!run.plan.reviews || !R) return <Section id="reviews" title="评论洞察" st="unavailable" desc="本次计划未纳入评论，相关结论未生成。" />;
  return <Section id="reviews" title="评论洞察" st={st} desc="样本内统计。主题可以重叠，不要求合计 100%。">
    <dl className="funnel"><div><dt>取得</dt><dd>{R.returned}<small>条</small></dd></div><div><dt>去重</dt><dd>{R.dedup}<small>条</small></dd></div>
      <div><dt>实际分析</dt><dd>{R.analyzed}<small>条</small></dd></div><div><dt>来源总量</dt><dd>{R.total == null ? <small style={{ marginLeft: 0 }}>来源未提供</small> : R.total}</dd></div></dl>
    <p className="scope-line">{R.product.code} {R.product.name} · {R.scope} · {R.filters} · 评论日期 {R.from} 至 {R.to}{R.truncated ? ' · 样本已截断' : ''}</p>
    {T.map(t => <div key={t.name} className="topic"><div><p className="tn">{t.name}</p><p className="cnt">{t.matched} / {t.of}<small>条分析样本</small></p><div className="bar" aria-hidden="true"><i style={{ width: t.matched / t.of * 100 + '%' }} /></div></div>
      <div><blockquote lang="en">“{t.quote}”</blockquote><p className="tr"><span className="chip neutral">译述</span>{t.tr}</p>
        <p className="src">{t.stars} 星 · {t.date} · 规格 {t.variant}<Code c={t.ev[0]} /></p></div></div>)}
    <p className="note">只有 {R.product.code} 的 {R.analyzed} 条合成评论，主题占比只描述这个样本。{run.gaps.includes('G5') && <>其他商品没有评论样本 <Code c="G5" />。</>}</p>
    <div className="claims">{claimsOf('reviews').map(c => <ClaimRow key={c.code} c={c} anchor />)}</div>
  </Section>;
}

function SecOpps({ run, st }) {
  if (!run.plan.reviews) return <Section id="opportunities" title="差异化机会" st="unavailable" desc="本次没有评论样本，缺少提出方向的依据。" />;
  return <Section id="opportunities" title="差异化机会" st={st} desc="按证据支持强弱与可验证性排列，不按市场规模。以下都是待验证的方向，不是结论。">
    {GS.model.opps.map(o => <article key={o.code} className="opp" id={'opp-' + o.code} tabIndex={-1} aria-labelledby={'oh-' + o.code}>
      <div className="oh"><span className="kind hypothesis">待验证</span><h3 id={'oh-' + o.code}>{o.title}</h3><span className="spacer" />{o.claims.map(c => <Code key={c} c={c} />)}</div>
      <dl>{[['依据', <span key="e">{o.ev.map(e => <Code key={e} c={e} />)} 评论样本中的单条反馈</span>], ['适用条件', o.when], ['待验证假设', o.hyp], ['验证方式', o.check], ['当前限制', o.lim]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </article>)}
  </Section>;
}

function SecEvidence({ run, st }) {
  const M = GS.model, cellOf = (i, f) => GS.effCell(run, i, f);
  return <Section id="evidence" title="证据与限制" st={st} desc="外部链接与内部来源回看分开提供；外站内容变化不会改写已发布的报告。">
    <h3>来源清单</h3>
    <div className="ctable-wrap" tabIndex={0} role="region" aria-label="来源清单"><table className="ctable">
      <thead><tr><th scope="col">编号</th><th scope="col">来源与对象</th><th scope="col">资料时点 / 取得时间</th><th scope="col">类型</th><th scope="col">内部定位</th></tr></thead>
      <tbody>{M.evidence.filter(e => run.evidence.includes(e.code)).map(e => <tr key={e.code}><td><Code c={e.code} /></td><td>{e.provider} · {e.about}</td><td className="mono">{e.published || '—'} / {e.retrieved}</td><td>{e.kind}</td><td className="mono"><Locator s={e.locator} /></td></tr>)}</tbody></table></div>
    <h3>覆盖缺口</h3>
    <div className="ctable-wrap" tabIndex={0} role="region" aria-label="覆盖缺口"><table className="ctable">
      <thead><tr><th scope="col">编号</th><th scope="col">缺什么</th><th scope="col">影响</th><th scope="col">章节</th></tr></thead>
      <tbody>{run.gaps.map(g => { const d = GS.gapDefs[g], x = GS.gapDetail(g, cellOf); return <tr key={g} id={'gaprow-' + g} tabIndex={-1}><td><Code c={g} plain /></td><td><b>{d.title}</b><br />{x.text}</td><td>{d.impact}</td><td>{d.sections.map(s => GS.sectionNames[s]).join('、')}</td></tr>; })}</tbody></table></div>
    <h3>用量快照</h3>
    <UsageLedger run={run} snap />
    <p className="note">usage_as_of {run.publishedAt ? GS.stamp(run.publishedAt) : '—'}，为发布时快照；迟到结算只更新执行详情里的当前台账，不改写本报告。</p>
    <p className="note">配置版本：模型 demo-model@1 · 数据源 synthetic_fixture · 报告模板 0.1.1（均为演示）</p>
  </Section>;
}
