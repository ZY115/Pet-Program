/**
 * E2E 冒烟（miniprogram-automator 驱动开发者工具）。
 *
 * 前置：
 *   1. 安装微信开发者工具，并扫码登录；
 *   2. 开发者工具「设置 → 安全设置」打开「服务端口」；
 *   3. 工具不在默认路径时设置 WX_CLI 环境变量。
 * 运行：npm run test:e2e
 *
 * 每条用例开始前都把演示状态固定为：数据与时钟在锚点日 10:00、老用户、城区定位、网络正常，
 * 并清空 Mock 写入，所以断言是确定的。
 * M0 阶段覆盖骨架页面；M1 起按测试方案补齐 E1–E6 主链路。
 */
const fs = require('fs')
const path = require('path')
const automator = require('miniprogram-automator')
const seed = require('../../miniprogram/mock-data/index')

const CLI = process.env.WX_CLI || '/Applications/wechatwebdevtools.app/Contents/MacOS/cli'
const BASE_STATE = {
  dataSource: 'mock',
  persona: 'veteran',
  locationPreset: 'city',
  network: 'normal',
  serviceFaults: {},
  reviewResult: 'approve',
  rebaseMode: 'anchor',
  fixedNow: seed.meta.anchor + 10 * 3600e3
}

let mp

async function useState(patch) {
  await mp.evaluate(
    (state) => {
      const demo = getApp().globalData.__demo
      demo.resetData()
      demo.resetState()
      demo.setState(state)
    },
    Object.assign({}, BASE_STATE, patch)
  )
}

/** 轮询小程序逻辑层里的值，直到非空（事件处理是异步的） */
async function waitEval(fn, timeout = 5000) {
  const start = Date.now()
  for (;;) {
    const v = await mp.evaluate(fn)
    if (v) return v
    if (Date.now() - start > timeout) return v
    await new Promise((r) => setTimeout(r, 200))
  }
}

/** 等到页面数据满足条件（Mock 有 200–600ms 模拟延迟） */
async function waitData(page, predicate, timeout = 8000) {
  const start = Date.now()
  for (;;) {
    const data = await page.data()
    if (predicate(data)) return data
    if (Date.now() - start > timeout) throw new Error('等待页面数据超时：' + JSON.stringify(Object.keys(data)))
    await page.waitFor(200)
  }
}

beforeAll(async () => {
  mp = await automator.launch({ cliPath: CLI, projectPath: path.resolve(__dirname, '../..') })
})

afterAll(async () => {
  if (!mp) return
  // 恢复默认演示状态，避免模拟器停留在测试用的固定日期 / 时钟
  await mp.evaluate(() => {
    const demo = getApp().globalData.__demo
    demo.resetData()
    demo.resetState()
  })
  await mp.close()
})

/**
 * 平台配置检查：换 AppID（如切到甲方正式号）后先跑这一条。
 * 只检查不弹窗的接口；定位会弹系统授权框，必须在真机上人工验证。
 */
test('平台配置：隐私保护指引已生效，剪切板可用', async () => {
  await useState()
  await mp.reLaunch('/pages/index/index')
  const privacy = await mp.callWxMethod('getPrivacySetting')
  expect(privacy.privacyContractName).toMatch(/隐私保护指引/)
  const clip = await mp.callWxMethod('setClipboardData', { data: 'e2e' })
  expect(clip.errMsg).toBe('setClipboardData:ok')
})

test('首页：8 个入口 + 附近 5 个场所', async () => {
  await useState()
  const page = await mp.reLaunch('/pages/index/index')
  const data = await waitData(page, (d) => d.overviewStatus !== 'loading')
  expect(data.overviewStatus).toBe('ok')
  expect(await page.$$('.entry')).toHaveLength(8)
  expect(data.overview.nearby).toHaveLength(5)
})

test('地图 → 场所详情 → 一键导航（打桩 openLocation 并校验入参）', async () => {
  await useState()
  await mp.mockWxMethod('openLocation', function (opts) {
    getApp().__lastOpenLocation = opts
    return { errMsg: 'openLocation:ok' }
  })
  const map = await mp.reLaunch('/pages/map/map')
  const mapData = await waitData(map, (d) => d.status !== 'loading')
  expect(mapData.count).toBe(59)

  const detail = await mp.navigateTo('/pkg-place/pages/detail/detail?id=p_001')
  const d = await waitData(detail, (x) => x.placeStatus !== 'loading' && x.match)
  expect(d.placeStatus).toBe('ok')
  expect(['ok', 'limited', 'denied']).toContain(d.match.verdict)
  await (await detail.$('.bar-main')).tap()
  const args = await waitEval(() => getApp().__lastOpenLocation)
  expect(args).toBeTruthy()
  expect(args.name).toBe(d.place.name)
  expect(args.latitude).toBe(d.place.location.lat)
  await mp.restoreWxMethod('openLocation')
})

test('异常链路：place 服务 500 → 地图显示错误提示', async () => {
  await useState({ serviceFaults: { place: 'error' } })
  const map = await mp.reLaunch('/pages/map/map')
  const data = await waitData(map, (d) => d.status !== 'loading')
  expect(data.status).toBe('error')
  expect(data.errorMsg).toContain('500')
})

test('新用户：订单列表为空状态', async () => {
  await useState({ persona: 'new' })
  const page = await mp.reLaunch('/pkg-order/pages/order-list/order-list?status=all')
  const data = await waitData(page, (d) => d.ordersStatus !== 'loading')
  expect(data.ordersStatus).toBe('empty')
})

test('"我的"页连点版本号 5 次进入演示控制台', async () => {
  await useState()
  const mine = await mp.reLaunch('/pages/mine/mine')
  await waitData(mine, (d) => d.meStatus !== 'loading')
  const version = await mine.$('.version')
  for (let i = 0; i < 5; i++) await version.tap()
  await mine.waitFor(800)
  const current = await mp.currentPage()
  expect(current.path).toBe('pages/debug/debug')
})

/** 截图主要页面到 tests/e2e/__screenshots__/（仅模拟器支持），用于人工检查布局 */
test('截图：主要页面', async () => {
  await useState()
  const dir = path.resolve(__dirname, '__screenshots__')
  fs.mkdirSync(dir, { recursive: true })
  const shots = [
    ['index', '/pages/index/index', (d) => d.overviewStatus !== 'loading'],
    ['map', '/pages/map/map', (d) => d.status !== 'loading'],
    ['route', '/pages/route/route', (d) => d.routesStatus !== 'loading'],
    ['community', '/pages/community/community', (d) => d.status !== 'loading'],
    ['mine', '/pages/mine/mine', (d) => d.meStatus !== 'loading'],
    ['detail', '/pkg-place/pages/detail/detail?id=p_001', (d) => d.placeStatus !== 'loading'],
    ['debug', '/pages/debug/debug', () => true]
  ]
  for (const [name, url, ready] of shots) {
    const page = await mp.reLaunch(url)
    await waitData(page, ready)
    await page.waitFor(600)
    await mp.screenshot({ path: path.join(dir, `${name}.png`) })
  }
  // 地图选中一个点位后的底部卡片
  const map = await mp.reLaunch('/pages/map/map')
  await waitData(map, (d) => d.status === 'ok')
  // 直接在逻辑层调用当前页面的点位点击处理（模拟点击第一个点位）
  await mp.evaluate(() => {
    const pages = getCurrentPages()
    pages[pages.length - 1].onMarkerTap({ detail: { markerId: 0 } })
  })
  await map.waitFor(500)
  await mp.screenshot({ path: path.join(dir, 'map-selected.png') })
  expect(fs.readdirSync(dir).length).toBeGreaterThanOrEqual(8)
})
