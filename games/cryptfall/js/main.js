// ============================================================
// CRYPTFALL - 画面遷移・セーブ・モーダル/トースト等の共通処理
// ============================================================
(function(){
  'use strict';
  window.CF = window.CF || {};
  let game = null;

  function esc(s){ return String(s).replace(/[&<>]/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }

  function getGame(){ return game; }
  function setGame(g){ game = g; }
  function saveGame(){ if(game) window.CF.State.save(game); }

  function showScreen(key){
    document.querySelectorAll('.screen').forEach(s=> s.classList.remove('active'));
    const el = document.getElementById('screen-'+key);
    if(el) el.classList.add('active');
  }

  function toast(msg){
    const root = document.getElementById('toast');
    const d = document.createElement('div');
    d.className = 'toast-msg';
    d.textContent = msg;
    root.appendChild(d);
    setTimeout(()=>{
      d.style.transition = 'opacity .35s';
      d.style.opacity = '0';
      setTimeout(()=> d.remove(), 350);
    }, 2600);
  }

  function showModal(title, bodyHtml, wireFn, forceChoice){
    const root = document.getElementById('modal-root');
    root.innerHTML = `<div class="modal-overlay"><div class="modal-box"><h3>${esc(title)}</h3><div class="modal-body">${bodyHtml}</div></div></div>`;
    const overlay = root.querySelector('.modal-overlay');
    if(!forceChoice){
      overlay.addEventListener('click', (e)=>{ if(e.target===overlay) closeModal(); });
    }
    if(wireFn) wireFn(overlay);
  }
  function closeModal(){
    const root = document.getElementById('modal-root');
    root.innerHTML = '';
  }

  function goTown(){
    showScreen('town');
    window.CF.Town.enterTown();
  }

  function enterDungeon(depth){
    showScreen('dungeon');
    window.CF.Dungeon.startRun(game, depth);
  }

  function startBattle(enemies, opts){
    window.CF.Battle.start(game, enemies, opts);
  }

  function openDepartModal(){
    const max = game.deepestFloor;
    if(game.party.every(c=>!c.alive)){
      toast('パーティが全滅している。宿屋で休もう');
      return;
    }
    let chosen = max;
    const body = `
      <p>挑む階層を選んでください(到達済み最大 B${max}F)</p>
      <div style="display:flex;align-items:center;gap:14px;justify-content:center;margin:16px 0;">
        <button id="depth-minus" class="btn-small">−</button>
        <div id="depth-value" style="font-size:22px;min-width:80px;text-align:center;color:var(--accent2);">B${chosen}F</div>
        <button id="depth-plus" class="btn-small">＋</button>
      </div>
    `;
    showModal('ダンジョンへ出発', body, (root)=>{
      const valEl = root.querySelector('#depth-value');
      root.querySelector('#depth-minus').addEventListener('click', ()=>{ chosen=Math.max(1,chosen-1); valEl.textContent='B'+chosen+'F'; });
      root.querySelector('#depth-plus').addEventListener('click', ()=>{ chosen=Math.min(max,chosen+1); valEl.textContent='B'+chosen+'F'; });
      const wrap = document.createElement('div');
      wrap.style.display='flex'; wrap.style.gap='8px'; wrap.style.marginTop='10px';
      const go = document.createElement('button'); go.className='btn-main'; go.style.flex='1'; go.textContent='出発する';
      const cancel = document.createElement('button'); cancel.className='btn-sub'; cancel.style.flex='1'; cancel.textContent='やめる';
      go.addEventListener('click', ()=>{ closeModal(); enterDungeon(chosen); });
      cancel.addEventListener('click', closeModal);
      wrap.appendChild(go); wrap.appendChild(cancel);
      root.querySelector('.modal-box').appendChild(wrap);
    });
  }

  function wireTitle(){
    const btnContinue = document.getElementById('btn-continue');
    const btnNew = document.getElementById('btn-newgame');
    const btnReset = document.getElementById('btn-reset');

    function refreshContinueState(){
      btnContinue.disabled = !window.CF.State.hasSave();
    }
    refreshContinueState();

    btnContinue.addEventListener('click', ()=>{
      const loaded = window.CF.State.load();
      if(!loaded){ toast('セーブデータが見つからない'); return; }
      game = loaded;
      goTown();
    });

    btnNew.addEventListener('click', ()=>{
      const startFresh = ()=>{
        game = window.CF.State.newGame();
        saveGame();
        goTown();
      };
      if(window.CF.State.hasSave()){
        showModal('確認', '<p>現在のセーブデータは上書きされます。新しい冒険を始めますか?</p>', (root)=>{
          const wrap = document.createElement('div'); wrap.style.display='flex'; wrap.style.gap='8px'; wrap.style.marginTop='10px';
          const ok = document.createElement('button'); ok.className='btn-main'; ok.style.flex='1'; ok.textContent='始める';
          const cancel = document.createElement('button'); cancel.className='btn-sub'; cancel.style.flex='1'; cancel.textContent='やめる';
          ok.addEventListener('click', ()=>{ closeModal(); startFresh(); });
          cancel.addEventListener('click', closeModal);
          wrap.appendChild(ok); wrap.appendChild(cancel);
          root.querySelector('.modal-box').appendChild(wrap);
        });
      } else {
        startFresh();
      }
    });

    btnReset.addEventListener('click', ()=>{
      if(!window.CF.State.hasSave()){ toast('消去するセーブデータがない'); return; }
      showModal('確認', '<p>セーブデータを完全に消去します。よろしいですか?</p>', (root)=>{
        const wrap = document.createElement('div'); wrap.style.display='flex'; wrap.style.gap='8px'; wrap.style.marginTop='10px';
        const ok = document.createElement('button'); ok.className='btn-main'; ok.style.flex='1'; ok.textContent='消去する';
        const cancel = document.createElement('button'); cancel.className='btn-sub'; cancel.style.flex='1'; cancel.textContent='やめる';
        ok.addEventListener('click', ()=>{
          window.CF.State.resetSave();
          game = null;
          closeModal();
          refreshContinueState();
          toast('セーブデータを消去した');
        });
        cancel.addEventListener('click', closeModal);
        wrap.appendChild(ok); wrap.appendChild(cancel);
        root.querySelector('.modal-box').appendChild(wrap);
      });
    });
  }

  function wireTown(){
    document.getElementById('btn-depart').addEventListener('click', openDepartModal);
  }

  document.addEventListener('DOMContentLoaded', ()=>{
    wireTitle();
    wireTown();
    showScreen('title');
  });

  window.CF.Main = {
    getGame, setGame, saveGame, showScreen, toast, showModal, closeModal,
    goTown, enterDungeon, startBattle, openDepartModal
  };
})();
