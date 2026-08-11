// ============================================================
// CRYPTFALL - ゲームデータ定義 (職業/装備/敵/加護)
// DOMに依存しない純粋データ+ロジック。他のjsファイルから CF.Data として参照する。
// ============================================================
(function(){
  'use strict';
  window.CF = window.CF || {};

  // ---------------- 職業 ----------------
  // base: 1レベル時点のステータス, growth: レベル1につき加算される量(乱数幅あり)
  const JOBS = {
    warrior: {
      key:'warrior', name:'戦士', color:'#e0664f',
      base:{ hp:34, mp:4, atk:11, def:9, agi:7, luk:5 },
      growth:{ hp:8.5, mp:0.8, atk:2.6, def:2.0, agi:1.1, luk:0.6 },
      innate:[
        { atLv:1, id:'guard', name:'かばう', desc:'味方1人への攻撃を身代わりで受ける', mp:0 },
        { atLv:5, id:'power_strike', name:'気合いの一撃', desc:'物理大ダメージ', mp:4, kind:'attack', element:'phys', mult:1.6 },
        { atLv:10, id:'iron_wall', name:'鉄壁', desc:'自身の防御力を大幅上昇', mp:5, kind:'buff', stat:'def', amount:0.5 }
      ]
    },
    thief: {
      key:'thief', name:'盗賊', color:'#7fd858',
      base:{ hp:26, mp:6, atk:9, def:6, agi:12, luk:10 },
      growth:{ hp:6.2, mp:1.0, atk:2.1, def:1.3, agi:1.9, luk:1.4 },
      innate:[
        { atLv:1, id:'steal', name:'ぬすむ', desc:'敵から追加のドロップを狙う', mp:0 },
        { atLv:5, id:'double_slash', name:'二段斬り', desc:'2回連続の斬撃', mp:5, kind:'attack', element:'phys', mult:0.85, hits:2 },
        { atLv:10, id:'shadow_step', name:'影渡り', desc:'自身の素早さを大幅上昇', mp:4, kind:'buff', stat:'agi', amount:0.6 }
      ]
    },
    priest: {
      key:'priest', name:'僧侶', color:'#f4d35e',
      base:{ hp:24, mp:16, atk:5, def:7, agi:8, luk:7 },
      growth:{ hp:5.4, mp:3.2, atk:1.1, def:1.5, agi:1.2, luk:1.0 },
      innate:[
        { atLv:1, id:'heal', name:'ホイミ', desc:'味方1人のHPを回復', mp:3, kind:'heal', power:22 },
        { atLv:5, id:'heal_all', name:'ベホイミ', desc:'味方全員のHPを回復', mp:8, kind:'healAll', power:26 },
        { atLv:10, id:'revive', name:'ザオラル', desc:'戦闘不能の味方を蘇生', mp:10, kind:'revive', power:0.5 }
      ]
    },
    mage: {
      key:'mage', name:'魔法使い', color:'#8ec6ff',
      base:{ hp:20, mp:18, atk:4, def:5, agi:9, luk:6 },
      growth:{ hp:4.6, mp:3.6, atk:1.0, def:1.1, agi:1.3, luk:0.9 },
      innate:[
        { atLv:1, id:'fire_bolt', name:'メラ', desc:'敵1体に炎属性ダメージ', mp:2, kind:'attack', element:'fire', mult:1.3 },
        { atLv:5, id:'ice_lance', name:'ヒャド', desc:'敵全体に氷属性ダメージ', mp:6, kind:'attackAll', element:'ice', mult:0.9 },
        { atLv:10, id:'flare', name:'メラゾーマ', desc:'敵1体に強力な炎属性ダメージ', mp:12, kind:'attack', element:'fire', mult:2.4 }
      ]
    }
  };

  // ---------------- レアリティ ----------------
  const RARITIES = [
    { key:'common',    name:'コモン',     color:'#c9c9c9', mult:1.00, dropWeight:100, affixChance:0.0 },
    { key:'magic',     name:'マジック',   color:'#5cc8ff', mult:1.20, dropWeight:55,  affixChance:0.3 },
    { key:'rare',      name:'レア',       color:'#ffd23f', mult:1.50, dropWeight:24,  affixChance:0.6 },
    { key:'epic',      name:'エピック',   color:'#c76bff', mult:1.95, dropWeight:8,   affixChance:0.9 },
    { key:'legendary', name:'レジェンダリー', color:'#ff6b6b', mult:2.60, dropWeight:2, affixChance:1.0 }
  ];
  function rollRarity(luckBonus){
    luckBonus = luckBonus||0;
    const table = RARITIES.map(r=>({ r, w: r.key==='common' ? Math.max(10,r.dropWeight-luckBonus*2) : r.dropWeight + (r.key!=='common'?luckBonus:0) }));
    const total = table.reduce((s,t)=>s+t.w,0);
    let roll = Math.random()*total;
    for(const t of table){ if(roll<t.w) return t.r; roll -= t.w; }
    return RARITIES[0];
  }

  // ---------------- 武器テンプレート ----------------
  const WEAPONS = [
    { id:'w_rusty_sword', name:'錆びた剣', atk:4, skill:null },
    { id:'w_iron_sword', name:'鉄の剣', atk:7, skill:{ name:'斬り上げ', kind:'attack', element:'phys', mult:1.3, mp:2 } },
    { id:'w_flame_blade', name:'業火の剣', atk:10, skill:{ name:'火炎斬り', kind:'attack', element:'fire', mult:1.5, mp:4 } },
    { id:'w_wind_dagger', name:'疾風の短剣', atk:5, skill:{ name:'連続突き', kind:'attack', element:'phys', mult:0.65, hits:2, mp:3 } },
    { id:'w_war_hammer', name:'大槌', atk:12, skill:{ name:'粉砕', kind:'attack', element:'phys', mult:1.7, mp:5 } },
    { id:'w_holy_staff', name:'聖なる杖', atk:3, skill:{ name:'浄化の光', kind:'attack', element:'holy', mult:1.4, mp:4 } },
    { id:'w_arcane_rod', name:'魔導の杖', atk:3, skill:{ name:'極寒の一撃', kind:'attack', element:'ice', mult:1.4, mp:4 } },
    { id:'w_cursed_blade', name:'呪われた剣', atk:14, skill:{ name:'血刀', kind:'attack', element:'phys', mult:1.9, mp:3, selfDamagePct:0.08 } },
    { id:'w_dragonfang_axe', name:'竜牙の斧', atk:16, skill:{ name:'竜殺し', kind:'attack', element:'phys', mult:2.1, mp:7 } },
    { id:'w_shadow_claws', name:'影渡りの爪', atk:8, skill:{ name:'闇討ち', kind:'attack', element:'dark', mult:1.5, mp:4, critBonus:0.25 } }
  ];

  // ---------------- 防具テンプレート ----------------
  const ARMORS = [
    { id:'a_cloth_robe', name:'布の服', def:2 },
    { id:'a_leather', name:'革鎧', def:4 },
    { id:'a_chainmail', name:'鎖帷子', def:7 },
    { id:'a_steel_plate', name:'鋼鉄鎧', def:11 },
    { id:'a_black_plate', name:'漆黒の鎧', def:15, agiPenalty:1 },
    { id:'a_paladin', name:'聖騎士の鎧', def:13, hpBonus:12 },
    { id:'a_shadow_cloak', name:'影の外套', def:6, agiBonus:3 },
    { id:'a_dragonscale', name:'竜鱗の鎧', def:18, hpBonus:8 }
  ];

  // ---------------- アクセサリテンプレート ----------------
  const ACCESSORIES = [
    { id:'c_power_ring', name:'力の指輪', atkPct:0.10 },
    { id:'c_guard_ring', name:'守りの指輪', defPct:0.12 },
    { id:'c_haste_boots', name:'俊敏の靴', agi:5 },
    { id:'c_lucky_charm', name:'幸運のお守り', luk:6 },
    { id:'c_mana_orb', name:'魔力の宝珠', maxMp:8 },
    { id:'c_vitality_orb', name:'生命の宝珠', maxHp:16 },
    { id:'c_cleric_amulet', name:'神官の首飾り', healPct:0.20 },
    { id:'c_warlock_ring', name:'呪術師の指輪', skillPct:0.15 }
  ];

  function makeEquip(kind, template, rarity){
    const item = {
      uid: 'it_' + Math.random().toString(36).slice(2,10),
      kind, id: template.id, name: template.name,
      rarity: rarity.key, rarityColor: rarity.color, rarityName: rarity.name,
      plus: 0
    };
    if(kind==='weapon'){
      item.atk = Math.round(template.atk * rarity.mult);
      item.skill = template.skill ? Object.assign({}, template.skill) : null;
    } else if(kind==='armor'){
      item.def = Math.round(template.def * rarity.mult);
      if(template.hpBonus) item.hpBonus = Math.round(template.hpBonus * rarity.mult);
      if(template.agiBonus) item.agiBonus = Math.round(template.agiBonus * rarity.mult);
      if(template.agiPenalty) item.agiPenalty = template.agiPenalty;
    } else if(kind==='accessory'){
      ['atkPct','defPct','agi','luk','maxMp','maxHp','healPct','skillPct'].forEach(k=>{
        if(template[k]!=null) item[k] = (typeof template[k]==='number' && template[k]<1) ? +(template[k]*rarity.mult).toFixed(2) : Math.round(template[k]*rarity.mult);
      });
    }
    return item;
  }

  function rollEquipmentDrop(depth, luckBonus){
    const kind = ['weapon','armor','accessory'][Math.floor(Math.random()*3)];
    const rarity = rollRarity(luckBonus);
    let pool = kind==='weapon'?WEAPONS:kind==='armor'?ARMORS:ACCESSORIES;
    const template = pool[Math.floor(Math.random()*pool.length)];
    return makeEquip(kind, template, rarity);
  }

  // ---------------- 消耗品 ----------------
  const CONSUMABLES = [
    { id:'p_herb', name:'やくそう', desc:'HPを少し回復する', kind:'heal', power:24, price:8 },
    { id:'p_hi_herb', name:'すごいやくそう', desc:'HPを大きく回復する', kind:'heal', power:60, price:24 },
    { id:'p_ether', name:'魔力の雫', desc:'MPを少し回復する', kind:'mana', power:10, price:14 },
    { id:'p_antidote', name:'毒消し草', desc:'状態異常を治す', kind:'cure', price:6 },
    { id:'p_revive_feather', name:'蘇生の羽根', desc:'戦闘不能の仲間を蘇生する', kind:'revive', power:0.5, price:40 }
  ];

  // ---------------- 加護 (神殿) ----------------
  const BLESSINGS = [
    { key:'blade', name:'剣の加護', desc:'物理スキルの威力が上がる', appliesTo:['phys'], costBase:12 },
    { key:'flame', name:'炎の加護', desc:'炎属性スキルの威力が上がる', appliesTo:['fire'], costBase:10 },
    { key:'frost', name:'氷の加護', desc:'氷属性スキルの威力が上がる', appliesTo:['ice'], costBase:10 },
    { key:'shadow', name:'闇の加護', desc:'闇属性スキルの威力が上がる', appliesTo:['dark'], costBase:10 },
    { key:'holy', name:'聖なる加護', desc:'回復と聖属性の効果が上がる', appliesTo:['holy','heal','healAll','revive'], costBase:11 },
    { key:'guardian', name:'守護の加護', desc:'パーティ全体の防御力が上がる', appliesTo:['defense'], costBase:14 },
    { key:'greed', name:'強欲の加護', desc:'ゴールドとドロップ率が上がる', appliesTo:['greed'], costBase:9 }
  ];
  const BLESSING_MAX_LEVEL = 10;
  function blessingCost(level){ return level+1; } // returns multiplier factor used by caller with costBase

  // ---------------- 敵テンプレート ----------------
  // family: 表示用の図形・色。tier: 出現し始める深度の目安。
  const ENEMY_FAMILIES = [
    { id:'rat', name:'巨鼠', shape:'blob', color:'#8a6b4d', tier:1, hp:14, atk:5, def:2, agi:8, exp:6, gold:4 },
    { id:'skeleton', name:'白骨兵', shape:'humanoid', color:'#d9d3c0', tier:1, hp:20, atk:7, def:4, agi:6, exp:9, gold:7 },
    { id:'slime', name:'黒スライム', shape:'blob', color:'#4b3a6e', tier:1, hp:24, atk:4, def:3, agi:3, exp:7, gold:5 },
    { id:'bat', name:'吸血コウモリ', shape:'flyer', color:'#5a3350', tier:2, hp:16, atk:8, def:2, agi:14, exp:10, gold:6 },
    { id:'zombie', name:'腐敗死体', shape:'humanoid', color:'#5c6b3f', tier:2, hp:34, atk:9, def:5, agi:2, exp:14, gold:9, element:'dark' },
    { id:'cultist', name:'邪教徒', shape:'humanoid', color:'#7a2a2a', tier:3, hp:28, atk:11, def:5, agi:9, exp:17, gold:13, castsFire:true },
    { id:'gargoyle', name:'石像鬼', shape:'humanoid', color:'#6b6b76', tier:3, hp:44, atk:12, def:10, agi:5, exp:22, gold:15 },
    { id:'wraith', name:'亡霊', shape:'flyer', color:'#3a3a55', tier:4, hp:38, atk:15, def:6, agi:12, exp:27, gold:18, element:'dark' },
    { id:'ogre', name:'大鬼', shape:'humanoid', color:'#8a4a2a', tier:4, hp:60, atk:17, def:9, agi:4, exp:32, gold:22 },
    { id:'lich', name:'死霊術師', shape:'humanoid', color:'#3f2a55', tier:5, hp:50, atk:19, def:8, agi:10, exp:40, gold:28, castsFire:true },
    { id:'chimera', name:'キメラ', shape:'beast', color:'#4a5a2a', tier:5, hp:70, atk:21, def:11, agi:9, exp:48, gold:34 },
    { id:'dread_knight', name:'死の騎士', shape:'humanoid', color:'#22232e', tier:6, hp:85, atk:24, def:15, agi:8, exp:60, gold:42 }
  ];
  const BOSS_FAMILIES = [
    { id:'boss_gatekeeper', name:'門衛のゴーレム', shape:'boss', color:'#5a5a6e', tier:1, hp:120, atk:16, def:12, agi:4, exp:90, gold:70 },
    { id:'boss_countess', name:'血の伯爵夫人', shape:'boss', color:'#6e1f33', tier:2, hp:170, atk:22, def:10, agi:12, exp:150, gold:120, element:'dark' },
    { id:'boss_dragon', name:'古き竜', shape:'boss', color:'#274a2e', tier:3, hp:260, atk:28, def:16, agi:8, exp:260, gold:200, castsFire:true },
    { id:'boss_god', name:'堕ちた神', shape:'boss', color:'#221830', tier:4, hp:400, atk:34, def:20, agi:10, exp:450, gold:360 }
  ];

  function scaledEnemy(family, depth){
    const growth = 1 + (depth-1)*0.16;
    const e = {
      id: family.id, name: family.name, shape: family.shape, color: family.color, element: family.element||'phys',
      castsFire: !!family.castsFire,
      hp: Math.round(family.hp*growth), maxHp: Math.round(family.hp*growth),
      atk: Math.round(family.atk*growth), def: Math.round(family.def*growth),
      agi: Math.round(family.agi*Math.min(growth,1+ (depth-1)*0.08)),
      exp: Math.round(family.exp*growth), gold: Math.round(family.gold*growth)
    };
    return e;
  }
  function pickEnemyFamiliesForDepth(depth){
    const tier = Math.min(6, Math.ceil(depth/4));
    const pool = ENEMY_FAMILIES.filter(f=>f.tier<=tier);
    return pool.length ? pool : [ENEMY_FAMILIES[0]];
  }
  function generateEncounter(depth){
    const pool = pickEnemyFamiliesForDepth(depth);
    const count = 1 + Math.floor(Math.random()*Math.min(3, 1+Math.floor(depth/3)));
    const enemies = [];
    for(let i=0;i<count;i++){
      const fam = pool[Math.floor(Math.random()*pool.length)];
      enemies.push(scaledEnemy(fam, depth));
    }
    return enemies;
  }
  function generateBoss(depth){
    const tier = Math.min(BOSS_FAMILIES.length, Math.ceil(depth/5));
    const fam = BOSS_FAMILIES[tier-1] || BOSS_FAMILIES[BOSS_FAMILIES.length-1];
    return [scaledEnemy(fam, depth)];
  }

  // ---------------- レベル/経験値 ----------------
  function expForLevel(level){ return Math.round(18*Math.pow(level,2) + 12*level); }

  function rarityIndex(key){ return Math.max(0, RARITIES.findIndex(r=>r.key===key)); }
  function itemValue(item){
    const ri = rarityIndex(item.rarity);
    let base = 8 + ri*10;
    if(item.kind==='weapon') base += (item.atk||0)*2;
    else if(item.kind==='armor') base += (item.def||0)*2;
    else base += ri*6;
    base += (item.plus||0)*6;
    return Math.round(base);
  }

  window.CF.Data = {
    JOBS, RARITIES, WEAPONS, ARMORS, ACCESSORIES, CONSUMABLES, BLESSINGS, BLESSING_MAX_LEVEL,
    ENEMY_FAMILIES, BOSS_FAMILIES,
    rollRarity, makeEquip, rollEquipmentDrop,
    generateEncounter, generateBoss, expForLevel, blessingCost, rarityIndex, itemValue
  };
})();
