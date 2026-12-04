/**
 * 路线详情（需求原文第三节）：时间轴呈现里程、爬升、路面、补给点、宠物适配度、避坑提示、
 * 周边宠物友好食宿、费用预估和报名入口；轨迹地图与海拔剖面可视化；一键生成携宠路书。
 */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { price, date } = require('../../../utils/format')
const { DIFFICULTY, SIZE, SEASON, ACTIVITY_STATUS } = require('../../../utils/labels')

const KIND = {
  start: { text: '出发', color: '#2E8B63' },
  spot: { text: '景点', color: '#5BB26F' },
  meal: { text: '用餐', color: '#E0A526' },
  supply: { text: '补给', color: '#8A6FD1' },
  stay: { text: '住宿', color: '#3C8CE7' },
  end: { text: '结束', color: '#8A9690' }
}
const SUPPLY = { water: '饮水', toilet: '厕所', medical: '医疗' }
const TIP_ICON = { forbidden: '禁', tick: '虫', heat: '暑', slippery: '滑', traffic: '车', water: '水' }

function daysText(d) {
  return d < 1 ? '半天' : `${d} 天`
}

Page({
  data: { route: null, routeStatus: 'loading', routeError: '', markers: [], polyline: [], includePoints: [] },

  onLoad(query) {
    this.id = query.id
    this.load()
  },

  load() {
    return load(this, 'route', async () => {
      const r = await api.route.detail(this.id)
      wx.setNavigationBarTitle({ title: r.title.length > 12 ? '路线详情' : r.title })
      r.difficultyText = DIFFICULTY[r.difficulty]
      r.daysText = daysText(r.days)
      r.sizeText = r.sizes.length === 3 ? '大中小型犬均可' : `仅${r.sizes.map((s) => SIZE[s]).join('、')}`
      r.seasonText = r.seasons.length === 4 ? '四季皆宜' : `${r.seasons.map((s) => SEASON[s]).join(' / ')}季适宜`
      r.cost.rows = [
        ['门票', r.cost.ticketFen],
        ['餐饮', r.cost.mealFen],
        ['住宿', r.cost.stayFen]
      ].map((x) => ({ k: x[0], v: price(x[1], { zero: '—' }) }))
      r.cost.totalText = price(r.cost.totalFen, { zero: '基本免费' })
      let n = 0
      r.timeline = r.timeline.map((t) => {
        const kind = KIND[t.kind] || KIND.spot
        const place = t.placeId ? r.places[t.placeId] : null
        if (place) n += 1
        return Object.assign({}, t, {
          kindText: kind.text,
          kindColor: kind.color,
          seq: place ? n : '',
          supplyText: (t.supplies || []).map((s) => SUPPLY[s]).join(' · '),
          clickable: Boolean(place)
        })
      })
      r.tips = r.tips.map((t) => Object.assign({ icon: TIP_ICON[t.type] || '!' }, t))
      if (r.activity) {
        r.activity.statusText = ACTIVITY_STATUS[r.activity.status]
        r.activity.timeText = date(r.activity.startAt, 'MM-DD HH:mm')
        r.activity.priceText = price(r.activity.priceFen)
      }
      this.buildMap(r)
      return r
    })
  },

  /** 轨迹地图：按时间轴顺序连线，点位标序号 */
  buildMap(r) {
    const stops = r.timeline.filter((t) => t.clickable)
    const markers = stops.map((t, i) => {
      const p = r.places[t.placeId]
      return {
        id: i,
        latitude: p.location.lat,
        longitude: p.location.lng,
        iconPath: '/assets/markers/scenic.png',
        width: 24,
        height: 29,
        label: { content: String(t.seq), color: '#ffffff', fontSize: 11, anchorX: -4, anchorY: -26, bgColor: '#2E8B63', borderRadius: 8, padding: 2 },
        placeId: p._id
      }
    })
    const points = markers.map((m) => ({ latitude: m.latitude, longitude: m.longitude }))
    this.markerPlaces = markers.map((m) => m.placeId)
    this.setData({
      markers,
      includePoints: points,
      polyline: points.length > 1 ? [{ points, color: '#2E8B63', width: 4, arrowLine: true, borderColor: '#ffffff', borderWidth: 1 }] : []
    })
  },

  onMarkerTap(e) {
    const id = this.markerPlaces && this.markerPlaces[e.detail.markerId]
    if (id) wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${id}` })
  },

  openStop(e) {
    const id = e.currentTarget.dataset.place
    if (id) wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${id}` })
  },

  openActivity() {
    wx.navigateTo({ url: `/pkg-order/pages/activity-detail/activity-detail?id=${this.data.route.activity._id}` })
  },

  makeRoadbook() {
    wx.navigateTo({ url: `/pkg-trip/pages/roadbook/roadbook?id=${this.id}` })
  },

  onShareAppMessage() {
    const r = this.data.route
    return { title: r ? `${r.title}｜携宠游路线` : '携宠游路线', path: `/pkg-trip/pages/route-detail/route-detail?id=${this.id}` }
  }
})
