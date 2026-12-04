/**
 * 后台壳：哈希路由 + 左侧菜单 + 角色切换（演示"账号—角色—权限"三级管理）。
 */
(function () {
  const { el } = AdminApp
  const NAV = [
    { group: '数据分析', items: [['dashboard', '数据概览', ''], ['business', '经营数据分析', 'M1'], ['venue', '场所运营分析', 'M1'], ['community', '社区与活动分析', 'M1']] },
    { group: '运营管理', items: [['places', '场所 / 路线管理', 'M2'], ['orders', '订单 / 预订管理', 'M2'], ['users', '用户管理', 'M2'], ['review', '内容审核', 'M2'], ['activities', '活动 / 优惠券管理', 'M2'], ['reports', '数据报表导出', 'M2'], ['settings', '系统设置与权限', 'M2']] }
  ]
  const ROLE_ACCESS = {
    admin: null, // 全部
    operator: ['dashboard', 'business', 'venue', 'community', 'places', 'orders', 'users', 'review', 'activities', 'reports'],
    gov: ['dashboard', 'business', 'venue', 'community', 'reports'] // 主管部门：只看数据与报表
  }

  const roleSelect = document.getElementById('role')
  let role = localStorage.getItem('admin:role') || 'admin'
  roleSelect.value = role
  roleSelect.addEventListener('change', () => {
    role = roleSelect.value
    localStorage.setItem('admin:role', role)
    route()
  })

  const allowed = (key) => !ROLE_ACCESS[role] || ROLE_ACCESS[role].includes(key)
  const current = () => (location.hash.replace(/^#\/?/, '') || 'dashboard')

  function renderNav(active) {
    const nav = document.getElementById('nav')
    nav.textContent = ''
    for (const g of NAV) {
      const items = g.items.filter(([key]) => allowed(key))
      if (!items.length) continue
      nav.appendChild(el('div', { class: 'nav-group', text: g.group }))
      for (const [key, label, ms] of items) {
        nav.appendChild(el('a', { href: `#/${key}`, class: key === active ? 'on' : '', 'aria-current': key === active ? 'page' : 'false' }, [
          el('span', { text: label }),
          ms ? el('span', { class: 'ms', text: ms }) : null
        ]))
      }
    }
  }

  function route() {
    const key = current()
    const page = AdminApp.pages[key] || AdminApp.pages.dashboard
    const view = document.getElementById('view')
    AdminApp.disposeCharts()
    renderNav(key)
    document.getElementById('page-title').textContent = page.title
    if (!allowed(key)) {
      view.textContent = ''
      view.appendChild(el('p', { class: 'denied', text: '当前角色无权访问该页面。' }))
      return
    }
    page.render(view)
  }

  AdminApp.rerender = route
  window.addEventListener('hashchange', route)
  // 系统深浅色切换时重绘图表配色
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', route)
  route()
})()
