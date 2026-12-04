/**
 * 预览 / 上传（miniprogram-ci）。体验版只允许通过这个脚本上传，版本可追溯。
 *
 *   npm run ci:preview   生成预览二维码 dist/preview-qr.jpg（开发者本人扫码真机看）
 *   npm run ci:upload    上传为开发版本，再由测试负责人在公众平台设为体验版
 *
 * 需要：
 *   - project.config.json 里的 appid 已换成正式 AppID
 *   - 代码上传密钥放在 keys/private.<AppID>.key（或用 MP_PRIVATE_KEY_PATH 指定）
 *   - 公众平台已关闭上传 IP 白名单，或已把本机出口 IP 加入白名单
 * 可选环境变量：MP_ROBOT（1–30，默认 1）、MP_DESC（版本备注）
 */
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')
const buildInfo = require('./build-info')

const root = path.resolve(__dirname, '..')
const mode = process.argv[2]
if (!['preview', 'upload'].includes(mode)) {
  console.error('用法：node scripts/ci.js preview|upload')
  process.exit(1)
}

const projectConfig = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8'))
const appid = projectConfig.appid
if (!appid || appid === 'touristappid') {
  console.error('✗ project.config.json 里的 appid 还是 touristappid，请先换成正式 AppID。')
  process.exit(1)
}
const keyPath = process.env.MP_PRIVATE_KEY_PATH || path.join(root, 'keys', `private.${appid}.key`)
if (!fs.existsSync(keyPath)) {
  console.error(`✗ 找不到代码上传密钥：${keyPath}\n  在公众平台「开发管理 → 开发设置 → 小程序代码上传」生成并下载，放到 keys/ 目录。`)
  process.exit(1)
}

// 上传前先过体积预算
execSync('node scripts/check-size.js', { cwd: root, stdio: 'inherit' })

const ci = require('miniprogram-ci')
const pkg = require(path.join(root, 'package.json'))
const robot = Number(process.env.MP_ROBOT) || 1

async function main() {
  const info = buildInfo.write()
  const desc = (process.env.MP_DESC || `Demo ${info.version}`) + ` · ${info.commit} · ${info.buildTime}`
  const project = new ci.Project({ appid, type: 'miniProgram', projectPath: root, privateKeyPath: keyPath, ignores: ['node_modules/**/*'] })
  const setting = { es6: true, es7: true, minify: true, autoPrefixWXSS: true }
  try {
    if (mode === 'preview') {
      fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
      const dest = path.join(root, 'dist', 'preview-qr.jpg')
      await ci.preview({ project, desc, setting, robot, qrcodeFormat: 'image', qrcodeOutputDest: dest, onProgressUpdate: () => {} })
      console.log(`✓ 预览二维码：${dest}（有效期约 25 分钟，仅项目成员可扫）`)
    } else {
      await ci.upload({ project, version: pkg.version, desc, setting, robot, onProgressUpdate: () => {} })
      console.log(`✓ 已上传开发版本 ${pkg.version}（robot ${robot}）。请测试负责人在公众平台「版本管理」把它设为体验版。`)
    }
  } finally {
    buildInfo.restore()
  }
}

main().catch((e) => {
  console.error('✗ 失败：', e && e.message ? e.message : e)
  process.exit(1)
})
