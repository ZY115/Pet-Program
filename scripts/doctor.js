/**
 * 开发环境自检：npm run doctor
 * 新成员入职、换电脑、或"我这里跑不起来"时先跑一遍，按提示逐项修复。
 */
const fs = require('fs')
const path = require('path')
const { execSync, spawnSync } = require('child_process')

const root = path.resolve(__dirname, '..')
const CLI = process.env.WX_CLI || '/Applications/wechatwebdevtools.app/Contents/MacOS/cli'
const results = []

function check(name, fn) {
  try {
    const r = fn()
    results.push({ ok: r.ok, name, detail: r.detail || '', fix: r.fix || '' })
  } catch (e) {
    results.push({ ok: false, name, detail: e.message, fix: '' })
  }
}

function sh(cmd) {
  try {
    return execSync(cmd, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch (e) {
    return ''
  }
}

check('Node 版本', () => {
  const want = fs.readFileSync(path.join(root, '.nvmrc'), 'utf8').trim()
  const major = process.versions.node.split('.')[0]
  return { ok: major === want, detail: `当前 v${process.versions.node}，要求 ${want}.x`, fix: `brew install node@${want} && brew link --overwrite --force node@${want}` }
})

check('依赖已安装', () => {
  const ok = fs.existsSync(path.join(root, 'node_modules/jest')) && fs.existsSync(path.join(root, 'admin/vendor/echarts.min.js'))
  return { ok, fix: 'npm ci' }
})

check('提交检查钩子', () => {
  const hooks = sh('git config core.hooksPath')
  return { ok: hooks === '.githooks', detail: hooks || '未启用', fix: 'npm ci（或 git config core.hooksPath .githooks）' }
})

check('git 身份', () => {
  const name = sh('git config user.name')
  const email = sh('git config user.email')
  return { ok: Boolean(name && email), detail: name || '未设置', fix: 'git config --global user.name "你的名字" && git config --global user.email "你的邮箱"' }
})

check('AppID', () => {
  const appid = JSON.parse(fs.readFileSync(path.join(root, 'project.config.json'), 'utf8')).appid
  return { ok: appid && appid !== 'touristappid', detail: appid, fix: '在 project.config.json 填正式 AppID' }
})

check('微信开发者工具', () => {
  return { ok: fs.existsSync(CLI), detail: CLI, fix: '安装微信开发者工具稳定版（或用 WX_CLI 指定 cli 路径）' }
})

if (fs.existsSync(CLI)) {
  check('开发者工具登录与服务端口', () => {
    const res = spawnSync(CLI, ['islogin'], { encoding: 'utf8', timeout: 90000 })
    const out = `${res.stdout || ''}${res.stderr || ''}`
    if (/服务端口已关闭|service port/i.test(out)) return { ok: false, detail: '服务端口未开启', fix: '开发者工具「设置 → 安全设置」打开服务端口' }
    if (/"login":\s*true/.test(out)) return { ok: true, detail: '已登录' }
    if (/"login":\s*false/.test(out)) return { ok: false, detail: '未登录', fix: '打开开发者工具，用自己的微信扫码登录' }
    if (/ENOENT|initialize error/i.test(out)) return { ok: false, detail: '开发者工具从未启动过', fix: '先手动打开一次开发者工具并登录' }
    return { ok: false, detail: out.split('\n').filter((l) => l && !/deprecat/i.test(l)).slice(-2).join(' '), fix: '手动打开开发者工具确认能正常登录' }
  })
}

let failed = 0
console.log('\n开发环境自检\n')
for (const r of results) {
  console.log(`${r.ok ? '✓' : '✗'} ${r.name}${r.detail ? `：${r.detail}` : ''}`)
  if (!r.ok) {
    failed += 1
    if (r.fix) console.log(`    修复：${r.fix}`)
  }
}
console.log(failed ? `\n${failed} 项需要处理。` : '\n全部通过，可以开始开发：用开发者工具导入项目根目录，或 npm run phone 推到手机。')
process.exitCode = failed ? 1 : 0
