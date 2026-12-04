/**
 * 统一四态：loading / ok / empty / error。
 * 页面 data 里会写入 <key>、<key>Status、<key>Error，配合 <state-view> 组件使用。
 */
function isEmptyData(data) {
  if (data === null || data === undefined) return true
  if (Array.isArray(data)) return data.length === 0
  if (Array.isArray(data.list)) return data.list.length === 0
  return false
}

async function load(page, key, task, isEmpty) {
  page.setData({ [`${key}Status`]: 'loading', [`${key}Error`]: '' })
  try {
    const data = await task()
    const empty = isEmpty ? isEmpty(data) : isEmptyData(data)
    page.setData({ [key]: data, [`${key}Status`]: empty ? 'empty' : 'ok' })
    return data
  } catch (e) {
    page.setData({ [`${key}Status`]: 'error', [`${key}Error`]: (e && (e.msg || e.message || e.errMsg)) || '加载失败' })
    return null
  }
}

function comingSoon(name, milestone) {
  wx.showToast({ title: `「${name}」将在 ${milestone || 'M1'} 实现`, icon: 'none' })
}

module.exports = { load, isEmptyData, comingSoon }
