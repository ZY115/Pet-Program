/**
 * 云开发适配器（第二阶段启用）。
 * 约定：一个业务域一个云函数，函数内按 action 路由，统一返回 { code, data, msg }，code=0 为成功。
 */
const env = require('../../config/env')
const { ApiError } = require('../../utils/api-error')

let inited = false

function ensureInit() {
  if (!wx.cloud) throw new ApiError(-1, '当前基础库不支持云开发')
  if (!env.cloudEnvId) throw new ApiError(-2, '尚未配置云开发环境 ID（config/env.js 的 cloudEnvId，第二阶段开通）')
  if (!inited) {
    wx.cloud.init({ env: env.cloudEnvId, traceUser: true })
    inited = true
  }
}

async function call(domain, action, payload) {
  ensureInit()
  let res
  try {
    res = await wx.cloud.callFunction({ name: domain, data: { action, payload: payload || {} } })
  } catch (e) {
    throw new ApiError(503, `云函数调用失败：${(e && e.errMsg) || e}`)
  }
  const body = (res && res.result) || {}
  if (body.code !== 0) throw new ApiError(body.code || 500, body.msg || '服务异常')
  return body.data
}

module.exports = { call }
