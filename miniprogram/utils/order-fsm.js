/**
 * 订单状态机。前端按钮、mock 处理逻辑、后续云函数都按这张表校验状态流转。
 *
 *   pending_pay ──pay──▶ paid ──verify──▶ verified
 *        │                 │
 *   cancel/timeout    apply_refund
 *        ▼                 ▼
 *    cancelled         refunding ──approve_refund──▶ refunded
 *                          └──reject_refund──▶ paid
 */
const STATES = {
  pending_pay: '待支付',
  paid: '待使用',
  verified: '已核销',
  cancelled: '已取消',
  refunding: '退款中',
  refunded: '已退款'
}

const TRANSITIONS = {
  pending_pay: { pay: 'paid', cancel: 'cancelled', timeout: 'cancelled' },
  paid: { verify: 'verified', apply_refund: 'refunding' },
  refunding: { approve_refund: 'refunded', reject_refund: 'paid' },
  verified: {},
  cancelled: {},
  refunded: {}
}

/** 用户侧可见的操作按钮 */
const USER_ACTIONS = {
  pending_pay: ['pay', 'cancel'],
  paid: ['show_code', 'apply_refund'],
  refunding: [],
  verified: ['review'],
  cancelled: ['rebook'],
  refunded: ['rebook']
}

function can(state, event) {
  return Boolean(TRANSITIONS[state] && TRANSITIONS[state][event])
}

function next(state, event) {
  if (!can(state, event)) {
    const err = new Error(`订单状态「${STATES[state] || state}」不允许操作：${event}`)
    err.code = 'INVALID_TRANSITION'
    throw err
  }
  return TRANSITIONS[state][event]
}

function userActions(state) {
  return USER_ACTIONS[state] || []
}

/** 待支付订单是否已超时（超时应视为已取消） */
function isPayExpired(order, now) {
  return order.status === 'pending_pay' && order.payDeadlineAt && now > order.payDeadlineAt
}

module.exports = { STATES, TRANSITIONS, can, next, userActions, isPayExpired }
