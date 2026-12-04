/**
 * 数据概览仪表盘（报价表 #42）。
 * 图表规范：单一纵轴（日活 / 订单 / 交易额分成三张图，不做双轴）；单序列不放图例，标题即说明；
 * 悬停有十字准线 + 提示；每张图都有"查看数据表"；异常用状态色 + 文字标注，不只靠颜色。
 */
(function () {
  const { data, fmt, el, escapeHtml, theme, tableView, mountChart } = AdminApp
  const RANGES = [7, 30, 90, 180]
  const KPIS = [
    { key: 'newUsers', label: '新增用户', agg: 'sum', format: fmt.int },
    { key: 'dau', label: '日均活跃用户', agg: 'avg', format: fmt.int },
    { key: 'orders', label: '订单量', agg: 'sum', format: fmt.int },
    { key: 'gmvFen', label: '交易额', agg: 'sum', format: fmt.yuan },
    { key: 'notes', label: '笔记发布', agg: 'sum', format: fmt.int },
    { key: 'checkins', label: '场所打卡', agg: 'sum', format: fmt.int }
  ]
  let range = 30

  const all = data.statsDaily
  const sliceDays = (days, offset) => {
    const end = all.length - (offset || 0)
    return all.slice(Math.max(0, end - days), end)
  }
  const sum = (rows, key) => rows.reduce((t, r) => t + r[key], 0)
  const agg = (rows, k) => (k.agg === 'avg' ? sum(rows, k.key) / rows.length : sum(rows, k.key))

  /**
   * 订单量低于前 14 日中位数的 50% 记为异常（演示口径，正式口径待确认）。
   * 用中位数而不是均值：节假日高峰不会把基线抬高，节后回落不会被误报。
   */
  const BASE_DAYS = 14
  function median(nums) {
    const s = nums.slice().sort((a, b) => a - b)
    const m = Math.floor(s.length / 2)
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
  }
  function anomalies(rows) {
    const out = []
    rows.forEach((r) => {
      const i = all.indexOf(r)
      if (i < BASE_DAYS) return
      const base = median(all.slice(i - BASE_DAYS, i).map((x) => x.orders))
      if (r.orders < base * 0.5) out.push({ date: r.date, value: r.orders, base })
    })
    return out
  }

  function tooltipBase(t) {
    return { backgroundColor: t.surface, borderColor: t.grid, textStyle: { color: t.ink1, fontSize: 12 }, extraCssText: 'box-shadow: 0 4px 16px rgba(0,0,0,.08);' }
  }

  function lineOption(t, rows, values, valueFmt, marks) {
    return {
      animation: false,
      grid: { left: 8, right: 16, top: 24, bottom: 4, containLabel: true },
      tooltip: Object.assign(tooltipBase(t), {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: t.baseline, width: 1 } },
        formatter: (ps) => {
          const p = ps[0]
          return `<b>${escapeHtml(valueFmt(p.value))}</b><br/><span style="color:${t.ink2}">${escapeHtml(fmt.fullDate(rows[p.dataIndex].date))}</span>`
        }
      }),
      xAxis: {
        type: 'category',
        data: rows.map((r) => fmt.date(r.date)),
        boundaryGap: false,
        axisLine: { lineStyle: { color: t.baseline } },
        axisTick: { show: false },
        axisLabel: { color: t.ink2, hideOverlap: true }
      },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.ink2, formatter: (v) => fmt.compact(v) } },
      series: [
        {
          type: 'line',
          data: values,
          showSymbol: false,
          symbolSize: 8,
          lineStyle: { width: 2, color: t.series1, cap: 'round', join: 'round' },
          itemStyle: { color: t.series1, borderColor: t.surface, borderWidth: 2 },
          areaStyle: { color: t.series1, opacity: 0.1 },
          markPoint: marks && marks.length
            ? {
                symbol: 'circle',
                symbolSize: 10,
                itemStyle: { color: t.critical, borderColor: t.surface, borderWidth: 2 },
                label: { show: true, position: 'top', color: t.ink1, fontSize: 11, formatter: '! 异常' },
                data: marks.map((m) => ({ coord: [fmt.date(m.date), m.value] }))
              }
            : undefined
        }
      ]
    }
  }

  function barOption(t, names, values, valueFmt, horizontal) {
    const catAxis = {
      type: 'category',
      data: names,
      inverse: horizontal,
      axisLine: { lineStyle: { color: t.baseline } },
      axisTick: { show: false },
      axisLabel: { color: t.ink1, width: horizontal ? 150 : undefined, overflow: 'truncate' }
    }
    const valAxis = { type: 'value', splitLine: { lineStyle: { color: t.grid } }, axisLabel: { color: t.ink2, formatter: (v) => fmt.compact(v) } }
    return {
      animation: false,
      grid: { left: 8, right: horizontal ? 48 : 16, top: horizontal ? 8 : 24, bottom: 4, containLabel: true },
      tooltip: Object.assign(tooltipBase(t), {
        trigger: 'item',
        formatter: (p) => `<b>${escapeHtml(valueFmt(p.value))}</b><br/><span style="color:${t.ink2}">${escapeHtml(p.name)}</span>`
      }),
      xAxis: horizontal ? valAxis : catAxis,
      yAxis: horizontal ? catAxis : valAxis,
      series: [
        {
          type: 'bar',
          data: values,
          barMaxWidth: 24,
          itemStyle: { color: t.series1, borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] },
          emphasis: { itemStyle: { opacity: 0.8 } },
          label: { show: true, position: horizontal ? 'right' : 'top', color: t.ink1, fontSize: 11, formatter: (p) => valueFmt(p.value) }
        }
      ]
    }
  }

  function card(title, sub, chartClass) {
    const chartNode = el('div', { class: 'chart ' + (chartClass || '') })
    const node = el('div', { class: 'card' }, [el('h3', { text: title }), el('div', { class: 'sub', text: sub }), chartNode])
    return { node, chartNode }
  }

  function render(root) {
    const t = theme()
    const rows = sliceDays(range)
    const prev = range * 2 <= all.length ? sliceDays(range, range) : null
    root.textContent = ''

    // 过滤行（作用于下方全部内容）
    const seg = el('div', { class: 'seg', role: 'group', 'aria-label': '时间范围' },
      RANGES.map((d) => el('button', { class: d === range ? 'on' : '', text: `近 ${d} 天`, 'aria-pressed': String(d === range), onclick: () => { range = d; AdminApp.rerender() } })))
    root.appendChild(el('div', { class: 'filters' }, [el('span', { class: 'label', text: '时间范围' }), seg, el('span', { class: 'note', text: `统计截至 ${fmt.fullDate(all[all.length - 1].date)}（北京时间）· 模拟数据` })]))

    // 指标卡
    root.appendChild(el('div', { class: 'tiles' }, KPIS.map((k) => {
      const cur = agg(rows, k)
      let deltaNode = el('div', { class: 'tile-delta', text: '无可比周期' })
      if (prev) {
        const p = agg(prev, k)
        const pct = p ? ((cur - p) / p) * 100 : 0
        const up = pct >= 0
        deltaNode = el('div', { class: 'tile-delta ' + (up ? 'good' : 'bad'), text: `较前 ${range} 天 ${up ? '↑' : '↓'} ${Math.abs(pct).toFixed(1)}%` })
      }
      return el('div', { class: 'tile' }, [el('div', { class: 'tile-label', text: k.label }), el('div', { class: 'tile-value', text: k.format(cur) }), deltaNode])
    })))

    // 异常预警
    const marks = anomalies(rows)
    if (marks.length) {
      root.appendChild(el('div', { class: 'alert', role: 'status' }, [
        el('span', { class: 'alert-icon', 'aria-hidden': 'true', text: '!' }),
        el('div', null, [
          el('div', { class: 'alert-title', text: `指标异常预警（${marks.length} 项）` }),
          el('ul', { class: 'alert-list' }, marks.map((m) => el('li', { text: `${fmt.fullDate(m.date)} 订单量 ${m.value} 单，不到前 ${BASE_DAYS} 日中位数 ${Math.round(m.base)} 单的一半，请核查支付通道或场所营业情况` })))
        ])
      ]))
    }

    const grid = el('div', { class: 'grid' })
    root.appendChild(grid)
    const dateRows = (key, f) => rows.map((r) => [fmt.fullDate(r.date), f(r[key])])

    const c1 = card('日活跃用户', '每日访问小程序的去重用户数')
    grid.appendChild(c1.node)
    mountChart(c1.chartNode, lineOption(t, rows, rows.map((r) => r.dau), fmt.int))
    c1.node.appendChild(tableView(['日期', '日活跃用户'], dateRows('dau', fmt.int)))

    const c2 = card('订单量', '每日新建订单数（含预订与活动报名）')
    grid.appendChild(c2.node)
    mountChart(c2.chartNode, lineOption(t, rows, rows.map((r) => r.orders), (v) => `${fmt.int(v)} 单`, marks))
    c2.node.appendChild(tableView(['日期', '订单量'], dateRows('orders', fmt.int)))

    const c3 = card('交易额', '每日实付金额（元）')
    grid.appendChild(c3.node)
    mountChart(c3.chartNode, lineOption(t, rows, rows.map((r) => Math.round(r.gmvFen / 100)), (v) => fmt.yuan(v * 100)))
    c3.node.appendChild(tableView(['日期', '交易额'], dateRows('gmvFen', fmt.yuan)))

    // 场所热度 TOP 10：按所选时间范围内的打卡次数
    const start = rows[0].date
    const counts = {}
    data.checkins.filter((c) => c.createdAt >= start).forEach((c) => { counts[c.placeId] = (counts[c.placeId] || 0) + 1 })
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10)
    const placeName = (id) => (data.places.find((p) => p._id === id) || { name: id }).name
    const c4 = card('场所热度 TOP 10', `所选时间范围内的打卡次数（样本 ${data.checkins.length} 条）`, 'tall')
    grid.appendChild(c4.node)
    if (top.length) {
      mountChart(c4.chartNode, barOption(t, top.map((x) => placeName(x[0])), top.map((x) => x[1]), (v) => `${v} 次`, true))
      c4.node.appendChild(tableView(['场所', '打卡次数'], top.map((x) => [placeName(x[0]), x[1]])))
    } else {
      c4.chartNode.textContent = '该时间范围内暂无打卡记录'
    }

    // 场所分类（存量，不随时间范围变化）
    const cats = data.meta.categories.map((c) => [c.name, data.places.filter((p) => p.category === c.key && p.status === 'online').length]).sort((a, b) => b[1] - a[1])
    const c5 = card('在线场所分类', '当前在线场所数量（存量指标，不随时间范围变化）', 'tall')
    grid.appendChild(c5.node)
    mountChart(c5.chartNode, barOption(t, cats.map((c) => c[0]), cats.map((c) => c[1]), (v) => `${v} 个`, true))
    c5.node.appendChild(tableView(['分类', '场所数'], cats))

    // 宠主年龄结构（模拟聚合）
    const ages = Object.entries(data.aggregates.ageGroups)
    const c6 = card('宠主年龄结构', '注册用户年龄段分布（模拟聚合口径，不随时间范围变化）', 'tall')
    grid.appendChild(c6.node)
    mountChart(c6.chartNode, barOption(t, ages.map((a) => a[0] + ' 岁'), ages.map((a) => a[1]), (v) => `${fmt.int(v)} 人`, false))
    c6.node.appendChild(tableView(['年龄段', '人数'], ages.map((a) => [a[0], fmt.int(a[1])])))
  }

  AdminApp.pages.dashboard = { title: '数据概览', render }
})()
