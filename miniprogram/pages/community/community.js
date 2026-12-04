const api = require('../../services/index')
const { syncTabBar } = require('../../utils/tabbar')
const bus = require('../../utils/bus')
const { count } = require('../../utils/format')

const PAGE_SIZE = 10

Page({
  data: {
    topics: [],
    topic: 'all',
    left: [],
    right: [],
    status: 'loading',
    errorMsg: '',
    hasMore: true,
    loadingMore: false
  },

  onLoad() {
    this.offPublished = bus.on('note:published', () => {
      this.needReload = true
    })
    api.community
      .topics()
      .then((topics) => this.setData({ topics: [{ name: 'all', label: '推荐' }].concat(topics.slice(0, 8).map((t) => ({ name: t.name, label: t.name }))) }))
      .catch(() => this.setData({ topics: [{ name: 'all', label: '推荐' }] }))
    this.reload()
  },

  onShow() {
    syncTabBar(this, 3)
    if (this.needReload) {
      this.needReload = false
      this.reload()
    }
  },

  onUnload() {
    if (this.offPublished) this.offPublished()
  },

  async onPullDownRefresh() {
    await this.reload()
    wx.stopPullDownRefresh()
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.loadingMore && this.data.status === 'ok') this.fetch(false)
  },

  reload() {
    this.page = 0
    this.heights = [0, 0]
    this.setData({ left: [], right: [], hasMore: true, status: 'loading' })
    return this.fetch(true)
  },

  async fetch(first) {
    this.setData({ loadingMore: !first })
    try {
      const res = await api.community.feed({ topic: this.data.topic, page: this.page + 1, pageSize: PAGE_SIZE })
      this.page = res.page
      // 瀑布流：按估算高度把卡片放进较矮的一列
      const left = []
      const right = []
      res.list.forEach((n) => {
        const item = Object.assign(n, { likeText: count(n.likeCount), badge: n.isVideo ? '视频' : n.imageCount > 1 ? `${n.imageCount} 图` : '' })
        const h = n.cover.h / n.cover.w + 0.45
        if (this.heights[0] <= this.heights[1]) {
          left.push(item)
          this.heights[0] += h
        } else {
          right.push(item)
          this.heights[1] += h
        }
      })
      const empty = first && res.total === 0
      this.setData({
        left: this.data.left.concat(left),
        right: this.data.right.concat(right),
        hasMore: res.hasMore,
        status: empty ? 'empty' : 'ok',
        loadingMore: false
      })
    } catch (e) {
      const msg = (e && (e.msg || e.message)) || '加载失败'
      if (first) this.setData({ status: 'error', errorMsg: msg, loadingMore: false })
      else {
        this.setData({ loadingMore: false })
        wx.showToast({ title: msg, icon: 'none' })
      }
    }
  },

  onTopic(e) {
    const name = e.currentTarget.dataset.name
    if (name === this.data.topic) return
    this.setData({ topic: name })
    this.reload()
  },

  openNote(e) {
    wx.navigateTo({ url: `/pkg-community/pages/note-detail/note-detail?id=${e.currentTarget.dataset.id}` })
  },

  publish() {
    wx.navigateTo({ url: '/pkg-community/pages/publish/publish' })
  }
})
