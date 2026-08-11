// ============================================================
// CRYPTFALL - 拠点(町)機能: パーティ/神殿/鍛冶屋/宿屋/道具屋/倉庫
// ============================================================
(function(){
  'use strict';
  window.CF = window.CF || {};
  const D = () => window.CF.Data;
  const S = () => window.CF.State;

  let currentPanel = 'party';

  function esc(s){ return String(s).replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

  function jobBadge(job){
    const j = D().JOBS[job];
    return `<span class="char-job" style="background:${j.color}">${j.name}</span>`;
  }

  function slotLabel(kind){ return {weapon:'武器', armor:'防具', accessory:'装飾品'}[kind]; }

  function itemStatLine(item){
    if(!item) return '';
    if(item.kind==='weapon') return `攻撃+${item.atk}${item.plus?` (+${item.plus})`:''}` + (item.skill?` / ${item.skill.name}`:'');
    if(item.kind==='armor') return `防御+${item.def}${item.plus?` (+${item.plus})`:''}`;
    const parts = [];
    if(item.atkPct) parts.push('攻撃+'+Math.round(item.atkPct*100)+'%');
    if(item.defPct) parts.push('防御+'+Math.round(item.defPct*100)+'%');
    if(item.agi) parts.push('素早さ+'+item.agi);
    if(item.luk) parts.push('運+'+item.luk);
    if(item.maxHp) parts.push('HP+'+item.maxHp);
    if(item.maxMp) parts.push('MP+'+item.maxMp);
    if(item.healPct) parts.push('回復+'+Math.round(item.healPct*100)+'%');
    if(item.skillPct) parts.push('スキル威力+'+Math.round(item.skillPct*100)+'%');
    return parts.join(' / ');
  }

  function charCardHtml(game, ch){
    const stats = S().computeStats(game, ch);
    const expNeed = D().expForLevel(ch.level);
    const expPct = Math.min(100, Math.round(ch.exp/expNeed*100));
    const hpPct = Math.max(0, Math.round(ch.hp/stats.maxHp*100));
    const mpPct = stats.maxMp>0 ? Math.max(0, Math.round(ch.mp/stats.maxMp*100)) : 0;
    const downTag = !ch.alive ? '<span style="color:#d9534f;font-size:11px;">(戦闘不能)</span>' : '';
    return `
    <div class="char-card" data-chid="${ch.id}">
      <div class="char-card-head">
        <div><span class="char-name">${esc(ch.name)}</span> ${jobBadge(ch.job)} ${downTag}</div>
        <div class="char-lv">Lv.${ch.level}</div>
      </div>
      <div class="bar-row">HP <div class="bar-track"><div class="bar-fill hp" style="width:${hpPct}%"></div></div> ${ch.hp}/${stats.maxHp}</div>
      <div class="bar-row">MP <div class="bar-track"><div class="bar-fill mp" style="width:${mpPct}%"></div></div> ${ch.mp}/${stats.maxMp}</div>
      <div class="bar-row">EXP <div class="bar-track"><div class="bar-fill exp" style="width:${expPct}%"></div></div> ${ch.exp}/${expNeed}</div>
      <div class="bar-row" style="margin-top:6px;color:var(--text-dim)">攻${stats.atk} 防${stats.def} 速${stats.agi} 運${stats.luk}</div>
      <div class="char-equip-row">
        ${['weapon','armor','accessory'].map(slot=>`
          <div class="equip-slot" data-chid="${ch.id}" data-slot="${slot}">
            <div class="slot-label">${slotLabel(slot)}</div>
            <div class="slot-item ${ch.equip[slot]?'rarity-'+ch.equip[slot].rarity:''}">${ch.equip[slot]?esc(ch.equip[slot].name)+(ch.equip[slot].plus?` +${ch.equip[slot].plus}`:''):'(なし)'}</div>
          </div>`).join('')}
      </div>
    </div>`;
  }

  function renderParty(game){
    return `
      <div class="panel-title">パーティ</div>
      <div class="panel-desc">装備欄をタップすると持ち物から装備を変更できます。</div>
      ${game.party.map(ch=>charCardHtml(game,ch)).join('')}
    `;
  }

  function openEquipModal(game, chId, slot){
    const ch = game.party.find(c=>c.id===chId);
    const current = ch.equip[slot];
    const items = game.inventory.filter(it=>it.kind===slot);
    let html = `<div class="item-list">`;
    if(current){
      html += `
        <div class="item-row">
          <div class="item-main">
            <div class="item-name rarity-${current.rarity}">${esc(current.name)}${current.plus?` +${current.plus}`:''} [装備中]</div>
            <div class="item-sub">${itemStatLine(current)}</div>
          </div>
          <div class="item-actions"><button class="btn-small" data-action="unequip">外す</button></div>
        </div>`;
    }
    if(items.length===0 && !current){
      html += `<div class="empty-note">持っている${slotLabel(slot)}がありません</div>`;
    } else if(items.length===0){
      html += `<div class="empty-note">他に持っている${slotLabel(slot)}はありません</div>`;
    }
    items.forEach(it=>{
      html += `
        <div class="item-row">
          <div class="item-main">
            <div class="item-name rarity-${it.rarity}">${esc(it.name)}${it.plus?` +${it.plus}`:''} <span style="color:var(--text-dim);font-size:10px">[${it.rarityName}]</span></div>
            <div class="item-sub">${itemStatLine(it)}</div>
          </div>
          <div class="item-actions"><button class="btn-small" data-action="equip" data-uid="${it.uid}">装備</button></div>
        </div>`;
    });
    html += `</div>`;
    window.CF.Main.showModal(`${ch.name}の${slotLabel(slot)}`, html, (root)=>{
      root.querySelectorAll('[data-action="equip"]').forEach(btn=>{
        btn.addEventListener('click', ()=>{
          const item = game.inventory.find(i=>i.uid===btn.dataset.uid);
          if(!item) return;
          S().equipItem(game, ch, item);
          window.CF.Main.saveGame();
          window.CF.Main.closeModal();
          renderPanel('party');
          window.CF.Main.toast(`${ch.name}は${item.name}を装備した`);
        });
      });
      const unequipBtn = root.querySelector('[data-action="unequip"]');
      if(unequipBtn){
        unequipBtn.addEventListener('click', ()=>{
          S().unequipItem(game, ch, slot);
          window.CF.Main.saveGame();
          window.CF.Main.closeModal();
          renderPanel('party');
        });
      }
    });
  }

  function renderShrine(game){
    const bl = D().BLESSINGS;
    let html = `
      <div class="panel-title">神殿</div>
      <div class="panel-desc">魂の欠片🔮を捧げて加護を高める。加護はスキルの威力に永続的に乗算される。</div>
    `;
    bl.forEach(b=>{
      const lv = game.blessings[b.key]||0;
      const maxed = lv>=D().BLESSING_MAX_LEVEL;
      const cost = Math.round(b.costBase * (lv+1));
      const pct = Math.round(lv/D().BLESSING_MAX_LEVEL*100);
      html += `
        <div class="blessing-row">
          <div class="blessing-head"><span class="blessing-name">${b.name}</span><span class="blessing-lv">Lv.${lv}/${D().BLESSING_MAX_LEVEL} (+${lv*8}%)</span></div>
          <div class="blessing-desc">${b.desc}</div>
          <div class="bar-track" style="margin-bottom:8px;"><div class="bar-fill exp" style="width:${pct}%"></div></div>
          <div class="blessing-foot">
            <span style="font-size:12px;color:var(--text-dim)">${maxed?'最大レベル':'必要: 🔮 '+cost}</span>
            <button class="btn-small" data-bless="${b.key}" ${maxed || game.soulShards<cost ? 'disabled':''}>奉納する</button>
          </div>
        </div>`;
    });
    return html;
  }
  function wireShrine(game, root){
    root.querySelectorAll('[data-bless]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const key = btn.dataset.bless;
        const b = D().BLESSINGS.find(x=>x.key===key);
        const lv = game.blessings[key]||0;
        const cost = Math.round(b.costBase * (lv+1));
        if(game.soulShards<cost || lv>=D().BLESSING_MAX_LEVEL) return;
        game.soulShards -= cost;
        game.blessings[key] = lv+1;
        window.CF.Main.saveGame();
        renderPanel('shrine');
        window.CF.Main.toast(`${b.name}がLv.${lv+1}に上昇`);
      });
    });
  }

  function forgeCost(plus){
    return { gold: Math.round(16*Math.pow(plus+1,1.25)), stone: plus+1 };
  }
  function renderForge(game){
    const list = [];
    game.party.forEach(ch=>{
      ['weapon','armor'].forEach(slot=>{
        if(ch.equip[slot]) list.push({ item: ch.equip[slot], owner: ch.name+' (装備中)' });
      });
    });
    game.inventory.filter(it=>it.kind==='weapon'||it.kind==='armor').forEach(it=>{
      list.push({ item: it, owner: '倉庫' });
    });
    let html = `
      <div class="panel-title">鍛冶屋</div>
      <div class="panel-desc">ゴールドと強化石⛏を使って武器・防具を強化する(最大+10)。</div>
    `;
    if(list.length===0) html += `<div class="empty-note">強化できる武器・防具がありません</div>`;
    list.forEach(({item,owner})=>{
      const plus = item.plus||0;
      const maxed = plus>=10;
      const cost = forgeCost(plus);
      const afford = game.gold>=cost.gold && game.reinforcementStones>=cost.stone;
      html += `
        <div class="item-row">
          <div class="item-main">
            <div class="item-name rarity-${item.rarity}">${esc(item.name)} ${plus?`+${plus}`:''}</div>
            <div class="item-sub">${itemStatLine(item)} / ${owner}</div>
            <div class="item-sub">${maxed?'最大強化済み':'必要: 💰'+cost.gold+' ⛏'+cost.stone}</div>
          </div>
          <div class="item-actions"><button class="btn-small" data-uid="${item.uid}" ${maxed||!afford?'disabled':''}>強化</button></div>
        </div>`;
    });
    return html;
  }
  function wireForge(game, root){
    root.querySelectorAll('.item-actions [data-uid]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const uid = btn.dataset.uid;
        let item = null;
        game.party.forEach(ch=>['weapon','armor'].forEach(s=>{ if(ch.equip[s] && ch.equip[s].uid===uid) item = ch.equip[s]; }));
        if(!item) item = game.inventory.find(i=>i.uid===uid);
        if(!item) return;
        const cost = forgeCost(item.plus||0);
        if(game.gold<cost.gold || game.reinforcementStones<cost.stone || (item.plus||0)>=10) return;
        game.gold -= cost.gold; game.reinforcementStones -= cost.stone;
        item.plus = (item.plus||0)+1;
        window.CF.Main.saveGame();
        renderPanel('forge');
        window.CF.Main.toast(`${item.name}が+${item.plus}になった`);
      });
    });
  }

  function renderInn(game){
    const cost = 20;
    const needsHeal = game.party.some(ch=>{
      const s = S().computeStats(game, ch);
      return ch.hp<s.maxHp || ch.mp<s.maxMp || !ch.alive;
    });
    return `
      <div class="panel-title">宿屋</div>
      <div class="panel-desc">パーティ全員のHP・MPを回復し、戦闘不能も治す。</div>
      <div class="item-row">
        <div class="item-main">
          <div class="item-name">一泊の宿</div>
          <div class="item-sub">${needsHeal?'休息が必要なようだ':'すでに万全の状態だ'}</div>
        </div>
        <div class="item-actions"><button class="btn-small" id="btn-inn-rest" ${game.gold<cost?'disabled':''}>💰${cost} で休む</button></div>
      </div>
    `;
  }
  function wireInn(game, root){
    const btn = root.querySelector('#btn-inn-rest');
    if(!btn) return;
    btn.addEventListener('click', ()=>{
      const cost = 20;
      if(game.gold<cost) return;
      game.gold -= cost;
      game.party.forEach(ch=>S().fullHeal(game, ch));
      window.CF.Main.saveGame();
      renderPanel('inn');
      window.CF.Main.toast('パーティは元気を取り戻した');
    });
  }

  function renderShop(game){
    let html = `
      <div class="panel-title">道具屋</div>
      <div class="panel-desc">冒険に使う消耗品を購入する。</div>
      <div class="item-list">
    `;
    D().CONSUMABLES.forEach(c=>{
      const owned = game.consumables[c.id]||0;
      html += `
        <div class="item-row">
          <div class="item-main">
            <div class="item-name">${c.name} <span style="color:var(--text-dim);font-size:11px">(所持${owned})</span></div>
            <div class="item-sub">${c.desc}</div>
          </div>
          <div class="item-actions"><button class="btn-small" data-buy="${c.id}" data-price="${c.price}" ${game.gold<c.price?'disabled':''}>💰${c.price}</button></div>
        </div>`;
    });
    html += `</div>`;
    return html;
  }
  function wireShop(game, root){
    root.querySelectorAll('[data-buy]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const price = parseInt(btn.dataset.price,10);
        if(game.gold<price) return;
        game.gold -= price;
        S().addConsumable(game, btn.dataset.buy, 1);
        window.CF.Main.saveGame();
        renderPanel('shop');
      });
    });
  }

  function renderStorage(game){
    let html = `
      <div class="panel-title">倉庫</div>
      <div class="panel-desc">装備していないアイテム。売ってゴールドに換えられる。</div>
    `;
    if(game.inventory.length===0){
      html += `<div class="empty-note">何も入っていない</div>`;
    } else {
      html += `<div class="item-list">`;
      game.inventory.forEach(it=>{
        const val = D().itemValue(it);
        html += `
          <div class="item-row">
            <div class="item-main">
              <div class="item-name rarity-${it.rarity}">${esc(it.name)}${it.plus?` +${it.plus}`:''} <span style="color:var(--text-dim);font-size:10px">[${it.rarityName}]</span></div>
              <div class="item-sub">${itemStatLine(it)}</div>
            </div>
            <div class="item-actions"><button class="btn-small" data-sell="${it.uid}">💰${val}で売る</button></div>
          </div>`;
      });
      html += `</div>`;
    }
    const consEntries = Object.entries(game.consumables||{});
    if(consEntries.length){
      html += `<div class="panel-title" style="margin-top:16px;">道具</div><div class="item-list">`;
      consEntries.forEach(([id,qty])=>{
        const c = D().CONSUMABLES.find(x=>x.id===id);
        if(!c) return;
        html += `<div class="item-row"><div class="item-main"><div class="item-name">${c.name}</div><div class="item-sub">${c.desc}</div></div><div class="item-actions"><span style="color:var(--text-dim);font-size:12px;">×${qty}</span></div></div>`;
      });
      html += `</div>`;
    }
    return html;
  }
  function wireStorage(game, root){
    root.querySelectorAll('[data-sell]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const item = game.inventory.find(i=>i.uid===btn.dataset.sell);
        if(!item) return;
        const val = D().itemValue(item);
        S().removeItem(game, item.uid);
        game.gold += val;
        window.CF.Main.saveGame();
        renderPanel('storage');
        window.CF.Main.toast(`${item.name}を売って💰${val}を得た`);
      });
    });
  }

  function renderHeader(game){
    document.getElementById('res-gold').textContent = game.gold;
    document.getElementById('res-soul').textContent = game.soulShards;
    document.getElementById('res-stone').textContent = game.reinforcementStones;
    document.getElementById('res-deepest').textContent = 'B'+game.deepestFloor+'F';
  }

  function renderPanel(panel){
    const game = window.CF.Main.getGame();
    if(!game) return;
    currentPanel = panel;
    document.querySelectorAll('.town-tab').forEach(b=>b.classList.toggle('active', b.dataset.panel===panel));
    const root = document.getElementById('town-panel');
    let html = '';
    if(panel==='party') html = renderParty(game);
    else if(panel==='shrine') html = renderShrine(game);
    else if(panel==='forge') html = renderForge(game);
    else if(panel==='inn') html = renderInn(game);
    else if(panel==='shop') html = renderShop(game);
    else if(panel==='storage') html = renderStorage(game);
    root.innerHTML = html;
    renderHeader(game);

    if(panel==='party'){
      root.querySelectorAll('.equip-slot').forEach(el=>{
        el.addEventListener('click', ()=> openEquipModal(game, el.dataset.chid, el.dataset.slot));
      });
    } else if(panel==='shrine') wireShrine(game, root);
    else if(panel==='forge') wireForge(game, root);
    else if(panel==='inn') wireInn(game, root);
    else if(panel==='shop') wireShop(game, root);
    else if(panel==='storage') wireStorage(game, root);
  }

  function enterTown(){
    const game = window.CF.Main.getGame();
    renderHeader(game);
    renderPanel(currentPanel);
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    document.querySelectorAll('.town-tab').forEach(btn=>{
      btn.addEventListener('click', ()=> renderPanel(btn.dataset.panel));
    });
  });

  window.CF.Town = { renderPanel, renderHeader, enterTown, charCardHtml, itemStatLine };
})();
