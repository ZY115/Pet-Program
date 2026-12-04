/** 活动列表：按状态筛选；"我的报名"看自己的报名凭证 */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { price, date } = require('../../../utils/format')

const TABS = [
  { key: 'all', label: '全部活动' },
  { key: 'enrolling', label: '报名中' },
  { key: 'ongoing', label: '进行中' },
  { key: 'ended', label: '已结束' },
  { key: 'mine', label: '我的报名' }
]
const TONE = { enrolling: 'accent', full: 'gray', closed: 'gray', ongoing: 'green', ended: 'gray' }

function decorate(a) {
  return Object.assign(a, {
    timeText: date(a.startAt, 'MM-DD HH:mm'),
    priceText: price(a.priceFen),
    tone: TONE[a.status] || 'gray'
  })
}

Page({
  data: { tabs: TABS, tab: 'all', list: null, listStatus: 'loading', listError: '' },

  onLoad(query) {
    if (query.tab) this.setData({ tab: query.tab })
  },

  onShow() {
    this.load()
  },

  load() {
    const tab = this.data.tab
    return load(this, 'list', async () => {
      if (tab === 'mine') {
        const res = await api.activity.mine({ pageSize: 50 })
        return res.list.map((e) => Object.assign(decorate(e.activity), { key: e._id, enrollmentId: e._id, myStatus: e.status, myStatusText: e.statusText }))
      }
      const res = await api.activity.list({ status: tab, pageSize: 50 })
      return res.list.map((a) => Object.assign(decorate(a), { key: a._id }))
    })
  },

  onTab(e) {
    this.setData({ tab: e.currentTarget.dataset.key })
    this.load()
  },

  open(e) {
    const { id, enrollment } = e.currentTarget.dataset
    if (enrollment) wx.navigateTo({ url: `/pkg-order/pages/enrollment/enrollment?id=${enrollment}` })
    else wx.navigateTo({ url: `/pkg-order/pages/activity-detail/activity-detail?id=${id}` })
  }
})
