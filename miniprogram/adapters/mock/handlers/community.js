const { paginate, notFound, coverOf } = require('../helpers')

function authorOf(ctx, id) {
  const u = ctx.db.get('users', id)
  return u ? { _id: u._id, nickname: u.nickname, avatar: u.avatar, level: u.level } : { _id: id, nickname: '已注销用户', avatar: '', level: 0 }
}

function summarize(note, ctx, likedSet) {
  const pet = note.petId ? ctx.db.get('pets', note.petId) : null
  return {
    _id: note._id,
    title: note.title,
    cover: coverOf(note),
    isVideo: Boolean(note.video),
    imageCount: note.images.length,
    topics: note.topics,
    author: authorOf(ctx, note.authorId),
    petName: pet ? pet.name : '',
    likeCount: note.likeCount,
    commentCount: note.commentCount,
    liked: likedSet ? likedSet[note._id] === true : false,
    status: note.status,
    createdAt: note.createdAt
  }
}

function likedSetOf(ctx) {
  const set = {}
  if (!ctx.user) return set
  ctx.db.where('relations', (r) => r.userId === ctx.user._id && r.type === 'like_note').forEach((r) => {
    set[r.targetId] = true
  })
  return set
}

module.exports = {
  topics(payload, ctx) {
    const counts = {}
    ctx.db.where('notes', (n) => n.status === 'published').forEach((n) => {
      n.topics.forEach((t) => {
        counts[t] = (counts[t] || 0) + 1
      })
    })
    return Object.keys(counts)
      .map((t) => ({ name: t, count: counts[t] }))
      .sort((a, b) => b.count - a.count)
  },

  /** payload: { topic, authorId, page, pageSize } */
  feed(payload, ctx) {
    const isSelf = ctx.user && payload.authorId === ctx.user._id
    let rows = ctx.db.where('notes', (n) => n.status === 'published' || (isSelf && n.authorId === ctx.user._id && n.status !== 'removed'))
    if (payload.topic && payload.topic !== 'all') rows = rows.filter((n) => n.topics.indexOf(payload.topic) >= 0)
    if (payload.authorId) rows = rows.filter((n) => n.authorId === payload.authorId)
    const liked = likedSetOf(ctx)
    const list = rows.slice().sort((a, b) => b.createdAt - a.createdAt).map((n) => summarize(n, ctx, liked))
    return paginate(list, payload.page, payload.pageSize || 10)
  },

  detail(payload, ctx) {
    const note = ctx.db.get('notes', payload.id)
    const isAuthor = note && ctx.user && note.authorId === ctx.user._id
    if (!note || (note.status !== 'published' && !isAuthor)) throw notFound('笔记')
    const comments = ctx.db
      .where('comments', (c) => c.noteId === note._id && c.status === 'published')
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20)
      .map((c) => Object.assign({}, c, { author: authorOf(ctx, c.authorId) }))
    const place = note.placeId ? ctx.db.get('places', note.placeId) : null
    return Object.assign({}, note, summarize(note, ctx, likedSetOf(ctx)), {
      images: note.images,
      video: note.video,
      content: note.content,
      rejectReason: note.rejectReason,
      place: place ? { _id: place._id, name: place.name } : null,
      comments
    })
  }
}
