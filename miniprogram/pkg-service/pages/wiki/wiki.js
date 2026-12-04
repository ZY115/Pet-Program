/**
 * 养宠百科与文明宣导（需求原文第五节）：按幼犬 / 成犬 / 老年犬及犬型分级；
 * 应急指南页置顶"最近的 24 小时宠物急诊"；文明宣导含"蓉城犬管"办理入口。
 */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { SIZE } = require('../../../utils/labels')

const KINDS = [
  { kind: 'wiki', label: '养宠百科' },
  { kind: 'emergency', label: '应急指南' },
  { kind: 'policy', label: '政策资讯' },
  { kind: 'civility', label: '文明宣导' }
]
const STAGES = [
  { value: 'all', label: '全部犬龄' },
  { value: 'puppy', label: '幼犬' },
  { value: 'adult', label: '成犬' },
  { value: 'senior', label: '老年犬' }
]
const SIZES = [{ value: 'all', label: '全部犬型' }].concat(['small', 'medium', 'large'].map((s) => ({ value: s, label: SIZE[s] })))
const STAGE_TEXT = { puppy: '幼犬', adult: '成犬', senior: '老年犬' }

Page({
  data: { kinds: KINDS, stages: STAGES, sizes: SIZES, kind: 'wiki', stage: 'all', size: 'all', keyword: '', er: null, articles: null, articlesStatus: 'loading', articlesError: '' },

  onLoad(query) {
    this.setData({ kind: query.kind || 'wiki' })
    this.load()
  },

  load() {
    const d = this.data
    const kindDef = KINDS.find((k) => k.kind === d.kind)
    wx.setNavigationBarTitle({ title: kindDef ? kindDef.label : '养宠百科' })
    if (d.kind === 'emergency') this.loadER()
    const isWiki = d.kind === 'wiki'
    return load(this, 'articles', async () => {
      const res = await api.article.list({ kind: d.kind, stage: isWiki ? d.stage : 'all', size: isWiki ? d.size : 'all', keyword: d.keyword, pageSize: 50 })
      res.list = res.list.map((a) => {
        const tags = [a.topic].concat(a.stages.map((s) => STAGE_TEXT[s]), a.sizes.length < 3 ? a.sizes.map((s) => SIZE[s]) : [])
        return Object.assign(a, { metaText: tags.concat(`阅读 ${a.readCount}`).filter(Boolean).join(' · ') })
      })
      return res
    })
  },

  async loadER() {
    try {
      const res = await api.place.list({ emergency24h: true, pageSize: 1, sort: 'distance' })
      this.setData({ er: res.list[0] || null })
    } catch (e) {
      this.setData({ er: null })
    }
  },

  onKind(e) {
    this.setData({ kind: e.currentTarget.dataset.kind, stage: 'all', size: 'all', keyword: '', er: null })
    this.load()
  },

  onStage(e) {
    this.setData({ stage: e.currentTarget.dataset.value })
    this.load()
  },

  onSize(e) {
    this.setData({ size: e.currentTarget.dataset.value })
    this.load()
  },

  onSearch(e) {
    this.setData({ keyword: e.detail.value })
    this.load()
  },

  openArticle(e) {
    const item = this.data.articles.list.find((a) => a._id === e.currentTarget.dataset.id)
    if (item && item.externalLink) wx.navigateTo({ url: '/pkg-service/pages/external/external' })
    else wx.navigateTo({ url: `/pkg-service/pages/article/article?id=${e.currentTarget.dataset.id}` })
  },

  openER() {
    wx.navigateTo({ url: `/pkg-place/pages/detail/detail?id=${this.data.er._id}` })
  },

  callER() {
    wx.showModal({ title: '演示号码', content: `${this.data.er.name}\n正式版将直接拨打急诊电话。`, showCancel: false })
  },

  navER() {
    const p = this.data.er
    wx.openLocation({ latitude: p.location.lat, longitude: p.location.lng, name: p.name, scale: 16 })
  }
})
