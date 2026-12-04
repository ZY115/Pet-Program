/**
 * 报名凭证（需求原文第四节：资格审核、电子核销、点位打卡）
 *   审核中：每 2 秒自动刷新，出结果后停止
 *   报名成功：出示二维码，现场工作人员扫码核销（演示提供"模拟现场核销"）
 *   已核销：到点位 500m 内打卡得积分；不在范围时可"模拟到达"演示成功效果
 */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { date, price } = require('../../../utils/format')
const { distanceMeters, formatDistance } = require('../../../utils/geo')

const POLL_MS = 2000
const STEPS = ['报名', '资格审核', '现场核销', '点位打卡']

function stepIndex(en) {
  if (en.status === 'verified') return en.checkedPoints.length >= en.points.length ? 4 : 3
  if (en.status === 'approved') return 2
  if (en.status === 'reviewing' || en.status === 'rejected') return 1
  return 0
}

Page({
  data: { en: null, enStatus: 'loading', enError: '', steps: STEPS, loc: null, busyIndex: -1 },

  onLoad(query) {
    this.id = query.id
  },

  onShow() {
    this.refresh(true)
  },

  onHide() {
    this.stopPoll()
  },

  onUnload() {
    this.stopPoll()
  },

  async refresh(withLoader) {
    const task = async () => {
      const [en, loc] = await Promise.all([api.activity.enrollment(this.id), api.location.getCurrent()])
      en.qrText = `LSH-EN|${en._id}|${en.verifyCode}`
      en.codeText = en.verifyCode.replace(/(\d{4})(\d{4})/, '$1 $2')
      en.createdText = date(en.createdAt, 'MM-DD HH:mm')
      en.verifiedText = en.verifiedAt ? date(en.verifiedAt, 'MM-DD HH:mm') : ''
      en.payText = en.paid ? `已付 ${price(en.payFen)}（模拟支付）` : '免费'
      if (en.activity) en.activity.timeText = `${date(en.activity.startAt, 'MM-DD HH:mm')} · `
      en.step = stepIndex(en)
      en.points = en.points.map((p) => {
        const d = loc && p.location ? distanceMeters(loc, p.location) : null
        return Object.assign(p, { distanceText: d === null ? '' : formatDistance(d), inRange: d !== null && d <= en.checkinRadiusM })
      })
      en.doneCount = en.points.filter((p) => p.checked).length
      this.setData({ loc })
      return en
    }
    if (withLoader) await load(this, 'en', task)
    else {
      try {
        this.setData({ en: await task() })
      } catch (e) {
        // 轮询失败不打断页面
      }
    }
    if (this.data.en && this.data.en.status === 'reviewing') this.startPoll()
    else this.stopPoll()
  },

  startPoll() {
    if (this.timer) return
    this.timer = setInterval(() => this.refresh(false), POLL_MS)
  },

  stopPoll() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  },

  /** 演示：模拟现场工作人员扫码核销 */
  async simulateVerify() {
    try {
      await api.activity.verify(this.id)
      wx.showToast({ title: '核销成功', icon: 'success' })
      this.refresh(false)
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '核销失败', icon: 'none' })
    }
  },

  async checkin(e) {
    const index = Number(e.currentTarget.dataset.index)
    this.setData({ busyIndex: index })
    try {
      const res = await api.activity.checkin(this.id, index)
      if (res.ok) {
        wx.showToast({ title: res.points ? `打卡成功 +${res.points} 积分` : '打卡成功', icon: 'none' })
        await this.refresh(false)
      } else {
        const point = this.data.en.points[index]
        wx.showModal({
          title: '还没到打卡点',
          content: `${res.reason}\n\n演示时可点"模拟到达"，把定位设为该点位后再打卡。`,
          confirmText: '模拟到达',
          success: (r) => {
            if (!r.confirm) return
            api.location.simulateArrive({ lat: point.location.lat, lng: point.location.lng, name: point.name })
            this.refresh(false)
          }
        })
      }
    } catch (err) {
      wx.showToast({ title: (err && err.msg) || '打卡失败', icon: 'none' })
    }
    this.setData({ busyIndex: -1 })
  },

  cancel() {
    wx.showModal({
      title: '取消报名',
      content: '取消后名额将释放给其他人。',
      confirmColor: '#E5484D',
      success: async (r) => {
        if (!r.confirm) return
        try {
          await api.activity.cancel(this.id)
          wx.showToast({ title: '已取消', icon: 'none' })
          this.refresh(false)
        } catch (e) {
          wx.showToast({ title: (e && e.msg) || '取消失败', icon: 'none' })
        }
      }
    })
  },

  openActivity() {
    wx.redirectTo({ url: `/pkg-order/pages/activity-detail/activity-detail?id=${this.data.en.activityId}` })
  },

  openPlace(e) {
    wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${e.currentTarget.dataset.id}` })
  },

  openPoints() {
    wx.navigateTo({ url: '/pkg-service/pages/points/points' })
  }
})
