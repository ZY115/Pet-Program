/**
 * 积分商城（需求原文第六节：兑换宠物周边、友好商户优惠券、免费体检洗护、活动优先报名资格）。
 * 演示环境：实物只演示兑换流程，不发货。
 */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { wxp } = require('../../../utils/wxp')

const KINDS = [
  { key: 'all', label: '全部' },
  { key: 'coupon', label: '优惠券' },
  { key: 'service', label: '体检洗护' },
  { key: 'privilege', label: '活动特权' },
  { key: 'goods', label: '宠物周边' }
]
const KIND_STYLE = {
  coupon: { color: '#FF8A3D', text: '券' },
  service: { color: '#3C8CE7', text: '护' },
  privilege: { color: '#8A6FD1', text: '特' },
  goods: { color: '#2E8B63', text: '礼' }
}

Page({
  data: { kinds: KINDS, kind: 'all', points: 0, all: [], products: null, productsStatus: 'loading', productsError: '' },

  onShow() {
    this.load()
  },

  async load() {
    const [summary] = await Promise.all([api.points.summary().catch(() => null)])
    if (summary) this.setData({ points: summary.points })
    await load(this, 'products', async () => {
      const list = (await api.points.products()).map((p) => Object.assign(p, KIND_STYLE[p.kind] || KIND_STYLE.goods))
      this.setData({ all: list })
      return this.filter(list, this.data.kind)
    })
  },

  filter(list, kind) {
    return kind === 'all' ? list : list.filter((p) => p.kind === kind)
  },

  onKind(e) {
    const kind = e.currentTarget.dataset.key
    const products = this.filter(this.data.all, kind)
    this.setData({ kind, products, productsStatus: products.length ? 'ok' : 'empty' })
  },

  async exchange(e) {
    const p = this.data.all.find((x) => x._id === e.currentTarget.dataset.id)
    if (!p || p.soldOut) return
    if (!p.affordable) {
      wx.showToast({ title: `积分不足，还差 ${p.pointsCost - this.data.points} 分`, icon: 'none' })
      return
    }
    const ok = await wxp('showModal', {
      title: '确认兑换',
      content: `使用 ${p.pointsCost} 积分兑换「${p.name}」${p.kind === 'goods' ? '\n（演示环境：实物不发货）' : ''}`,
      confirmText: '兑换',
      confirmColor: '#2E8B63'
    })
    if (!ok.confirm) return
    try {
      const res = await api.points.exchange(p._id)
      wx.showToast({ title: res.coupon ? '兑换成功，券已放入券包' : '兑换成功', icon: 'none' })
      this.load()
    } catch (err) {
      wx.showToast({ title: (err && err.msg) || '兑换失败', icon: 'none' })
    }
  }
})
