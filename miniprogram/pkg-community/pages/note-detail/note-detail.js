const api = require('../../../services/index')
const clock = require('../../../utils/clock')
const { load } = require('../../../utils/loader')
const { relative } = require('../../../utils/format')

Page({
  data: { note: null, noteStatus: 'loading', noteError: '' },

  onLoad(query) {
    this.id = query.id
    this.load()
  },

  load() {
    return load(this, 'note', async () => {
      const n = await api.community.detail(this.id)
      const now = clock.now()
      n.timeText = relative(n.createdAt, now)
      n.comments = n.comments.map((c) => Object.assign(c, { timeText: relative(c.createdAt, now) }))
      return n
    })
  }
})
