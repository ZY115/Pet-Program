/**
 * Mock 端的积分发放：统一走 utils/points-rule 的规则引擎（每日次数、每日封顶、定位校验）。
 * 正式版由云函数执行同一套规则。
 */
const rules = require('../../utils/points-rule')
const { startOfDayCST } = require('../../utils/clock')

/** 成长值等级阈值：Lv1 起，达到阈值升级 */
const LEVELS = [0, 300, 800, 2000, 4000, 8000]

function levelOf(growth) {
  let lv = 1
  LEVELS.forEach((t, i) => {
    if (growth >= t) lv = i + 1
  })
  return lv
}

function todayEntries(ctx, userId) {
  const start = startOfDayCST(ctx.now)
  return ctx.db.where('pointsLedger', (e) => e.userId === userId && e.createdAt >= start && e.createdAt <= ctx.now)
}

/** 积分变动（正数获得 / 负数消耗），同步更新用户积分、成长值与等级 */
function addLedger(ctx, action, points, note) {
  const user = ctx.user
  ctx.db.insert('pointsLedger', { userId: user._id, action, points, note, createdAt: ctx.now })
  const growth = user.growth + Math.max(0, points)
  ctx.db.update('users', user._id, { points: user.points + points, growth, level: levelOf(growth) })
}

/**
 * @returns {{ granted: boolean, points: number, reason: string }}
 */
function award(ctx, action, extra) {
  const result = rules.evaluate(action, Object.assign({ todayEntries: todayEntries(ctx, ctx.user._id) }, extra))
  if (result.granted) addLedger(ctx, action, result.points, rules.RULES[action].label)
  return result
}

module.exports = { LEVELS, levelOf, todayEntries, addLedger, award }
