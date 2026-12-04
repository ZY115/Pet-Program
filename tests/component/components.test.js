/**
 * 组件测试（miniprogram-simulate，在 jsdom 里渲染自定义组件）。
 */
const path = require('path')
const simulate = require('miniprogram-simulate')

const root = path.resolve(__dirname, '../../miniprogram')
const load = (rel) => simulate.load(path.join(root, rel), { rootPath: root })

function mount(id, props) {
  const comp = simulate.render(id, props)
  comp.attach(document.createElement('parent-wrapper'))
  return comp
}

describe('access-tag', () => {
  const id = load('components/access-tag/access-tag')

  test.each([
    ['allowed', '可携宠', 'at--ok'],
    ['conditional', '有条件可携宠', 'at--warn'],
    ['outdoor_only', '仅户外区域', 'at--warn'],
    ['forbidden', '不可携宠', 'at--danger'],
    ['', '准入未知', 'at--gray']
  ])('%s → %s', (level, text, cls) => {
    const comp = mount(id, { level })
    const node = comp.querySelector('.at')
    expect(node.dom.textContent).toBe(text)
    expect(node.dom.className).toContain(cls)
  })
})

describe('state-view 四态', () => {
  const id = load('components/state-view/state-view')

  test('error：显示错误信息，点击重试抛出 retry 事件', async () => {
    const comp = mount(id, { status: 'error', errorMsg: '服务异常（演示）' })
    expect(comp.dom.textContent).toContain('服务异常（演示）')
    const onRetry = jest.fn()
    comp.addEventListener('retry', onRetry)
    comp.querySelector('.sv-btn').dispatchEvent('tap')
    await simulate.sleep(0)
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  test('empty：显示空状态文案', () => {
    const comp = mount(id, { status: 'empty', emptyText: '没有符合条件的路线' })
    expect(comp.dom.textContent).toContain('没有符合条件的路线')
  })

  test('loading：骨架行数可配置', () => {
    const comp = mount(id, { status: 'loading', skeletonRows: 5 })
    expect(comp.querySelectorAll('.sv-row')).toHaveLength(5)
  })
})
