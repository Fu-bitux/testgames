// ============================================================
// CRYPTFALL - ゲーム状態管理 (セーブ/ロード, ステータス計算)
// ============================================================
(function(){
  'use strict';
  window.CF = window.CF || {};
  const STORAGE_KEY = 'cryptfall_save_v1';
  const BLESSING_STEP = 0.08; // 加護1レベルあたりの倍率上昇

  function uid(prefix){ return (prefix||'id') + '_' + Math.random().toString(36).slice(2,10); }

  function newCharacter(jobKey, name){
    return {
      id: uid('ch'), name, job: jobKey, level: 1, exp: 0,
      hp: 0, mp: 0, // 現在HP/MP。生成直後にfullHealで満たす
      alive: true,
      equip: { weapon:null, armor:null, accessory:null }
    };
  }

  // レベル・装備・加護を反映した実ステータスを算出(表示・戦闘計算共通で使う)
  function computeStats(game, character){
    const D = window.CF.Data;
    const job = D.JOBS[character.job];
    const lv = character.level;
    let hp = job.base.hp + job.growth.hp*(lv-1);
    let mp = job.base.mp + job.growth.mp*(lv-1);
    let atk = job.base.atk + job.growth.atk*(lv-1);
    let def = job.base.def + job.growth.def*(lv-1);
    let agi = job.base.agi + job.growth.agi*(lv-1);
    let luk = job.base.luk + job.growth.luk*(lv-1);

    const eq = character.equip;
    let atkPctBonus = 0, defPctBonus = 0, skillPctBonus = 0, healPctBonus = 0;

    if(eq.weapon){ atk += eq.weapon.atk + (eq.weapon.plus||0)*2; }
    if(eq.armor){
      def += eq.armor.def + (eq.armor.plus||0)*2;
      if(eq.armor.hpBonus) hp += eq.armor.hpBonus;
      if(eq.armor.agiBonus) agi += eq.armor.agiBonus;
      if(eq.armor.agiPenalty) agi -= eq.armor.agiPenalty;
    }
    if(eq.accessory){
      const a = eq.accessory;
      if(a.atkPct) atkPctBonus += a.atkPct;
      if(a.defPct) defPctBonus += a.defPct;
      if(a.agi) agi += a.agi;
      if(a.luk) luk += a.luk;
      if(a.maxMp) mp += a.maxMp;
      if(a.maxHp) hp += a.maxHp;
      if(a.healPct) healPctBonus += a.healPct;
      if(a.skillPct) skillPctBonus += a.skillPct;
    }

    atk = atk * (1+atkPctBonus);
    def = def * (1+defPctBonus);

    // 神殿の「守護の加護」はパーティ全体防御
    const guardianLv = game.blessings.guardian||0;
    def = def * (1 + guardianLv*BLESSING_STEP);

    return {
      maxHp: Math.round(hp), maxMp: Math.round(mp),
      atk: Math.round(atk), def: Math.round(def),
      agi: Math.max(1,Math.round(agi)), luk: Math.round(luk),
      skillPctBonus, healPctBonus
    };
  }

  // スキル使用時の属性倍率(武器スキル/呪文の element に応じて加護を適用)
  function elementMultiplier(game, element){
    const key = { phys:'blade', fire:'flame', ice:'frost', dark:'shadow', holy:'holy',
                  heal:'holy', healAll:'holy', revive:'holy' }[element] || null;
    if(!key) return 1;
    const lv = game.blessings[key]||0;
    return 1 + lv*BLESSING_STEP;
  }
  function greedMultiplier(game){
    const lv = game.blessings.greed||0;
    return 1 + lv*BLESSING_STEP;
  }

  function fullHeal(game, character){
    const s = computeStats(game, character);
    character.hp = s.maxHp;
    character.mp = s.maxMp;
    character.alive = true;
  }

  function newGame(){
    const game = {
      version: 1,
      createdAt: Date.now(),
      party: [
        newCharacter('warrior','ガレス'),
        newCharacter('thief','リン'),
        newCharacter('priest','エルサ'),
        newCharacter('mage','ヴィム')
      ],
      inventory: [],
      consumables: { p_herb: 3 },
      gold: 60,
      soulShards: 0,
      reinforcementStones: 0,
      blessings: { blade:0, flame:0, frost:0, shadow:0, holy:0, guardian:0, greed:0 },
      deepestFloor: 1,
      run: null // ダンジョン潜行中に使う一時データ (state.jsでは触れず dungeon.js が管理)
    };
    game.party.forEach(c=>fullHeal(game,c));
    // 開始装備
    const starter = [
      ['warrior','w_iron_sword','weapon'], ['warrior','a_leather','armor'],
      ['thief','w_wind_dagger','weapon'], ['thief','a_cloth_robe','armor'],
      ['priest','w_holy_staff','weapon'], ['priest','a_cloth_robe','armor'],
      ['mage','w_arcane_rod','weapon'], ['mage','a_cloth_robe','armor']
    ];
    starter.forEach(([jobKey,itemId,kind])=>{
      const ch = game.party.find(c=>c.job===jobKey);
      const pool = kind==='weapon'?window.CF.Data.WEAPONS:window.CF.Data.ARMORS;
      const tmpl = pool.find(t=>t.id===itemId);
      const rarity = window.CF.Data.RARITIES[0];
      const item = window.CF.Data.makeEquip(kind, tmpl, rarity);
      ch.equip[kind] = item;
    });
    game.party.forEach(c=>fullHeal(game,c));
    return game;
  }

  function save(game){
    try{
      localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
      return true;
    } catch(e){ console.warn('save failed', e); return false; }
  }
  function load(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if(!raw) return null;
      return JSON.parse(raw);
    } catch(e){ console.warn('load failed', e); return null; }
  }
  function hasSave(){
    try{ return !!localStorage.getItem(STORAGE_KEY); } catch(e){ return false; }
  }
  function resetSave(){
    try{ localStorage.removeItem(STORAGE_KEY); } catch(e){}
  }

  function gainExp(game, character, exp){
    character.exp += exp;
    let leveled = 0;
    while(character.exp >= window.CF.Data.expForLevel(character.level)){
      character.exp -= window.CF.Data.expForLevel(character.level);
      character.level++;
      leveled++;
    }
    if(leveled>0){
      const s = computeStats(game, character);
      character.hp = s.maxHp; character.mp = s.maxMp; // レベルアップ時は全回復
    }
    return leveled;
  }

  function addConsumable(game, id, qty){
    qty = qty||1;
    game.consumables[id] = (game.consumables[id]||0) + qty;
  }
  function takeConsumable(game, id){
    if(!game.consumables[id]) return false;
    game.consumables[id]--;
    if(game.consumables[id]<=0) delete game.consumables[id];
    return true;
  }

  function addItem(game, item){ game.inventory.push(item); }
  function removeItem(game, uidStr){
    const idx = game.inventory.findIndex(i=>i.uid===uidStr);
    if(idx>=0) game.inventory.splice(idx,1);
  }
  function equipItem(game, character, item){
    const kind = item.kind;
    const prev = character.equip[kind];
    character.equip[kind] = item;
    removeItem(game, item.uid);
    if(prev) addItem(game, prev);
    // 装備変更後、現在HPMPが新maxを超えないようclamp
    const s = computeStats(game, character);
    character.hp = Math.min(character.hp, s.maxHp);
    character.mp = Math.min(character.mp, s.maxMp);
  }
  function unequipItem(game, character, kind){
    const prev = character.equip[kind];
    if(!prev) return;
    character.equip[kind] = null;
    addItem(game, prev);
  }

  window.CF.State = {
    STORAGE_KEY, BLESSING_STEP,
    newCharacter, newGame, save, load, hasSave, resetSave,
    computeStats, elementMultiplier, greedMultiplier, fullHeal,
    gainExp, addItem, removeItem, equipItem, unequipItem, uid, addConsumable, takeConsumable
  };
})();
