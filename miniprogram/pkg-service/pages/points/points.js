/**
 * 积分中心（需求原文第六节）：余额、等级与成长值、今日进度（每日封顶）、签到、赚积分规则、积分明细。
 */
const api = require('../../../services/index')
const clock = require('../../../utils/clock')
const { load } = require('../../../utils/loader')
const { relative } = require('../../../utils/format')

Page({
  data: { summary: null, summaryStatus: 'loading', summaryError: '', ledger: [], signing: false },

  onShow() {
    this.load()
  },

  async load() {
    await load(this, 'summary', async () => decorate(await api.points.summary()))
    this.loadLedger()
  },

  async loadLedger() {
    try {
      const res = await api.points.ledger({ pageSize: 30 })
      const now = clock.now()
      this.setData({
        ledger: res.list.map((e) => Object.assign(e, { timeText: relative(e.createdAt, now), sign: e.points > 0 ? '+' : '', plus: e.points > 0 }))
      })
    } catch (e) {
      this.setData({ ledger: [] })
    }
  },

  async signIn() {
    if (this.data.signing || this.data.summary.signedToday) return
    this.setData({ signing: true })
    try {
      const res = await api.points.signIn()
      wx.showToast({ title: res.granted ? `签到成功 +${res.points}` : res.reason, icon: 'none' })
      this.setData({ summary: decorate(res.summary) })
      this.loadLedger()
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '签到失败', icon: 'none' })
    }
    this.setData({ signing: false })
  },

  openMall() {
    wx.navigateTo({ url: '/pkg-service/pages/mall/mall' })
  }
})

function decorate(s) {
  const span = s.nextLevelGrowth ? s.nextLevelGrowth - s.levelBaseGrowth : 1
  return Object.assign(s, {
    levelPct: s.nextLevelGrowth ? Math.min(100, Math.round(((s.growth - s.levelBaseGrowth) / span) * 100)) : 100,
    todayPct: Math.min(100, Math.round((s.todayEarned / s.dailyCap) * 100)),
    toNext: s.nextLevelGrowth ? s.nextLevelGrowth - s.growth : 0
  })
}
