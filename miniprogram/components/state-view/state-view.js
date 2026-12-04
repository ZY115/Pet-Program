/** 统一的 加载中 / 出错 / 空 / 正常 四态容器（建设方案：统一空状态、加载态与异常态） */
Component({
  properties: {
    status: { type: String, value: 'loading' },
    errorMsg: { type: String, value: '' },
    emptyText: { type: String, value: '这里还是空的' },
    emptyDesc: { type: String, value: '' },
    skeletonRows: { type: Number, value: 3 }
  },
  data: { rows: [0, 1, 2] },
  observers: {
    skeletonRows(n) {
      this.setData({ rows: Array.from({ length: n }, (_, i) => i) })
    }
  },
  methods: {
    onRetry() {
      this.triggerEvent('retry')
    }
  }
})
