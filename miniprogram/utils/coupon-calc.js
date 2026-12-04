/**
 * 优惠券计算。金额一律用"分"（整数），避免浮点误差。
 * 券模板 type：full_reduction 满减 | discount 折扣 | no_threshold 无门槛
 */

/** 券在某时刻的状态：unused / used / expired / not_started */
function couponStatus(coupon, userCoupon, now) {
  if (userCoupon && userCoupon.status === 'used') return 'used'
  if (now < coupon.validFrom) return 'not_started'
  if (now > coupon.validTo) return 'expired'
  return 'unused'
}

function calcDiscount(coupon, amountFen) {
  if (!amountFen || amountFen <= 0) return 0
  let off = 0
  if (coupon.type === 'full_reduction' || coupon.type === 'no_threshold') off = coupon.amountFen
  else if (coupon.type === 'discount') {
    off = Math.round(amountFen * (1 - coupon.rate))
    if (coupon.maxOffFen) off = Math.min(off, coupon.maxOffFen)
  }
  // 至少支付 1 分，避免 0 元单
  return Math.max(0, Math.min(off, amountFen - 1))
}

/**
 * @param ctx { amountFen, category, orderType, now }
 * @returns {{ usable: boolean, reason: string }}
 */
function checkUsable(coupon, userCoupon, ctx) {
  const status = couponStatus(coupon, userCoupon, ctx.now)
  if (status === 'used') return { usable: false, reason: '已使用' }
  if (status === 'expired') return { usable: false, reason: '已过期' }
  if (status === 'not_started') return { usable: false, reason: '未到使用时间' }
  const scope = coupon.scope || {}
  if (scope.orderTypes && scope.orderTypes.indexOf(ctx.orderType) < 0) return { usable: false, reason: '不适用于该类订单' }
  if (scope.categories && scope.categories.indexOf(ctx.category) < 0) return { usable: false, reason: '不适用于该场所' }
  if (coupon.thresholdFen && ctx.amountFen < coupon.thresholdFen) {
    return { usable: false, reason: `差 ¥${((coupon.thresholdFen - ctx.amountFen) / 100).toFixed(2)} 可用` }
  }
  return { usable: true, reason: '' }
}

/**
 * 自动选出抵扣最多的券；抵扣相同时优先先过期的。
 * @param candidates [{ coupon, userCoupon }]
 */
function pickBest(candidates, ctx) {
  let best = null
  for (const c of candidates) {
    if (!checkUsable(c.coupon, c.userCoupon, ctx).usable) continue
    const discountFen = calcDiscount(c.coupon, ctx.amountFen)
    if (!best || discountFen > best.discountFen || (discountFen === best.discountFen && c.coupon.validTo < best.coupon.validTo)) {
      best = { coupon: c.coupon, userCoupon: c.userCoupon, discountFen }
    }
  }
  return best
}

function isExpiringSoon(coupon, now, days) {
  const window = (days || 3) * 24 * 3600 * 1000
  return now <= coupon.validTo && coupon.validTo - now <= window
}

module.exports = { couponStatus, calcDiscount, checkUsable, pickBest, isExpiringSoon }
