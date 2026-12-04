/**
 * 把第三方库从 node_modules 复制到使用位置：
 *   admin/vendor/            管理后台（纯静态文件，可离线打开、直接部署到静态托管）
 *   miniprogram/pkg-order/libs/  小程序活动分包用的二维码库（MIT，保留原版权头）
 */
const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const files = [
  ['node_modules/echarts/dist/echarts.min.js', 'admin/vendor/echarts.min.js'],
  ['node_modules/qrcode-generator/dist/qrcode.js', 'miniprogram/pkg-order/libs/qrcode.js']
]

for (const [from, to] of files) {
  fs.mkdirSync(path.dirname(path.join(root, to)), { recursive: true })
  const src = path.join(root, from)
  if (!fs.existsSync(src)) {
    console.warn(`[copy-vendor] 跳过：未找到 ${from}（先执行 npm install）`)
    continue
  }
  fs.copyFileSync(src, path.join(root, to))
  console.log(`[copy-vendor] ${from} -> ${to}`)
}
