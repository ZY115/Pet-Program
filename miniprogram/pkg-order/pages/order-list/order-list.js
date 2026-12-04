const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { price, date } = require('../../../utils/format')

const TABS = [
  { status: 'all', label: '全部' },
  { status: 'pending_pay', label: '待支付' },
  { status: 'paid', label: '待使用' },
  { status: 'verified', label: '已核销' },
  { status: 'refunding', label: '退款中' },
  { status: 'cancelled', label: '已取消' }
]

Page({
  data: { tabs: TABS, status: 'all', orders: null, ordersStatus: 'loading', ordersError: '' },

  onLoad(query) {
    this.setData({ status: query.status || 'all' })
    this.load()
  },

  load() {
    return load(this, 'orders', async () => {
      const res = await api.order.list({ status: this.data.status, pageSize: 50 })
      res.list = res.list.map((o) => Object.assign(o, { payText: price(o.payFen), timeText: date(o.createdAt) }))
      return res
    })
  },

  onTab(e) {
    this.setData({ status: e.currentTarget.dataset.status })
    this.load()
  }
})
