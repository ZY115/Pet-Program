/**
 * Mock 数据词库。
 * 说明：少量地标名取自需求文件与公开地名，便于甲方代入；
 * 营业时间、价格、评分、电话、评价等全部为虚构，界面上统一带"演示数据"角标。
 */

const CATEGORIES = [
  { key: 'pet_park', name: '宠物乐园', color: '#FF8A3D' },
  { key: 'scenic', name: '景区与露营地', color: '#2E8B63' },
  { key: 'park', name: '公园绿地', color: '#5BB26F' },
  { key: 'merchant', name: '友好商户', color: '#E0A526' },
  { key: 'medical', name: '医疗洗护', color: '#3C8CE7' },
  { key: 'public', name: '公共服务', color: '#8A6FD1' }
]

const TOWNS = [
  { name: '文君街道', lat: 30.4103, lng: 103.4644 },
  { name: '临邛街道', lat: 30.4192, lng: 103.4561 },
  { name: '固驿街道', lat: 30.4596, lng: 103.5402 },
  { name: '羊安街道', lat: 30.4365, lng: 103.5806 },
  { name: '桑园镇', lat: 30.4528, lng: 103.4120 },
  { name: '平乐镇', lat: 30.3430, lng: 103.3360 },
  { name: '夹关镇', lat: 30.2890, lng: 103.2876 },
  { name: '天台山镇', lat: 30.2905, lng: 103.1720 },
  { name: '火井镇', lat: 30.3650, lng: 103.2690 }
]

/** 地标型场所：坐标为粗略取点，未做校准 */
const LANDMARKS = [
  { name: '森犬乐园', category: 'pet_park', town: '桑园镇' },
  { name: 'LULU萌宠村', category: 'pet_park', town: '固驿街道' },
  { name: '邛窑遗址公园', category: 'scenic', town: '临邛街道' },
  { name: '平乐古镇', category: 'scenic', town: '平乐镇' },
  { name: '天台山', category: 'scenic', town: '天台山镇' },
  { name: '文君井', category: 'scenic', town: '文君街道' },
  { name: '临邛古城', category: 'scenic', town: '临邛街道' },
  { name: '白沫江畔星空露营地', category: 'scenic', town: '平乐镇' }
]

const NAME_PARTS = {
  pet_park: {
    prefix: ['撒欢', '萌爪', '汪星', '草坪', '跑跑', '尾巴'],
    suffix: ['狗狗训练营', '宠物乐园', '萌宠草坪', '犬类运动场']
  },
  scenic: {
    prefix: ['竹溪湖', '夹关', '火井', '南宝山', '茶园', '油榨'],
    suffix: ['露营地', '茶园步道', '竹海栈道', '观景台', '湿地']
  },
  park: {
    prefix: ['南河', '文君', '临邛', '竹溪', '桑园', '固驿', '羊安'],
    suffix: ['滨江绿道', '社区公园', '体育公园', '湿地步道', '口袋公园']
  },
  merchant: {
    prefix: ['古城', '文君', '临邛', '竹林', '茶园', '白沫江', '老街'],
    suffix: ['宠物友好咖啡', '川菜小馆', '老茶馆', '院子民宿', '面包工坊', '豆花饭', '轻食餐厅']
  },
  medical: {
    prefix: ['邛崃', '安心', '仁爱', '萌宠', '临邛', '暖暖'],
    suffix: ['宠物医院', '宠物诊所', '宠物洗护馆', '宠物美容']
  },
  public: {
    prefix: ['文君街', '南河绿道', '临邛古城', '长松路', '凤凰大道', '平乐老街'],
    suffix: ['宠物饮水点', '拾便箱', '公共厕所', '宠物便民服务点']
  }
}

const FACILITY_TYPES = [
  { key: 'water', name: '饮水点' },
  { key: 'waste_bin', name: '拾便箱' },
  { key: 'toilet', name: '卫生间' },
  { key: 'shade', name: '遮阳休息区' },
  { key: 'leash_hook', name: '拴绳桩' },
  { key: 'paw_wash', name: '洗爪池' },
  { key: 'parking', name: '停车场' },
  { key: 'pet_menu', name: '宠物餐' }
]

const DOG_BREEDS = [
  { breed: '柯基', size: 'small', weight: [9, 13], shoulder: [25, 30] },
  { breed: '比熊', size: 'small', weight: [4, 7], shoulder: [23, 29] },
  { breed: '泰迪', size: 'small', weight: [3, 6], shoulder: [24, 28] },
  { breed: '柴犬', size: 'medium', weight: [8, 12], shoulder: [35, 41] },
  { breed: '边牧', size: 'medium', weight: [14, 20], shoulder: [46, 56] },
  { breed: '中华田园犬', size: 'medium', weight: [12, 20], shoulder: [40, 52] },
  { breed: '金毛', size: 'large', weight: [25, 34], shoulder: [51, 61] },
  { breed: '拉布拉多', size: 'large', weight: [25, 36], shoulder: [54, 62] },
  { breed: '萨摩耶', size: 'large', weight: [20, 30], shoulder: [48, 60] }
]

const CAT_BREEDS = ['中华田园猫', '英短', '布偶', '美短', '橘猫']

const PET_NAMES = ['豆豆', '可乐', '团子', '旺财', '雪球', '奶糖', '布丁', '饺子', '芝麻', '土豆', '年糕', '果冻', '花卷', '大黄', '小七', '元宝', '汤圆', '麻薯']

const NICK_PREFIX = ['邛崃', '文君', '临邛', '撒欢', '遛狗', '爱猫', '柯基', '金毛', '南河', '古城']
const NICK_SUFFIX = ['铲屎官', '的狗子', '小王', '阿姨', '老张', '一家', '少年', '妈妈', '爸爸', '同学']

const TOPICS = ['#崃撒欢4.6公里徒步环线', '#遛狗好去处', '#萌宠打卡', '#文明养犬', '#平乐古镇遛弯', '#携宠露营', '#宠物友好餐厅', '#我家毛孩子']

const NOTE_TITLES = [
  '周末带{pet}去{place}，草坪太舒服了',
  '{place}居然可以带狗进！附避坑提示',
  '第一次带{pet}露营，装备清单分享',
  '{place}遛弯路线，全程有饮水点',
  '雨后去{place}要注意地滑',
  '{pet}的第一枚打卡徽章',
  '强推{place}，老板会给狗狗端水',
  '大型犬友好！{place}实测',
  '带{pet}走完崃撒欢4.6公里环线',
  '{place}拾便箱位置整理'
]

const COMMENT_TEXTS = [
  '收藏了，周末就去', '请问大型犬可以进吗？', '狗狗好可爱！', '我家也去过，体验很好',
  '感谢分享避坑点', '停车方便吗？', '需要提前预约吗？', '求路线', '下次一起遛',
  '这个季节蜱虫多吗？', '拍得真好', '已经打卡啦'
]

const ACTIVITY_TYPES = [
  { key: 'carnival', name: '萌宠嘉年华' },
  { key: 'hiking', name: '人宠徒步' },
  { key: 'contest', name: '宠物技能大赛' },
  { key: 'camping', name: '宠物主题露营' },
  { key: 'salon', name: '线下沙龙' },
  { key: 'adoption', name: '公益领养' },
  { key: 'class', name: '文明养犬课堂' },
  { key: 'market', name: '宠物市集' }
]

const WIKI_TOPICS = ['喂养', '驱虫防疫', '绝育', '行为训练', '常见病急救', '误食处理', '夏季防暑', '冬季保暖']

const ROUTE_TIPS = [
  { type: 'forbidden', text: '景区核心文物区禁止宠物进入，请走外围步道' },
  { type: 'tick', text: '草丛较多，春夏季注意蜱虫，返程检查毛发' },
  { type: 'heat', text: '午后路面温度高，建议 10 点前或 16 点后出发' },
  { type: 'slippery', text: '雨后石板路湿滑，注意牵引与防滑' },
  { type: 'traffic', text: '部分路段与机动车混行，全程牵引' },
  { type: 'water', text: '溪边水流较急，不建议让狗狗下水' }
]

module.exports = {
  CATEGORIES,
  TOWNS,
  LANDMARKS,
  NAME_PARTS,
  FACILITY_TYPES,
  DOG_BREEDS,
  CAT_BREEDS,
  PET_NAMES,
  NICK_PREFIX,
  NICK_SUFFIX,
  TOPICS,
  NOTE_TITLES,
  COMMENT_TEXTS,
  ACTIVITY_TYPES,
  WIKI_TOPICS,
  ROUTE_TIPS
}
