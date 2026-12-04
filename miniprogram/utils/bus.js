/** 极简事件总线：跨页面通知（如发布笔记后让宠友圈刷新） */
const handlers = {}

function on(name, fn) {
  if (!handlers[name]) handlers[name] = []
  handlers[name].push(fn)
  return () => off(name, fn)
}

function off(name, fn) {
  const list = handlers[name] || []
  const i = list.indexOf(fn)
  if (i >= 0) list.splice(i, 1)
}

function emit(name, payload) {
  const list = (handlers[name] || []).slice()
  list.forEach((fn) => fn(payload))
}

module.exports = { on, off, emit }
