/* guanshi v2 · workbench side column: steps, process log, evidence, gaps */
function PlanSteps({ plan }) {
  return <ol>{GS.planSteps(plan).map(s => <li key={s.key} className="li plan-step"><RoleTag role={s.role} /><div>
    <p className="t">{s.n}. {s.label}</p><p className="d">{s.desc}</p>
    <div className="meta"><span>{s.short ? <span style={{ color: 'var(--gap-ink)', fontWeight: 700 }}>{s.short}</span> : '计划中'}</span>
      <span className="cost">{s.cost != null ? s.cost + ' 次请求' : s.search ? '最多 ' + s.search + ' 次搜索' : '模型'}</span></div></div></li>)}</ol>;
}
function SkeletonList() {
  return <ol aria-busy="true">{[0, 1, 2, 3].map(k => <li key={k} className="li"><span className="sk" style={{ width: 40 }} /><div><span className="sk" style={{ width: '60%', marginBottom: 8 }} /><span className="sk" style={{ width: '90%' }} /></div></li>)}</ol>;
}
function ExpectedGaps({ plan }) {
  const P = GS.model.products, rows = [];
  ['change', 'reviews', 'specs'].concat(GS.snapFields).forEach(f => {
    const hit = P.filter(p => GS.planCell(plan, p.idx, f).status === 'expected');
    if (hit.length) rows.push({ f, codes: hit.map(p => p.code), reason: GS.planCell(plan, hit[0].idx, f).reason });
  });
  if (!rows.length) return <p className="empty"><b>按当前计划没有预计缺口</b>实际能否取到，以来源返回为准。</p>;
  return <ol>{rows.map(r => <li key={r.f} className="li"><span className="role" style={{ color: 'var(--gap-ink)' }}>预计</span><div>
    <p className="t">{GS.fieldLabel[r.f]} · {r.codes.join('、')}</p>
    <p className="d">{r.reason === 'budget' ? '数据预算不够覆盖这些商品，调高预算可以补上。' : '商品快照不含这一项；开启网页补充搜索可以尝试取得。'}</p></div></li>)}</ol>;
}

const LOG_STATUS = { now: '进行中', ask: '等你决定', stopped: '已停止' };
function LogList({ run }) {
  const items = [...run.log].reverse();
  return <ol>{items.map((l, k) => {
    const cls = l.status === 'now' || l.status === 'ask' ? ' now' : l.status === 'gap' && run.unseen.includes(l.gap) ? ' gapn' : '';
    const codes = (l.ev || []).concat(l.gap ? [l.gap] : []);
    return <li key={items.length - k} className={'li' + cls}><RoleTag role={l.role} /><div>
      <p className="t">{l.title}</p>{l.detail && <p className="d">{l.detail}</p>}
      <div className="meta"><span className="codes">{codes.length ? codes.map(c => <Code key={c} c={c} />) : LOG_STATUS[l.status] || ''}</span>
        <span className="mono">{l.pre ? '确认前' : GS.clock(l.t)}</span></div></div></li>;
  })}</ol>;
}

function EvidenceList({ codes, focus, prefix }) {
  const list = codes.map(c => GS.model.evidence.find(e => e.code === c)).filter(Boolean);
  if (!list.length) return <p className="empty"><b>还没有证据</b>每取得一条资料，这里会列出来源、取得时间和内部定位。</p>;
  return <ol>{list.map(e => <li key={e.code} id={(prefix || 'ev') + '-' + e.code} tabIndex={-1} className={'ev' + (focus === e.code ? ' on' : '')}>
    <div className="h1"><Code c={e.code} plain /><b>{e.about}</b><span>{e.kind}</span><span className="spacer" /><span className="mono">{e.published || e.retrieved}</span></div>
    <blockquote lang="en">{e.content}</blockquote>
    <p className="loc mono"><b>取得</b> {e.retrieved}{e.published ? <> · <b>资料日期</b> {e.published}</> : ''}</p>
    <p className="loc mono"><b>定位</b> <Locator s={e.locator} /></p>
    {!e.url && <p className="loc">合成资料，没有外部链接。</p>}
  </li>)}</ol>;
}

function GapList({ run }) {
  if (!run.gaps.length) return <p className="empty"><b>目前没有缺口</b>取不到的数据会在这里列出原因和受影响的章节。</p>;
  return <ol>{run.gaps.map(g => {
    const d = GS.gapDefs[g], x = GS.gapDetail(g, (i, f) => run.cells[i + ':' + f]), fresh = run.unseen.includes(g);
    return <li key={g} id={'gap-' + g} tabIndex={-1} className={'li' + (fresh ? ' gapn' : '')}><span><Code c={g} plain /></span><div>
      <p className="t">{d.title}{fresh && <span className="sticker">新</span>}</p>
      <p className="d">{x.text ? x.text + '。' : ''}{d.impact}</p>
      <p className="meta"><span>影响：{d.sections.map(s => GS.sectionNames[s]).join('、')}</span></p></div></li>;
  })}</ol>;
}

function SideColumn({ run, api, tab, setTab, evFocus, onReplan }) {
  const pre = isPre(run);
  const tabs = pre ? [{ id: 'steps', label: '执行步骤' }, { id: 'gaps', label: '预计缺口' }]
    : [{ id: 'log', label: '研究过程' }, { id: 'evidence', label: '证据', count: run.evidence.length }, { id: 'gaps', label: '缺口', count: run.gaps.length, badge: run.unseen.length ? '新' : null }];
  const cur = tabs.some(t => t.id === tab) ? tab : tabs[0].id;
  React.useEffect(() => {
    if (pre || cur !== 'gaps' || !run.unseen.length) return;
    const t = setTimeout(() => api.updateRun(run.id, r => ({ ...r, unseen: [] })), 2500);
    return () => clearTimeout(t);
  }, [cur, run.unseen.length, pre]);
  return <aside className="side" aria-label="研究过程与证据">
    <Tabs tabs={tabs} value={cur} onChange={setTab} label="研究过程与证据" idBase="side" />
    <div className="body" id="side-panel" role="tabpanel" aria-labelledby={'side-tab-' + cur} tabIndex={0}>
      {cur === 'steps' && (run.planVersion ? <PlanSteps plan={run.draft} /> : <SkeletonList />)}
      {cur === 'gaps' && pre && <ExpectedGaps plan={run.draft} />}
      {cur === 'log' && <LogList run={run} />}
      {cur === 'evidence' && <EvidenceList codes={run.evidence} focus={evFocus} />}
      {cur === 'gaps' && !pre && <GapList run={run} />}
    </div>
    {pre && <ConfirmBlock run={run} api={api} onReplan={onReplan} />}
  </aside>;
}
