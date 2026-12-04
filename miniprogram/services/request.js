/**
 * 业务接口的唯一出口：按演示控制台选择的数据源转发到 mock 或 cloud 适配器。
 * 页面和组件只依赖 services/*，不直接碰适配器。
 */
const demoState = require('../utils/demo-state')
const mock = require('../adapters/mock/index')
const cloud = require('../adapters/cloud/index')

function adapter() {
  return demoState.get().dataSource === 'cloud' ? cloud : mock
}

function call(domain, action, payload) {
  return adapter().call(domain, action, payload)
}

module.exports = { call }
