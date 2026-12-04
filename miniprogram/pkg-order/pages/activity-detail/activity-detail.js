/**
 * 活动详情与报名（需求原文第四节：在线报名、资格审核）。
 * 需资格审核的活动要上传疫苗证明；收费活动走"模拟支付"（不产生真实扣款）。
 */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { price, date } = require('../../../utils/format')
const { wxp } = require('../../../utils/wxp')

const ACTIVE = ['reviewing', 'approved', 'verified']

Page({
  data: {
    activity: null,
    activityStatus: 'loading',
    activityError: '',
    pets: [],
    sheet: false,
    petIndex: 0,
    proof: '',
    submitting: false
  },

  onLoad(query) {
    this.id = query.id
    api.user.pets().then((pets) => this.setData({ pets })).catch(() => {})
  },

  onShow() {
    this.load()
  },

  load() {
    return load(this, 'activity', async () => {
      const a = await api.activity.detail(this.id)
      a.timeText = `${date(a.startAt, 'MM-DD HH:mm')} – ${date(a.endAt, a.endAt - a.startAt > 86400e3 ? 'MM-DD HH:mm' : 'HH:mm')}`
      a.deadlineText = date(a.enrollDeadline, 'MM-DD HH:mm')
      a.priceText = price(a.priceFen)
      a.hasActive = Boolean(a.myEnrollment && ACTIVE.indexOf(a.myEnrollment.status) >= 0)
      wx.setNavigationBarTitle({ title: a.typeName })
      return a
    })
  },

  openPlace(e) {
    const id = e.currentTarget.dataset.id
    if (id) wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${id}` })
  },

  openEnrollment() {
    wx.navigateTo({ url: `/pkg-order/pages/enrollment/enrollment?id=${this.data.activity.myEnrollment._id}` })
  },

  openSheet() {
    this.setData({ sheet: true, proof: '', petIndex: 0 })
  },

  closeSheet() {
    this.setData({ sheet: false })
  },

  noop() {},

  pickPet(e) {
    this.setData({ petIndex: Number(e.currentTarget.dataset.index) })
  },

  async chooseProof() {
    try {
      const res = await wxp('chooseMedia', { count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['compressed'] })
      this.setData({ proof: res.tempFiles[0].tempFilePath })
    } catch (e) {
      if (!/cancel/i.test((e && e.errMsg) || '')) wx.showToast({ title: '选择图片失败', icon: 'none' })
    }
  },

  /** 收费活动先"模拟支付"，再提交报名 */
  async submit() {
    const a = this.data.activity
    if (a.needReview && !this.data.proof) {
      wx.showToast({ title: '请先上传疫苗证明', icon: 'none' })
      return
    }
    if (a.priceFen > 0) {
      const confirm = await wxp('showModal', {
        title: '模拟支付',
        content: `报名费 ${a.priceText}\n（演示环境，不产生真实扣款）`,
        confirmText: '确认支付',
        confirmColor: '#FF8A3D'
      })
      if (!confirm.confirm) return
    }
    this.setData({ submitting: true })
    try {
      const pet = this.data.pets[this.data.petIndex]
      const en = await api.activity.enroll({ id: a._id, petId: pet ? pet._id : null, proofImage: this.data.proof || null })
      this.setData({ sheet: false, submitting: false })
      wx.showToast({ title: en.status === 'reviewing' ? '已提交，等待审核' : '报名成功', icon: 'success' })
      setTimeout(() => wx.navigateTo({ url: `/pkg-order/pages/enrollment/enrollment?id=${en._id}` }), 600)
    } catch (e) {
      this.setData({ submitting: false })
      wx.showToast({ title: (e && (e.msg || e.message)) || '报名失败', icon: 'none' })
    }
  },

  onShareAppMessage() {
    const a = this.data.activity
    return { title: a ? a.title : '携宠活动', path: `/pkg-order/pages/activity-detail/activity-detail?id=${this.id}` }
  }
})
