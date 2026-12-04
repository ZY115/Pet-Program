/**
 * E2E 公共工具：启动开发者工具、设定确定性的演示状态、等待页面数据、调用当前页面方法。
 * 演示状态：数据与时钟固定在锚点日 10:00、老用户、城区定位、网络正常、审核通过，并清空 Mock 写入。
 */
const automator = require('miniprogram-automator')
const seed = require('../../miniprogram/mock-data/index')

const CLI = process.env.WX_CLI || '/Applications/wechatwebdevtools.app/Contents/MacOS/cli'
const AUTO_PORT = Number(process.env.WX_AUTO_PORT) || 9420
const BASE_STATE = {
  dataSource: 'mock',
  persona: 'veteran',
  locationPreset: 'city',
  customLocation: null,
  network: 'normal',
  serviceFaults: {},
  reviewResult: 'approve',
  rebaseMode: 'anchor',
  fixedNow: seed.meta.anchor + 10 * 3600e3
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function createHarness() {
  const h = { mp: null, seed }

  /** 连接 global-setup 启动的自动化会话（单独运行某个文件时也会先经过 global-setup） */
  h.launch = async () => {
    h.mp = await automator.connect({ wsEndpoint: `ws://127.0.0.1:${AUTO_PORT}` })
    return h.mp
  }

  /** 断开连接（会话由 global-teardown 统一关闭并恢复默认演示状态） */
  h.close = async () => {
    if (h.mp) h.mp.disconnect()
  }

  h.useState = (patch) =>
    h.mp.evaluate(
      (state) => {
        const demo = getApp().globalData.__demo
        demo.resetData()
        demo.resetState()
        demo.setState(state)
      },
      Object.assign({}, BASE_STATE, patch)
    )

  /** 等到页面数据满足条件（Mock 有 200–600ms 模拟延迟，审核约 6 秒） */
  h.waitData = async (page, predicate, timeout = 10000) => {
    const start = Date.now()
    for (;;) {
      const data = await page.data()
      if (predicate(data)) return data
      if (Date.now() - start > timeout) throw new Error('等待页面数据超时：' + JSON.stringify(Object.keys(data)))
      await sleep(250)
    }
  }

  /** 轮询小程序逻辑层里的值，直到非空（事件处理是异步的） */
  h.waitEval = async (fn, timeout = 5000) => {
    const start = Date.now()
    for (;;) {
      const v = await h.mp.evaluate(fn)
      if (v) return v
      if (Date.now() - start > timeout) return v
      await sleep(200)
    }
  }

  /** 调用当前页面实例的方法（支持 async 方法） */
  h.callPage = (method, ...args) =>
    h.mp.evaluate(
      (m, a) => {
        const pages = getCurrentPages()
        const p = pages[pages.length - 1]
        return p[m].apply(p, a)
      },
      method,
      args
    )

  return h
}

module.exports = { createHarness, sleep, BASE_STATE, CLI, AUTO_PORT }
