/** 全部用例结束：恢复默认演示状态并关闭自动化会话 */
const automator = require('miniprogram-automator')
const { AUTO_PORT } = require('./helpers')

module.exports = async () => {
  try {
    const mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${AUTO_PORT}` })
    await mp.evaluate(() => {
      const demo = getApp().globalData.__demo
      demo.resetData()
      demo.resetState()
    })
    await mp.close()
  } catch (e) {
    // 会话已不在，忽略
  }
}
