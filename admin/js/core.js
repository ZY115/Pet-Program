/**
 * 后台公共层：数据（时间平移）、格式化、图表与表格工具。
 * 与小程序一致：Mock 数据以锚点日为"今天"生成，读取时整体平移到真实的今天（北京时间）。
 */
(function () {
  const DAY = 24 * 3600 * 1000
  const CST = 8 * 3600 * 1000
  const DATE_KEY = /(At|Deadline)$|^valid(From|To)$|^date$/

  function startOfDayCST(ts) {
    return Math.floor((ts + CST) / DAY) * DAY - CST
  }

  function shift(value, delta) {
    if (Array.isArray(value)) return value.map((v) => shift(v, delta))
    if (value && typeof value === 'object') {
      const out = {}
      for (const k of Object.keys(value)) {
        const v = value[k]
        out[k] = typeof v === 'number' && DATE_KEY.test(k) ? v + delta : v && typeof v === 'object' ? shift(v, delta) : v
      }
      return out
    }
    return value
  }

  const raw = window.MOCK_DATA
  const delta = startOfDayCST(Date.now()) - raw.meta.anchor
  const data = shift(raw, delta)
  data.meta = raw.meta

  const fmt = {
    int: (n) => Math.round(n).toLocaleString('zh-CN'),
    compact: (n) => (Math.abs(n) >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + '万' : Math.round(n).toLocaleString('zh-CN')),
    yuan: (fen) => {
      const y = fen / 100
      return y >= 10000 ? '¥' + (y / 10000).toFixed(1).replace(/\.0$/, '') + '万' : '¥' + Math.round(y).toLocaleString('zh-CN')
    },
    date: (ts) => {
      const d = new Date(ts + CST)
      return `${d.getUTCMonth() + 1}-${String(d.getUTCDate()).padStart(2, '0')}`
    },
    fullDate: (ts) => {
      const d = new Date(ts + CST)
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
    }
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag)
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') node.className = v
        else if (k === 'text') node.textContent = v
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), v)
        else node.setAttribute(k, v)
      }
    }
    for (const c of [].concat(children || [])) {
      if (c === null || c === undefined) continue
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c)
    }
    return node
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  }

  /** 从 CSS 变量读取图表配色，深浅色自动跟随 */
  function theme() {
    const s = getComputedStyle(document.documentElement)
    const v = (name) => s.getPropertyValue(name).trim()
    return {
      surface: v('--surface'), ink1: v('--ink-1'), ink2: v('--ink-2'), grid: v('--grid'),
      baseline: v('--baseline'), series1: v('--series-1'), critical: v('--status-critical')
    }
  }

  /** 每张图配一个数据表视图（无障碍 / 不依赖悬停也能读到数值） */
  function tableView(headers, rows) {
    const thead = el('thead', null, el('tr', null, headers.map((h, i) => el('th', { class: i ? 'num' : '', text: h }))))
    const tbody = el('tbody', null, rows.map((r) => el('tr', null, r.map((c, i) => el('td', { class: i ? 'num' : '', text: String(c) })))))
    return el('details', { class: 'table-view' }, [el('summary', { text: '查看数据表' }), el('div', { class: 'table-wrap' }, el('table', null, [thead, tbody]))])
  }

  const charts = []
  function mountChart(node, option) {
    const chart = echarts.init(node, null, { renderer: 'svg' })
    chart.setOption(option)
    charts.push(chart)
    return chart
  }
  function disposeCharts() {
    while (charts.length) charts.pop().dispose()
  }
  window.addEventListener('resize', () => charts.forEach((c) => c.resize()))

  window.AdminApp = { data, fmt, el, escapeHtml, theme, tableView, mountChart, disposeCharts, pages: {}, DAY }
})()
