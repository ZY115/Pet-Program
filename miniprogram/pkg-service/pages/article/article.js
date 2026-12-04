/** 百科 / 政策 / 应急文章详情（正文为演示占位，正式内容需兽医审核） */
const api = require('../../../services/index')
const { load } = require('../../../utils/loader')
const { date } = require('../../../utils/format')
const { SIZE } = require('../../../utils/labels')

const KIND_TEXT = { wiki: '养宠百科', policy: '政策资讯', emergency: '应急指南', civility: '文明宣导' }
const STAGE_TEXT = { puppy: '幼犬', adult: '成犬', senior: '老年犬' }

Page({
  data: { article: null, articleStatus: 'loading', articleError: '' },

  onLoad(query) {
    this.id = query.id
    this.load()
  },

  load() {
    return load(this, 'article', async () => {
      const a = await api.article.detail(this.id)
      a.kindText = KIND_TEXT[a.kind]
      a.dateText = date(a.publishedAt, 'YYYY-MM-DD')
      a.tags = [a.topic].concat(a.stages.map((s) => STAGE_TEXT[s]), a.sizes.length < 3 ? a.sizes.map((s) => SIZE[s]) : []).filter(Boolean)
      wx.setNavigationBarTitle({ title: a.kindText })
      return a
    })
  },

  onShareAppMessage() {
    const a = this.data.article
    return { title: a ? a.title : '养宠百科', path: `/pkg-service/pages/article/article?id=${this.id}` }
  }
})
