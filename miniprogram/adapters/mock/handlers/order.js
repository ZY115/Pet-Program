const { paginate, notFound, requireUser } = require('../helpers')
const fsm = require('../../../utils/order-fsm')

/** 读取时顺带处理"待支付超时 → 已取消"，与云端定时任务的效果一致 */
function settleTimeout(order, ctx) {
  if (fsm.isPayExpired(order, ctx.now)) {
    ctx.db.update('orders', order._id, { status: fsm.next('pending_pay', 'timeout'), cancelledAt: order.payDeadlineAt })
  }
  return order
}

function decorate(o) {
  return Object.assign({}, o, { statusText: fsm.STATES[o.status], actions: fsm.userActions(o.status) })
}

module.exports = {
  /** payload: { status, page, pageSize } */
  list(payload, ctx) {
    const user = requireUser(ctx)
    let rows = ctx.db.where('orders', (o) => o.userId === user._id).map((o) => settleTimeout(o, ctx))
    if (payload.status && payload.status !== 'all') rows = rows.filter((o) => o.status === payload.status)
    const list = rows.slice().sort((a, b) => b.createdAt - a.createdAt).map(decorate)
    return paginate(list, payload.page, payload.pageSize || 10)
  },

  detail(payload, ctx) {
    const user = requireUser(ctx)
    const o = ctx.db.get('orders', payload.id)
    if (!o || o.userId !== user._id) throw notFound('订单')
    return decorate(settleTimeout(o, ctx))
  }
}
