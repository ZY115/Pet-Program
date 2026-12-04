/**
 * "蓉城犬管"办理入口（需求原文第五节）——演示态。
 * 正式版跳转方式待甲方确认：对方为小程序则 wx.navigateToMiniProgram，为 H5 则 web-view（需配置业务域名）。
 */
Page({
  data: {
    services: ['犬只登记', '免疫信息查询', '登记信息变更', '文明养犬政策'],
    plans: [
      { title: '对方为小程序', desc: '用 wx.navigateToMiniProgram 跳转到对方小程序的办理页，需对方提供 appId 与页面路径。' },
      { title: '对方为网页（H5）', desc: '在小程序内用 web-view 打开，需把对方域名配置为业务域名（企业 / 政府主体可用）。' }
    ]
  },

  go() {
    wx.showModal({
      title: '演示环境',
      content: '正式版将在这里跳转到"蓉城犬管"办理页面。跳转方式与授权需由甲方协调确认，演示环境不跳转。',
      showCancel: false
    })
  }
})
