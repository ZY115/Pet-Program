const api = require('../../services/index')
const env = require('../../config/env')
const demoState = require('../../utils/demo-state')
const { load, comingSoon } = require('../../utils/loader')
const { syncTabBar } = require('../../utils/tabbar')

const ORDER_SHORTCUTS = [
  { status: 'pending_pay', label: '待支付' },
  { status: 'paid', label: '待使用' },
  { status: 'refunding', label: '退款中' },
  { status: 'all', label: '全部订单' }
]

Page({
  data: {
    me: null,
    meStatus: 'loading',
    meError: '',
    shortcuts: ORDER_SHORTCUTS,
    menus: [],
    versionText: '',
    personaLabel: ''
  },

  onLoad() {
    const b = env.buildInfo
    const state = demoState.get()
    const persona = demoState.OPTIONS.persona.find((p) => p.value === state.persona)
    this.setData({
      versionText: `v${b.version} · ${env.envVersion}${b.commit ? ' · ' + b.commit : ''}`,
      personaLabel: env.demoToolsEnabled && persona ? persona.label : ''
    })
  },

  onShow() {
    syncTabBar(this, 4)
    this.load()
  },

  load() {
    return load(
      this,
      'me',
      async () => {
        const me = await api.user.me()
        const s = me.stats
        me.user.initial = (me.user.nickname || '?').slice(0, 1)
        me.shortcutCounts = ORDER_SHORTCUTS.map((x) => (x.status === 'all' ? 0 : s.orderCounts[x.status] || 0))
        const menus = [
          { key: 'pets', label: '我的宠物', value: s.petCount ? `${s.petCount} 只` : '去添加' },
          { key: 'passport', label: '携宠护照', value: `${s.placeCount} 处足迹` },
          { key: 'favorites', label: '我的收藏', value: String(s.favoriteCount) },
          { key: 'coupons', label: '优惠券', value: s.usableCoupons ? `${s.usableCoupons} 张可用` : '' },
          { key: 'messages', label: '消息通知', value: s.unreadMessages ? `${s.unreadMessages} 条未读` : '', hot: s.unreadMessages > 0 },
          { key: 'enrollments', label: '我的活动报名', value: '' },
          { key: 'points', label: '积分中心', value: `${me.user.points} 分` },
          { key: 'settings', label: '设置与隐私', value: '' }
        ]
        if (me.user.role === 'verifier') menus.unshift({ key: 'verify', label: '核销工作台', value: '商户' })
        if (me.user.role === 'reviewer') menus.unshift({ key: 'review', label: '报名审核工作台', value: '审核员' })
        this.setData({ menus })
        return me
      },
      (d) => !d
    )
  },

  openOrders(e) {
    const status = e.currentTarget.dataset.status
    wx.navigateTo({ url: `/pkg-order/pages/order-list/order-list?status=${status}` })
  },

  onMenu(e) {
    const key = e.currentTarget.dataset.key
    if (key === 'points') return wx.navigateTo({ url: '/pkg-service/pages/points/points' })
    if (key === 'enrollments') return wx.navigateTo({ url: '/pkg-order/pages/activity-list/activity-list?tab=mine' })
    const item = this.data.menus.find((m) => m.key === key)
    comingSoon(item.label, item.key === 'verify' || item.key === 'review' ? 'M2' : 'M1')
  },

  /** 连点版本号 5 次进入演示控制台（仅开发版 / 体验版） */
  onVersionTap() {
    if (!env.demoToolsEnabled) return
    const now = Date.now()
    this.taps = (this.taps || []).filter((t) => now - t < 2000).concat(now)
    if (this.taps.length >= 5) {
      this.taps = []
      wx.navigateTo({ url: '/pages/debug/debug' })
    }
  }
})
