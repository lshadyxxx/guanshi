/* guanshi v2 · new research composer, import preview, research list */
GS.parseInput = text => {
  const asins = [], dups = [], errors = [];
  const push = a => { a = a.toUpperCase(); if (asins.includes(a)) { if (!dups.includes(a)) dups.push(a); } else asins.push(a); };
  let rest = text.replace(/https?:\/\/[^\s，,、]+/gi, url => {
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) { errors.push('无法识别的链接：' + url.slice(0, 48)); return ' '; }
    const m = url.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Za-z0-9]{10})(?=[/?#]|$)/i);
    if (/(^|\.)amazon\./.test(host) && host.replace(/^www\.|^smile\./, '') !== 'amazon.com') errors.push('首版只支持美国站，已忽略：' + host);
    else if (!/(^|\.)amazon\.com$/.test(host)) errors.push('不是 Amazon 商品链接：' + host);
    else if (!m) errors.push('这个链接里没有找到商品编号：' + url.slice(0, 48));
    else push(m[1]);
    return ' ';
  });
  rest = rest.replace(/(?<![A-Za-z0-9])(?=[A-Z0-9]*\d)[A-Z0-9]{10}(?![A-Za-z0-9])/g, a => { push(a); return ' '; });
  const objective = rest.replace(/[ \t]*\n[ \t]*/g, '\n').replace(/\n{2,}/g, '\n').replace(/^[\s，,、。；;]+|[\s]+$/g, '');
  return { asins, dups, errors, objective };
};

GS.parseImport = (name, raw, size) => {
  const out = { name, type: /\.csv$/i.test(name) ? 'CSV' : 'JSON', errors: [], warnings: [], products: [], synthetic: false, counts: {} };
  if (size > 5 * 1024 * 1024) { out.errors.push('文件超过 5 MiB 上限。'); return out; }
  const text = raw.replace(/^﻿/, '');
  if (out.type === 'JSON') {
    let d;
    try { d = JSON.parse(text); } catch (e) { out.errors.push('JSON 无法解析：' + e.message); return out; }
    if (d.schema_version !== '0.1.0') out.errors.push('不支持的 schema_version：' + (d.schema_version || '缺失'));
    out.synthetic = d.synthetic === true;
    out.products = (d.products || []).map(p => {
      const pr = (d.observations || []).filter(o => o.product.asin === p.product.asin && o.metric === 'price' && o.value != null).sort((a, b) => (a.observed_at || '').localeCompare(b.observed_at || '')).pop();
      return { asin: p.product.asin, title: p.title, price: pr ? GS.money(pr.value, pr.currency) : null };
    });
    out.counts = { observations: (d.observations || []).length, reviews: (d.review_samples || []).reduce((n, s) => n + s.reviews.length, 0), evidence: (d.evidence || []).length };
  } else {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    const cols = l => l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0, -1).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
    const head = cols(lines[0] || '');
    const need = ['synthetic', 'marketplace', 'asin', 'title'].filter(h => !head.includes(h));
    if (need.length) { out.errors.push('CSV 缺少必填列：' + need.join('、')); return out; }
    const rows = lines.slice(1).map(cols).map(c => Object.fromEntries(head.map((h, i) => [h, c[i] || ''])));
    rows.forEach((r, i) => {
      if (r.price && isNaN(Number(r.price))) out.errors.push(`第 ${i + 2} 行 price 不是数字`);
      if (r.price && !r.currency) out.errors.push(`第 ${i + 2} 行有价格但缺少币种`);
    });
    out.synthetic = rows.length > 0 && rows.every(r => r.synthetic === 'true');
    out.products = rows.map(r => ({ asin: r.asin, title: r.title, price: r.price ? GS.money(r.price, r.currency) : null }));
    const blank = ['rating', 'rating_count', 'review_count'].filter(h => rows.some(r => !r[h]));
    if (blank.length) out.warnings.push('部分商品缺少：' + blank.join('、') + '，报告会列为缺口。');
    out.warnings.push('CSV 不含历史价格与评论正文，这两部分会列为缺口。');
    out.counts = { observations: rows.filter(r => r.price).length, reviews: 0, evidence: rows.length };
  }
  const uniq = [...new Set(out.products.map(p => p.asin))];
  if (uniq.length < 3 || uniq.length > 5) out.errors.push(`去重后需要 3～5 个商品，当前 ${uniq.length} 个。`);
  return out;
};

function Stub({ code, asin, series, title, price, ghost, dup, onRemove }) {
  return <div className={'stub' + (ghost ? ' ghost' : '') + (dup ? ' dup' : '')} aria-hidden={ghost || undefined}>
    <div className="cap" style={ghost ? null : { background: series.cap }}><b>{code}</b><span className="mono">{asin || '待粘贴'}</span>
      {onRemove && <button type="button" className="x" onClick={onRemove} aria-label={'移除 ' + asin}><Icon name="x" /></button>}</div>
    <div className="nm">{ghost ? '商品链接或 ASIN' : title || '名称待取得'}</div>
    <div className="ln"><span>当前价格</span>{price ? <span className="num">{price}</span> : <span>{ghost ? '—' : '待取得'}</span>}</div>
    <div className="ln"><span>评分</span><span>{ghost ? '—' : '待取得'}</span></div>
    <div className="ln"><span>评论样本</span><span>{ghost ? '—' : '待取得'}</span></div>
  </div>;
}

function ImportPreview({ imp, onClear }) {
  return <section className="import" aria-label="导入预览">
    <div className="hd"><b>{imp.name}</b><span className="chip neutral">{imp.type}</span>{imp.synthetic && <span className="demo-badge">合成资料</span>}
      <span className="spacer" /><button type="button" className="btn sm quiet" onClick={onClear}>移除文件</button></div>
    {!imp.errors.length && <dl><div><dt>商品</dt><dd>{imp.products.length}</dd></div><div><dt>指标观测</dt><dd>{imp.counts.observations}</dd></div>
      <div><dt>评论</dt><dd>{imp.counts.reviews}</dd></div><div><dt>证据</dt><dd>{imp.counts.evidence}</dd></div></dl>}
    <ul>{imp.errors.map(e => <li key={e} style={{ color: 'var(--err)', fontWeight: 700 }}>{e}</li>)}{imp.warnings.map(w => <li key={w}>{w}</li>)}</ul>
  </section>;
}

function CreatePage({ api }) {
  const [text, setText] = React.useState(''), [win, setWin] = React.useState(90), [tier, setTier] = React.useState('standard');
  const [imp, setImp] = React.useState(null), [touched, setTouched] = React.useState(false), [nonSample, setNonSample] = React.useState(false);
  const ta = React.useRef(null), file = React.useRef(null), issuesRef = React.useRef(null);
  React.useLayoutEffect(() => {
    const fit = () => { const el = ta.current; if (!el) return; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };
    fit(); addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, [text]);
  const parsed = GS.parseInput(text);
  const asins = imp && !imp.errors.length ? [...new Set(imp.products.map(p => p.asin))] : parsed.asins;
  const issues = [];
  parsed.errors.forEach(e => issues.push(['e', e]));
  if (parsed.dups.length) issues.push(['w', '重复的商品已合并：' + parsed.dups.join('、')]);
  if (asins.length && asins.length < 3) issues.push(['e', `还需要 ${3 - asins.length} 个商品，首版比较 3～5 个。`]);
  if (asins.length > 5) issues.push(['e', `最多 5 个商品，请删去 ${asins.length - 5} 个。`]);
  if (asins.length && !parsed.objective) issues.push(['e', '还缺一句研究目标，例如“比较价格和评论痛点”。']);
  if (parsed.objective.length > 2000) issues.push(['e', '研究目标最长 2000 字。']);
  const ok = asins.length >= 3 && asins.length <= 5 && parsed.objective && parsed.objective.length <= 2000 && !parsed.errors.length && !(imp && imp.errors.length);
  const start = () => api.createRun({ mode: imp ? 'import' : 'demo', inputAsins: asins, objective: parsed.objective || GS.sampleObjective, budget: GS.tiers[tier], window: win });
  const submit = () => {
    setTouched(true);
    if (!ok) { if (issuesRef.current) issuesRef.current.focus(); return; }
    if (!imp && asins.some(a => !GS.sampleAsins.includes(a))) { setNonSample(true); return; }
    start();
  };
  const sample = () => { setText(GS.sampleText); setNonSample(false); setTouched(false); if (ta.current) ta.current.focus(); };
  const read = (name, raw, size) => { setImp(GS.parseImport(name, raw, size)); setNonSample(false); if (!parsed.objective) setText(GS.sampleObjective); };
  const pick = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => read(f.name, t, f.size)); e.target.value = ''; };
  const fetchSample = n => fetch('data/' + n).then(r => r.text()).then(t => read(n === 'sample.json' ? 'synthetic-comparison.json' : n, t, t.length));
  const remove = a => setText(t => t.replace(new RegExp('https?:\\/\\/\\S*' + a + '\\S*', 'i'), '').replace(new RegExp('\\b' + a + '\\b', 'i'), '').replace(/\n{2,}/g, '\n').trim());
  const stubs = asins.map((a, i) => {
    const ip = imp && imp.products.find(p => p.asin === a);
    return { code: 'P' + (i + 1), asin: a, series: GS.series[i % 5], title: ip && ip.title, price: ip && ip.price };
  });
  while (stubs.length < 3) stubs.push({ code: 'P' + (stubs.length + 1), ghost: true });
  return <div className="create">
    <div className="head"><div><h1>要比较哪几款商品？</h1><p className="lede">粘贴 3～5 个 Amazon 美国站商品链接或 ASIN，再写一句想弄清的问题。先给你看研究计划，确认后才取数。</p></div><span className="demo-badge">合成演示</span></div>
    <div className="composer">
      <label className="sr" htmlFor="composer-in">商品链接或 ASIN，以及研究目标</label>
      <textarea id="composer-in" ref={ta} value={text} onChange={e => { setText(e.target.value); setNonSample(false); }} aria-describedby="composer-issues"
        placeholder={'https://www.amazon.com/dp/B0…\nB0…\n比较这几款的价格、规格和评论痛点，找出值得验证的差异化方向。'} />
      <div className="stubs" role="list" aria-label="识别到的商品">{stubs.map(s => <div role="listitem" key={s.code}><Stub {...s} dup={parsed.dups.includes(s.asin)} onRemove={!s.ghost && !imp ? () => remove(s.asin) : null} /></div>)}</div>
      <div className="issues" id="composer-issues" ref={issuesRef} tabIndex={-1} role="status">
        {(touched || asins.length > 0 || parsed.errors.length > 0) && issues.map(([k, m]) => <span key={m} className={k}>{m}</span>)}
        {asins.length > 0 && !issues.length && <span className="muted">已识别 {asins.length} 个商品{parsed.objective ? '，研究目标已填写' : ''}。</span>}
      </div>
      <div className="bar">
        <span className="fixed-pill">Amazon US</span>
        <label className="ctl">观察窗口<select value={win} onChange={e => setWin(+e.target.value)}>{[30, 90, 180, 365].map(d => <option key={d} value={d}>近 {d} 天</option>)}</select></label>
        <span className="ctl" id="tier-l">数据预算<span className="seg" role="group" aria-labelledby="tier-l">{[['lean', '精简'], ['standard', '标准'], ['full', '充分']].map(([k, l]) => <button key={k} type="button" aria-pressed={tier === k} onClick={() => setTier(k)}>{l} {GS.tiers[k]}</button>)}</span></span>
        <button type="button" className="btn sm" onClick={() => file.current.click()}><Icon name="upload" />导入资料</button>
        <input ref={file} type="file" accept=".json,.csv,application/json,text/csv" hidden onChange={pick} />
        <div className="submit"><button type="button" className="btn primary lg" onClick={submit} aria-disabled={!ok}>生成研究计划<Icon name="arrow" /></button><small>使用 1 次规划调用 · 确认前不取数</small></div>
      </div>
    </div>
    {!text && !imp && <div className="notice"><Icon name="info" /><span>第一次使用？<button type="button" className="linkish" onClick={sample}>填入合成样例</button>：三款宠物饮水机，演示完整流程。也可以导入 <button type="button" className="linkish" onClick={() => fetchSample('sample.json')}>样例 JSON</button> 或 <button type="button" className="linkish" onClick={() => fetchSample('products.csv')}>样例 CSV</button>。</span></div>}
    {imp && <ImportPreview imp={imp} onClear={() => setImp(null)} />}
    {imp && !imp.errors.length && <div className="notice warn"><Icon name="info" /><span>原型只做基础预览；完整 Schema 与关系校验在应用阶段实现。生成计划后演示使用内置合成样例。</span></div>}
    {nonSample && <div className="notice warn" role="alert"><Icon name="info" /><span>联网研究需要管理员在后台配置卖家精灵，当前未启用。你可以导入资料，或<button type="button" className="linkish" onClick={start}>改用合成样例继续</button>。</span></div>}
    <div className="sources" aria-label="可用来源"><span className="s"><i className="dot on" />研究模型 · 演示就绪</span><span className="s"><i className="dot on" />内置合成资料</span><span className="s"><i className="dot off" />卖家精灵 · 未配置</span><span className="s"><i className="dot off" />网页搜索 · 可在计划中开启</span></div>
    <section className="recent" aria-labelledby="recent-h"><div className="hd"><h2 id="recent-h">最近研究</h2><a href="#/research" className="linkish">全部研究</a></div><RunList store={api.store} limit={4} /></section>
  </div>;
}

const runHref = r => (r.state === 'done' ? '#/reports/' + r.id : '#/runs/' + r.id);
function RunList({ store, limit, filter }) {
  let runs = Object.values(store.runs).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (filter === 'active') runs = runs.filter(r => !['done', 'cancelled'].includes(r.state));
  if (filter === 'done') runs = runs.filter(r => ['done', 'cancelled'].includes(r.state));
  if (limit) runs = runs.slice(0, limit);
  const showDemo = filter !== 'active';
  return <div className="rlist">
    {runs.map(r => <a key={r.id} className="ritem" href={runHref(r)}>
      <span><span className="t">{r.title}</span><span className="m"> · {r.mode === 'import' ? '导入资料' : '合成演示'} · 计划 v{r.planVersion || 1}</span></span>
      <span className="codes">{GS.model.products.map(p => <span key={p.code} style={{ background: p.series.cap }}>{p.code}</span>)}</span>
      <StateChip run={r} /><span className="m when">{r.createdAt.slice(0, 10)}</span>
    </a>)}
    {showDemo && <a className="ritem" href="#/reports/demo"><span><span className="t">宠物饮水机竞品研究</span><span className="m"> · 固定样例报告</span></span>
      <span className="codes">{GS.model.products.map(p => <span key={p.code} style={{ background: p.series.cap }}>{p.code}</span>)}</span>
      <span className="chip ok">已完成 · 部分覆盖</span><span className="m when">{GS.genDate}</span></a>}
    {!runs.length && !showDemo && <p className="rempty">没有进行中的研究。</p>}
  </div>;
}

function ResearchPage({ api }) {
  const [f, setF] = React.useState('all');
  return <div className="create">
    <div className="head"><div><h1>我的研究</h1><p className="lede">进行中的研究回到工作台，已完成的打开报告。</p></div><a className="btn primary" href="#/"><Icon name="plus" />新研究</a></div>
    <div className="filters" role="group" aria-label="筛选">{[['all', '全部'], ['active', '进行中'], ['done', '已结束']].map(([k, l]) => <button key={k} type="button" className="btn sm" aria-pressed={f === k} style={f === k ? { background: 'var(--ink)', color: '#fff' } : null} onClick={() => setF(k)}>{l}</button>)}</div>
    <RunList store={api.store} filter={f} />
  </div>;
}
