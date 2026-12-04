const { requireUser } = require('../helpers')
const fsm = require('../../../utils/order-fsm')
const { couponStatus } = require('../../../utils/coupon-calc')

module.exports = {
  /** 个人中心：用户信息 + 各类计数 */
  me(payload, ctx) {
    const user = requireUser(ctx)
    const uid = user._id
    const orders = ctx.db.where('orders', (o) => o.userId === uid)
    const orderCounts = {}
    Object.keys(fsm.STATES).forEach((s) => {
      orderCounts[s] = 0
    })
    orders.forEach((o) => {
      const status = fsm.isPayExpired(o, ctx.now) ? 'cancelled' : o.status
      orderCounts[status] += 1
    })
    const usableCoupons = ctx.db.where('userCoupons', (uc) => {
      if (uc.userId !== uid) return false
      const c = ctx.db.get('coupons', uc.couponId)
      return c && couponStatus(c, uc, ctx.now) === 'unused'
    }).length
    const checkins = ctx.db.where('checkins', (c) => c.userId === uid)
    return {
      user: Object.assign({}, user),
      stats: {
        petCount: ctx.db.where('pets', (p) => p.ownerId === uid).length,
        noteCount: ctx.db.where('notes', (n) => n.authorId === uid && n.status !== 'removed').length,
        followingCount: ctx.db.where('relations', (r) => r.userId === uid && r.type === 'follow_user').length,
        followerCount: ctx.db.where('relations', (r) => r.type === 'follow_user' && r.targetId === uid).length,
        favoriteCount: ctx.db.where('relations', (r) => r.userId === uid && r.type.indexOf('fav_') === 0).length,
        checkinCount: checkins.length,
        placeCount: Object.keys(checkins.reduce((m, c) => Object.assign(m, { [c.placeId]: 1 }), {})).length,
        unreadMessages: ctx.db.where('messages', (m) => m.userId === uid && !m.read).length,
        usableCoupons,
        orderCounts
      }
    }
  },

  pets(payload, ctx) {
    const user = requireUser(ctx)
    return ctx.db.where('pets', (p) => p.ownerId === user._id)
  }
}
