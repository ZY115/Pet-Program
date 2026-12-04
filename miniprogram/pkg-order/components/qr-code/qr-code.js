/** 二维码（canvas 2d 绘制，可被真实扫码识别）。库：qrcode-generator（MIT） */
const qrcode = require('../../libs/qrcode')

function pixelRatio() {
  try {
    return (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()).pixelRatio || 2
  } catch (e) {
    return 2
  }
}

Component({
  properties: {
    text: { type: String, value: '' },
    dim: { type: Boolean, value: false }
  },
  observers: {
    'text, dim'() {
      this.draw()
    }
  },
  lifetimes: {
    ready() {
      this.isReady = true
      this.draw()
    }
  },
  methods: {
    draw() {
      if (!this.isReady || !this.data.text) return
      this.createSelectorQuery()
        .select('#qr')
        .fields({ node: true, size: true })
        .exec((res) => {
          const r = res && res[0]
          if (!r || !r.node) return
          const dpr = pixelRatio()
          r.node.width = r.width * dpr
          r.node.height = r.height * dpr
          const ctx = r.node.getContext('2d')
          ctx.scale(dpr, dpr)
          const qr = qrcode(0, 'M')
          qr.addData(this.data.text)
          qr.make()
          const n = qr.getModuleCount()
          const quiet = 2
          const cell = r.width / (n + quiet * 2)
          ctx.fillStyle = '#FFFFFF'
          ctx.fillRect(0, 0, r.width, r.height)
          ctx.fillStyle = this.data.dim ? '#C8D0CB' : '#1F2A24'
          for (let row = 0; row < n; row++) {
            for (let col = 0; col < n; col++) {
              if (qr.isDark(row, col)) ctx.fillRect((col + quiet) * cell, (row + quiet) * cell, Math.ceil(cell), Math.ceil(cell))
            }
          }
        })
    }
  }
})
