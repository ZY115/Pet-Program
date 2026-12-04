/**
 * 携宠路书海报绘制（canvas 2d）。返回实际用到的高度，导出时按此裁剪。
 * 内容：标题、关键指标、轨迹示意、海拔剖面、行程安排、避坑提示、费用预估、落款。
 */
const { fitTrack, elevationLayout } = require('./geometry')
const { wrapText } = require('./canvas')

const C = {
  brand: '#2E8B63',
  brand2: '#5BB26F',
  accent: '#FF8A3D',
  ink1: '#1F2A24',
  ink2: '#5B6B62',
  ink3: '#8A9690',
  line: '#E5EBE8',
  wash: '#F2F7F4',
  white: '#FFFFFF'
}
const M = 32 // 左右边距

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function font(ctx, size, bold) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`
}

/**
 * @param route 路线详情（已带 daysText / difficultyText / sizeText / cost.totalText 等展示字段）
 * @param meta { appName, dateText }
 */
function drawRoadbook(ctx, route, W, meta) {
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'

  // ---- 头部 ----
  const grad = ctx.createLinearGradient(0, 0, W, 180)
  grad.addColorStop(0, C.brand)
  grad.addColorStop(1, C.brand2)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, 190)
  font(ctx, 16)
  ctx.fillStyle = 'rgba(255,255,255,0.85)'
  ctx.fillText(`携宠路书 · ${route.themeName}`, M, 30)
  font(ctx, 30, true)
  ctx.fillStyle = C.white
  wrapText(ctx, route.title, W - M * 2, 2).forEach((line, i) => ctx.fillText(line, M, 62 + i * 40))
  let y = 190

  // ---- 指标卡 ----
  roundRect(ctx, M, y - 30, W - M * 2, 96, 14)
  ctx.fillStyle = C.white
  ctx.shadowColor = 'rgba(0,0,0,0.08)'
  ctx.shadowBlur = 12
  ctx.fill()
  ctx.shadowBlur = 0
  const stats = [
    [`${route.distanceKm}km`, '全程'],
    [`${route.climbM}m`, '累计爬升'],
    [route.difficultyText, '难度'],
    [route.daysText, '建议时长']
  ]
  const cw = (W - M * 2) / stats.length
  ctx.textAlign = 'center'
  stats.forEach((s, i) => {
    const cx = M + cw * i + cw / 2
    font(ctx, 22, true)
    ctx.fillStyle = C.ink1
    ctx.fillText(s[0], cx, y - 12)
    font(ctx, 13)
    ctx.fillStyle = C.ink3
    ctx.fillText(s[1], cx, y + 22)
  })
  ctx.textAlign = 'left'
  y += 90

  const section = (title, extra) => {
    font(ctx, 20, true)
    ctx.fillStyle = C.ink1
    ctx.fillText(title, M, y)
    const titleW = ctx.measureText(title).width // 必须在切换字号前测量
    if (extra) {
      font(ctx, 13)
      ctx.fillStyle = C.ink3
      ctx.fillText(extra, M + titleW + 10, y + 6)
    }
    y += 36
  }

  // ---- 适配 ----
  font(ctx, 15)
  ctx.fillStyle = C.ink2
  const fitText = `${route.sizeText} · ${route.waterOk ? '有可下水区域' : '不建议下水'} · ${route.seasonText} · ${route.surface}`
  wrapText(ctx, fitText, W - M * 2, 2).forEach((line) => {
    ctx.fillText(line, M, y)
    y += 24
  })
  y += 20

  // ---- 轨迹示意 ----
  section('轨迹示意', '按途经点连线，非精确导航轨迹')
  const box = { x: M, y, w: W - M * 2, h: 240, pad: 34 }
  roundRect(ctx, box.x, box.y, box.w, box.h, 14)
  ctx.fillStyle = C.wash
  ctx.fill()
  const pts = fitTrack(route.track && route.track.length ? route.track : [], box)
  if (pts.length > 1) {
    ctx.beginPath()
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.strokeStyle = C.brand
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  pts.forEach((p, i) => {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 12, 0, Math.PI * 2)
    ctx.fillStyle = i === 0 ? C.accent : C.brand
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = C.white
    ctx.stroke()
    font(ctx, 12, true)
    ctx.fillStyle = C.white
    ctx.fillText(String(i + 1), p.x, p.y + 1)
  })
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  y += box.h + 30

  // ---- 海拔剖面 ----
  section('海拔剖面')
  const eh = 130
  const g = elevationLayout(route.elevation, W - M * 2, eh, { l: 46, r: 8, t: 14, b: 22 })
  const ox = M
  const oy = y
  font(ctx, 11)
  ctx.fillStyle = C.ink3
  ctx.strokeStyle = C.line
  ctx.lineWidth = 1
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  g.yTicks.forEach((t) => {
    ctx.beginPath()
    ctx.moveTo(ox + g.plot.left, oy + t.y)
    ctx.lineTo(ox + g.plot.right, oy + t.y)
    ctx.stroke()
    ctx.fillText(`${t.v}m`, ox + g.plot.left - 6, oy + t.y)
  })
  ctx.textBaseline = 'top'
  g.xTicks.forEach((t, i) => {
    ctx.textAlign = i === 0 ? 'left' : i === g.xTicks.length - 1 ? 'right' : 'center'
    ctx.fillText(`${t.v}km`, ox + t.x, oy + g.baseY + 6)
  })
  ctx.beginPath()
  ctx.moveTo(ox + g.pts[0].x, oy + g.baseY)
  g.pts.forEach((p) => ctx.lineTo(ox + p.x, oy + p.y))
  ctx.lineTo(ox + g.pts[g.pts.length - 1].x, oy + g.baseY)
  ctx.closePath()
  ctx.fillStyle = 'rgba(46,139,99,0.14)'
  ctx.fill()
  ctx.beginPath()
  g.pts.forEach((p, i) => (i ? ctx.lineTo(ox + p.x, oy + p.y) : ctx.moveTo(ox + p.x, oy + p.y)))
  ctx.strokeStyle = C.brand
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.textAlign = 'left'
  y += eh + 30

  // ---- 行程安排 ----
  section('行程安排')
  route.timeline.forEach((t) => {
    font(ctx, 15, true)
    ctx.fillStyle = C.brand
    ctx.fillText(t.time, M, y)
    font(ctx, 15)
    ctx.fillStyle = C.ink1
    const label = (t.seq ? `${t.seq}. ` : '') + t.title
    ctx.fillText(wrapText(ctx, label, W - M * 2 - 120, 1)[0] || '', M + 96, y)
    font(ctx, 12)
    ctx.fillStyle = C.ink3
    ctx.textAlign = 'right'
    ctx.fillText(t.kindText, W - M, y + 2)
    ctx.textAlign = 'left'
    y += 32
  })
  y += 14

  // ---- 避坑提示 ----
  section('避坑提示')
  font(ctx, 15)
  ctx.fillStyle = C.ink2
  route.tips.forEach((t) => {
    wrapText(ctx, `· ${t.text}`, W - M * 2, 3).forEach((line) => {
      ctx.fillText(line, M, y)
      y += 24
    })
    y += 4
  })
  y += 14

  // ---- 费用 ----
  section('费用预估', '1 人 1 宠')
  font(ctx, 15)
  ctx.fillStyle = C.ink2
  ctx.fillText(`门票、餐饮、住宿合计约`, M, y)
  font(ctx, 22, true)
  ctx.fillStyle = C.accent
  ctx.fillText(route.cost.totalText, M + 190, y - 4)
  y += 50

  // ---- 落款 ----
  ctx.fillStyle = C.line
  ctx.fillRect(M, y, W - M * 2, 1)
  y += 20
  font(ctx, 17, true)
  ctx.fillStyle = C.brand
  ctx.fillText(meta.appName, M, y)
  font(ctx, 13)
  ctx.fillStyle = C.ink3
  ctx.fillText(`演示数据 · 生成于 ${meta.dateText}`, M, y + 28)
  ctx.textAlign = 'right'
  ctx.fillText('本路书由小程序自动生成', W - M, y + 28)
  ctx.textAlign = 'left'
  y += 70
  return Math.ceil(y)
}

module.exports = { drawRoadbook }
