const { niceStep, elevationLayout, nearestIndex, fitTrack } = require('../../miniprogram/pkg-trip/utils/geometry')
const routes = require('../../miniprogram/mock-data/routes')

describe('海拔剖面布局', () => {
  const profile = routes.find((r) => r._id === 'r_04').elevation // 天台山，爬升最大

  test('所有点都在绘图区内，起点在左、终点在右', () => {
    const g = elevationLayout(profile, 320, 150)
    g.pts.forEach((p) => {
      expect(p.x).toBeGreaterThanOrEqual(g.plot.left - 1e-6)
      expect(p.x).toBeLessThanOrEqual(g.plot.right + 1e-6)
      expect(p.y).toBeGreaterThanOrEqual(g.plot.top - 1e-6)
      expect(p.y).toBeLessThanOrEqual(g.plot.bottom + 1e-6)
    })
    expect(g.pts[0].x).toBeCloseTo(g.plot.left)
    expect(g.pts[g.pts.length - 1].x).toBeCloseTo(g.plot.right)
  })

  test('最高点在画面最上方，刻度覆盖海拔范围', () => {
    const g = elevationLayout(profile, 320, 150)
    const minY = Math.min.apply(null, g.pts.map((p) => p.y))
    expect(g.pts[g.maxIdx].y).toBe(minY)
    expect(g.yTicks[0].v).toBeLessThanOrEqual(g.minH)
    expect(g.yTicks[g.yTicks.length - 1].v).toBeGreaterThanOrEqual(g.maxH)
  })

  test('累计爬升不低于"最高点减起点"', () => {
    const g = elevationLayout(profile, 320, 150)
    expect(g.climbM).toBeGreaterThanOrEqual(g.maxH - profile[0].h)
  })

  test('平路不被放大：10m 起伏只占绘图区很小一部分', () => {
    const flat = routes.find((r) => r._id === 'r_08').elevation
    const g = elevationLayout(flat, 320, 150)
    const ys = g.pts.map((p) => p.y)
    const used = Math.max.apply(null, ys) - Math.min.apply(null, ys)
    expect(used / (g.plot.bottom - g.plot.top)).toBeLessThan(0.2)
  })

  test('平路也不会除以零', () => {
    const flat = [{ d: 0, h: 500 }, { d: 1, h: 500 }, { d: 2, h: 500 }]
    const g = elevationLayout(flat, 300, 120)
    g.pts.forEach((p) => expect(Number.isFinite(p.y)).toBe(true))
  })

  test('刻度步长取整', () => {
    expect(niceStep(680)).toBe(200)
    expect(niceStep(60)).toBe(20)
    expect(niceStep(20)).toBe(5)
  })

  test('触摸找最近点', () => {
    const pts = [{ x: 0 }, { x: 10 }, { x: 20 }]
    expect(nearestIndex(pts, 13)).toBe(1)
    expect(nearestIndex(pts, 99)).toBe(2)
  })
})

describe('轨迹缩放', () => {
  test('缩放后都在框内，并保持经纬方向（北在上、东在右）', () => {
    const pts = [{ lat: 30.40, lng: 103.40 }, { lat: 30.45, lng: 103.50 }]
    const box = { x: 10, y: 20, w: 200, h: 100, pad: 8 }
    const out = fitTrack(pts, box)
    out.forEach((p) => {
      expect(p.x).toBeGreaterThanOrEqual(box.x + box.pad - 1e-6)
      expect(p.x).toBeLessThanOrEqual(box.x + box.w - box.pad + 1e-6)
      expect(p.y).toBeGreaterThanOrEqual(box.y + box.pad - 1e-6)
      expect(p.y).toBeLessThanOrEqual(box.y + box.h - box.pad + 1e-6)
    })
    expect(out[1].x).toBeGreaterThan(out[0].x) // 更东 → 更右
    expect(out[1].y).toBeLessThan(out[0].y) // 更北 → 更上
  })

  test('单点与空数组', () => {
    expect(fitTrack([], { x: 0, y: 0, w: 10, h: 10 })).toEqual([])
    const one = fitTrack([{ lat: 30, lng: 103 }], { x: 0, y: 0, w: 10, h: 10 })
    expect(Number.isFinite(one[0].x)).toBe(true)
  })
})
