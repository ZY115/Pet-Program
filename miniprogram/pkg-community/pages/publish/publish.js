/**
 * 发布笔记（报价表 #16、#21）：最多 9 张图或 1 段短视频、标题正文、话题（最多 3 个）、
 * 关联地点与宠物；自动保存草稿；提交后进入审核，通过后出现在宠友圈。
 */
const api = require('../../../services/index')
const bus = require('../../../utils/bus')
const { wxp } = require('../../../utils/wxp')

const DRAFT_KEY = 'draft:note'
const MAX_IMAGES = 9

Page({
  data: {
    images: [],
    video: null,
    title: '',
    content: '',
    topics: [],
    picked: {},
    places: [],
    placeIndex: -1,
    pets: [],
    petIndex: -1,
    submitting: false,
    hasDraft: false
  },

  onLoad() {
    Promise.all([api.community.topics().catch(() => []), api.place.list({ pageSize: 20, sort: 'distance' }).catch(() => ({ list: [] })), api.user.pets().catch(() => [])]).then(
      ([topics, places, pets]) => this.setData({ topics: topics.slice(0, 8).map((t) => t.name), places: places.list, pets })
    )
    const draft = wx.getStorageSync(DRAFT_KEY)
    if (draft && (draft.title || draft.content || (draft.images && draft.images.length))) {
      this.setData(Object.assign({ hasDraft: true }, draft))
    }
  },

  onUnload() {
    if (!this.submitted) this.saveDraft()
  },

  saveDraft() {
    const { images, title, content, picked } = this.data
    if (title || content || images.length) wx.setStorageSync(DRAFT_KEY, { images, title, content, picked })
    else wx.removeStorageSync(DRAFT_KEY)
  },

  clearDraft() {
    wx.removeStorageSync(DRAFT_KEY)
    this.setData({ images: [], video: null, title: '', content: '', picked: {}, hasDraft: false })
  },

  async addMedia() {
    const left = MAX_IMAGES - this.data.images.length
    if (left <= 0 || this.data.video) return
    try {
      const res = await wxp('chooseMedia', { count: left, mediaType: this.data.images.length ? ['image'] : ['image', 'video'], sourceType: ['album', 'camera'], sizeType: ['compressed'], maxDuration: 60 })
      const files = res.tempFiles || []
      if (res.type === 'video' && files[0]) {
        const f = files[0]
        this.setData({ video: { url: f.tempFilePath, cover: { url: f.thumbTempFilePath || '', w: f.width || 750, h: f.height || 1000 }, durationSec: Math.round(f.duration || 0) } })
        return
      }
      const added = files.map((f) => ({ url: f.tempFilePath, w: f.width || 750, h: f.height || 1000 }))
      this.setData({ images: this.data.images.concat(added).slice(0, MAX_IMAGES) })
    } catch (e) {
      if (!/cancel/i.test((e && e.errMsg) || '')) wx.showToast({ title: '选择失败', icon: 'none' })
    }
  },

  removeImage(e) {
    const i = Number(e.currentTarget.dataset.index)
    const images = this.data.images.slice()
    images.splice(i, 1)
    this.setData({ images })
  },

  removeVideo() {
    this.setData({ video: null })
  },

  previewImage(e) {
    wx.previewImage({ urls: this.data.images.map((x) => x.url), current: this.data.images[Number(e.currentTarget.dataset.index)].url })
  },

  onTitle(e) {
    this.setData({ title: e.detail.value })
  },

  onContent(e) {
    this.setData({ content: e.detail.value })
  },

  toggleTopic(e) {
    const t = e.currentTarget.dataset.topic
    const picked = Object.assign({}, this.data.picked)
    if (picked[t]) delete picked[t]
    else if (Object.keys(picked).length >= 3) {
      wx.showToast({ title: '最多选 3 个话题', icon: 'none' })
      return
    } else picked[t] = true
    this.setData({ picked })
  },

  onPlace(e) {
    this.setData({ placeIndex: Number(e.detail.value) })
  },

  onPet(e) {
    const i = Number(e.currentTarget.dataset.index)
    this.setData({ petIndex: this.data.petIndex === i ? -1 : i })
  },

  async submit() {
    const d = this.data
    if (d.submitting) return
    if (!d.title.trim() && !d.content.trim()) {
      wx.showToast({ title: '写点什么吧', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    try {
      const note = await api.community.publish({
        title: d.title,
        content: d.content,
        images: d.video ? [] : d.images,
        video: d.video,
        topics: Object.keys(d.picked),
        placeId: d.placeIndex >= 0 ? d.places[d.placeIndex]._id : null,
        petId: d.petIndex >= 0 ? d.pets[d.petIndex]._id : null
      })
      this.submitted = true
      wx.removeStorageSync(DRAFT_KEY)
      bus.emit('note:published', note)
      wx.showToast({ title: '已提交，审核通过后展示', icon: 'none' })
      setTimeout(() => wx.redirectTo({ url: `/pkg-community/pages/note-detail/note-detail?id=${note._id}` }), 800)
    } catch (e) {
      this.setData({ submitting: false })
      wx.showToast({ title: (e && e.msg) || '发布失败', icon: 'none' })
    }
  }
})
