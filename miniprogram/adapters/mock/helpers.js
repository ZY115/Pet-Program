/** mock handler 共用工具 */
const { ApiError } = require('../../utils/api-error')

function paginate(list, page, pageSize) {
  const p = Math.max(1, Number(page) || 1)
  const size = Math.min(50, Math.max(1, Number(pageSize) || 10))
  const start = (p - 1) * size
  return { list: list.slice(start, start + size), total: list.length, page: p, pageSize: size, hasMore: start + size < list.length }
}

function notFound(what) {
  return new ApiError(404, `${what}不存在或已下架`)
}

function requireUser(ctx) {
  if (!ctx.user) throw new ApiError(401, '请先登录')
  return ctx.user
}

/** 封面：第一张图，或视频封面，或占位 */
function coverOf(item) {
  if (item.video && item.video.cover) return item.video.cover
  if (item.images && item.images.length) return item.images[0]
  if (item.cover) return item.cover
  return { url: '', w: 750, h: 560 }
}

/**
 * 模拟审核：提交后过几秒（按真实经过的时间，不受演示时钟固定影响）出结果，
 * 结果由演示控制台的"审核结果"决定。
 */
const REVIEW_DELAY_MS = 6000

function reviewDue() {
  return Date.now() + REVIEW_DELAY_MS
}

function isReviewDue(rec) {
  return Boolean(rec.reviewDueReal) && Date.now() >= rec.reviewDueReal
}

/** 切换类关系（点赞 / 收藏 / 关注）：存在则删除，不存在则新增；返回切换后的状态 */
function toggleRelation(ctx, type, targetId) {
  const existing = ctx.db.where('relations', (r) => r.userId === ctx.user._id && r.type === type && r.targetId === targetId)[0]
  if (existing) {
    ctx.db.remove('relations', existing._id)
    return false
  }
  ctx.db.insert('relations', { userId: ctx.user._id, type, targetId, createdAt: ctx.now })
  return true
}

module.exports = { paginate, notFound, requireUser, coverOf, REVIEW_DELAY_MS, reviewDue, isReviewDue, toggleRelation }
