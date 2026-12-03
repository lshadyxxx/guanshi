/* guanshi v2 · formatting helpers and the view model built from data/sample.json.
   Panel values, chart points, evidence and gap details are computed from the sample file.
   Chinese product names, claims, topic labels and translations are authored demo text. */
window.GS = window.GS || {};
(function (GS) {
  GS.storageKey = 'guanshi-p1-v2';
  GS.genDate = '2026-11-10';
  GS.sampleAsins = ['B0PJA00001', 'B0PJA00002', 'B0PJB00001'];
  GS.sampleObjective = '比较这三款宠物饮水机的价格、规格和评论痛点，找出值得进一步验证的差异化方向。';
  GS.sampleText = 'https://www.amazon.com/dp/B0PJA00001\nB0PJA00002\nB0PJB00001\n' + GS.sampleObjective;
  GS.series = [
    { mark: '#2a78d6', cap: '#1c5cab' }, { mark: '#eb6834', cap: '#a3401a' }, { mark: '#1baf7a', cap: '#0e6f52' },
    { mark: '#6250d6', cap: '#5040c0' }, { mark: '#008300', cap: '#006b00' },
  ];
  GS.cnNames = { B0PJA00001: '饮水机 A · 白色', B0PJA00002: '饮水机 A · 黑色', B0PJB00001: '饮水机 B' };
  GS.narrative = { historyUnknown: ['B0PJB00001'] };
  GS.reasons = {
    not_returned: '来源未返回', not_supported: '来源不支持', single_point: '仅 1 个观测点', unknown_outcome: '结果不明，已跳过',
    no_sample: '未返回评论', no_source: '未找到可核实来源', scope_declined: '未扩围', budget: '预算不足', out_of_scope: '本次未纳入',
  };
  GS.fieldLabel = { price: '当前价格', rating: '评分', rating_count: '评分数', review_count: '评论数', sales: '月销量估算', change: '价格变化', reviews: '评论样本', specs: '结构规格' };
  GS.sectionNames = { summary: '研究摘要', comparison: '商品对比', trends: '历史趋势', reviews: '评论洞察', opportunities: '差异化机会', evidence: '证据与限制' };

  const MINUS = '−';
  GS.clone = o => JSON.parse(JSON.stringify(o));
  GS.money = (v, cur) => (cur === 'USD' ? '$' : cur + ' ') + Number(v).toFixed(2);
  GS.int = n => Number(n).toLocaleString('en-US');
  GS.day = iso => (iso ? iso.slice(0, 10) : '未知');
  GS.md = iso => (iso ? iso.slice(5, 10) : '');
  GS.stamp = iso => (iso ? iso.slice(0, 10) + ' ' + iso.slice(11, 16) + ' UTC' : '时点未知');
  GS.pct = x => (x < 0 ? MINUS : '+') + Math.abs(x).toFixed(2) + '%';
  GS.missText = c => c.text || '未取得 · ' + (GS.reasons[c.reason] || '原因未知');

  GS.gapDefs = {
    G1: { title: '评论数未取得', fields: ['review_count'], sections: ['comparison'], impact: '无法比较评论规模；评论洞察只限已取得的样本。' },
    G2: { title: '月销量估算未取得', fields: ['sales'], sections: ['comparison', 'opportunities'], impact: '报告不做销量或市场规模判断。' },
    G3: { title: '评分 / 评分数部分缺失', fields: ['rating', 'rating_count'], sections: ['summary', 'comparison'], impact: '评分比较只限 P1 与 P3。' },
    G4: { title: '历史价格不足以比较', fields: ['change'], sections: ['trends'], impact: '只有 P1 计算价格变化。' },
    G5: { title: '评论样本只覆盖 P1', fields: ['reviews'], sections: ['reviews', 'opportunities'], impact: '评论主题只代表 P1 的 2 条样本。' },
    G6: { title: '结构规格未取得', fields: ['specs'], sections: ['comparison', 'opportunities'], impact: '易清洗、静音方向只能作为待验证假设。' },
  };

  /* Which products miss which field, grouped by reason. cellOf(i, field) returns the effective cell. */
  GS.gapDetail = (code, cellOf) => {
    const d = GS.gapDefs[code], groups = {}, prods = [];
    GS.model.products.forEach((p, i) => d.fields.forEach(f => {
      const c = cellOf(i, f);
      if (!c || !c.miss || c.gap !== code) return;
      const k = (d.fields.length > 1 ? GS.fieldLabel[f] : '') + GS.reasons[c.reason];
      (groups[k] = groups[k] || []).push(p.code);
      if (!prods.includes(p.code)) prods.push(p.code);
    }));
    return { products: prods, text: Object.entries(groups).map(([k, cs]) => cs.join('、') + ' ' + k).join('；') };
  };

  GS.buildModel = S => {
    const evCode = {};
    S.evidence.forEach((e, i) => { evCode[e.id] = 'E' + (i + 1); });
    const codes = ids => (ids || []).map(id => evCode[id]).filter(Boolean);
    const obs = (asin, metric) => S.observations.filter(o => o.product.asin === asin && o.metric === metric);
    const byTime = (a, b) => (a.observed_at || '').localeCompare(b.observed_at || '');
    const miss = (reason, gap, text) => ({ miss: true, reason, gap, text });

    const products = S.products.map((p, i) => {
      const asin = p.product.asin;
      const prices = obs(asin, 'price').sort(byTime);
      const last = prices[prices.length - 1];
      const rating = obs(asin, 'rating')[0], rcount = obs(asin, 'rating_count')[0], revcount = obs(asin, 'review_count')[0];
      const sales = S.observations.find(o => o.metric === 'sales_estimate' && (o.product.asin === asin || (p.parent_asin && o.subject.asin === p.parent_asin)));
      const sample = S.review_samples.find(s => s.requested_product.asin === asin);
      const cells = {};
      cells.price = last ? { v: GS.money(last.value, last.currency), ev: codes(last.evidence_ids), size: 'big' } : miss('not_returned');
      cells.rating = rating ? { v: rating.value, ev: codes(rating.evidence_ids), star: rating.subject.kind === 'unknown' } : miss('not_returned', 'G3');
      cells.rating_count = rcount ? { v: GS.int(rcount.value), ev: codes(rcount.evidence_ids) } : miss('not_returned', 'G3');
      cells.review_count = revcount ? { v: GS.int(revcount.value), ev: codes(revcount.evidence_ids) } : miss('not_returned', 'G1');
      cells.sales = sales && sales.value != null ? { v: GS.int(sales.value), ev: codes(sales.evidence_ids) } : miss(sales ? sales.missing_reason : 'not_supported', 'G2');
      if (GS.narrative.historyUnknown.includes(asin)) cells.change = miss('unknown_outcome', 'G4');
      else if (prices.length >= 2) {
        const f = prices[0], x = (Number(last.value) - Number(f.value)) / Number(f.value) * 100;
        cells.change = { v: GS.pct(x), raw: x, ev: codes(f.evidence_ids).concat(codes(last.evidence_ids)), note: `${prices.length} 个观测点 · ${GS.md(f.observed_at)} 至 ${GS.md(last.observed_at)}`, size: 'big2' };
      } else cells.change = miss('single_point', 'G4', '不计算变化 · 仅 1 个观测点');
      const revEv = sample ? codes([].concat(...sample.reviews.map(r => r.evidence_ids))) : [];
      cells.reviews = sample ? { v: `${sample.reviews.length} / ${sample.deduplicated_count}`, ev: revEv } : miss('no_sample', 'G5');
      cells.specs = miss('no_source', 'G6');
      const color = (p.attributes.find(a => a.name === 'color') || {}).value || null;
      return {
        code: 'P' + (i + 1), idx: i, asin, title: p.title, name: GS.cnNames[asin] || p.title, brand: p.brand,
        parent: p.parent_asin, rel: p.relationship, color, series: GS.series[i % GS.series.length], cells, prices, sample,
        observedAt: GS.day(p.observed_at), retrieved: GS.stamp(p.retrieved_at), evSnapshot: codes(p.evidence_ids),
        evHistory: codes([].concat(...prices.slice(0, -1).map(o => o.evidence_ids))), evReviews: revEv,
      };
    });

    const idxOfAsin = asin => S.products.findIndex(x => x.product.asin === asin);
    const aboutOf = e => {
      const p = S.products.findIndex(x => x.evidence_ids.includes(e.id));
      if (p >= 0) return 'P' + (p + 1) + ' 商品快照';
      const o = S.observations.find(x => x.evidence_ids.includes(e.id));
      if (o) return 'P' + (idxOfAsin(o.product.asin) + 1) + ' 历史价格';
      const s = S.review_samples.find(x => x.reviews.some(r => r.evidence_ids.includes(e.id)));
      if (s) return 'P' + (idxOfAsin(s.requested_product.asin) + 1) + ' 评论原文';
      return '资料';
    };
    const evidence = S.evidence.map((e, i) => ({
      id: e.id, code: 'E' + (i + 1), kind: e.source_kind === 'synthetic' ? '合成资料' : e.source_kind, provider: e.provider,
      about: aboutOf(e), content: e.content, retrieved: GS.day(e.retrieved_at), published: e.published_at ? GS.day(e.published_at) : null,
      locator: e.locator.kind === 'json_pointer' ? 'JSON Pointer ' + e.locator.pointer : e.locator.kind, url: e.source_url,
    }));

    const s0 = S.review_samples[0];
    const reviews = s0 ? {
      product: products[idxOfAsin(s0.requested_product.asin)], returned: s0.returned_count, dedup: s0.deduplicated_count,
      analyzed: s0.reviews.length, total: s0.total_available, truncated: s0.truncated, from: GS.day(s0.coverage_start), to: GS.day(s0.coverage_end),
      scope: s0.scope.kind === 'variant' ? '子体 ' + s0.scope.asin : '归属未知',
      filters: s0.filters.star_list.length ? '星级 ' + s0.filters.star_list.join(' / ') : '未按星级筛选', items: s0.reviews,
    } : null;
    const topicDefs = [
      { name: '泵仓清洗费力', rid: '50000000-0000-4000-8000-000000000001', tr: '泵仓空间狭窄，清洗要多花力气。' },
      { name: '低水位时泵有噪声', rid: '50000000-0000-4000-8000-000000000002', tr: '水位低时，泵的声音变得明显。' },
    ];
    const topics = reviews ? topicDefs.map(t => {
      const r = reviews.items.find(x => x.id === t.rid);
      return r && { name: t.name, matched: 1, of: reviews.analyzed, quote: r.body, tr: t.tr, stars: r.stars, date: GS.day(r.published_at), variant: r.variant_text, ev: codes(r.evidence_ids) };
    }).filter(Boolean) : [];

    const dates = S.observations.map(o => o.observed_at).concat(...S.review_samples.map(s => s.reviews.map(r => r.published_at))).filter(Boolean).sort();
    const from = new Date(Date.parse(GS.genDate + 'T00:00:00Z') - 90 * 864e5).toISOString().slice(0, 10);
    const win = { requested: `${from} 至 ${GS.genDate}（90 天）`, actual: `${GS.day(dates[0])} 至 ${GS.day(dates[dates.length - 1])}` };

    const claims = [
      { code: 'C1', kind: 'fact', sec: 'comparison', text: 'P1 当前标价 $39.90，低于 P3 的 $44.90 与 P2 的 $49.90（均为 2026-11-07 观测）。', ev: ['E1', 'E3', 'E2'], lim: '税费与运费未知，只比较标价。' },
      { code: 'C2', kind: 'fact', sec: 'trends', text: 'P1 两次观测从 $44.90 降至 $39.90，变化 −11.14%。', ev: ['E4', 'E1'], lim: '仅 2 个观测点（10-07、11-07），期间走势未知。' },
      { code: 'C3', kind: 'fact', sec: 'comparison', text: 'P1 评分 4.3，P3 评分 4.1；P2 评分未取得。', ev: ['E1', 'E3'], lim: '评分归属父体或子体未知。' },
      { code: 'C4', kind: 'inference', sec: 'comparison', text: 'P1 与 P2 同属一个父体、颜色不同，标价相差 $10.00；差价是否由颜色定价造成，现有资料无法判断。', ev: ['E1', 'E2'], lim: '只有一次同日观测。' },
      { code: 'C5', kind: 'hypothesis', sec: 'reviews', text: '泵仓结构可能让清洗费力。', ev: ['E5'], lim: '只有 1 条 3 星合成评论（1 / 2）。', check: '每款扩大到 30 条评论，统计清洗相关提及；取得结构规格后对比泵仓开口。' },
      { code: 'C6', kind: 'hypothesis', sec: 'reviews', text: '低水位时泵的噪声可能影响使用体验。', ev: ['E6'], lim: '只有 1 条 3 星合成评论（1 / 2）。', check: '扩大评论样本；实测不同水位下的噪声。' },
    ];
    const opps = [
      { code: 'O1', title: '验证易清洗的泵仓结构', claims: ['C5'], ev: ['E5'], when: '目标用户在意清洗频率和清洗难度', hyp: '更宽的泵仓开口或可拆结构能减少“清洗费力”的反馈', check: '每款扩大到 30 条评论统计清洗相关提及；取得结构规格后对比泵仓开口', lim: '只有 1 条合成评论；结构规格未取得（G6）' },
      { code: 'O2', title: '检查低水位提示与泵噪声', claims: ['C6'], ev: ['E6'], when: '用户对夜间噪声敏感，或常让水位降得很低', hyp: '低水位提示或更安静的泵能减少噪声反馈', check: '扩大评论样本；实测不同水位下的噪声并记录方法', lim: '只有 1 条合成评论；P2、P3 没有评论样本（G5）' },
    ];
    return {
      products, evidence, reviews, topics, claims, opps, win,
      counts: { products: products.length, evidence: evidence.length, observations: S.observations.length, reviews: reviews ? reviews.analyzed : 0 },
      summary: ['C1', 'C2', 'C4', 'C5'], synthetic: S.synthetic === true,
    };
  };
})(window.GS);
