/**
 * 一键生成携宠路书：离屏 canvas 绘制 → 导出图片 → 预览 / 保存相册 / 分享。
 */
const api = require('../../../services/index')
const clock = require('../../../utils/clock')
const { price, date } = require('../../../utils/format')
const { DIFFICULTY, SIZE, SEASON } = require('../../../utils/labels')
const { setupCanvas } = require('../../utils/canvas')
const { drawRoadbook } = require('../../utils/roadbook')

const W = 600
const MAX_H = 2400
const KIND_TEXT = { start: '出发', spot: '景点', meal: '用餐', supply: '补给', stay: '住宿', end: '结束' }

function prepare(r) {
  let n = 0
  return Object.assign({}, r, {
    daysText: r.days < 1 ? '半天' : `${r.days} 天`,
    difficultyText: DIFFICULTY[r.difficulty],
    sizeText: r.sizes.length === 3 ? '大中小型犬均可' : `仅${r.sizes.map((s) => SIZE[s]).join('、')}`,
    seasonText: r.seasons.length === 4 ? '四季皆宜' : `${r.seasons.map((s) => SEASON[s]).join('/')}季适宜`,
    cost: Object.assign({}, r.cost, { totalText: price(r.cost.totalFen, { zero: '基本免费' }) }),
    timeline: r.timeline.map((t) => {
      if (t.placeId) n += 1
      return Object.assign({}, t, { seq: t.placeId ? n : '', kindText: KIND_TEXT[t.kind] || '' })
    })
  })
}

Page({
  data: { W, MAX_H, status: 'loading', errorMsg: '', poster: '', title: '' },

  onLoad(query) {
    this.id = query.id
  },

  onReady() {
    this.generate()
  },

  async generate() {
    this.setData({ status: 'loading', poster: '' })
    let route
    try {
      route = prepare(await api.route.detail(this.id))
    } catch (e) {
      this.setData({ status: 'error', errorMsg: (e && (e.msg || e.message)) || '加载失败' })
      return
    }
    this.route = route
    this.setData({ title: route.title })
    setupCanvas(this, '#poster', 2, (ctx, canvas) => {
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, W, MAX_H)
      const h = Math.min(MAX_H, drawRoadbook(ctx, route, W, { appName: '宠物体验 · 携宠游邛崃', dateText: date(clock.now(), 'YYYY-MM-DD') }))
      wx.canvasToTempFilePath({
        canvas,
        x: 0,
        y: 0,
        width: W,
        height: h,
        destWidth: W * 2,
        destHeight: h * 2,
        fileType: 'png',
        success: (res) => this.setData({ poster: res.tempFilePath, status: 'ok' }),
        fail: (err) => this.setData({ status: 'error', errorMsg: (err && err.errMsg) || '生成失败' })
      })
    })
  },

  preview() {
    if (this.data.poster) wx.previewImage({ urls: [this.data.poster] })
  },

  save() {
    if (!this.data.poster) return
    wx.saveImageToPhotosAlbum({
      filePath: this.data.poster,
      success: () => wx.showToast({ title: '已保存到相册', icon: 'success' }),
      fail: (err) => {
        const msg = (err && err.errMsg) || ''
        if (/auth|deny|denied/i.test(msg)) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存路书需要"添加到相册"权限，请在设置中开启。',
            confirmText: '去设置',
            success: (r) => r.confirm && wx.openSetting({})
          })
        } else if (!/cancel/i.test(msg)) {
          wx.showToast({ title: '保存失败', icon: 'none' })
        }
      }
    })
  },

  onShareAppMessage() {
    return {
      title: `${this.data.title}｜携宠路书`,
      path: `/pkg-trip/pages/route-detail/route-detail?id=${this.id}`,
      imageUrl: this.data.poster || undefined
    }
  }
})
