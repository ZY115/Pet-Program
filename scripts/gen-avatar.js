/**
 * 生成 Demo 小程序头像：design/avatar-144.png（144×144，公众平台建议尺寸）
 * 绿色渐变底 + 白色定位针 + 橙色爪印（主色 #2E8B63、点缀色 #FF8A3D）。
 * 微信会把头像裁成圆形，图形都放在中心安全区内。正式头像以 IP 设计交付为准。
 * 用法：npm run avatar [-- 尺寸]
 */
const fs = require('fs')
const path = require('path')
const { encodePng, hex } = require('./lib/png')

const SIZE = Number(process.argv[2]) || 144
const k = SIZE / 144 // 按 144 设计，其他尺寸等比缩放

const G1 = hex('#2E8B63')
const G2 = hex('#5BB26F')
const ORANGE = hex('#FF8A3D')
const WHITE = [255, 255, 255]

// 定位针：圆 + 与圆相切的锥形尖角（水滴形）
const PIN = { cx: 72, cy: 64, r: 36, tipY: 124 }
const d = PIN.tipY - PIN.cy
const tanA = PIN.r / Math.sqrt(d * d - PIN.r * PIN.r)
const tangentY = PIN.cy + (PIN.r * PIN.r) / d

function inPin(x, y) {
  if ((x - PIN.cx) ** 2 + (y - PIN.cy) ** 2 <= PIN.r ** 2) return true
  return y >= tangentY && y <= PIN.tipY && Math.abs(x - PIN.cx) <= (PIN.tipY - y) * tanA
}

// 爪印：一个主掌垫 + 四个趾垫
const PAD = { cx: 72, cy: 72, rx: 12.5, ry: 10.5 }
const TOES = [
  [57, 58, 5.4],
  [66, 49.5, 5.6],
  [78, 49.5, 5.6],
  [87, 58, 5.4]
]
function inPaw(x, y) {
  if (((x - PAD.cx) / PAD.rx) ** 2 + ((y - PAD.cy) / PAD.ry) ** 2 <= 1) return true
  return TOES.some(([tx, ty, tr]) => (x - tx) ** 2 + (y - ty) ** 2 <= tr * tr)
}

const png = encodePng(SIZE, SIZE, (px, py) => {
  const x = px / k
  const y = py / k
  if (inPin(x, y)) return inPaw(x, y) ? [...ORANGE, 1] : [...WHITE, 1]
  const t = (x + y) / 288 // 左上 → 右下渐变
  return [0, 1, 2].map((i) => Math.round(G1[i] + (G2[i] - G1[i]) * t)).concat(1)
})

const out = path.resolve(__dirname, '../design', SIZE === 144 ? 'avatar-144.png' : `avatar-${SIZE}.png`)
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, png)
console.log(`[avatar] ${out}（${SIZE}×${SIZE}，${(png.length / 1024).toFixed(1)} KB）`)
