const env = require('./config/env')
const demoState = require('./utils/demo-state')
const mockDb = require('./adapters/mock/db')
const location = require('./services/location')

App({
  globalData: { env },

  onLaunch() {
    // 演示控制台改了数据日期基准或定位后，清掉相关缓存
    demoState.onChange((state, patch) => {
      if (!patch || 'rebaseMode' in patch) mockDb.invalidate()
      if (!patch || 'locationPreset' in patch) location.clearCache()
    })

    if (env.demoToolsEnabled) {
      console.info('[崃撒欢]', env.envVersion, env.buildInfo, demoState.get())
      // 自动化测试钩子（仅开发版 / 体验版）：E2E 通过 getApp().globalData.__demo 设定确定性的演示状态
      this.globalData.__demo = {
        setState: (patch) => demoState.set(patch),
        resetState: () => demoState.reset(),
        resetData: () => mockDb.resetAll()
      }
    }

    // 体验版 / 正式版：有新版本时提示重启
    if (wx.canIUse('getUpdateManager')) {
      const um = wx.getUpdateManager()
      um.onUpdateReady(() => {
        wx.showModal({
          title: '发现新版本',
          content: '新版本已经准备好，重启小程序即可使用',
          showCancel: false,
          success: () => um.applyUpdate()
        })
      })
    }
  }
})
