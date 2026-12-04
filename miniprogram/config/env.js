/**
 * 运行环境配置。
 * envVersion：develop（开发版/开发者工具）| trial（体验版）| release（正式版）
 * 演示控制台、Mock 场景切换只在 develop / trial 中启用，正式版一律走默认值。
 */
const buildInfo = require('./build-info')

function detectEnvVersion() {
  try {
    return wx.getAccountInfoSync().miniProgram.envVersion || 'develop'
  } catch (e) {
    return 'develop'
  }
}

const envVersion = detectEnvVersion()

module.exports = {
  envVersion,
  demoToolsEnabled: envVersion !== 'release',
  /** 默认数据源：Demo 阶段为 mock；接入云开发后改为 'cloud' */
  defaultDataSource: 'mock',
  /** 第二阶段填入云开发环境 ID */
  cloudEnvId: '',
  /** 地图默认中心：邛崃城区 */
  mapCenter: { lat: 30.4103, lng: 103.4644, name: '邛崃城区（文君街道）' },
  /** 新建订单的支付超时（分钟） */
  payTimeoutMin: 15,
  buildInfo
}
