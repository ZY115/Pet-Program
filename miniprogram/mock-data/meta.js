// 自动生成，请勿手改。修改 mock/generate.js 后执行 npm run mock
module.exports = {
  "version": 1,
  "seed": 20261215,
  "anchor": 1797264000000,
  "anchorLabel": "2026-12-15（北京时间）",
  "categories": [
    {
      "key": "pet_park",
      "name": "宠物乐园",
      "color": "#FF8A3D"
    },
    {
      "key": "scenic",
      "name": "景区与露营地",
      "color": "#2E8B63"
    },
    {
      "key": "park",
      "name": "公园绿地",
      "color": "#5BB26F"
    },
    {
      "key": "merchant",
      "name": "友好商户",
      "color": "#E0A526"
    },
    {
      "key": "medical",
      "name": "医疗洗护",
      "color": "#3C8CE7"
    },
    {
      "key": "public",
      "name": "公共服务",
      "color": "#8A6FD1"
    }
  ],
  "facilityTypes": [
    {
      "key": "water",
      "name": "饮水点"
    },
    {
      "key": "waste_bin",
      "name": "拾便箱"
    },
    {
      "key": "toilet",
      "name": "卫生间"
    },
    {
      "key": "shade",
      "name": "遮阳休息区"
    },
    {
      "key": "leash_hook",
      "name": "拴绳桩"
    },
    {
      "key": "paw_wash",
      "name": "洗爪池"
    },
    {
      "key": "parking",
      "name": "停车场"
    },
    {
      "key": "pet_menu",
      "name": "宠物餐"
    }
  ],
  "badges": [
    {
      "key": "first",
      "name": "初次撒欢",
      "desc": "完成第 1 次打卡",
      "rule": {
        "type": "count",
        "n": 1
      }
    },
    {
      "key": "ten",
      "name": "十处足迹",
      "desc": "累计打卡 10 个场所",
      "rule": {
        "type": "count",
        "n": 10
      }
    },
    {
      "key": "scenic3",
      "name": "古城漫步者",
      "desc": "打卡 3 个景区",
      "rule": {
        "type": "category",
        "category": "scenic",
        "n": 3
      }
    },
    {
      "key": "park5",
      "name": "公园达人",
      "desc": "打卡 5 个公园绿地",
      "rule": {
        "type": "category",
        "category": "park",
        "n": 5
      }
    },
    {
      "key": "all6",
      "name": "全域探索家",
      "desc": "6 类场所全部打卡",
      "rule": {
        "type": "allCategories"
      }
    }
  ],
  "personas": {
    "veteran": "u_0001",
    "new": "u_new",
    "verifier": "u_verifier",
    "reviewer": "u_reviewer"
  }
}
