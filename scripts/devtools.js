/**
 * 通过本机微信开发者工具（用当前登录的微信身份）预览 / 上传，不需要代码上传密钥。
 * 前提：开发者工具已登录，且「设置 → 安全设置 → 服务端口」已打开。
 *
 *   npm run phone    编译后直接推送到你手机微信上打开（自动预览，不用扫码）
 *   npm run qr       生成预览二维码 dist/preview-qr.png（给其他项目成员扫，约 25 分钟有效）
 *   npm run upload   上传为开发版本，再到公众平台「版本管理」设为体验版
 *
 * 无人值守的机器（如 CI 服务器）没有登录的开发者工具，改用 scripts/ci.js + 代码上传密钥。
 */
const fs = require('fs')
const path = require('path')
const { spawnSync, execSync } = require('child_process')
const buildInfo = require('./build-info')

const root = path.resolve(__dirname, '..')
const CLI = process.env.WX_CLI || '/Applications/wechatwebdevtools.app/Contents/MacOS/cli'
const mode = process.argv[2]

if (!['phone', 'qr', 'upload'].includes(mode)) {
  console.error('用法：node scripts/devtools.js phone|qr|upload')
  process.exit(1)
}
if (!fs.existsSync(CLI)) {
  console.error(`✗ 找不到开发者工具命令行：${CLI}（未安装，或用 WX_CLI 指定路径）`)
  process.exit(1)
}

function run(args) {
  const res = spawnSync(CLI, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' })
  // 过滤开发者工具自带的 Node 弃用警告
  const out = `${res.stdout}${res.stderr}`.split('\n').filter((l) => l && !/deprecat/i.test(l)).join('\n')
  console.log(out)
  if (res.status !== 0 || /\[error\]|✖/.test(out)) {
    if (/服务端口已关闭|port/i.test(out)) console.error('\n提示：在开发者工具「设置 → 安全设置」打开服务端口。')
    if (/login|登录/i.test(out)) console.error('\n提示：开发者工具需要先扫码登录。')
    throw new Error('开发者工具命令执行失败')
  }
}

const pkg = require(path.join(root, 'package.json'))
const info = buildInfo.write()
try {
  if (mode === 'phone') {
    run(['auto-preview', '--project', root])
    console.log('✓ 已推送到登录开发者工具的那个微信，手机上会自动打开（需手机微信在线）')
  } else if (mode === 'qr') {
    fs.mkdirSync(path.join(root, 'dist'), { recursive: true })
    const dest = path.join(root, 'dist', 'preview-qr.png')
    run(['preview', '--project', root, '--qr-format', 'image', '--qr-output', dest])
    console.log(`✓ 预览二维码：${dest}（约 25 分钟有效，仅项目成员可扫）`)
  } else {
    execSync('node scripts/check-size.js', { cwd: root, stdio: 'inherit' })
    const desc = (process.env.MP_DESC || `Demo ${info.version}`) + ` · ${info.commit} · ${info.buildTime}`
    run(['upload', '--project', root, '-v', pkg.version, '-d', desc])
    console.log(`✓ 已上传开发版本 ${pkg.version}。到公众平台「管理 → 版本管理」把它设为体验版。`)
  }
} catch (e) {
  console.error('✗', e.message)
  process.exitCode = 1
} finally {
  buildInfo.restore()
}
