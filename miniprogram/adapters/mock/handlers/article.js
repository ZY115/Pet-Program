const { paginate, notFound } = require('../helpers')

module.exports = {
  /** payload: { kind: wiki|policy|emergency|civility, stage, size, topic, keyword, page, pageSize } */
  list(payload, ctx) {
    const kw = (payload.keyword || '').trim()
    let rows = ctx.db.all('articles')
    if (payload.kind) rows = rows.filter((a) => a.kind === payload.kind)
    if (payload.stage && payload.stage !== 'all') rows = rows.filter((a) => a.stages.indexOf(payload.stage) >= 0)
    if (payload.size && payload.size !== 'all') rows = rows.filter((a) => a.sizes.indexOf(payload.size) >= 0)
    if (payload.topic && payload.topic !== 'all') rows = rows.filter((a) => a.topic === payload.topic)
    if (kw) rows = rows.filter((a) => a.title.indexOf(kw) >= 0)
    const list = rows
      .slice()
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .map((a) => ({ _id: a._id, kind: a.kind, title: a.title, summary: a.summary, topic: a.topic, stages: a.stages, sizes: a.sizes, readCount: a.readCount, publishedAt: a.publishedAt, externalLink: a.externalLink }))
    return paginate(list, payload.page, payload.pageSize || 20)
  },

  detail(payload, ctx) {
    const a = ctx.db.get('articles', payload.id)
    if (!a) throw notFound('文章')
    return a
  }
}
