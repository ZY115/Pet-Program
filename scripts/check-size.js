/**
 * 代码包体积预算检查：npm run size
 * 按源文件大小估算（上传时还会压缩，实际更小，所以这是偏保守的估计）。
 *   主包：预算 1.5MB（官方上限 2MB）
 *   单个分包：上限 2MB
 *   全部：上限 20MB
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../miniprogram')
const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))
const subRoots = (app.subPackages || app.subpackages || []).map((s) => s.root.replace(/\/$/, ''))
const MB = 1024 * 1024
const BUDGET = { main: 1.5 * MB, mainHard: 2 * MB, sub: 2 * MB, total: 20 * MB }

const sizes = { main: 0 }
subRoots.forEach((r) => (sizes[r] = 0))
const biggest = []

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('.')) continue
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) {
      walk(full)
      continue
    }
    const rel = path.relative(root, full)
    const bucket = subRoots.find((r) => rel === r || rel.startsWith(r + path.sep)) || 'main'
    sizes[bucket] += stat.size
    biggest.push([rel, stat.size])
  }
}
walk(root)

const kb = (n) => `${(n / 1024).toFixed(1)} KB`
const total = Object.values(sizes).reduce((a, b) => a + b, 0)
let failed = false

console.log('代码包体积（源文件估算）')
for (const [name, size] of Object.entries(sizes)) {
  let flag = ''
  if (name === 'main' && size > BUDGET.mainHard) {
    flag = '  ✗ 超过 2MB 上限'
    failed = true
  } else if (name === 'main' && size > BUDGET.main) {
    flag = '  ⚠ 超过 1.5MB 预算'
    failed = true
  } else if (name !== 'main' && size > BUDGET.sub) {
    flag = '  ✗ 超过 2MB 上限'
    failed = true
  }
  console.log(`  ${name.padEnd(16)} ${kb(size).padStart(10)}${flag}`)
}
console.log(`  ${'合计'.padEnd(15)} ${kb(total).padStart(10)}${total > BUDGET.total ? '  ✗ 超过 20MB' : ''}`)
console.log('\n最大的 5 个文件：')
biggest
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .forEach(([f, s]) => console.log(`  ${kb(s).padStart(10)}  ${f}`))

if (failed || total > BUDGET.total) {
  console.error('\n体积超出预算，请把大文件移到分包或改为网络加载。')
  process.exit(1)
}
