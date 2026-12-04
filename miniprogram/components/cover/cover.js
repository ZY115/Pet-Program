/**
 * 图片占位：有 url 显示图片（懒加载），没有 url 显示色块 + 文字。
 * ratio=true 时按图片原始宽高比撑开（瀑布流用），否则填满父容器。
 */
Component({
  properties: {
    image: { type: Object, value: null },
    text: { type: String, value: '' },
    color: { type: String, value: '' },
    ratio: { type: Boolean, value: false },
    radius: { type: String, value: '0' }
  },
  data: { url: '', padTop: '75%' },
  observers: {
    image(img) {
      const w = img && img.w ? img.w : 4
      const h = img && img.h ? img.h : 3
      this.setData({ url: (img && img.url) || '', padTop: `${((h / w) * 100).toFixed(2)}%` })
    }
  }
})
