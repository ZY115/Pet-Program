/**
 * 营业状态判断。openHours 形如：
 *   [{ days: [1..7], open: '09:00', close: '18:00' }]
 * close 可以是 '24:00'；close <= open 表示跨午夜（如 17:00–02:00）。
 */
const { cstParts } = require('./clock')

function toMin(hhmm) {
  const parts = hhmm.split(':')
  return Number(parts[0]) * 60 + Number(parts[1])
}

function prevWeekday(wd) {
  return wd === 1 ? 7 : wd - 1
}

function isAllDay(openHours) {
  return (
    openHours.length === 1 &&
    openHours[0].days.length === 7 &&
    toMin(openHours[0].open) === 0 &&
    toMin(openHours[0].close) === 1440
  )
}

/**
 * @returns {{ open: boolean, label: string }}
 */
function isOpenAt(openHours, ts) {
  if (!openHours || !openHours.length) return { open: false, label: '营业时间未知' }
  if (isAllDay(openHours)) return { open: true, label: '24 小时开放' }

  const { weekday, hour, minute } = cstParts(ts)
  const m = hour * 60 + minute

  for (const r of openHours) {
    const o = toMin(r.open)
    const c = toMin(r.close)
    if (c > o) {
      if (r.days.indexOf(weekday) >= 0 && m >= o && m < c) return { open: true, label: `营业中 · ${r.close} 打烊` }
    } else {
      // 跨午夜：今天开门后，或昨天开门延续到今天凌晨
      if (r.days.indexOf(weekday) >= 0 && m >= o) return { open: true, label: `营业中 · 次日 ${r.close} 打烊` }
      if (r.days.indexOf(prevWeekday(weekday)) >= 0 && m < c) return { open: true, label: `营业中 · ${r.close} 打烊` }
    }
  }

  const todays = openHours.filter((r) => r.days.indexOf(weekday) >= 0)
  if (!todays.length) return { open: false, label: '今日休息' }
  const later = todays.filter((r) => toMin(r.open) > m).sort((a, b) => toMin(a.open) - toMin(b.open))
  if (later.length) return { open: false, label: `未营业 · ${later[0].open} 开门` }
  return { open: false, label: '已打烊' }
}

/** 用于详情页展示："周二至周日 09:00–18:00" */
function describe(openHours) {
  if (!openHours || !openHours.length) return '营业时间未知'
  if (isAllDay(openHours)) return '全天 24 小时'
  const names = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日']
  return openHours
    .map((r) => {
      const d = r.days.slice().sort((a, b) => a - b)
      const continuous = d.every((v, i) => i === 0 || v === d[i - 1] + 1)
      const dayText = d.length === 7 ? '每天' : continuous ? `${names[d[0]]}至${names[d[d.length - 1]]}` : d.map((x) => names[x]).join('、')
      return `${dayText} ${r.open}–${r.close}`
    })
    .join('；')
}

module.exports = { isOpenAt, describe }
