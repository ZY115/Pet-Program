const api = require('../../../services/index')
const { load, comingSoon } = require('../../../utils/loader')

const KINDS = [
  { kind: 'wiki', label: '养宠百科' },
  { kind: 'emergency', label: '应急指南' },
  { kind: 'policy', label: '政策资讯' },
  { kind: 'civility', label: '文明宣导' }
]
const STAGES = [
  { value: 'all', label: '全部阶段' },
  { value: 'puppy', label: '幼犬' },
  { value: 'adult', label: '成犬' },
  { value: 'senior', label: '老年犬' }
]

Page({
  data: { kinds: KINDS, stages: STAGES, kind: 'wiki', stage: 'all', articles: null, articlesStatus: 'loading', articlesError: '' },

  onLoad(query) {
    this.setData({ kind: query.kind || 'wiki' })
    this.load()
  },

  load() {
    const kindDef = KINDS.find((k) => k.kind === this.data.kind)
    wx.setNavigationBarTitle({ title: kindDef ? kindDef.label : '养宠百科' })
    return load(this, 'articles', () => api.article.list({ kind: this.data.kind, stage: this.data.kind === 'wiki' ? this.data.stage : 'all', pageSize: 50 }))
  },

  onKind(e) {
    this.setData({ kind: e.currentTarget.dataset.kind, stage: 'all' })
    this.load()
  },

  onStage(e) {
    this.setData({ stage: e.currentTarget.dataset.value })
    this.load()
  },

  openArticle(e) {
    const item = this.data.articles.list.find((a) => a._id === e.currentTarget.dataset.id)
    if (item && item.externalLink) {
      wx.showModal({ title: item.title, content: item.externalLink.label, showCancel: false })
      return
    }
    comingSoon('文章详情')
  }
})
