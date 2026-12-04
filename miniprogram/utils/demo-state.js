/**
 * 演示控制台状态（数据源 / 身份 / 定位 / 时间 / 故障注入 / 审核结果）。
 * 只在开发版、体验版生效；正式版永远返回默认值，避免误用。
 */
const env = require('../config/env')

const KEY = 'demo:state'

const DEFAULTS = Object.freeze({
  dataSource: env.defaultDataSource,
  persona: 'veteran',
  locationPreset: env.demoToolsEnabled ? 'city' : 'real',
  network: 'normal',
  serviceFaults: {},
  reviewResult: 'approve',
  /** 数据日期基准：today = 种子数据整体平移到真实的今天；anchor = 保持在锚点日（测试 / E2E 用，结果确定） */
  rebaseMode: 'today',
  /** locationPreset = custom 时使用的坐标（活动打卡演示"模拟到达现场"） */
  customLocation: null,
  /** 业务时钟：null = 真实时间；数字 = 固定在该时刻（时间穿越） */
  fixedNow: null
})

const OPTIONS = {
  dataSource: [
    { value: 'mock', label: 'Mock 本地数据' },
    { value: 'cloud', label: '云开发（第二阶段）' }
  ],
  persona: [
    { value: 'veteran', label: '老用户（多宠、全状态订单）' },
    { value: 'new', label: '新用户（全部空状态）' },
    { value: 'verifier', label: '商户核销员' },
    { value: 'reviewer', label: '活动审核员' }
  ],
  locationPreset: [
    { value: 'city', label: '邛崃城区' },
    { value: 'pingle', label: '平乐古镇' },
    { value: 'chengdu', label: '成都市区（远距离）' },
    { value: 'fail', label: '定位失败' },
    { value: 'real', label: '真实定位' },
    { value: 'custom', label: '自定义（打卡演示用）' }
  ],
  network: [
    { value: 'normal', label: '正常' },
    { value: 'slow', label: '慢网（3 秒）' },
    { value: 'timeout', label: '超时' },
    { value: 'error', label: '服务端 500' },
    { value: 'empty', label: '返回空数据' }
  ],
  rebaseMode: [
    { value: 'today', label: '跟随今天（演示用）' },
    { value: 'anchor', label: '固定在锚点日（测试用）' }
  ],
  reviewResult: [
    { value: 'approve', label: '审核通过' },
    { value: 'reject', label: '审核驳回' },
    { value: 'remove', label: '违规下架' }
  ]
}

let cache = null
const listeners = []

function clone(obj) {
  return JSON.parse(JSON.stringify(obj))
}

function get() {
  if (!env.demoToolsEnabled) return clone(DEFAULTS)
  if (!cache) {
    let stored = null
    try {
      stored = wx.getStorageSync(KEY)
    } catch (e) {
      stored = null
    }
    cache = Object.assign(clone(DEFAULTS), stored || {})
  }
  return cache
}

function set(patch) {
  if (!env.demoToolsEnabled) return get()
  cache = Object.assign({}, get(), patch)
  wx.setStorageSync(KEY, cache)
  listeners.forEach((fn) => fn(cache, patch))
  return cache
}

function reset() {
  cache = null
  wx.removeStorageSync(KEY)
  listeners.forEach((fn) => fn(get(), null))
}

function onChange(fn) {
  listeners.push(fn)
  return () => {
    const i = listeners.indexOf(fn)
    if (i >= 0) listeners.splice(i, 1)
  }
}

module.exports = { KEY, DEFAULTS, OPTIONS, get, set, reset, onChange }
