/**
 * 生成小程序用的占位图标（正式图标由 UI 交付后替换）：
 *   assets/markers/<分类>.png  地图点位（按分类配色）
 *   assets/markers/me.png      演示定位点
 *   assets/tab/*.svg           底部导航图标（常态 / 选中）
 * 用法：npm run icons
 */
const fs = require('fs')
const path = require('path')
const { CATEGORIES } = require('../mock/lib/vocab')
const { encodePng, hex } = require('./lib/png')

const root = path.resolve(__dirname, '../miniprogram/assets')


/** 水滴形点位：圆 + 下方尖角，白色描边，中间白点 */
function pin(color) {
  const [r, g, b] = hex(color)
  const W = 56, H = 68, cx = 28, cy = 26, R = 22
  const inPin = (x, y, rad, tipY) => {
    if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) return true
    if (y > cy && y <= tipY) {
      const half = rad * 0.75 * (1 - (y - cy) / (tipY - cy))
      return Math.abs(x - cx) <= half
    }
    return false
  }
  return encodePng(W, H, (x, y) => {
    if ((x - cx) ** 2 + (y - cy) ** 2 <= 7 * 7) return [255, 255, 255, 1]
    if (inPin(x, y, R - 4, 60)) return [r, g, b, 1]
    if (inPin(x, y, R, 66)) return [255, 255, 255, 1]
    return null
  })
}

function meDot() {
  const W = 48, c = 24
  return encodePng(W, W, (x, y) => {
    const d2 = (x - c) ** 2 + (y - c) ** 2
    if (d2 <= 9 * 9) return [58, 130, 247, 1]
    if (d2 <= 13 * 13) return [255, 255, 255, 1]
    if (d2 <= 22 * 22) return [58, 130, 247, 0.18]
    return null
  })
}

/* ---------- 底部导航 SVG ---------- */
const TAB_SHAPES = {
  home: '<path d="M8 22 24 9l16 13v17a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2z"/><path d="M19 41V29h10v12"/>',
  map: '<path d="M24 43s-13-12.5-13-23a13 13 0 0 1 26 0c0 10.5-13 23-13 23z"/><circle cx="24" cy="20" r="5"/>',
  route: '<circle cx="11" cy="37" r="4"/><circle cx="37" cy="11" r="4"/><path d="M15 37h13a6 6 0 0 0 0-12H20a6 6 0 0 1 0-12h13"/>',
  community: '<ellipse cx="24" cy="32" rx="9" ry="7.5"/><circle cx="12.5" cy="21" r="3.6"/><circle cx="19" cy="13.5" r="3.6"/><circle cx="29" cy="13.5" r="3.6"/><circle cx="35.5" cy="21" r="3.6"/>',
  mine: '<circle cx="24" cy="17" r="8"/><path d="M9 41c1.5-8 7.5-12 15-12s13.5 4 15 12"/>'
}
function tabSvg(shape, color) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>\n`
}

fs.mkdirSync(path.join(root, 'markers'), { recursive: true })
fs.mkdirSync(path.join(root, 'tab'), { recursive: true })
for (const c of CATEGORIES) fs.writeFileSync(path.join(root, 'markers', `${c.key}.png`), pin(c.color))
fs.writeFileSync(path.join(root, 'markers', 'selected.png'), pin('#FF8A3D'))
fs.writeFileSync(path.join(root, 'markers', 'me.png'), meDot())
for (const [name, shape] of Object.entries(TAB_SHAPES)) {
  fs.writeFileSync(path.join(root, 'tab', `${name}.svg`), tabSvg(shape, '#8A9690'))
  fs.writeFileSync(path.join(root, 'tab', `${name}-on.svg`), tabSvg(shape, '#2E8B63'))
}
console.log('[icons] 已生成 assets/markers/*.png 与 assets/tab/*.svg')
