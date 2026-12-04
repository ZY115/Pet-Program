const api = require('../../services/index')
const env = require('../../config/env')
const { syncTabBar } = require('../../utils/tabbar')
const { comingSoon } = require('../../utils/loader')

const ME_ID = 999999

Page({
  data: {
    center: { lat: env.mapCenter.lat, lng: env.mapCenter.lng },
    scale: 12,
    categories: [],
    category: 'all',
    onlyAllowed: false,
    markers: [],
    count: 0,
    selected: null,
    loc: null,
    showRealLocation: false,
    status: 'loading',
    errorMsg: ''
  },

  onLoad() {
    this.places = []
    this.init()
  },

  onReady() {
    this.mapCtx = wx.createMapContext('map', this)
    // 点位聚合（基础库 2.13+），缩放时自动合并/展开
    if (this.mapCtx.initMarkerCluster) {
      this.mapCtx.initMarkerCluster({ enableDefaultStyle: true, zoomOnClick: true, gridSize: 60 })
    }
  },

  onShow() {
    syncTabBar(this, 1)
  },

  async init() {
    const [loc, cats] = await Promise.all([api.location.getCurrent(), api.place.categories().catch(() => [])])
    this.setData({
      loc,
      center: { lat: loc.lat, lng: loc.lng },
      showRealLocation: loc.source === 'real',
      categories: [{ key: 'all', name: '全部' }].concat(cats)
    })
    await this.loadMarkers()
  },

  async loadMarkers() {
    this.setData({ status: 'loading', selected: null })
    try {
      const places = await api.place.markers({ category: this.data.category, accessLevels: this.data.onlyAllowed ? ['allowed'] : [] })
      const markers = places.map((p, i) => ({
        id: i,
        latitude: p.location.lat,
        longitude: p.location.lng,
        iconPath: `/assets/markers/${p.category}.png`,
        width: 28,
        height: 34,
        joinCluster: true
      }))
      const loc = this.data.loc
      // 模拟定位时自己画"我的位置"；真实定位用地图自带的 show-location
      if (loc && loc.source !== 'real') {
        markers.push({ id: ME_ID, latitude: loc.lat, longitude: loc.lng, iconPath: '/assets/markers/me.png', width: 24, height: 24, joinCluster: false })
      }
      this.places = places
      this.setData({ markers, count: places.length, status: places.length ? 'ok' : 'empty' })
    } catch (e) {
      this.setData({ status: 'error', errorMsg: (e && (e.msg || e.message)) || '加载失败' })
    }
  },

  onCategory(e) {
    const key = e.currentTarget.dataset.key
    if (key === this.data.category) return
    this.setData({ category: key })
    this.loadMarkers()
  },

  toggleAllowed() {
    this.setData({ onlyAllowed: !this.data.onlyAllowed })
    this.loadMarkers()
  },

  onMarkerTap(e) {
    const id = e.detail.markerId
    if (id === ME_ID) return
    const place = this.places[id]
    if (place) this.setData({ selected: place })
  },

  onMapTap() {
    if (this.data.selected) this.setData({ selected: null })
  },

  locate() {
    const loc = this.data.loc
    if (!loc || !this.mapCtx) return
    this.mapCtx.moveToLocation({ latitude: loc.lat, longitude: loc.lng })
  },

  openDetail() {
    wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${this.data.selected._id}` })
  },

  navigate() {
    const p = this.data.selected
    wx.openLocation({ latitude: p.location.lat, longitude: p.location.lng, name: p.name, address: p.town, scale: 16 })
  },

  openSearch() {
    comingSoon('搜索与列表模式')
  }
})
