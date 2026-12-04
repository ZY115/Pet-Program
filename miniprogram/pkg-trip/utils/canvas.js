/** canvas 2d 公共工具 */
function pixelRatio() {
  try {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    return info.pixelRatio || 2
  } catch (e) {
    return 2
  }
}

/** 取得 type="2d" 画布节点并按像素比缩放，回调 (ctx, canvas, width, height) */
function setupCanvas(scope, selector, scale, cb) {
  const query = scope && scope.createSelectorQuery ? scope.createSelectorQuery() : wx.createSelectorQuery()
  query
    .select(selector)
    .fields({ node: true, size: true })
    .exec((res) => {
      const r = res && res[0]
      if (!r || !r.node) return
      const s = scale || pixelRatio()
      r.node.width = r.width * s
      r.node.height = r.height * s
      const ctx = r.node.getContext('2d')
      ctx.scale(s, s)
      cb(ctx, r.node, r.width, r.height)
    })
}

/** 按宽度折行 */
function wrapText(ctx, text, maxWidth, maxLines) {
  const lines = []
  let line = ''
  for (const ch of String(text)) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line)
      line = ch
      if (maxLines && lines.length === maxLines) break
    } else {
      line += ch
    }
  }
  if (line && (!maxLines || lines.length < maxLines)) lines.push(line)
  if (maxLines && lines.length === maxLines && lines.join('').length < String(text).length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'
  }
  return lines
}

module.exports = { pixelRatio, setupCanvas, wrapText }
