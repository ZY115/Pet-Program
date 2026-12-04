/**
 * 积分规则引擎（需求原文：每日上限、定位校验、防刷分）。
 * 数值为 Demo 初始值，待甲方确认后改这里即可，前后端共用同一份规则。
 */
const { withinRadius, distanceMeters, formatDistance } = require('./geo')

const DAILY_CAP = 100

const RULES = {
  sign_in: { label: '每日签到', points: 5, dailyTimes: 1 },
  publish_note: { label: '发布携宠动态', points: 10, dailyTimes: 3 },
  comment_like: { label: '评论点赞', points: 1, dailyTimes: 20 },
  share_guide: { label: '分享攻略', points: 5, dailyTimes: 2 },
  activity_checkin: { label: '活动打卡', points: 20, dailyTimes: 5, geoRadiusM: 500 },
  merchant_verify: { label: '商户消费核销', pointsPerYuan: 0.1, maxPerDay: 50 }
}

/**
 * @param {string} action 行为
 * @param {object} ctx
 *   todayEntries: 今日已有积分流水 [{ action, points }]
 *   userLocation / targetLocation: 打卡类行为的定位校验
 *   amountFen: 核销类行为的消费金额（分）
 * @returns {{ granted: boolean, points: number, reason: string }}
 */
function evaluate(action, ctx) {
  const rule = RULES[action]
  if (!rule) return { granted: false, points: 0, reason: `未知行为：${action}` }
  const today = (ctx && ctx.todayEntries) || []
  const earnedToday = today.filter((e) => e.points > 0).reduce((s, e) => s + e.points, 0)
  const sameAction = today.filter((e) => e.action === action)

  if (rule.dailyTimes && sameAction.length >= rule.dailyTimes) {
    return { granted: false, points: 0, reason: `${rule.label}今日已达 ${rule.dailyTimes} 次上限` }
  }

  if (rule.geoRadiusM) {
    if (!ctx.userLocation) return { granted: false, points: 0, reason: '未获取到定位，无法打卡' }
    if (!withinRadius(ctx.userLocation, ctx.targetLocation, rule.geoRadiusM)) {
      const d = distanceMeters(ctx.userLocation, ctx.targetLocation)
      return { granted: false, points: 0, reason: `不在打卡范围内（距离 ${formatDistance(d)}，需在 ${rule.geoRadiusM}m 内）` }
    }
  }

  let points = rule.points || 0
  if (rule.pointsPerYuan) {
    points = Math.floor(((ctx.amountFen || 0) / 100) * rule.pointsPerYuan)
    const actionToday = sameAction.reduce((s, e) => s + e.points, 0)
    points = Math.min(points, Math.max(0, rule.maxPerDay - actionToday))
    if (points <= 0) return { granted: false, points: 0, reason: `${rule.label}今日积分已达上限` }
  }

  const remaining = DAILY_CAP - earnedToday
  if (remaining <= 0) return { granted: false, points: 0, reason: `今日积分已达 ${DAILY_CAP} 分上限` }
  if (points > remaining) return { granted: true, points: remaining, reason: `已达每日上限，本次仅获得 ${remaining} 分` }
  return { granted: true, points, reason: '' }
}

module.exports = { DAILY_CAP, RULES, evaluate }
