const { paginate, requireUser } = require('../helpers')
const { ApiError } = require('../../../utils/api-error')
const rules = require('../../../utils/points-rule')
const { LEVELS, todayEntries, addLedger, award } = require('../award')

function summary(ctx) {
  const user = ctx.user
  const today = todayEntries(ctx, user._id)
  const nextIdx = user.level < LEVELS.length ? user.level : null
  return {
    points: user.points,
    growth: user.growth,
    level: user.level,
    nextLevelGrowth: nextIdx === null ? null : LEVELS[nextIdx],
    levelBaseGrowth: LEVELS[user.level - 1],
    todayEarned: today.filter((e) => e.points > 0).reduce((s, e) => s + e.points, 0),
    dailyCap: rules.DAILY_CAP,
    signedToday: today.some((e) => e.action === 'sign_in'),
    rules: Object.keys(rules.RULES).map((key) => {
      const r = rules.RULES[key]
      const desc = r.pointsPerYuan ? `每消费 10 元得 1 分，每日最多 ${r.maxPerDay} 分` : `每次 ${r.points} 分，每日最多 ${r.dailyTimes} 次`
      return { key, label: r.label, desc, geo: r.geoRadiusM ? `需在打卡点 ${r.geoRadiusM}m 内` : '' }
    })
  }
}

module.exports = {
  summary(payload, ctx) {
    requireUser(ctx)
    return summary(ctx)
  },

  ledger(payload, ctx) {
    const user = requireUser(ctx)
    const rows = ctx.db.where('pointsLedger', (e) => e.userId === user._id).sort((a, b) => b.createdAt - a.createdAt)
    return paginate(rows, payload.page, payload.pageSize || 20)
  },

  signIn(payload, ctx) {
    requireUser(ctx)
    const result = award(ctx, 'sign_in')
    return Object.assign({}, result, { summary: summary(ctx) })
  },

  products(payload, ctx) {
    const user = requireUser(ctx)
    return ctx.db.all('products').map((p) => Object.assign({}, p, { soldOut: p.stock <= 0, affordable: user.points >= p.pointsCost }))
  },

  /** 积分兑换：校验库存与余额 → 扣积分 → 减库存 → 券类商品发券 */
  exchange(payload, ctx) {
    const user = requireUser(ctx)
    const p = ctx.db.get('products', payload.id)
    if (!p) throw new ApiError(404, '商品不存在')
    if (p.stock <= 0) throw new ApiError(400, '已兑完')
    if (user.points < p.pointsCost) throw new ApiError(400, `积分不足，还差 ${p.pointsCost - user.points} 分`)
    addLedger(ctx, 'exchange', -p.pointsCost, `兑换：${p.name}`)
    ctx.db.update('products', p._id, { stock: p.stock - 1 })
    let coupon = null
    if (p.couponId) {
      coupon = ctx.db.insert('userCoupons', { userId: user._id, couponId: p.couponId, status: 'unused', receivedAt: ctx.now, usedAt: null, orderId: null })
    }
    return { points: ctx.user.points, product: ctx.db.get('products', p._id), coupon }
  }
}
