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

module.exports = { paginate, notFound, requireUser, coverOf }
