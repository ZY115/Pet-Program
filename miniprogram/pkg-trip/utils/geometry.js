/**
 * 路线图形计算（纯函数，可在 Node 单测）：海拔剖面布局、轨迹缩放。
 * 画布绘制在 elevation-chart 组件与路书页里完成，这里只算坐标。
 */

/** 取整到"好看"的刻度（约 4 格） */
function niceStep(span) {
  const raw = span / 4
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  const n = raw / pow
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10
  return step * pow
}

/**
 * 海拔剖面布局
 * @param profile [{ d: 公里, h: 米 }]
 * @returns { pts, yTicks, xTicks, baseY, maxIdx, minH, maxH, climbM, plot }
 */
function elevationLayout(profile, width, height, pad) {
  const p = Object.assign({ l: 40, r: 14, t: 18, b: 22 }, pad)
  const hs = profile.map((x) => x.h)
  const maxD = profile[profile.length - 1].d || 1
  const minH = Math.min.apply(null, hs)
  const maxH = Math.max.apply(null, hs)
  // 纵轴至少覆盖 100m：平路不会被放大成"起伏很大"
  const MIN_SPAN = 100
  const mid = (minH + maxH) / 2
  const lowB = Math.min(minH, mid - MIN_SPAN / 2)
  const highB = Math.max(maxH, mid + MIN_SPAN / 2)
  const step = niceStep(highB - lowB)
  const lo = Math.floor(lowB / step) * step
  const hi = Math.max(lo + step, Math.ceil(highB / step) * step)
  const pw = width - p.l - p.r
  const ph = height - p.t - p.b
  const yOf = (h) => p.t + (1 - (h - lo) / (hi - lo)) * ph
  const xOf = (d) => p.l + (d / maxD) * pw
  const pts = profile.map((x) => ({ x: xOf(x.d), y: yOf(x.h), d: x.d, h: x.h }))
  const yTicks = []
  for (let v = lo; v <= hi + 1e-6; v += step) yTicks.push({ v: Math.round(v), y: yOf(v) })
  const xTicks = [0, maxD / 2, maxD].map((d) => ({ v: Number(d.toFixed(1)), x: xOf(d) }))
  let climbM = 0
  for (let i = 1; i < hs.length; i++) climbM += Math.max(0, hs[i] - hs[i - 1])
  return {
    pts,
    yTicks,
    xTicks,
    baseY: p.t + ph,
    maxIdx: hs.indexOf(maxH),
    minH,
    maxH,
    climbM: Math.round(climbM),
    plot: { left: p.l, right: width - p.r, top: p.t, bottom: p.t + ph }
  }
}

/** 触摸点 x 对应的最近采样点下标 */
function nearestIndex(pts, x) {
  let best = 0
  for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i].x - x) < Math.abs(pts[best].x - x)) best = i
  return best
}

/**
 * 把经纬度轨迹缩放进矩形框（保持比例、居中），用于路书上的轨迹示意图
 * @param points [{ lat, lng }]
 * @param box { x, y, w, h, pad }
 */
function fitTrack(points, box) {
  if (!points.length) return []
  const meanLat = points.reduce((s, p) => s + p.lat, 0) / points.length
  const k = Math.cos((meanLat * Math.PI) / 180)
  const xs = points.map((p) => p.lng * k)
  const ys = points.map((p) => -p.lat)
  const minX = Math.min.apply(null, xs)
  const maxX = Math.max.apply(null, xs)
  const minY = Math.min.apply(null, ys)
  const maxY = Math.max.apply(null, ys)
  const pad = box.pad || 0
  const w = box.w - pad * 2
  const h = box.h - pad * 2
  const spanX = maxX - minX || 1e-6
  const spanY = maxY - minY || 1e-6
  const scale = Math.min(w / spanX, h / spanY)
  const offX = box.x + pad + (w - spanX * scale) / 2
  const offY = box.y + pad + (h - spanY * scale) / 2
  return xs.map((x, i) => ({ x: offX + (x - minX) * scale, y: offY + (ys[i] - minY) * scale }))
}

module.exports = { niceStep, elevationLayout, nearestIndex, fitTrack }
