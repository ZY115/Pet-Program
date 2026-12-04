/** 展示格式化（金额用分，时间按北京时间） */
const { cstParts, startOfDayCST, DAY } = require('./clock')

function pad(n) {
  return n < 10 ? `0${n}` : `${n}`
}

/** 3990 → ¥39.9；0 → 免费 */
function price(fen, opts) {
  if (!fen) return (opts && opts.zero) || '免费'
  const yuan = fen / 100
  return `¥${Number.isInteger(yuan) ? yuan : yuan.toFixed(2).replace(/0$/, '')}`
}

/** pattern 支持 YYYY MM DD HH mm */
function date(ts, pattern) {
  if (!ts) return ''
  const p = cstParts(ts)
  return (pattern || 'YYYY-MM-DD HH:mm')
    .replace('YYYY', p.year)
    .replace('MM', pad(p.month))
    .replace('DD', pad(p.day))
    .replace('HH', pad(p.hour))
    .replace('mm', pad(p.minute))
}

/** 刚刚 / 5 分钟前 / 3 小时前 / 昨天 / 12-03 / 2025-12-03 */
function relative(ts, now) {
  const diff = now - ts
  if (diff < 60e3) return '刚刚'
  if (diff < 3600e3) return `${Math.floor(diff / 60e3)} 分钟前`
  const today = startOfDayCST(now)
  if (ts >= today) return `${Math.floor(diff / 3600e3)} 小时前`
  if (ts >= today - DAY) return '昨天'
  if (cstParts(ts).year === cstParts(now).year) return date(ts, 'MM-DD')
  return date(ts, 'YYYY-MM-DD')
}

/** 12800 → 1.3w */
function count(n) {
  if (!n) return '0'
  if (n < 10000) return String(n)
  return `${(n / 10000).toFixed(1)}w`
}

module.exports = { price, date, relative, count }
