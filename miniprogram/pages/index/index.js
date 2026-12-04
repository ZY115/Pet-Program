const api = require('../../services/index')
const { load, comingSoon } = require('../../utils/loader')
const { syncTabBar } = require('../../utils/tabbar')
const { price, date } = require('../../utils/format')
const { DIFFICULTY, ACTIVITY_STATUS } = require('../../utils/labels')

const ENTRIES = [
  { key: 'map', name: '友好地图', color: '#2E8B63' },
  { key: 'route', name: '主题路线', color: '#5BB26F' },
  { key: 'planner', name: '智能行程', color: '#3C8CE7' },
  { key: 'activity', name: '活动报名', color: '#FF8A3D' },
  { key: 'wiki', name: '养宠百科', color: '#8A6FD1' },
  { key: 'emergency', name: '应急指南', color: '#E5484D' },
  { key: 'lost', name: '寻宠互助', color: '#E0A526' },
  { key: 'points', name: '积分商城', color: '#1F6B4A' }
].map((e) => Object.assign({ short: e.name.slice(0, 1) }, e))

Page({
  data: {
    entries: ENTRIES,
    loc: null,
    overview: null,
    overviewStatus: 'loading',
    overviewError: ''
  },

  onLoad() {
    this.load()
  },

  onShow() {
    syncTabBar(this, 0)
  },

  async onPullDownRefresh() {
    await this.load()
    wx.stopPullDownRefresh()
  },

  async load() {
    api.location.getCurrent().then((loc) => this.setData({ loc }))
    await load(this, 'overview', async () => {
      const data = await api.home.overview()
      data.routes = data.routes.map((r) => Object.assign(r, { difficultyText: DIFFICULTY[r.difficulty], costText: price(r.costTotalFen, { zero: '免费' }) }))
      data.activities = data.activities.map((a) => Object.assign(a, { statusText: ACTIVITY_STATUS[a.status], timeText: date(a.startAt, 'MM-DD HH:mm'), priceText: price(a.priceFen) }))
      return data
    }, (d) => !d || (!d.routes.length && !d.nearby.length && !d.activities.length))
  },

  onEntry(e) {
    const key = e.currentTarget.dataset.key
    if (key === 'map') return wx.switchTab({ url: '/pages/map/map' })
    if (key === 'route') return wx.switchTab({ url: '/pages/route/route' })
    if (key === 'wiki') return wx.navigateTo({ url: '/pkg-service/pages/wiki/wiki?kind=wiki' })
    if (key === 'emergency') return wx.navigateTo({ url: '/pkg-service/pages/wiki/wiki?kind=emergency' })
    if (key === 'activity') return wx.navigateTo({ url: '/pkg-order/pages/activity-list/activity-list' })
    if (key === 'points') return wx.navigateTo({ url: '/pkg-service/pages/mall/mall' })
    const entry = ENTRIES.find((x) => x.key === key)
    comingSoon(entry.name)
  },

  openRoute(e) {
    wx.navigateTo({ url: `/pkg-trip/pages/route-detail/route-detail?id=${e.currentTarget.dataset.id}` })
  },

  openActivity(e) {
    wx.navigateTo({ url: `/pkg-order/pages/activity-detail/activity-detail?id=${e.currentTarget.dataset.id}` })
  },

  openChallenge() {
    const c = this.data.overview.challenge
    if (c && c.routeId) wx.navigateTo({ url: `/pkg-trip/pages/route-detail/route-detail?id=${c.routeId}` })
  }
})
