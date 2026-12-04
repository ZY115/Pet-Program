/**
 * 把版本号、git commit、构建时间写进 miniprogram/config/build-info.js，
 * 演示控制台和"我的"页底部会显示，提缺陷时一键复制。
 * 用法：node scripts/build-info.js [--restore]
 */
const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const root = path.resolve(__dirname, '..')
const file = path.join(root, 'miniprogram/config/build-info.js')
const DEFAULT = "// 由 scripts/build-info.js 在预览/上传前自动改写\nmodule.exports = { version: '0.1.0', commit: 'local', buildTime: '' }\n"

function git(cmd) {
  try {
    return execSync(`git ${cmd}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch (e) {
    return ''
  }
}

function write() {
  const pkg = require(path.join(root, 'package.json'))
  const commit = git('rev-parse --short HEAD') || 'nogit'
  const dirty = git('status --porcelain') ? '-dirty' : ''
  const buildTime = new Date(Date.now() + 8 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + '（北京时间）'
  const info = { version: pkg.version, commit: commit + dirty, buildTime }
  fs.writeFileSync(file, `// 由 scripts/build-info.js 自动生成\nmodule.exports = ${JSON.stringify(info)}\n`)
  return info
}

function restore() {
  fs.writeFileSync(file, DEFAULT)
}

module.exports = { write, restore }

if (require.main === module) {
  if (process.argv.includes('--restore')) {
    restore()
    console.log('[build-info] 已恢复默认')
  } else {
    console.log('[build-info]', write())
  }
}
