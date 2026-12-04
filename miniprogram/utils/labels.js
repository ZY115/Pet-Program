/** 枚举值 → 中文文案，页面与后台共用同一口径 */
module.exports = {
  SPECIES: { dog: '狗狗', cat: '猫咪' },
  SIZE: { small: '小型犬', medium: '中型犬', large: '大型犬' },
  ACCESS_LEVEL: {
    allowed: { label: '可携宠', tone: 'ok' },
    conditional: { label: '有条件可携宠', tone: 'warn' },
    outdoor_only: { label: '仅户外区域', tone: 'warn' },
    forbidden: { label: '不可携宠', tone: 'danger' }
  },
  RESERVATION: { none: '无需预约', optional: '建议预约', required: '需提前预约' },
  FACILITY_STATUS: { ok: '正常', repair: '维修中', closed: '暂停开放' },
  DIFFICULTY: { easy: '轻松', medium: '适中', hard: '较难' },
  SEASON: { spring: '春', summer: '夏', autumn: '秋', winter: '冬' },
  THEME: { half_day: '半日撒欢', one_day: '携宠一日游', weekend: '周末微度假', rural: '携宠游乡村' },
  ACTIVITY_STATUS: {
    enrolling: '报名中',
    full: '已满员',
    closed: '报名截止',
    ongoing: '进行中',
    ended: '已结束'
  },
  NOTE_STATUS: { published: '已发布', reviewing: '审核中', rejected: '未通过', removed: '已下架', draft: '草稿' },
  ENROLL_STATUS: { reviewing: '资格审核中', approved: '报名成功', rejected: '审核未通过', verified: '已核销', cancelled: '已取消' }
}
