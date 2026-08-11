// ============================================================
// CRYPTFALL - ドラクエ3風コマンドバトル
// ============================================================
(function(){
  'use strict';
  window.CF = window.CF || {};
  const D = () => window.CF.Data;
  const S = () => window.CF.State;

  let B = null; // 現在の戦闘状態

  function esc(s){ return String(s).replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

  // ---------------- 開始 ----------------
  function start(game, enemies, opts){
    B = {
      game, enemies, opts: opts||{},
      queued: [], defendSet: new Set(), defendSetResolved: new Set(),
      actorIdx: 0, turnNum: 1
    };
    document.getElementById('battle-log').innerHTML = '';
    window.CF.Main.showScreen('battle');
    appendLog(B.opts.isBoss ? '強大な気配が立ちはだかる!' : '敵が現れた!');
    renderEnemies();
    renderParty();
    B.actorIdx = 0;
    nextActor();
  }

  function appendLog(msg){
    const el = document.getElementById('battle-log');
    const line = document.createElement('div');
    line.textContent = msg;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
    while(el.children.length>40) el.removeChild(el.firstChild);
  }

  // ---------------- 敵アイコン画像 (assets/enemies/<id>.png があれば自動使用) ----------------
  const imgCache = {};
  function getEnemyImage(id){
    if(!id) return null;
    const entry = imgCache[id];
    if(entry) return entry.loaded ? entry.img : null;
    const img = new Image();
    const rec = { img, loaded:false };
    img.onload = ()=>{ rec.loaded = true; if(B) renderEnemies(); };
    img.onerror = ()=>{ rec.loaded = false; };
    img.src = `assets/enemies/${id}.png`;
    imgCache[id] = rec;
    return null;
  }

  // ---------------- 描画 ----------------
  function drawEnemyShape(ctx, enemy, w, h){
    const img = getEnemyImage(enemy.id);
    if(img){
      ctx.save();
      if(enemy.hp<=0) ctx.globalAlpha = 0.35;
      ctx.drawImage(img, 0, 0, w, h);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(w/2, h/2);
    ctx.fillStyle = enemy.hp<=0 ? '#333' : enemy.color;
    const s = Math.min(w,h)*0.38;
    if(enemy.shape==='blob'){
      ctx.beginPath();
      for(let a=0;a<Math.PI*2;a+=0.5){ const r = s*(0.85+Math.sin(a*3)*0.12); const x=Math.cos(a)*r, y=Math.sin(a)*r*0.85; if(a===0) ctx.moveTo(x,y); else ctx.lineTo(x,y); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(-s*0.3,-s*0.1,s*0.14,0,Math.PI*2); ctx.arc(s*0.3,-s*0.1,s*0.14,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#000'; ctx.beginPath(); ctx.arc(-s*0.3,-s*0.1,s*0.06,0,Math.PI*2); ctx.arc(s*0.3,-s*0.1,s*0.06,0,Math.PI*2); ctx.fill();
    } else if(enemy.shape==='humanoid'){
      ctx.beginPath(); ctx.arc(0,-s*0.7,s*0.35,0,Math.PI*2); ctx.fill();
      ctx.fillRect(-s*0.35,-s*0.35,s*0.7,s*1.0);
      ctx.fillStyle='#c0392b'; ctx.fillRect(-s*0.55,-s*0.25,s*0.2,s*0.7); ctx.fillRect(s*0.35,-s*0.25,s*0.2,s*0.7);
    } else if(enemy.shape==='flyer'){
      ctx.beginPath(); ctx.moveTo(0,-s*0.2); ctx.lineTo(-s*0.9,-s*0.6); ctx.lineTo(-s*0.3,s*0.1); ctx.lineTo(-s*0.9,s*0.5); ctx.lineTo(0,s*0.15);
      ctx.lineTo(s*0.9,s*0.5); ctx.lineTo(s*0.3,s*0.1); ctx.lineTo(s*0.9,-s*0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(0,-s*0.05,s*0.12,0,Math.PI*2); ctx.fill();
    } else if(enemy.shape==='beast'){
      ctx.beginPath(); ctx.ellipse(0,s*0.1,s*0.75,s*0.5,0,0,Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(s*0.6,-s*0.15,s*0.3,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#000'; ctx.beginPath(); ctx.arc(s*0.72,-s*0.2,s*0.05,0,Math.PI*2); ctx.fill();
    } else { // boss
      ctx.beginPath();
      ctx.moveTo(0,-s*1.1); ctx.lineTo(s*0.9,-s*0.2); ctx.lineTo(s*0.65,s*0.9); ctx.lineTo(-s*0.65,s*0.9); ctx.lineTo(-s*0.9,-s*0.2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle='#ff3b5c';
      ctx.beginPath(); ctx.arc(-s*0.28,-s*0.15,s*0.1,0,Math.PI*2); ctx.arc(s*0.28,-s*0.15,s*0.1,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='rgba(255,80,100,0.5)'; ctx.lineWidth=2; ctx.stroke();
    }
    ctx.restore();
  }

  function renderEnemies(){
    const el = document.getElementById('battle-enemies');
    el.innerHTML = '';
    B.enemies.forEach((en,idx)=>{
      const wrap = document.createElement('div');
      wrap.className = 'enemy-sprite' + (en.hp<=0?' dead':'');
      wrap.dataset.idx = idx;
      const size = B.opts.isBoss ? 100 : 72;
      wrap.innerHTML = `
        <canvas width="${size}" height="${size}"></canvas>
        <div class="enemy-name">${esc(en.name)}</div>
        <div class="enemy-hpbar"><div class="fill" style="width:${Math.max(0,Math.round(en.hp/en.maxHp*100))}%"></div></div>
      `;
      el.appendChild(wrap);
      const cv = wrap.querySelector('canvas');
      drawEnemyShape(cv.getContext('2d'), en, size, size);
    });
  }

  function renderParty(){
    const el = document.getElementById('battle-party');
    el.innerHTML = B.game.party.map((ch,idx)=>{
      const s = S().computeStats(B.game, ch);
      const hpPct = Math.max(0,Math.round(ch.hp/s.maxHp*100));
      const mpPct = s.maxMp>0 ? Math.max(0,Math.round(ch.mp/s.maxMp*100)) : 0;
      return `<div class="p-char ${ch.alive?'':'down'}" data-idx="${idx}">
        <div class="p-char-head"><span>${esc(ch.name)}</span><span>Lv${ch.level}</span></div>
        <div class="bar-row">HP <div class="bar-track"><div class="bar-fill hp" style="width:${hpPct}%"></div></div>${ch.hp}/${s.maxHp}</div>
        <div class="bar-row">MP <div class="bar-track"><div class="bar-fill mp" style="width:${mpPct}%"></div></div>${ch.mp}/${s.maxMp}</div>
      </div>`;
    }).join('');
    highlightActingRow();
  }
  function highlightActingRow(){
    document.querySelectorAll('.battle-party .p-char').forEach(el=>{
      el.classList.toggle('acting', parseInt(el.dataset.idx,10)===B.actorIdx);
    });
  }

  // ---------------- コマンド選択 ----------------
  function availableSkills(ch){
    const job = D().JOBS[ch.job];
    const list = [];
    job.innate.forEach(s=>{ if(ch.level>=s.atLv) list.push(Object.assign({}, s, {source:'innate'})); });
    const w = ch.equip.weapon;
    if(w && w.skill) list.push(Object.assign({}, w.skill, { id:'weapon_skill', desc:'武器のスキル', source:'weapon' }));
    return list;
  }

  function nextActor(){
    while(B.actorIdx < B.game.party.length && !B.game.party[B.actorIdx].alive){ B.actorIdx++; }
    if(B.actorIdx >= B.game.party.length){ resolveTurn(); return; }
    renderCommandRoot();
  }
  function advanceActor(){ B.actorIdx++; nextActor(); }

  function renderCommandRoot(){
    const ch = B.game.party[B.actorIdx];
    highlightActingRow();
    const el = document.getElementById('battle-command');
    el.innerHTML = `
      <div class="command-turn-label">${esc(ch.name)}の行動を選んでください</div>
      <div class="command-grid" id="cmd-grid">
        <button class="command-btn" data-c="attack">たたかう</button>
        <button class="command-btn" data-c="skill">とくぎ・じゅもん</button>
        <button class="command-btn" data-c="item">どうぐ</button>
        <button class="command-btn" data-c="defend">ぼうぎょ</button>
        ${B.opts.canFlee!==false ? '<button class="command-btn" data-c="flee" style="grid-column:span 2;">にげる</button>' : ''}
      </div>
    `;
    el.querySelectorAll('[data-c]').forEach(btn=>{
      btn.addEventListener('click', ()=> onCommand(btn.dataset.c, ch));
    });
  }

  function onCommand(cmd, ch){
    if(cmd==='attack'){
      beginTargetEnemy((idx)=>{ queueAction({actorIdx:B.actorIdx, type:'attack', target:idx}); advanceActor(); });
    } else if(cmd==='skill'){
      showSkillList(ch);
    } else if(cmd==='item'){
      showItemList(ch);
    } else if(cmd==='defend'){
      queueAction({actorIdx:B.actorIdx, type:'defend'});
      appendLog(`${ch.name}は身を守っている`);
      advanceActor();
    } else if(cmd==='flee'){
      attemptFlee(ch);
    }
  }

  function showSkillList(ch){
    const skills = availableSkills(ch);
    const el = document.getElementById('battle-command');
    el.innerHTML = `<div class="command-turn-label">${esc(ch.name)}のとくぎ・じゅもん</div><div class="command-list" id="cmd-list"></div><button class="btn-sub" id="cmd-back" style="margin-top:8px;width:100%;">戻る</button>`;
    const list = document.getElementById('cmd-list');
    if(skills.length===0){ list.innerHTML = `<div class="empty-note">使えるとくぎがない</div>`; }
    skills.forEach(sk=>{
      const b = document.createElement('button');
      const canAfford = ch.mp >= sk.mp;
      b.disabled = !canAfford;
      b.innerHTML = `${esc(sk.name)}<span class="sk-sub">MP${sk.mp}${sk.desc?' / '+esc(sk.desc):''}</span>`;
      b.addEventListener('click', ()=> chooseSkill(ch, sk));
      list.appendChild(b);
    });
    document.getElementById('cmd-back').addEventListener('click', renderCommandRoot);
  }

  function chooseSkill(ch, sk){
    const finish = (target)=>{ queueAction({actorIdx:B.actorIdx, type:'skill', skill:sk, target}); advanceActor(); };
    if(sk.kind==='attack') beginTargetEnemy(finish);
    else if(sk.kind==='heal') beginTargetAlly(finish, c=>c.alive);
    else if(sk.kind==='revive') beginTargetAlly(finish, c=>!c.alive);
    else finish(null); // attackAll / healAll / buff
  }

  function showItemList(ch){
    const el = document.getElementById('battle-command');
    const entries = Object.entries(B.game.consumables||{}).filter(([,q])=>q>0);
    el.innerHTML = `<div class="command-turn-label">どうぐ</div><div class="command-list" id="cmd-list"></div><button class="btn-sub" id="cmd-back" style="margin-top:8px;width:100%;">戻る</button>`;
    const list = document.getElementById('cmd-list');
    if(entries.length===0){ list.innerHTML = `<div class="empty-note">使える道具がない</div>`; }
    entries.forEach(([id,qty])=>{
      const item = D().CONSUMABLES.find(c=>c.id===id);
      if(!item) return;
      const b = document.createElement('button');
      b.innerHTML = `${esc(item.name)}<span class="sk-sub">×${qty} / ${esc(item.desc)}</span>`;
      b.addEventListener('click', ()=>{
        const finish = (target)=>{ queueAction({actorIdx:B.actorIdx, type:'item', itemId:id, target}); advanceActor(); };
        if(item.kind==='revive') beginTargetAlly(finish, c=>!c.alive);
        else beginTargetAlly(finish, c=>c.alive);
      });
      list.appendChild(b);
    });
    document.getElementById('cmd-back').addEventListener('click', renderCommandRoot);
  }

  function attemptFlee(ch){
    const partyAgi = avgAgi(B.game.party.filter(c=>c.alive).map(c=>S().computeStats(B.game,c).agi));
    const enemyAgi = avgAgi(B.enemies.filter(e=>e.hp>0).map(e=>e.agi));
    const chance = Math.max(0.1, Math.min(0.9, 0.5 + (partyAgi-enemyAgi)*0.01));
    if(Math.random()<chance){
      appendLog('うまく逃げ切った!');
      endBattle('flee');
    } else {
      appendLog(`${ch.name}は逃げようとしたが失敗した!`);
      advanceActor();
    }
  }
  function avgAgi(arr){ return arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 1; }

  // ---------------- ターゲット選択 ----------------
  function beginTargetEnemy(cb){
    const el = document.getElementById('battle-command');
    el.innerHTML = `<div class="command-turn-label">対象を選んでください(敵をタップ)</div><button class="btn-sub" id="cmd-cancel" style="width:100%;">戻る</button>`;
    document.getElementById('cmd-cancel').addEventListener('click', renderCommandRoot);
    document.querySelectorAll('.enemy-sprite').forEach(elm=>{
      const idx = parseInt(elm.dataset.idx,10);
      if(B.enemies[idx].hp<=0) return;
      elm.classList.add('selected');
      const handler = ()=>{ cleanupTargeting(); cb(idx); };
      elm._targetHandler = handler;
      elm.addEventListener('click', handler);
    });
  }
  function beginTargetAlly(cb, filterFn){
    const el = document.getElementById('battle-command');
    el.innerHTML = `<div class="command-turn-label">対象を選んでください(仲間をタップ)</div><button class="btn-sub" id="cmd-cancel" style="width:100%;">戻る</button>`;
    document.getElementById('cmd-cancel').addEventListener('click', renderCommandRoot);
    document.querySelectorAll('.battle-party .p-char').forEach(elm=>{
      const idx = parseInt(elm.dataset.idx,10);
      const ch = B.game.party[idx];
      if(!filterFn(ch)) return;
      elm.style.cursor = 'pointer';
      elm.style.outline = '1px solid var(--accent2)';
      const handler = ()=>{ cleanupTargeting(); cb(idx); };
      elm._targetHandler = handler;
      elm.addEventListener('click', handler);
    });
  }
  function cleanupTargeting(){
    document.querySelectorAll('.enemy-sprite').forEach(elm=>{
      elm.classList.remove('selected');
      if(elm._targetHandler){ elm.removeEventListener('click', elm._targetHandler); delete elm._targetHandler; }
    });
    document.querySelectorAll('.battle-party .p-char').forEach(elm=>{
      elm.style.cursor=''; elm.style.outline='';
      if(elm._targetHandler){ elm.removeEventListener('click', elm._targetHandler); delete elm._targetHandler; }
    });
  }

  function queueAction(a){
    B.queued.push(a);
    if(a.type==='defend') B.defendSet.add(a.actorIdx);
  }

  // ---------------- ダメージ計算 ----------------
  function physicalDamage(atkStats, defStats){
    const variance = 0.85 + Math.random()*0.3;
    let dmg = Math.max(1, Math.round((atkStats.atk - defStats.def*0.5) * variance));
    const critChance = 0.05 + (atkStats.luk||0)*0.002;
    let isCrit = false;
    if(Math.random()<critChance){ dmg = Math.round(dmg*1.6); isCrit = true; }
    return { dmg, isCrit };
  }
  function skillDamageCalc(game, atkStats, defStats, skill){
    const elemMult = S().elementMultiplier(game, skill.element||'phys');
    const variance = 0.85 + Math.random()*0.3;
    const hits = skill.hits||1;
    let total=0, isCrit=false;
    for(let i=0;i<hits;i++){
      let dmg = Math.max(1, Math.round((atkStats.atk*skill.mult - defStats.def*0.4) * elemMult * (1+(atkStats.skillPctBonus||0)) * variance));
      const critChance = 0.05 + (atkStats.luk||0)*0.002 + (skill.critBonus||0);
      if(Math.random()<critChance){ dmg=Math.round(dmg*1.6); isCrit=true; }
      total += dmg;
    }
    return { dmg: total, isCrit };
  }
  function healCalc(game, power, healPctBonus){
    const elemMult = S().elementMultiplier(game, 'holy');
    const variance = 0.9 + Math.random()*0.2;
    return Math.max(1, Math.round(power*elemMult*(1+(healPctBonus||0))*variance));
  }
  function enemyDamage(enemy, defStats, mult){
    const variance = 0.85 + Math.random()*0.3;
    return Math.max(1, Math.round((enemy.atk*(mult||1) - defStats.def*0.5) * variance));
  }

  function damagePartyMember(idx, dmg){
    const game = B.game, ch = game.party[idx];
    if(!ch.alive) return 0;
    let d = dmg;
    if(B.defendSetResolved.has(idx)) d = Math.round(d*0.5);
    d = Math.max(0, d);
    ch.hp = Math.max(0, ch.hp - d);
    if(ch.hp<=0) ch.alive = false;
    return d;
  }

  // ---------------- ターン解決 ----------------
  function resolveTurn(){
    const actions = [];
    B.queued.forEach(a=> actions.push(Object.assign({ side:'party' }, a)));
    B.enemies.forEach((en,idx)=>{
      if(en.hp<=0) return;
      const aliveTargets = B.game.party.map((c,i)=>i).filter(i=>B.game.party[i].alive);
      if(aliveTargets.length===0) return;
      const target = aliveTargets[Math.floor(Math.random()*aliveTargets.length)];
      let type = 'attack';
      if(en.castsFire && Math.random()<0.3) type='spell';
      else if(B.opts.isBoss && Math.random()<0.2) type='aoe';
      actions.push({ side:'enemy', enemyIdx:idx, target, type });
    });
    const speedOf = (a)=>{
      if(a.side==='party'){ return S().computeStats(B.game, B.game.party[a.actorIdx]).agi + Math.random()*4; }
      return B.enemies[a.enemyIdx].agi + Math.random()*4;
    };
    actions.sort((a,b)=> speedOf(b)-speedOf(a));
    B.queued = [];
    B.defendSetResolved = B.defendSet;
    B.defendSet = new Set();
    runActions(actions, 0);
  }

  function runActions(actions, i){
    if(i>=actions.length){ afterTurn(); return; }
    executeAction(actions[i]);
    renderEnemies(); renderParty();
    if(checkEarlyEnd()) return;
    setTimeout(()=> runActions(actions, i+1), 480);
  }

  function checkEarlyEnd(){
    if(B.game.party.every(c=>!c.alive)){ endBattle('lose'); return true; }
    if(B.enemies.every(e=>e.hp<=0)){ endBattle('win'); return true; }
    return false;
  }

  function executeAction(a){
    const game = B.game;
    if(a.side==='party'){
      const ch = game.party[a.actorIdx];
      if(!ch.alive) return;
      if(a.type==='defend') return; // 既にログ済み
      if(a.type==='attack'){
        if(B.enemies[a.target] && B.enemies[a.target].hp<=0) a.target = firstAliveEnemy();
        if(a.target==null) return;
        const en = B.enemies[a.target];
        const atkStats = S().computeStats(game, ch);
        const { dmg, isCrit } = physicalDamage(atkStats, { def: en.def });
        en.hp = Math.max(0, en.hp - dmg);
        appendLog(`${ch.name}の攻撃!${en.name}に${dmg}のダメージ${isCrit?'(会心の一撃!)':''}`);
      } else if(a.type==='skill'){
        executeSkill(ch, a);
      } else if(a.type==='item'){
        executeItem(ch, a);
      }
    } else {
      const en = B.enemies[a.enemyIdx];
      if(en.hp<=0) return;
      if(a.type==='aoe'){
        game.party.forEach((ch,idx)=>{
          if(!ch.alive) return;
          const defStats = S().computeStats(game, ch);
          const dmg = damagePartyMember(idx, enemyDamage(en, defStats, 0.6));
          appendLog(`${en.name}の全体攻撃!${ch.name}に${dmg}のダメージ`);
        });
      } else {
        if(!game.party[a.target] || !game.party[a.target].alive) a.target = firstAlivePartyIdx();
        if(a.target==null) return;
        const ch = game.party[a.target];
        const defStats = S().computeStats(game, ch);
        const mult = a.type==='spell' ? 1.3 : 1.0;
        const dmg = damagePartyMember(a.target, enemyDamage(en, defStats, mult));
        appendLog(`${en.name}の${a.type==='spell'?'呪文攻撃':'攻撃'}!${ch.name}に${dmg}のダメージ${!ch.alive?'(戦闘不能)':''}`);
      }
    }
  }

  function firstAliveEnemy(){
    const idx = B.enemies.findIndex(e=>e.hp>0);
    return idx>=0 ? idx : null;
  }
  function firstAlivePartyIdx(){
    const idx = B.game.party.findIndex(c=>c.alive);
    return idx>=0 ? idx : null;
  }

  function executeSkill(ch, a){
    const game = B.game;
    const sk = a.skill;
    if(ch.mp < sk.mp){ appendLog(`${ch.name}はMPが足りない!`); return; }
    ch.mp -= sk.mp;
    const atkStats = S().computeStats(game, ch);

    if(sk.kind==='attack'){
      if(B.enemies[a.target] && B.enemies[a.target].hp<=0) a.target = firstAliveEnemy();
      if(a.target==null) return;
      const en = B.enemies[a.target];
      const { dmg, isCrit } = skillDamageCalc(game, atkStats, { def:en.def }, sk);
      en.hp = Math.max(0, en.hp-dmg);
      if(sk.selfDamagePct){
        const self = Math.round(atkStats.maxHp*sk.selfDamagePct)||1;
        damagePartyMember(a.actorIdx, self);
        appendLog(`${ch.name}の${sk.name}!${en.name}に${dmg}のダメージ${isCrit?'(会心!)':''} (反動${self})`);
      } else {
        appendLog(`${ch.name}の${sk.name}!${en.name}に${dmg}のダメージ${isCrit?'(会心!)':''}`);
      }
    } else if(sk.kind==='attackAll'){
      let total=0;
      B.enemies.forEach(en=>{
        if(en.hp<=0) return;
        const { dmg } = skillDamageCalc(game, atkStats, { def:en.def }, sk);
        en.hp = Math.max(0, en.hp-dmg);
        total += dmg;
      });
      appendLog(`${ch.name}の${sk.name}!敵全体に合計${total}のダメージ`);
    } else if(sk.kind==='heal'){
      const target = game.party[a.target];
      const heal = healCalc(game, sk.power, atkStats.healPctBonus);
      const tStats = S().computeStats(game, target);
      target.hp = Math.min(tStats.maxHp, target.hp+heal);
      appendLog(`${ch.name}の${sk.name}!${target.name}のHPが${heal}回復`);
    } else if(sk.kind==='healAll'){
      const parts = [];
      game.party.forEach(t=>{
        if(!t.alive) return;
        const heal = healCalc(game, sk.power, atkStats.healPctBonus);
        const tStats = S().computeStats(game, t);
        t.hp = Math.min(tStats.maxHp, t.hp+heal);
        parts.push(`${t.name}+${heal}`);
      });
      appendLog(`${ch.name}の${sk.name}!${parts.join(' ')}`);
    } else if(sk.kind==='revive'){
      const target = game.party[a.target];
      if(target.alive) return;
      if(Math.random() < 0.6 + (sk.power||0)){
        const tStats = S().computeStats(game, target);
        target.alive = true;
        target.hp = Math.max(1, Math.round(tStats.maxHp*0.5));
        appendLog(`${ch.name}の${sk.name}!${target.name}が生き返った`);
      } else {
        appendLog(`${ch.name}の${sk.name}!しかし生き返らなかった`);
      }
    } else if(sk.kind==='buff'){
      appendLog(`${ch.name}は${sk.name}をとなえた!`);
      ch._buff = ch._buff || {};
      ch._buff[sk.stat] = (ch._buff[sk.stat]||0) + sk.amount; // 簡易実装(表示上のみ、拡張余地)
    }
  }

  function executeItem(ch, a){
    const game = B.game;
    const item = D().CONSUMABLES.find(c=>c.id===a.itemId);
    if(!item || !S().takeConsumable(game, a.itemId)){ appendLog('道具がない!'); return; }
    const target = game.party[a.target];
    if(item.kind==='heal'){
      const tStats = S().computeStats(game, target);
      target.hp = Math.min(tStats.maxHp, target.hp+item.power);
      appendLog(`${ch.name}は${item.name}を使った!${target.name}のHPが${item.power}回復`);
    } else if(item.kind==='mana'){
      const tStats = S().computeStats(game, target);
      target.mp = Math.min(tStats.maxMp, target.mp+item.power);
      appendLog(`${ch.name}は${item.name}を使った!${target.name}のMPが${item.power}回復`);
    } else if(item.kind==='revive'){
      if(!target.alive && Math.random()<0.5+item.power){
        const tStats = S().computeStats(game, target);
        target.alive = true;
        target.hp = Math.max(1, Math.round(tStats.maxHp*0.4));
        appendLog(`${ch.name}は${item.name}を使った!${target.name}が生き返った`);
      } else {
        appendLog(`${ch.name}は${item.name}を使った`);
      }
    } else {
      appendLog(`${ch.name}は${item.name}を使った`);
    }
  }

  // ---------------- ターン終了/戦闘終了 ----------------
  function afterTurn(){
    if(checkEarlyEnd()) return;
    B.actorIdx = 0;
    B.turnNum++;
    nextActor();
  }

  function computeRewards(){
    const game = B.game;
    let exp=0, gold=0;
    B.enemies.forEach(e=>{ exp+=e.exp; gold+=e.gold; });
    gold = Math.round(gold * S().greedMultiplier(game));
    const aliveList = game.party.filter(c=>c.alive);
    const count = aliveList.length || game.party.length;
    const perExp = Math.max(1, Math.ceil(exp/count));
    const leveled = [];
    (aliveList.length?aliveList:game.party).forEach(c=>{
      const lv = S().gainExp(game, c, perExp);
      if(lv>0) leveled.push(c.name);
    });
    let item = null;
    const dropChance = (B.opts.isBoss?0.9:0.32) * S().greedMultiplier(game);
    if(Math.random() < dropChance){
      const depth = game.run ? game.run.depth : 1;
      const luk = Math.round(game.party.reduce((s,c)=>s+S().computeStats(game,c).luk,0)/game.party.length);
      item = D().rollEquipmentDrop(depth, luk);
    }
    return { exp, gold, item, leveled };
  }

  function endBattle(result){
    cleanupTargeting();
    const opts = B.opts;
    if(result==='win'){
      const rewards = computeRewards();
      window.CF.Main.showScreen('dungeon');
      window.CF.Dungeon.render();
      B = null;
      if(opts.onWin) opts.onWin(rewards);
    } else if(result==='lose'){
      window.CF.Main.showScreen('dungeon');
      B = null;
      if(opts.onLose) opts.onLose();
    } else if(result==='flee'){
      window.CF.Main.showScreen('dungeon');
      window.CF.Dungeon.render();
      B = null;
      if(opts.onFlee) opts.onFlee();
    }
  }

  window.CF.Battle = {
    start,
    _internal:{ physicalDamage, skillDamageCalc, healCalc, enemyDamage, availableSkills }
  };
})();
