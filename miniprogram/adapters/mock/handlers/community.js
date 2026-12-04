/**
 * 宠友圈：信息流 / 详情 / 发布（审核）/ 点赞 / 收藏 / 评论
 */
const { paginate, notFound, coverOf, requireUser, reviewDue, isReviewDue, toggleRelation } = require('../helpers')
const { ApiError } = require('../../../utils/api-error')
const { award } = require('../award')

/** 演示用敏感词（正式版由内容安全接口 + 后台词库判断） */
const SENSITIVE_WORDS = ['加V私聊', '高价收狗', '代办犬证', '私下交易']

function authorOf(ctx, id) {
  const u = ctx.db.get('users', id)
  return u ? { _id: u._id, nickname: u.nickname, avatar: u.avatar, level: u.level } : { _id: id, nickname: '已注销用户', avatar: '', level: 0 }
}

function relationSet(ctx, type) {
  const set = {}
  if (!ctx.user) return set
  ctx.db.where('relations', (r) => r.userId === ctx.user._id && r.type === type).forEach((r) => {
    set[r.targetId] = true
  })
  return set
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
    rejectReason: note.rejectReason,
    createdAt: note.createdAt
  }
}

/** 审核到期出结果；通过时发放"发布动态"积分 */
function settle(note, ctx) {
  if (note.status !== 'reviewing' || !isReviewDue(note)) return note
  if (note.sensitiveHits && note.sensitiveHits.length) {
    ctx.db.update('notes', note._id, { status: 'rejected', rejectReason: `命中敏感词：${note.sensitiveHits.join('、')}` })
  } else if (ctx.reviewResult === 'approve') {
    ctx.db.update('notes', note._id, { status: 'published' })
    if (ctx.user && ctx.user._id === note.authorId) {
      ctx.db.update('notes', note._id, { award: award(ctx, 'publish_note') })
    }
  } else if (ctx.reviewResult === 'reject') {
    ctx.db.update('notes', note._id, { status: 'rejected', rejectReason: '图片与携宠出行无关（演示）' })
  } else {
    ctx.db.update('notes', note._id, { status: 'removed', rejectReason: '违规内容下架（演示）' })
  }
  return note
}

function settleMine(ctx) {
  if (!ctx.user) return
  ctx.db.where('notes', (n) => n.authorId === ctx.user._id && n.status === 'reviewing').forEach((n) => settle(n, ctx))
}

function getNote(ctx, id) {
  const note = ctx.db.get('notes', id)
  if (!note) throw notFound('笔记')
  return settle(note, ctx)
}

module.exports = {
  SENSITIVE_WORDS,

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
    settleMine(ctx)
    const isSelf = ctx.user && payload.authorId === ctx.user._id
    let rows = ctx.db.where('notes', (n) => n.status === 'published' || (isSelf && n.authorId === ctx.user._id && n.status !== 'removed'))
    if (payload.topic && payload.topic !== 'all') rows = rows.filter((n) => n.topics.indexOf(payload.topic) >= 0)
    if (payload.authorId) rows = rows.filter((n) => n.authorId === payload.authorId)
    const liked = relationSet(ctx, 'like_note')
    const list = rows.slice().sort((a, b) => b.createdAt - a.createdAt).map((n) => summarize(n, ctx, liked))
    return paginate(list, payload.page, payload.pageSize || 10)
  },

  detail(payload, ctx) {
    const note = getNote(ctx, payload.id)
    const isAuthor = ctx.user && note.authorId === ctx.user._id
    if (note.status !== 'published' && !isAuthor) throw notFound('笔记')
    const comments = ctx.db
      .where('comments', (c) => c.noteId === note._id && c.status === 'published')
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 30)
      .map((c) => Object.assign({}, c, { author: authorOf(ctx, c.authorId) }))
    const place = note.placeId ? ctx.db.get('places', note.placeId) : null
    return Object.assign({}, note, summarize(note, ctx, relationSet(ctx, 'like_note')), {
      images: note.images,
      video: note.video,
      content: note.content,
      favorited: relationSet(ctx, 'fav_note')[note._id] === true,
      isAuthor: Boolean(isAuthor),
      place: place ? { _id: place._id, name: place.name } : null,
      comments
    })
  },

  /** 发布：{ title, content, images: [{ url, w, h }], topics, placeId, petId }，进入审核 */
  publish(payload, ctx) {
    const user = requireUser(ctx)
    const title = (payload.title || '').trim()
    const content = (payload.content || '').trim()
    const images = payload.images || []
    if (!title && !content) throw new ApiError(400, '标题和正文至少填写一项')
    if (title.length > 30) throw new ApiError(400, '标题不超过 30 字')
    if (content.length > 1000) throw new ApiError(400, '正文不超过 1000 字')
    if (images.length > 9) throw new ApiError(400, '最多 9 张图片')
    const text = title + content
    const hits = SENSITIVE_WORDS.filter((w) => text.indexOf(w) >= 0)
    const note = ctx.db.insert('notes', {
      authorId: user._id,
      petId: payload.petId || null,
      title: title || content.slice(0, 20),
      content,
      images: payload.video ? [] : images,
      video: payload.video || null,
      topics: (payload.topics || []).slice(0, 3),
      placeId: payload.placeId || null,
      likeCount: 0,
      commentCount: 0,
      favoriteCount: 0,
      status: 'reviewing',
      rejectReason: '',
      sensitiveHits: hits,
      reviewDueReal: reviewDue(),
      createdAt: ctx.now
    })
    return summarize(note, ctx)
  },

  /** 点赞 / 取消点赞；点赞时按规则发放"评论点赞"积分 */
  like(payload, ctx) {
    requireUser(ctx)
    const note = getNote(ctx, payload.id)
    const liked = toggleRelation(ctx, 'like_note', note._id)
    ctx.db.update('notes', note._id, { likeCount: Math.max(0, note.likeCount + (liked ? 1 : -1)) })
    const pts = liked ? award(ctx, 'comment_like') : null
    return { liked, likeCount: note.likeCount, award: pts }
  },

  favorite(payload, ctx) {
    requireUser(ctx)
    const note = getNote(ctx, payload.id)
    const favorited = toggleRelation(ctx, 'fav_note', note._id)
    ctx.db.update('notes', note._id, { favoriteCount: Math.max(0, note.favoriteCount + (favorited ? 1 : -1)) })
    return { favorited, favoriteCount: note.favoriteCount }
  },

  comment(payload, ctx) {
    const user = requireUser(ctx)
    const note = getNote(ctx, payload.id)
    const content = (payload.content || '').trim()
    if (!content) throw new ApiError(400, '评论不能为空')
    if (content.length > 200) throw new ApiError(400, '评论不超过 200 字')
    if (SENSITIVE_WORDS.some((w) => content.indexOf(w) >= 0)) throw new ApiError(400, '评论包含敏感词，请修改后再发')
    const c = ctx.db.insert('comments', { noteId: note._id, authorId: user._id, content, parentId: null, likeCount: 0, status: 'published', createdAt: ctx.now })
    ctx.db.update('notes', note._id, { commentCount: note.commentCount + 1 })
    return { comment: Object.assign({}, c, { author: authorOf(ctx, user._id) }), commentCount: note.commentCount, award: award(ctx, 'comment_like') }
  }
}
