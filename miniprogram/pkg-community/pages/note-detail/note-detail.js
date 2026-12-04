/**
 * 笔记详情：图片 / 视频、正文、话题、地点；点赞、收藏、评论（互动按规则得积分）。
 * 作者查看自己审核中的笔记时自动刷新，出结果后显示通过 / 未通过原因。
 */
const api = require('../../../services/index')
const clock = require('../../../utils/clock')
const { load } = require('../../../utils/loader')
const { relative, count } = require('../../../utils/format')
const { NOTE_STATUS } = require('../../../utils/labels')

const POLL_MS = 2000

function decorate(n) {
  const now = clock.now()
  n.timeText = relative(n.createdAt, now)
  n.statusText = NOTE_STATUS[n.status]
  n.likeText = count(n.likeCount)
  n.initial = (n.author.nickname || '?').slice(0, 1)
  n.comments = n.comments.map((c) => Object.assign(c, { timeText: relative(c.createdAt, now), initial: (c.author.nickname || '?').slice(0, 1) }))
  return n
}

Page({
  data: { note: null, noteStatus: 'loading', noteError: '', draft: '', sending: false },

  onLoad(query) {
    this.id = query.id
    this.load()
  },

  onUnload() {
    this.stopPoll()
  },

  async load() {
    await load(this, 'note', async () => decorate(await api.community.detail(this.id)))
    this.watchReview()
  },

  async refresh() {
    try {
      this.setData({ note: decorate(await api.community.detail(this.id)) })
    } catch (e) {
      // 轮询失败不打断页面
    }
    this.watchReview()
  },

  watchReview() {
    const n = this.data.note
    if (n && n.status === 'reviewing') {
      if (!this.timer) this.timer = setInterval(() => this.refresh(), POLL_MS)
    } else {
      if (this.timer && n && n.status === 'published') wx.showToast({ title: '审核通过，已发布 +10 积分', icon: 'none' })
      this.stopPoll()
    }
  },

  stopPoll() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  },

  previewImage(e) {
    const urls = this.data.note.images.filter((x) => x.url).map((x) => x.url)
    if (urls.length) wx.previewImage({ urls, current: urls[Number(e.currentTarget.dataset.index)] || urls[0] })
  },

  ensurePublished() {
    if (this.data.note.status !== 'published') {
      wx.showToast({ title: '笔记审核通过后才能互动', icon: 'none' })
      return false
    }
    return true
  },

  async like() {
    if (!this.ensurePublished()) return
    try {
      const res = await api.community.like(this.id)
      this.setData({ 'note.liked': res.liked, 'note.likeCount': res.likeCount, 'note.likeText': count(res.likeCount) })
      if (res.award && res.award.granted) wx.showToast({ title: `+${res.award.points} 积分`, icon: 'none' })
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '操作失败', icon: 'none' })
    }
  },

  async favorite() {
    if (!this.ensurePublished()) return
    try {
      const res = await api.community.favorite(this.id)
      this.setData({ 'note.favorited': res.favorited, 'note.favoriteCount': res.favoriteCount })
      wx.showToast({ title: res.favorited ? '已收藏' : '已取消收藏', icon: 'none' })
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '操作失败', icon: 'none' })
    }
  },

  onDraft(e) {
    this.setData({ draft: e.detail.value })
  },

  async send() {
    if (this.data.sending || !this.ensurePublished()) return
    const text = this.data.draft.trim()
    if (!text) return
    this.setData({ sending: true })
    try {
      const res = await api.community.comment(this.id, text)
      const c = Object.assign(res.comment, { timeText: '刚刚', initial: (res.comment.author.nickname || '?').slice(0, 1) })
      this.setData({ draft: '', 'note.comments': [c].concat(this.data.note.comments), 'note.commentCount': res.commentCount })
      wx.showToast({ title: res.award && res.award.granted ? `评论成功 +${res.award.points} 积分` : '评论成功', icon: 'none' })
    } catch (e) {
      wx.showToast({ title: (e && e.msg) || '评论失败', icon: 'none' })
    }
    this.setData({ sending: false })
  },

  openPlace() {
    wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${this.data.note.place._id}` })
  },

  onShareAppMessage() {
    const n = this.data.note
    return { title: n ? n.title : '宠友圈', path: `/pkg-community/pages/note-detail/note-detail?id=${this.id}` }
  }
})
