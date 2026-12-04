/** Tab 页 onShow 时同步自定义 TabBar 的选中项 */
function syncTabBar(page, index) {
  if (typeof page.getTabBar !== 'function') return
  const bar = page.getTabBar()
  if (bar) bar.setData({ selected: index })
}

module.exports = { syncTabBar }
