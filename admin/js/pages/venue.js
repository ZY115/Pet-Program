/**
 * 场所运营分析（报价表 #44）：到访热度排行、预订量 TOP 榜、评分分布、预订时段分布、转化漏斗。
 * 一行筛选（时间范围 + 场所分类）作用于下方全部指标与图表。
 */
(function () {
  const { data, fmt, el, theme, tableView, mountChart, DAY } = AdminApp
  const { barOption, card } = AdminApp.charts
  const RANGES = [30, 90, 180]
  let range = 90
  let category = 'all'

  const placeById = {}
  data.places.forEach((p) => {
    placeById[p._id] = p
  })

  function inScope(placeId) {
    const p = placeById[placeId]
    return p && (category === 'all' || p.category === category)
  }

  function slotBucket(slot) {
    const m = /(\d{1,2}):\d{2}/.exec(slot || '')
    if (!m) return '全天 / 其他'
    const h = Number(m[1])
    if (h < 12) return '上午'
    if (h < 17) return '下午'
    return '晚间'
  }

  function topN(counter, n) {
    return Object.entries(counter)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([id, v]) => [placeById[id] ? placeById[id].name : id, v])
  }

  function render(root) {
    const t = theme()
    const end = data.statsDaily[data.statsDaily.length - 1].date + DAY
    const start = end - range * DAY
    root.textContent = ''

    // ---- 筛选行 ----
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': '时间范围' },
      RANGES.map((d) => el('button', { class: d === range ? 'on' : '', 'aria-pressed': String(d === range), text: `近 ${d} 天`, onclick: () => { range = d; AdminApp.rerender() } })))
    const select = el('select', { class: 'select', 'aria-label': '场所分类', onchange: (e) => { category = e.target.value; AdminApp.rerender() } },
      [el('option', { value: 'all', text: '全部分类' })].concat(data.meta.categories.map((c) => el('option', { value: c.key, text: c.name }))))
    select.value = category
    root.appendChild(el('div', { class: 'filters' }, [el('span', { class: 'label', text: '时间范围' }), seg, el('span', { class: 'label', text: '分类' }), select, el('span', { class: 'note', text: '模拟数据' })]))

    // ---- 数据切片 ----
    const places = data.places.filter((p) => p.status === 'online' && (category === 'all' || p.category === category))
    const checkins = data.checkins.filter((c) => c.createdAt >= start && c.createdAt < end && inScope(c.placeId))
    const bookings = data.orders.filter((o) => o.type === 'booking' && o.createdAt >= start && o.createdAt < end && inScope(o.placeId) && o.status !== 'cancelled')
    const rated = places.filter((p) => p.ratingCount > 0)
    const avgRating = rated.length ? rated.reduce((s, p) => s + p.rating, 0) / rated.length : 0
    const funnel = data.aggregates.funnel
    const conv = funnel[funnel.length - 2].value / funnel[0].value

    root.appendChild(el('div', { class: 'tiles tiles--5' }, [
      ['在线场所', fmt.int(places.length)],
      ['平均评分', avgRating ? avgRating.toFixed(2) : '—'],
      ['到访打卡', fmt.int(checkins.length)],
      ['有效预订', fmt.int(bookings.length)],
      ['预订支付转化率（全站）', `${(conv * 100).toFixed(1)}%`]
    ].map(([label, value]) => el('div', { class: 'tile' }, [el('div', { class: 'tile-label', text: label }), el('div', { class: 'tile-value', text: value })]))))

    const grid = el('div', { class: 'grid' })
    root.appendChild(grid)

    // 到访热度
    const visit = {}
    checkins.forEach((c) => {
      visit[c.placeId] = (visit[c.placeId] || 0) + 1
    })
    const visitTop = topN(visit, 10)
    const c1 = card('到访热度 TOP 10', '所选范围内的打卡次数', 'tall')
    grid.appendChild(c1.node)
    if (visitTop.length) {
      mountChart(c1.chartNode, barOption(t, visitTop.map((x) => x[0]), visitTop.map((x) => x[1]), (v) => `${v} 次`, true))
      c1.node.appendChild(tableView(['场所', '打卡次数'], visitTop))
    } else c1.chartNode.textContent = '该范围内暂无打卡'

    // 预订量
    const book = {}
    bookings.forEach((o) => {
      book[o.placeId] = (book[o.placeId] || 0) + o.quantity
    })
    const bookTop = topN(book, 10)
    const c2 = card('预订量 TOP 10', '所选范围内的有效预订份数（不含已取消）', 'tall')
    grid.appendChild(c2.node)
    if (bookTop.length) {
      mountChart(c2.chartNode, barOption(t, bookTop.map((x) => x[0]), bookTop.map((x) => x[1]), (v) => `${v} 份`, true))
      c2.node.appendChild(tableView(['场所', '预订份数'], bookTop))
    } else c2.chartNode.textContent = '该分类在此范围内暂无预订'

    // 评分分布（有序分箱）
    const bins = [['< 4.0', 0, 4.0], ['4.0–4.2', 4.0, 4.2], ['4.2–4.4', 4.2, 4.4], ['4.4–4.6', 4.4, 4.6], ['4.6–4.8', 4.6, 4.8], ['≥ 4.8', 4.8, 5.01]]
    const binCounts = bins.map(([label, lo, hi]) => [label, rated.filter((p) => p.rating >= lo && p.rating < hi).length])
    const c3 = card('评分分布', `有评分的在线场所 ${rated.length} 个（存量，不随时间范围变化）`)
    grid.appendChild(c3.node)
    mountChart(c3.chartNode, barOption(t, binCounts.map((b) => b[0]), binCounts.map((b) => b[1]), (v) => `${v} 个`, false))
    c3.node.appendChild(tableView(['评分区间', '场所数'], binCounts))

    // 预订时段分布
    const order = ['上午', '下午', '晚间', '全天 / 其他']
    const slots = {}
    bookings.forEach((o) => {
      const b = slotBucket(o.slot)
      slots[b] = (slots[b] || 0) + o.quantity
    })
    const slotRows = order.map((k) => [k, slots[k] || 0])
    const c4 = card('预订时段分布', '按预订时段统计份数，用于排班与限流')
    grid.appendChild(c4.node)
    mountChart(c4.chartNode, barOption(t, slotRows.map((r) => r[0]), slotRows.map((r) => r[1]), (v) => `${v} 份`, false))
    c4.node.appendChild(tableView(['时段', '预订份数'], slotRows))

    // 转化漏斗（有序阶段，单色，标签给出相对上一步的转化率）
    const c5 = card('预订转化漏斗', '近 30 天模拟聚合口径：浏览详情 → 点击预订 → 提交订单 → 完成支付 → 到店核销')
    grid.appendChild(c5.node)
    const rate = (i) => (i === 0 ? '' : `（${((funnel[i].value / funnel[i - 1].value) * 100).toFixed(0)}%）`)
    const funnelOpt = barOption(t, funnel.map((f) => f.stage), funnel.map((f) => f.value), (v) => fmt.int(v), true)
    funnelOpt.series[0].label.formatter = (p) => `${fmt.int(p.value)}${rate(p.dataIndex)}`
    funnelOpt.grid.right = 96
    mountChart(c5.chartNode, funnelOpt)
    c5.node.appendChild(tableView(['阶段', '人数', '较上一步'], funnel.map((f, i) => [f.stage, fmt.int(f.value), i ? `${((f.value / funnel[i - 1].value) * 100).toFixed(1)}%` : '—'])))

    // 分类构成（在线场所数）
    const byCat = data.meta.categories.map((c) => [c.name, data.places.filter((p) => p.status === 'online' && p.category === c.key).length])
    const c6 = card('场所分类构成', '全部在线场所（不受分类筛选影响）')
    grid.appendChild(c6.node)
    mountChart(c6.chartNode, barOption(t, byCat.map((r) => r[0]), byCat.map((r) => r[1]), (v) => `${v} 个`, true))
    c6.node.appendChild(tableView(['分类', '场所数'], byCat))
  }

  AdminApp.pages.venue = { title: '场所运营分析', render }
})()
