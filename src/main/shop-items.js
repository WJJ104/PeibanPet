'use strict';

// 装扮商店目录。slot 对应宠物身上的挂点，renderer 用 icon 字段渲染。
module.exports = [
  { id: 'bow', name: '蝴蝶结', slot: 'collar', price: 0, icon: '🎀', desc: '入门款，自带的小可爱' },
  { id: 'straw', name: '小草帽', slot: 'hat', price: 20, icon: '👒', desc: '散步时的遮阳装备' },
  { id: 'crown', name: '小皇冠', slot: 'hat', price: 80, icon: '👑', desc: '专注达人的荣耀' },
  { id: 'scarf', name: '红围巾', slot: 'collar', price: 25, icon: '🧣', desc: '暖乎乎的陪伴' },
  { id: 'bell', name: '金铃铛', slot: 'collar', price: 35, icon: '🔔', desc: '走起路来叮叮当' },
  { id: 'yarn', name: '毛线球', slot: 'toy', price: 15, icon: '🧶', desc: '玩耍时的好伙伴' },
  { id: 'fish', name: '小鱼干', slot: 'toy', price: 18, icon: '🐟', desc: '玩耍后的小奖励' },
  { id: 'sunny', name: '晴天背景', slot: 'background', price: 40, icon: '☀️', desc: '把小屋照得暖洋洋' },
  { id: 'night', name: '星空背景', slot: 'background', price: 60, icon: '🌙', desc: '安静的深夜专注' },
  { id: 'glasses', name: '圆框眼镜', slot: 'accessory', price: 30, icon: '👓', desc: '专注时显得很有学问' },
  { id: 'flower', name: '小花朵', slot: 'accessory', price: 22, icon: '🌸', desc: '春天的小点缀' }
];
