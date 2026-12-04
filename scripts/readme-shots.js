/**
 * 重新生成 README「手机体验流程」里的截图：npm run shots
 *
 * 在开发者工具模拟器里按演示顺序走一遍全部流程（数据与时钟固定在锚点日 10:00、老用户），
 * 每一步截图并压缩为 JPEG，输出到 docs/images/demo/。界面改动后重新跑一次即可。
 * 管理后台截图用无界面 Chrome（独立的临时配置目录，不影响你自己的 Chrome）。
 * 依赖：已安装并登录微信开发者工具、已开启服务端口；Google Chrome；压缩用 macOS 自带的 sips。
 *
 *   npm run shots              小程序 + 管理后台
 *   npm run shots -- --admin   只截管理后台（不需要开发者工具）
 */
const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync, spawn } = require('child_process')
const globalSetup = require('../tests/e2e/global-setup')
const globalTeardown = require('../tests/e2e/global-teardown')
const { createHarness, sleep } = require('../tests/e2e/helpers')

const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'docs/images/demo')
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lsh-shots-'))
const WIDTH = 360 // 输出宽度（像素），README 里按 240 显示，保留一些清晰度余量
const ADMIN_WIDTH = 1200
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const ADMIN_PORT = 5181

function toJpeg(png, name, width, quality) {
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', String(quality), '--resampleWidth', String(width), png, '--out', path.join(outDir, `${name}.jpg`)], { stdio: 'ignore' })
  console.log('  ✓', name)
}

/** 管理后台：起一个临时静态服务，用无界面 Chrome 按固定窗口尺寸截图 */
async function captureAdmin() {
  console.log('管理后台')
  const server = spawn(process.execPath, [path.join(__dirname, 'serve-admin.js')], { env: Object.assign({}, process.env, { PORT: String(ADMIN_PORT) }), stdio: 'ignore' })
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lsh-chrome-'))
  try {
    await sleep(800)
    const pages = [
      ['25-admin-dashboard', 'dashboard', 1700],
      ['26-admin-venue', 'venue', 1700],
      ['27-admin-review', 'review', 1000]
    ]
    for (const [name, hash, height] of pages) {
      const png = path.join(tmpDir, `${name}.png`)
      execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, `--window-size=1440,${height}`, '--virtual-time-budget=4000', `--screenshot=${png}`, `http://127.0.0.1:${ADMIN_PORT}/#/${hash}`], { stdio: 'ignore', timeout: 60000 })
      toJpeg(png, name, ADMIN_WIDTH, 80)
    }
  } finally {
    server.kill()
    fs.rmSync(profile, { recursive: true, force: true })
  }
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true })
  if (process.argv.includes('--admin')) {
    await captureAdmin()
    fs.rmSync(tmpDir, { recursive: true, force: true })
    return
  }
  await globalSetup()
  const h = createHarness()
  const mp = await h.launch()

  const shot = async (name, scrollTop) => {
    if (typeof scrollTop === 'number') {
      await mp.pageScrollTo(scrollTop)
      await sleep(600)
    }
    await sleep(900)
    const png = path.join(tmpDir, `${name}.png`)
    await mp.screenshot({ path: png })
    toJpeg(png, name, WIDTH, 75)
  }
  const open = async (url, readyKey) => {
    const page = await mp.reLaunch(url)
    if (readyKey) await h.waitData(page, (d) => d[readyKey] && d[readyKey] !== 'loading', 15000)
    return page
  }

  try {
    await h.useState()
    await mp.mockWxMethod('showModal', { errMsg: 'showModal:ok', confirm: true, cancel: false })

    console.log('首页与地图')
    await open('/pages/index/index', 'overviewStatus')
    await shot('01-home')
    const map = await open('/pages/map/map', 'status')
    await shot('02-map')
    await h.callPage('onMarkerTap', { detail: { markerId: 0 } })
    await h.waitData(map, (d) => d.selected)
    await shot('03-map-selected')
    const place = await open('/pkg-place/pages/detail/detail?id=p_039', 'placeStatus')
    await h.callPage('onPet', { currentTarget: { dataset: { index: 1 } } }) // 选"大黄"（大型犬 32kg）
    await h.waitData(place, (d) => d.match && d.match.verdict === 'denied')
    await shot('04-place-match', 380)

    console.log('路线与携宠路书')
    await open('/pages/route/route', 'routesStatus')
    await shot('05-route-list')
    await open('/pkg-trip/pages/route-detail/route-detail?id=r_04', 'routeStatus')
    await shot('06-route-detail')
    await shot('07-route-elevation', 700)
    await open('/pkg-trip/pages/roadbook/roadbook?id=r_04', 'status')
    await shot('08-roadbook')

    console.log('活动报名全流程')
    await open('/pkg-order/pages/activity-list/activity-list', 'listStatus')
    await shot('09-activity-list')
    await mp.mockWxMethod('chooseMedia', { errMsg: 'chooseMedia:ok', tempFiles: [{ tempFilePath: '/assets/markers/park.png', size: 900 }] })
    await open('/pkg-order/pages/activity-detail/activity-detail?id=a_06', 'activityStatus')
    await h.callPage('openSheet')
    await h.callPage('chooseProof')
    await shot('10-activity-enroll')
    await h.callPage('submit')
    await sleep(1500)
    const en = await mp.currentPage()
    await h.waitData(en, (d) => d.en && d.en.status === 'reviewing')
    await shot('11-enroll-reviewing')
    await h.waitData(en, (d) => d.en && d.en.status === 'approved', 20000)
    await shot('12-enroll-qr')
    await h.callPage('simulateVerify')
    await h.waitData(en, (d) => d.en && d.en.status === 'verified')
    await h.callPage('checkin', { currentTarget: { dataset: { index: 0 } } }) // 不在范围 → 弹窗"模拟到达"（已打桩确认）
    await sleep(1000)
    if (!(await en.data()).en.points[0].checked) {
      await h.callPage('checkin', { currentTarget: { dataset: { index: 0 } } })
      await h.waitData(en, (d) => d.en.points[0].checked)
    }
    await shot('13-enroll-checkin', 500)
    await mp.restoreWxMethod('chooseMedia')

    console.log('发布笔记与互动')
    await mp.mockWxMethod('chooseMedia', {
      errMsg: 'chooseMedia:ok',
      type: 'image',
      tempFiles: [
        { tempFilePath: '/assets/markers/park.png', width: 56, height: 68 },
        { tempFilePath: '/assets/markers/pet_park.png', width: 56, height: 68 }
      ]
    })
    await mp.reLaunch('/pkg-community/pages/publish/publish')
    await sleep(1200)
    await mp.evaluate(() => {
      const p = getCurrentPages().pop()
      p.setData({ title: '周末带豆豆去南河绿道', content: '一路都有饮水点和拾便箱，狗狗玩得很开心。' })
      p.toggleTopic({ currentTarget: { dataset: { topic: p.data.topics[0] } } })
      p.onPlace({ detail: { value: 0 } })
      p.onPet({ currentTarget: { dataset: { index: 0 } } })
    })
    await h.callPage('addMedia')
    await shot('14-publish')
    await h.callPage('submit')
    await sleep(1500)
    const note = await mp.currentPage()
    await h.waitData(note, (d) => d.note && d.note.status === 'reviewing')
    await shot('15-note-reviewing')
    await h.waitData(note, (d) => d.note && d.note.status === 'published', 20000)
    await h.callPage('like')
    await mp.evaluate(() => getCurrentPages().pop().setData({ draft: '下周一起去！' }))
    await h.callPage('send')
    await h.waitData(note, (d) => d.note.commentCount === 1)
    await shot('16-note-interact', 600)
    await open('/pages/community/community', 'status')
    await shot('17-feed')
    await mp.restoreWxMethod('chooseMedia')

    console.log('积分中心与商城')
    const pts = await open('/pkg-service/pages/points/points', 'summaryStatus')
    await h.callPage('signIn')
    await h.waitData(pts, (d) => d.summary && d.summary.signedToday)
    await shot('18-points')
    const mall = await open('/pkg-service/pages/mall/mall', 'productsStatus')
    const before = (await mall.data()).points
    await h.callPage('exchange', { currentTarget: { dataset: { id: 'g_01' } } })
    await h.waitData(mall, (d) => d.points < before)
    await shot('19-mall')

    console.log('百科、应急与蓉城犬管')
    const wiki = await open('/pkg-service/pages/wiki/wiki?kind=wiki', 'articlesStatus')
    await h.callPage('onStage', { currentTarget: { dataset: { value: 'senior' } } })
    await h.waitData(wiki, (d) => d.articlesStatus !== 'loading' && d.stage === 'senior')
    await shot('20-wiki')
    await open('/pkg-service/pages/wiki/wiki?kind=emergency', 'articlesStatus')
    await sleep(800)
    await shot('21-emergency')
    await open('/pkg-service/pages/external/external')
    await shot('22-rongcheng')

    console.log('我的与演示控制台')
    await open('/pages/mine/mine', 'meStatus')
    await shot('23-mine')
    await open('/pages/debug/debug')
    await shot('24-debug')
  } finally {
    await mp.restoreWxMethod('showModal').catch(() => {})
    await mp.restoreWxMethod('chooseMedia').catch(() => {})
    await h.close()
    await globalTeardown()
  }
  await captureAdmin()
  fs.rmSync(tmpDir, { recursive: true, force: true })
  console.log(`\n截图已输出到 ${path.relative(root, outDir)}/`)
}

main().catch((e) => {
  console.error('✗ 截图失败：', e && e.message ? e.message : e)
  process.exit(1)
})
