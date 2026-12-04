/**
 * Mock 适配器：call(domain, action, payload) → Promise<data>
 * 与云函数适配器同一签名；返回前深拷贝，页面改数据不会污染 mock 库。
 *
 * 演示控制台的"网络与故障"在这里生效：
 *   normal 200–600ms 随机延迟 | slow 3s | timeout 超时报错 | error 500 | empty 空数据
 * 可按业务域单独设置（serviceFaults.place = 'error'）。
 */
const db = require('./db')
const clock = require('../../utils/clock')
const demoState = require('../../utils/demo-state')
const { ApiError } = require('../../utils/api-error')

const handlers = {
  place: require('./handlers/place'),
  route: require('./handlers/route'),
  community: require('./handlers/community'),
  user: require('./handlers/user'),
  activity: require('./handlers/activity'),
  order: require('./handlers/order'),
  article: require('./handlers/article'),
  home: require('./handlers/home'),
  points: require('./handlers/points')
}

let latencyEnabled = true

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function latencyFor(mode) {
  if (!latencyEnabled) return 0
  if (mode === 'slow') return 3000
  if (mode === 'timeout') return 5000
  return 200 + Math.floor(Math.random() * 400)
}

function emptyLike(data) {
  if (Array.isArray(data)) return []
  if (data && Array.isArray(data.list)) return Object.assign({}, data, { list: [], total: 0, hasMore: false })
  return null
}

function buildCtx(state, payload) {
  const personas = db.meta().personas
  const userId = personas[state.persona] || personas.veteran
  return {
    db,
    now: clock.now(),
    user: db.get('users', userId),
    origin: payload && payload.origin ? payload.origin : null,
    reviewResult: state.reviewResult
  }
}

async function call(domain, action, payload) {
  const state = demoState.get()
  const mode = (state.serviceFaults && state.serviceFaults[domain]) || state.network || 'normal'
  const ms = latencyFor(mode)
  if (ms) await delay(ms)
  if (mode === 'timeout') throw new ApiError(504, '请求超时（演示：模拟超时）')
  if (mode === 'error') throw new ApiError(500, '服务异常（演示：模拟服务端 500）')

  const handler = handlers[domain] && handlers[domain][action]
  if (typeof handler !== 'function') throw new ApiError(404, `mock 未实现：${domain}.${action}`)

  let data = handler(payload || {}, buildCtx(state, payload))
  if (mode === 'empty') data = emptyLike(data)
  return data === undefined ? null : JSON.parse(JSON.stringify(data))
}

module.exports = {
  call,
  db,
  /** 测试用：关闭模拟延迟 */
  configure(opts) {
    if (opts && typeof opts.latency === 'boolean') latencyEnabled = opts.latency
  }
}
