const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { price } = require('../../../utils/format')
const { DIFFICULTY } = require('../../../utils/labels')

const KIND = { start: '出发', spot: '景点', meal: '用餐', supply: '补给', stay: '住宿', end: '结束' }

Page({
  data: { route: null, routeStatus: 'loading', routeError: '' },

  onLoad(query) {
    this.id = query.id
    this.load()
  },

  load() {
    return load(this, 'route', async () => {
      const r = await api.route.detail(this.id)
      wx.setNavigationBarTitle({ title: r.title })
      r.difficultyText = DIFFICULTY[r.difficulty]
      r.costText = price(r.cost.totalFen, { zero: '基本免费' })
      r.timeline = r.timeline.map((t) => Object.assign(t, { kindText: KIND[t.kind] || t.kind }))
      const hs = r.elevation.map((p) => p.h)
      r.elevationText = `海拔 ${Math.min.apply(null, hs)}–${Math.max.apply(null, hs)}m，${r.elevation.length} 个采样点`
      return r
    })
  }
})
