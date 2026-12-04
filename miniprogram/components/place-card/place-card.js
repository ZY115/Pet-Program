const { price } = require('../../utils/format')

Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    place: { type: Object, value: null },
    showAction: { type: Boolean, value: false }
  },
  data: { priceText: '' },
  observers: {
    place(p) {
      this.setData({ priceText: p && p.minPriceFen ? `${price(p.minPriceFen)} 起` : '' })
    }
  },
  methods: {
    onTap() {
      const p = this.data.place
      if (!p) return
      this.triggerEvent('open', { id: p._id })
      wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${p._id}` })
    }
  }
})
