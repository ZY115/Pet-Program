/**
 * 定位服务：演示期默认用"模拟定位"，保证演示稳定、测试可复现；
 * 选"真实定位"时调用 wx.getLocation，失败（未授权 / 未开通接口权限）自动回落到城区中心。
 */
const env = require('../config/env')
const demoState = require('../utils/demo-state')
const { wxp } = require('../utils/wxp')

const PRESETS = {
  city: { lat: 30.4103, lng: 103.4644, name: '邛崃城区（文君街道）' },
  pingle: { lat: 30.343, lng: 103.336, name: '平乐古镇' },
  chengdu: { lat: 30.6574, lng: 104.0657, name: '成都市区（天府广场）' }
}

const CACHE_MS = 60 * 1000
let cache = null

/**
 * @returns {Promise<{ ok: boolean, lat: number, lng: number, name: string, source: 'preset'|'real'|'fallback', reason?: string }>}
 */
async function getCurrent(opts) {
  const preset = demoState.get().locationPreset
  const fallback = { lat: env.mapCenter.lat, lng: env.mapCenter.lng, name: env.mapCenter.name }

  if (preset === 'fail') return Object.assign({ ok: false, source: 'preset', reason: '演示：模拟定位失败' }, fallback)
  if (preset === 'custom') {
    const c = demoState.get().customLocation
    if (c) return { ok: true, source: 'preset', lat: c.lat, lng: c.lng, name: c.name || '自定义位置' }
  }
  if (preset !== 'real') return Object.assign({ ok: true, source: 'preset' }, PRESETS[preset] || PRESETS.city)

  if (cache && !(opts && opts.force) && Date.now() - cache.at < CACHE_MS) return cache.value
  let value
  try {
    const res = await wxp('getLocation', { type: 'gcj02' })
    value = { ok: true, source: 'real', lat: res.latitude, lng: res.longitude, name: '当前位置' }
  } catch (e) {
    value = Object.assign({ ok: false, source: 'fallback', reason: (e && e.errMsg) || '定位失败' }, fallback)
  }
  cache = { at: Date.now(), value }
  return value
}

function clearCache() {
  cache = null
}

/** 演示用：把当前位置设为某个点（如活动打卡点），用于展示"到达现场后打卡成功" */
function simulateArrive(point) {
  demoState.set({ locationPreset: 'custom', customLocation: { lat: point.lat, lng: point.lng, name: point.name } })
  clearCache()
}

module.exports = { PRESETS, getCurrent, clearCache, simulateArrive }
