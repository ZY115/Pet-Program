/**
 * Mock 数据库：种子数据 + 本地存储写入层。
 *
 * 1. 时间平移：种子数据以锚点日（meta.anchor）为"今天"生成。读取时把所有时间字段
 *    （以 At / Deadline 结尾，或 validFrom / validTo）整体平移到真实的"今天"，
 *    这样不论哪天演示，活动、优惠券、订单都是"新鲜"的。
 *    平移量只取决于"数据日期基准"（rebaseMode），与时间穿越（fixedNow）无关：
 *    时间穿越只拨动业务时钟，所以往后拨 3 天，优惠券会过期、待支付订单会超时。
 *    rebaseMode = anchor 时平移量为 0，数据与种子完全一致（单测 / E2E 用）。
 * 2. 写入持久化：集合一旦被修改，整表写入 wx storage（key: mock:db:<集合>），重启后仍在；
 *    运行时新建的记录带 __runtime 标记，不参与平移。
 */
const seed = require('../../mock-data/index')
const clock = require('../../utils/clock')
const demoState = require('../../utils/demo-state')

const PREFIX = 'mock:db:'
const DATE_KEY = /(At|Deadline)$|^valid(From|To)$/

let cache = {}
let deltas = {}
let counter = 0

function clone(v) {
  return JSON.parse(JSON.stringify(v))
}

function currentDelta() {
  if (demoState.get().rebaseMode === 'anchor') return 0
  return clock.startOfDayCST(Date.now()) - seed.meta.anchor
}

function shiftValue(value, delta) {
  if (Array.isArray(value)) return value.map((v) => shiftValue(v, delta))
  if (value && typeof value === 'object') {
    const out = {}
    Object.keys(value).forEach((k) => {
      const v = value[k]
      if (typeof v === 'number' && DATE_KEY.test(k)) out[k] = v + delta
      else if (v && typeof v === 'object') out[k] = shiftValue(v, delta)
      else out[k] = v
    })
    return out
  }
  return value
}

function shiftRows(rows, delta) {
  if (!delta) return clone(rows)
  return rows.map((row) => (row.__runtime ? clone(row) : shiftValue(row, delta)))
}

function readStored(name) {
  try {
    return wx.getStorageSync(PREFIX + name) || null
  } catch (e) {
    return null
  }
}

function table(name) {
  if (!cache[name]) {
    if (!Array.isArray(seed[name])) throw new Error(`mock 集合不存在：${name}`)
    const delta = currentDelta()
    const stored = readStored(name)
    cache[name] = stored && Array.isArray(stored.rows) ? shiftRows(stored.rows, delta - stored.delta) : shiftRows(seed[name], delta)
    deltas[name] = delta
  }
  return cache[name]
}

function persist(name) {
  wx.setStorageSync(PREFIX + name, { delta: deltas[name], rows: cache[name] })
}

function genId(name) {
  counter += 1
  return `${name.slice(0, 2)}_${clock.now().toString(36)}${counter.toString(36)}`
}

module.exports = {
  meta() {
    return seed.meta
  },
  all(name) {
    return table(name)
  },
  get(name, id) {
    return table(name).find((r) => r._id === id) || null
  },
  where(name, predicate) {
    return table(name).filter(predicate)
  },
  insert(name, row) {
    const rec = Object.assign({ _id: genId(name), createdAt: clock.now() }, row, { __runtime: true })
    table(name).unshift(rec)
    persist(name)
    return rec
  },
  update(name, id, patch) {
    const rec = this.get(name, id)
    if (!rec) return null
    Object.assign(rec, patch)
    persist(name)
    return rec
  },
  remove(name, id) {
    const rows = table(name)
    const i = rows.findIndex((r) => r._id === id)
    if (i < 0) return false
    rows.splice(i, 1)
    persist(name)
    return true
  },
  /** 切换数据日期基准后需要重新平移 */
  invalidate() {
    cache = {}
    deltas = {}
  },
  /** 清空所有写入，回到种子数据 */
  resetAll() {
    const keys = (wx.getStorageInfoSync().keys || []).filter((k) => k.indexOf(PREFIX) === 0)
    keys.forEach((k) => wx.removeStorageSync(k))
    this.invalidate()
    return keys.length
  },
  _shiftValue: shiftValue
}
