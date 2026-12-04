/**
 * 准入匹配："我的宠物能不能进这个场所"。
 * 场所 access 字段见 mock/generate.js；宠物字段见 pets 集合。
 *
 * verdict：
 *   ok       可以进入
 *   limited  可以进入，但有条件（仅户外 / 需预约 / 清洁费等）
 *   denied   不能进入
 *   unknown  场所未提供准入信息
 */
const { SIZE, SPECIES, ACCESS_LEVEL, RESERVATION } = require('./labels')

function yuan(fen) {
  return (fen / 100).toFixed(fen % 100 === 0 ? 0 : 2)
}

function collectTips(access) {
  const tips = []
  if (access.level === 'outdoor_only') tips.push('仅限户外区域，室内禁止进入')
  if (access.reservation && access.reservation !== 'none') tips.push(RESERVATION[access.reservation])
  if (access.cleaningFeeFen > 0) tips.push(`收取清洁费 ¥${yuan(access.cleaningFeeFen)}`)
  if (access.leashRequired) tips.push('需全程牵引')
  if (access.notes) tips.push(access.notes)
  return tips
}

/**
 * @param {object} access 场所准入信息
 * @param {object|null} pet 宠物档案；为空时只按准入等级给出结论
 * @returns {{ verdict: string, title: string, reasons: string[], tips: string[] }}
 */
function matchAccess(access, pet) {
  if (!access || !access.level) {
    return { verdict: 'unknown', title: '暂无准入信息', reasons: [], tips: ['建议出发前电话确认'] }
  }
  const tips = collectTips(access)

  if (access.level === 'forbidden') {
    return { verdict: 'denied', title: ACCESS_LEVEL.forbidden.label, reasons: ['该场所不接待宠物'], tips }
  }

  if (!pet) {
    const verdict = access.level === 'allowed' ? 'ok' : 'limited'
    return { verdict, title: ACCESS_LEVEL[access.level].label, reasons: ['添加宠物档案后可精确匹配'], tips }
  }

  const reasons = []
  const species = access.species || ['dog', 'cat']
  if (species.indexOf(pet.species) < 0) reasons.push(`不接待${SPECIES[pet.species] || '该类宠物'}`)

  if (pet.species === 'dog') {
    if (access.sizes && pet.size && access.sizes.indexOf(pet.size) < 0) {
      reasons.push(`不接待${SIZE[pet.size]}（仅限${access.sizes.map((s) => SIZE[s]).join('、')}）`)
    }
    if (access.maxShoulderCm && pet.shoulderCm && pet.shoulderCm > access.maxShoulderCm) {
      reasons.push(`肩高 ${pet.shoulderCm}cm 超过上限 ${access.maxShoulderCm}cm`)
    }
  }
  if (access.maxWeightKg && pet.weightKg && pet.weightKg > access.maxWeightKg) {
    reasons.push(`体重 ${pet.weightKg}kg 超过上限 ${access.maxWeightKg}kg`)
  }

  if (reasons.length) return { verdict: 'denied', title: `${pet.name}暂不能进入`, reasons, tips }
  if (access.level === 'allowed') return { verdict: 'ok', title: `${pet.name}可以进入`, reasons: [], tips }
  return { verdict: 'limited', title: `${pet.name}可以进入（有条件）`, reasons: [], tips }
}

module.exports = { matchAccess }
