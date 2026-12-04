/** 自定义底部导航（建设方案 6.4：自定义 TabBar 统一品牌交互） */
Component({
  data: {
    selected: 0,
    list: [
      { path: '/pages/index/index', text: '首页', icon: 'home' },
      { path: '/pages/map/map', text: '地图', icon: 'map' },
      { path: '/pages/route/route', text: '路线', icon: 'route' },
      { path: '/pages/community/community', text: '宠友圈', icon: 'community' },
      { path: '/pages/mine/mine', text: '我的', icon: 'mine' }
    ]
  },
  methods: {
    onTap(e) {
      const index = e.currentTarget.dataset.index
      if (index === this.data.selected) return
      wx.switchTab({ url: this.data.list[index].path })
    }
  }
})
