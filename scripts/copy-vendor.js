/**
 * 把管理后台需要的第三方库从 node_modules 复制到 admin/vendor/，
 * 这样后台是纯静态文件，可离线打开、可直接部署到任意静态托管。
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const files = [
  ['node_modules/echarts/dist/echarts.min.js', 'admin/vendor/echarts.min.js']
]

fs.mkdirSync(path.join(root, 'admin/vendor'), { recursive: true })
for (const [from, to] of files) {
  const src = path.join(root, from)
  if (!fs.existsSync(src)) {
    console.warn(`[copy-vendor] 跳过：未找到 ${from}（先执行 npm install）`)
    continue
  }
  fs.copyFileSync(src, path.join(root, to))
  console.log(`[copy-vendor] ${from} -> ${to}`)
}
