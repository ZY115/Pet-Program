/**
 * 海拔剖面图（canvas 2d）：单序列，标题即说明，不放图例；
 * 手指按住拖动显示该处里程与海拔（悬浮层用 view 叠加，不重绘画布）。
 */
const { elevationLayout, nearestIndex } = require('../../utils/geometry')
const { setupCanvas } = require('../../utils/canvas')

const COLORS = { line: '#2E8B63', area: 'rgba(46, 139, 99, 0.12)', grid: '#E7E7E7', ink2: '#666666', ink1: '#191919', ring: '#FFFFFF', peak: '#FF8A3D' }

Component({
  properties: {
    profile: { type: Array, value: [] }
  },
  data: { tip: null },
  observers: {
    profile() {
      this.draw()
    }
  },
  lifetimes: {
    ready() {
      this.isReady = true
      this.draw()
    }
  },
  methods: {
    draw() {
      const profile = this.data.profile
      if (!this.isReady || !profile || profile.length < 2) return
      setupCanvas(this, '#ele', null, (ctx, canvas, w, h) => {
        const g = elevationLayout(profile, w, h)
        this.geom = g
        ctx.clearRect(0, 0, w, h)
        ctx.font = '10px sans-serif'
        // 网格与纵轴刻度
        ctx.strokeStyle = COLORS.grid
        ctx.lineWidth = 1
        ctx.fillStyle = COLORS.ink2
        ctx.textAlign = 'right'
        ctx.textBaseline = 'middle'
        g.yTicks.forEach((t) => {
          ctx.beginPath()
          ctx.moveTo(g.plot.left, t.y)
          ctx.lineTo(g.plot.right, t.y)
          ctx.stroke()
          ctx.fillText(`${t.v}m`, g.plot.left - 6, t.y)
        })
        // 横轴刻度
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        g.xTicks.forEach((t, i) => {
          ctx.textAlign = i === 0 ? 'left' : i === g.xTicks.length - 1 ? 'right' : 'center'
          ctx.fillText(`${t.v}km`, t.x, g.baseY + 6)
        })
        // 面积 + 折线
        ctx.beginPath()
        ctx.moveTo(g.pts[0].x, g.baseY)
        g.pts.forEach((p) => ctx.lineTo(p.x, p.y))
        ctx.lineTo(g.pts[g.pts.length - 1].x, g.baseY)
        ctx.closePath()
        ctx.fillStyle = COLORS.area
        ctx.fill()
        ctx.beginPath()
        g.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
        ctx.strokeStyle = COLORS.line
        ctx.lineWidth = 2
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.stroke()
        // 最高点：带白色描边的圆点 + 文字
        const top = g.pts[g.maxIdx]
        ctx.beginPath()
        ctx.arc(top.x, top.y, 4, 0, Math.PI * 2)
        ctx.fillStyle = COLORS.peak
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = COLORS.ring
        ctx.stroke()
        ctx.fillStyle = COLORS.ink1
        ctx.textAlign = top.x > w - 60 ? 'right' : 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(`最高 ${top.h}m`, top.x, top.y - 6)
      })
    },
    onTouch(e) {
      const t = e.touches && e.touches[0]
      if (!t || !this.geom) return
      const i = nearestIndex(this.geom.pts, t.x)
      const p = this.geom.pts[i]
      this.setData({ tip: { left: p.x, top: p.y, d: p.d, h: p.h, flip: p.x > this.geom.plot.right - 70 } })
    },
    onTouchEnd() {
      this.setData({ tip: null })
    }
  }
})
