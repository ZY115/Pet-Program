/** "演示数据"角标：Mock 数据源时显示，防止截图外传后被当成真实信息 */
const demoState = require('../../utils/demo-state')

Component({
  data: { show: false },
  lifetimes: {
    attached() {
      this.setData({ show: demoState.get().dataSource === 'mock' })
    }
  }
})
