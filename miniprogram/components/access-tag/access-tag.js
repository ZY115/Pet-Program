/** 准入等级标签：可携宠 / 有条件可携宠 / 仅户外区域 / 不可携宠 */
const { ACCESS_LEVEL } = require('../../utils/labels')

Component({
  properties: {
    level: { type: String, value: '' }
  },
  data: { label: '', tone: 'gray' },
  observers: {
    level(level) {
      const def = ACCESS_LEVEL[level]
      this.setData(def ? { label: def.label, tone: def.tone } : { label: '准入未知', tone: 'gray' })
    }
  }
})
