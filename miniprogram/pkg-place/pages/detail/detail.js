const api = require('../../../services/index')
const { load, comingSoon } = require('../../../utils/loader')
const { matchAccess } = require('../../../utils/access-match')
const { price } = require('../../../utils/format')
const { SIZE, SPECIES, RESERVATION, FACILITY_STATUS } = require('../../../utils/labels')

Page({
  data: {
    place: null,
    placeStatus: 'loading',
    placeError: '',
    pets: [],
    petIndex: 0,
    match: null,
    rules: []
  },

  onLoad(query) {
    this.id = query.id
    this.load()
  },

  async load() {
    const [place, pets] = await Promise.all([
      load(this, 'place', () => api.place.detail(this.id)),
      api.user.pets().catch(() => [])
    ])
    if (!place) return
    wx.setNavigationBarTitle({ title: place.name.length > 12 ? '场所详情' : place.name })
    const a = place.access
    const rules = [
      { k: '可携带', v: (a.species || []).map((s) => SPECIES[s]).join('、') || '-' },
      { k: '犬型', v: a.sizes && a.sizes.length < 3 ? `仅限${a.sizes.map((s) => SIZE[s]).join('、')}` : '不限' },
      { k: '体重上限', v: a.maxWeightKg ? `${a.maxWeightKg}kg` : '不限' },
      { k: '肩高上限', v: a.maxShoulderCm ? `${a.maxShoulderCm}cm` : '不限' },
      { k: '清洁费', v: a.cleaningFeeFen ? price(a.cleaningFeeFen) : '不收取' },
      { k: '预约', v: RESERVATION[a.reservation] || '-' },
      { k: '牵引', v: a.leashRequired ? '需全程牵引' : '园内可解绳' }
    ]
    place.facilities = place.facilities.map((f) => Object.assign(f, { statusText: FACILITY_STATUS[f.status] }))
    place.packages = place.packages.map((k) => Object.assign(k, { priceText: price(k.priceFen) }))
    this.setData({ place, pets, rules, petIndex: 0 })
    this.updateMatch()
  },

  updateMatch() {
    const pet = this.data.pets[this.data.petIndex] || null
    this.setData({ match: matchAccess(this.data.place.access, pet) })
  },

  onPet(e) {
    this.setData({ petIndex: Number(e.currentTarget.dataset.index) })
    this.updateMatch()
  },

  navigate() {
    const p = this.data.place
    wx.openLocation({ latitude: p.location.lat, longitude: p.location.lng, name: p.name, address: p.address, scale: 16 })
  },

  call() {
    wx.showModal({ title: '演示号码', content: `${this.data.place.tel} 为演示占位号码，正式版将调用拨号。`, showCancel: false })
  },

  async favorite() {
    try {
      const res = await api.place.favorite(this.id)
      this.setData({ 'place.favorited': res.favorited })
      wx.showToast({ title: res.favorited ? '已收藏' : '已取消收藏', icon: 'none' })
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '操作失败', icon: 'none' })
    }
  },

  book() {
    comingSoon('在线预订')
  },

  openPhotos() {
    comingSoon('实拍图片墙')
  }
})
