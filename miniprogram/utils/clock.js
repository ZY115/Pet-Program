/**
 * 统一时钟：所有"当前时间"都从这里取，演示控制台可以把时间固定到任意时刻（时间穿越）。
 * 营业时间、日期显示等"墙上时间"一律按北京时间（UTC+8）计算，不依赖设备时区。
 */
const demoState = require('./demo-state')

const DAY = 24 * 3600 * 1000
const CST_OFFSET = 8 * 3600 * 1000

function now() {
  const fixed = demoState.get().fixedNow
  return typeof fixed === 'number' ? fixed : Date.now()
}

/** 拆出北京时间的年月日时分；weekday：1=周一 … 7=周日 */
function cstParts(ts) {
  const d = new Date(ts + CST_OFFSET)
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay() || 7
  }
}

/** 北京时间当天 0 点的时间戳 */
function startOfDayCST(ts) {
  return Math.floor((ts + CST_OFFSET) / DAY) * DAY - CST_OFFSET
}

module.exports = { DAY, CST_OFFSET, now, cstParts, startOfDayCST }
