// ============================================================
// CRYPTFALL - 1人称ダンジョン探索 (自動迷路生成・描画・移動・イベント)
// ============================================================
(function(){
  'use strict';
  window.CF = window.CF || {};
  const D = () => window.CF.Data;
  const S = () => window.CF.State;

  const DIRS = {
    N:{ dx:0, dy:-1, left:'W', right:'E', back:'S' },
    E:{ dx:1, dy:0,  left:'N', right:'S', back:'W' },
    S:{ dx:0, dy:1,  left:'E', right:'W', back:'N' },
    W:{ dx:-1, dy:0, left:'S', right:'N', back:'E' }
  };
  const DIR_ORDER = ['N','E','S','W'];

  let run = null; // { depth, size, maze, explored, start, stairs, chests, traps, x, y, dir, bossPending, tempLoot }
  let canvas, ctx, mmCanvas, mmCtx;
  let animShake = 0;

  function opposite(dir){ return DIRS[dir].back; }

  function generateMaze(w,h){
    const cells = [];
    for(let y=0;y<h;y++){
      const row = [];
      for(let x=0;x<w;x++) row.push({ N:true,E:true,S:true,W:true, visited:false });
      cells.push(row);
    }
    const stack = [[0,0]];
    cells[0][0].visited = true;
    while(stack.length){
      const [cx,cy] = stack[stack.length-1];
      const neighbors = [];
      if(cy>0 && !cells[cy-1][cx].visited) neighbors.push(['N',cx,cy-1]);
      if(cx<w-1 && !cells[cy][cx+1].visited) neighbors.push(['E',cx+1,cy]);
      if(cy<h-1 && !cells[cy+1][cx].visited) neighbors.push(['S',cx,cy+1]);
      if(cx>0 && !cells[cy][cx-1].visited) neighbors.push(['W',cx-1,cy]);
      if(neighbors.length===0){ stack.pop(); continue; }
      const [dir,nx,ny] = neighbors[Math.floor(Math.random()*neighbors.length)];
      cells[cy][cx][dir] = false;
      cells[ny][nx][DIRS[dir].back] = false;
      cells[ny][nx].visited = true;
      stack.push([nx,ny]);
    }
    // 少しループを作って一本道すぎないようにする
    const extra = Math.round(w*h*0.06);
    for(let i=0;i<extra;i++){
      const x = Math.floor(Math.random()*w), y = Math.floor(Math.random()*h);
      const dirs = DIR_ORDER.filter(d=>{
        const dd = DIRS[d]; const nx=x+dd.dx, ny=y+dd.dy;
        return nx>=0&&nx<w&&ny>=0&&ny<h;
      });
      const dir = dirs[Math.floor(Math.random()*dirs.length)];
      const dd = DIRS[dir]; const nx=x+dd.dx, ny=y+dd.dy;
      cells[y][x][dir] = false;
      cells[ny][nx][opposite(dir)] = false;
    }
    return cells;
  }

  function bfsFarthest(maze, w, h, sx, sy){
    const dist = Array.from({length:h},()=>Array(w).fill(-1));
    dist[sy][sx] = 0;
    const q = [[sx,sy]];
    let far = [sx,sy], best = 0;
    while(q.length){
      const [x,y] = q.shift();
      const d = dist[y][x];
      if(d>best){ best=d; far=[x,y]; }
      DIR_ORDER.forEach(dir=>{
        if(maze[y][x][dir]) return;
        const dd = DIRS[dir]; const nx=x+dd.dx, ny=y+dd.dy;
        if(nx<0||nx>=w||ny<0||ny>=h) return;
        if(dist[ny][nx]!==-1) return;
        dist[ny][nx] = d+1;
        q.push([nx,ny]);
      });
    }
    return { pos:far, dist };
  }

  function generateFloor(depth){
    const size = Math.max(7, Math.min(15, 7 + Math.floor(depth/2)));
    const maze = generateMaze(size, size);
    const sx = 0, sy = 0;
    const { pos: stairsPos, dist } = bfsFarthest(maze, size, size, sx, sy);

    // 到達可能な全マスの座標
    const reachable = [];
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(dist[y][x]>=0 && !(x===sx&&y===sy) && !(x===stairsPos[0]&&y===stairsPos[1])) reachable.push([x,y]);
    shuffle(reachable);

    const chestCount = Math.min(reachable.length, 3 + Math.floor(Math.random()*3));
    const trapCount = Math.min(Math.max(0,reachable.length-chestCount), 2 + Math.floor(Math.random()*3));
    const chests = reachable.slice(0, chestCount).map(([x,y])=>({x,y,opened:false}));
    const traps = reachable.slice(chestCount, chestCount+trapCount).map(([x,y])=>({x,y,triggered:false}));

    const explored = Array.from({length:size},()=>Array(size).fill(false));
    explored[sy][sx] = true;

    return {
      depth, size, maze, explored,
      start:{x:sx,y:sy}, stairs:{x:stairsPos[0],y:stairsPos[1]},
      chests, traps,
      x:sx, y:sy, dir:'S',
      bossPending: depth%5===0,
      bossCleared: !(depth%5===0),
      stepsSinceEncounter: 0
    };
  }
  function shuffle(arr){ for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; } }

  // ---------------- ゲーム開始/終了 ----------------
  function startRun(game, depth){
    run = generateFloor(depth);
    game.run = { depth, tempLoot: { items:[], gold:0, soulShards:0, reinforcementStones:0 } };
    ensureCanvas();
    log(`B${depth}Fに降り立った…`, true);
    if(run.bossPending){
      setTimeout(()=> triggerBossBattle(game), 400);
    }
    render();
    renderPartyBar(game);
  }

  function ensureCanvas(){
    canvas = document.getElementById('dungeon-canvas');
    ctx = canvas.getContext('2d');
    mmCanvas = document.getElementById('minimap-canvas');
    mmCtx = mmCanvas.getContext('2d');
  }

  function bankLootAndReturn(game, reason){
    const t = game.run ? game.run.tempLoot : null;
    if(t){
      t.items.forEach(it=> window.CF.State.addItem(game, it));
      game.gold += t.gold;
      game.soulShards += t.soulShards;
      game.reinforcementStones += t.reinforcementStones;
      if(t.items.length || t.gold || t.soulShards || t.reinforcementStones){
        window.CF.Main.toast(`持ち帰った: 💰${t.gold} 🔮${t.soulShards} ⛏${t.reinforcementStones} 装備${t.items.length}個`);
      }
    }
    game.run = null;
    window.CF.Main.saveGame();
    window.CF.Main.goTown();
  }

  function wipeAndReturn(game){
    game.run = null; // 未回収の戦利品は失われる
    game.party.forEach(ch=> window.CF.State.fullHeal(game, ch));
    window.CF.Main.saveGame();
    window.CF.Main.showModal('全滅…', `<p>パーティは力尽きた。気づくと村の教会に運ばれていた。</p><p style="color:var(--text-dim);font-size:12px;">このダンジョンで見つけた未回収の戦利品は失われてしまった。装備・レベル・加護は無事だ。</p>`, (root)=>{
      const btn = document.createElement('button');
      btn.className='btn-main'; btn.textContent='村へ戻る'; btn.style.width='100%'; btn.style.marginTop='12px';
      btn.addEventListener('click', ()=>{ window.CF.Main.closeModal(); window.CF.Main.goTown(); });
      root.querySelector('.modal-box').appendChild(btn);
    }, true);
  }

  // ---------------- 移動 ----------------
  function canMove(x,y,dir){
    const cell = run.maze[y][x];
    if(cell[dir]) return false;
    const dd = DIRS[dir];
    const nx=x+dd.dx, ny=y+dd.dy;
    return nx>=0&&nx<run.size&&ny>=0&&ny<run.size;
  }
  function stepTo(x,y,dir){
    const dd = DIRS[dir];
    return { x:x+dd.dx, y:y+dd.dy };
  }

  function tryMove(kind){
    if(!run || busy) return;
    let dir = run.dir;
    if(kind==='back') dir = opposite(run.dir);
    else if(kind==='strafeLeft') dir = DIRS[run.dir].left;
    else if(kind==='strafeRight') dir = DIRS[run.dir].right;

    if(!canMove(run.x, run.y, dir)){
      animShake = 6; render();
      return;
    }
    const p = stepTo(run.x, run.y, dir);
    run.x = p.x; run.y = p.y;
    run.explored[run.y][run.x] = true;
    render();
    renderPartyBar(window.CF.Main.getGame());
    handleArrive();
  }
  function turn(way){
    if(!run || busy) return;
    const idx = DIR_ORDER.indexOf(run.dir);
    run.dir = DIR_ORDER[(idx + (way==='left'?3:1)) % 4];
    render();
  }

  let busy = false;
  function handleArrive(){
    const game = window.CF.Main.getGame();
    const x=run.x, y=run.y;

    // 罠
    const trap = run.traps.find(t=>t.x===x&&t.y===y&&!t.triggered);
    if(trap){
      trap.triggered = true;
      const dmg = 4 + Math.floor(Math.random()*8);
      game.party.forEach(ch=>{ if(ch.alive){ ch.hp = Math.max(0, ch.hp-dmg); if(ch.hp<=0) ch.alive=false; } });
      log(`床が崩れ、落とし穴の罠だ!パーティ全員に${dmg}ダメージ`, true);
      renderPartyBar(game);
      if(game.party.every(c=>!c.alive)){ wipeAndReturn(game); return; }
    }

    // 宝箱
    const chest = run.chests.find(c=>c.x===x&&c.y===y&&!c.opened);
    if(chest){
      chest.opened = true;
      openChest(game);
    }

    // 階段
    if(x===run.stairs.x && y===run.stairs.y){
      if(run.bossPending && !run.bossCleared){
        // ボス未撃破ならまだ先に進めない(通常は入場時に戦うのでここには来ない想定)
      } else {
        promptStairs(game);
        return;
      }
    }

    // エンカウント判定
    run.stepsSinceEncounter++;
    const chance = Math.min(0.30, 0.10 + run.depth*0.01);
    if(Math.random() < chance){
      run.stepsSinceEncounter = 0;
      busy = true;
      setTimeout(()=>{
        busy = false;
        window.CF.Main.startBattle(D().generateEncounter(run.depth), {
          onWin: (rewards)=> onEncounterWin(game, rewards),
          onLose: ()=> wipeAndReturn(game),
          canFlee: true,
          onFlee: ()=> log('うまく逃げ切った', true)
        });
      }, 120);
    }
  }

  function openChest(game){
    const roll = Math.random();
    if(roll < 0.55){
      const item = D().rollEquipmentDrop(run.depth, avgLuck(game));
      game.run.tempLoot.items.push(item);
      log(`宝箱: ${item.rarityName}の${item.name}を見つけた!`, true);
    } else if(roll < 0.8){
      const g = Math.round((10+run.depth*4) * (1+Math.random()));
      game.run.tempLoot.gold += g;
      log(`宝箱: ゴールド${g}を見つけた`, true);
    } else if(roll < 0.93){
      const s = 1+Math.floor(Math.random()*3);
      game.run.tempLoot.soulShards += s;
      log(`宝箱: 魂の欠片🔮×${s}を見つけた`, true);
    } else {
      const s = 1+Math.floor(Math.random()*3);
      game.run.tempLoot.reinforcementStones += s;
      log(`宝箱: 強化石⛏×${s}を見つけた`, true);
    }
  }
  function avgLuck(game){
    const total = game.party.reduce((s,c)=> s + window.CF.State.computeStats(game,c).luk, 0);
    return Math.round(total/game.party.length);
  }

  function onEncounterWin(game, rewards){
    game.run.tempLoot.gold += rewards.gold;
    if(rewards.item) game.run.tempLoot.items.push(rewards.item);
    log(`戦闘に勝利!経験値${rewards.exp} ゴールド${rewards.gold}` + (rewards.item?` アイテム入手: ${rewards.item.name}`:''), true);
    if(rewards.leveled && rewards.leveled.length){
      rewards.leveled.forEach(n=> log(`${n}のレベルが上がった!`, true));
    }
    renderPartyBar(game);
  }

  function triggerBossBattle(game){
    window.CF.Main.showModal('階層の守護者', `<p>この階層には強大な気配がある…</p>`, (root)=>{
      const btn = document.createElement('button');
      btn.className='btn-main'; btn.textContent='立ち向かう'; btn.style.width='100%'; btn.style.marginTop='12px';
      btn.addEventListener('click', ()=>{
        window.CF.Main.closeModal();
        window.CF.Main.startBattle(D().generateBoss(run.depth), {
          isBoss:true,
          onWin: (rewards)=>{
            run.bossCleared = true;
            game.run.tempLoot.gold += rewards.gold;
            if(rewards.item) game.run.tempLoot.items.push(rewards.item);
            log(`守護者を撃破した!経験値${rewards.exp} ゴールド${rewards.gold}`, true);
            renderPartyBar(game);
          },
          onLose: ()=> wipeAndReturn(game),
          canFlee:false
        });
      });
      root.querySelector('.modal-box').appendChild(btn);
    }, true);
  }

  function promptStairs(game){
    const deeper = run.depth+1;
    window.CF.Main.showModal('階段を見つけた', `<p>地下${deeper}階への階段だ。降りるか、この階に留まるか選べる。</p>`, (root)=>{
      const wrap = document.createElement('div'); wrap.style.display='flex'; wrap.style.gap='8px'; wrap.style.marginTop='12px';
      const goBtn = document.createElement('button'); goBtn.className='btn-main'; goBtn.style.flex='1'; goBtn.textContent='降りる';
      const townBtn = document.createElement('button'); townBtn.className='btn-sub'; townBtn.style.flex='1'; townBtn.textContent='村へ帰る';
      const stayBtn = document.createElement('button'); stayBtn.className='btn-sub'; stayBtn.style.flex='1'; stayBtn.textContent='留まる';
      goBtn.addEventListener('click', ()=>{
        window.CF.Main.closeModal();
        if(deeper > game.deepestFloor) game.deepestFloor = deeper;
        startRun(game, deeper);
      });
      townBtn.addEventListener('click', ()=>{ window.CF.Main.closeModal(); bankLootAndReturn(game); });
      stayBtn.addEventListener('click', ()=> window.CF.Main.closeModal());
      wrap.appendChild(goBtn); wrap.appendChild(townBtn); wrap.appendChild(stayBtn);
      root.querySelector('.modal-box').appendChild(wrap);
    }, true);
  }

  // ---------------- 描画 ----------------
  const WALL_SHADE = ['#4a3a68','#3d3155','#332943','#2a2236','#221c2c','#1c1724'];
  const FLOOR_SHADE = ['#241d34','#1e1929','#19151f','#141118','#100e14'];
  function shade(arr,i){ return arr[Math.min(arr.length-1,i)]; }

  function frameAt(d){
    const VW = canvas.width, VH = canvas.height;
    const shrink = Math.pow(0.60, d);
    const w = VW*0.96*shrink, h = VH*0.82*shrink;
    return { x:(VW-w)/2, y:(VH-h)/2 + VH*0.03, w, h };
  }

  function render(){
    if(!ctx || !run) return;
    const VW = canvas.width, VH = canvas.height;
    const ox = animShake ? (Math.random()*2-1)*animShake : 0;
    animShake = Math.max(0, animShake-2);
    ctx.save();
    ctx.translate(ox,0);

    // 背景(天井/床のベースグラデーション)
    const g = ctx.createLinearGradient(0,0,0,VH);
    g.addColorStop(0,'#0c0a14'); g.addColorStop(0.5,'#050308'); g.addColorStop(1,'#08060c');
    ctx.fillStyle = g; ctx.fillRect(0,0,VW,VH);

    let cx = run.x, cy = run.y, dir = run.dir;
    const MAXD = 6;
    for(let d=0; d<MAXD; d++){
      const cell = run.maze[cy][cx];
      const near = frameAt(d), far = frameAt(d+1);
      const wallCol = shade(WALL_SHADE,d);
      const floorCol = shade(FLOOR_SHADE,d);

      // floor
      ctx.fillStyle = floorCol;
      ctx.beginPath();
      ctx.moveTo(near.x, near.y+near.h); ctx.lineTo(near.x+near.w, near.y+near.h);
      ctx.lineTo(far.x+far.w, far.y+far.h); ctx.lineTo(far.x, far.y+far.h);
      ctx.closePath(); ctx.fill();
      // ceiling
      ctx.beginPath();
      ctx.moveTo(near.x, near.y); ctx.lineTo(near.x+near.w, near.y);
      ctx.lineTo(far.x+far.w, far.y); ctx.lineTo(far.x, far.y);
      ctx.closePath(); ctx.fill();

      const leftWall = cell[DIRS[dir].left];
      const rightWall = cell[DIRS[dir].right];
      const fwdWall = cell[dir];

      if(leftWall){
        ctx.fillStyle = wallCol;
        ctx.beginPath();
        ctx.moveTo(near.x, near.y); ctx.lineTo(near.x, near.y+near.h);
        ctx.lineTo(far.x, far.y+far.h); ctx.lineTo(far.x, far.y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle='rgba(0,0,0,0.4)'; ctx.stroke();
      }
      if(rightWall){
        ctx.fillStyle = wallCol;
        ctx.beginPath();
        ctx.moveTo(near.x+near.w, near.y); ctx.lineTo(near.x+near.w, near.y+near.h);
        ctx.lineTo(far.x+far.w, far.y+far.h); ctx.lineTo(far.x+far.w, far.y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle='rgba(0,0,0,0.4)'; ctx.stroke();
      }

      // このマスにあるオブジェクトの表示(宝箱/階段/罠の気配)
      drawTileMarker(cx,cy,near,far,d);

      if(fwdWall){
        ctx.fillStyle = shade(WALL_SHADE,d+1);
        ctx.beginPath();
        ctx.moveTo(far.x,far.y); ctx.lineTo(far.x+far.w,far.y); ctx.lineTo(far.x+far.w,far.y+far.h); ctx.lineTo(far.x,far.y+far.h);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle='rgba(0,0,0,0.4)'; ctx.stroke();
        break;
      } else {
        const dd = DIRS[dir];
        cx += dd.dx; cy += dd.dy;
      }
    }

    // ビネット
    const vg = ctx.createRadialGradient(VW/2,VH/2,VH*0.25,VW/2,VH/2,VH*0.75);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0,0,VW,VH);

    ctx.restore();

    document.getElementById('dungeon-floor-label').textContent = `B${run.depth}F`;
    renderMinimap();
  }

  function drawTileMarker(cx,cy,near,far,d){
    const isChest = run.chests.some(c=>c.x===cx&&c.y===cy&&!c.opened);
    const isStairs = run.stairs.x===cx && run.stairs.y===cy;
    if(!isChest && !isStairs) return;
    const mx = (near.x+near.w/2 + far.x+far.w/2)/2;
    const my = (near.y+near.h*0.8 + far.y+far.h*0.8)/2;
    const size = Math.max(6, near.h*0.14);
    ctx.save();
    if(isChest){
      ctx.fillStyle = '#d9b45c';
      ctx.fillRect(mx-size/2, my-size/2, size, size*0.75);
      ctx.strokeStyle = '#8a6a2a'; ctx.strokeRect(mx-size/2, my-size/2, size, size*0.75);
    } else if(isStairs){
      ctx.fillStyle = '#8ec6ff';
      ctx.globalAlpha = 0.85;
      for(let i=0;i<3;i++){
        ctx.fillRect(mx-size/2, my-size/2+i*size*0.28, size*(1-i*0.2), size*0.2);
      }
    }
    ctx.restore();
  }

  function renderMinimap(){
    const size = run.size;
    const cell = Math.floor(Math.min(mmCanvas.width, mmCanvas.height)/size);
    const off = 2;
    mmCtx.clearRect(0,0,mmCanvas.width,mmCanvas.height);
    mmCtx.fillStyle = 'rgba(5,3,10,0.4)';
    mmCtx.fillRect(0,0,mmCanvas.width,mmCanvas.height);
    for(let y=0;y<size;y++){
      for(let x=0;x<size;x++){
        if(!run.explored[y][x]) continue;
        const cx = off+x*cell, cy = off+y*cell;
        mmCtx.fillStyle = '#241d34';
        mmCtx.fillRect(cx,cy,cell-1,cell-1);
        const c = run.maze[y][x];
        mmCtx.strokeStyle = '#000';
        mmCtx.lineWidth = 1;
        mmCtx.beginPath();
        if(c.N){ mmCtx.moveTo(cx,cy); mmCtx.lineTo(cx+cell-1,cy); }
        if(c.S){ mmCtx.moveTo(cx,cy+cell-1); mmCtx.lineTo(cx+cell-1,cy+cell-1); }
        if(c.W){ mmCtx.moveTo(cx,cy); mmCtx.lineTo(cx,cy+cell-1); }
        if(c.E){ mmCtx.moveTo(cx+cell-1,cy); mmCtx.lineTo(cx+cell-1,cy+cell-1); }
        mmCtx.stroke();
        if(run.stairs.x===x && run.stairs.y===y){ mmCtx.fillStyle='#8ec6ff'; mmCtx.fillRect(cx+cell*0.25,cy+cell*0.25,cell*0.5,cell*0.5); }
        const chest = run.chests.find(ch=>ch.x===x&&ch.y===y&&!ch.opened);
        if(chest){ mmCtx.fillStyle='#d9b45c'; mmCtx.fillRect(cx+cell*0.3,cy+cell*0.3,cell*0.4,cell*0.4); }
      }
    }
    // player marker
    const px = off+run.x*cell+cell/2, py = off+run.y*cell+cell/2;
    mmCtx.fillStyle = '#ff6b6b';
    ctxArrow(mmCtx, px, py, run.dir, cell*0.4);
  }
  function ctxArrow(c, x, y, dir, r){
    const ang = { N:-Math.PI/2, E:0, S:Math.PI/2, W:Math.PI }[dir];
    c.save(); c.translate(x,y); c.rotate(ang);
    c.beginPath(); c.moveTo(r,0); c.lineTo(-r*0.6,r*0.6); c.lineTo(-r*0.6,-r*0.6); c.closePath(); c.fill();
    c.restore();
  }

  function renderPartyBar(game){
    const el = document.getElementById('dungeon-party-bar');
    if(!el || !game) return;
    el.innerHTML = game.party.map(ch=>{
      const s = window.CF.State.computeStats(game, ch);
      const hpPct = Math.max(0,Math.round(ch.hp/s.maxHp*100));
      return `<div class="mini-char ${ch.alive?'':'down'}">
        <div>${ch.name} Lv${ch.level}</div>
        <div class="bar-track"><div class="bar-fill hp" style="width:${hpPct}%"></div></div>
      </div>`;
    }).join('');
  }

  function log(msg, important){
    const el = document.getElementById('dungeon-log');
    if(!el) return;
    const line = document.createElement('div');
    line.textContent = msg;
    if(important) line.style.color = '#e8e2f0';
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
    while(el.children.length>30) el.removeChild(el.firstChild);
  }

  function wireControls(){
    const map = {
      'btn-forward': ()=>tryMove('forward'),
      'btn-back': ()=>tryMove('back'),
      'btn-strafe-left': ()=>tryMove('strafeLeft'),
      'btn-strafe-right': ()=>tryMove('strafeRight'),
      'btn-turn-left': ()=>turn('left'),
      'btn-turn-right': ()=>turn('right')
    };
    Object.keys(map).forEach(id=>{
      const btn = document.getElementById(id);
      if(btn) btn.addEventListener('click', map[id]);
    });
    document.getElementById('btn-return-town').addEventListener('click', ()=>{
      const game = window.CF.Main.getGame();
      window.CF.Main.showModal('村へ戻る', '<p>拠点へ戻りますか?ここまでの戦利品は持ち帰れます。</p>', (root)=>{
        const wrap = document.createElement('div'); wrap.style.display='flex'; wrap.style.gap='8px'; wrap.style.marginTop='12px';
        const ok = document.createElement('button'); ok.className='btn-main'; ok.style.flex='1'; ok.textContent='戻る';
        const cancel = document.createElement('button'); cancel.className='btn-sub'; cancel.style.flex='1'; cancel.textContent='キャンセル';
        ok.addEventListener('click', ()=>{ window.CF.Main.closeModal(); bankLootAndReturn(game); });
        cancel.addEventListener('click', ()=> window.CF.Main.closeModal());
        wrap.appendChild(ok); wrap.appendChild(cancel);
        root.querySelector('.modal-box').appendChild(wrap);
      });
    });
    window.addEventListener('keydown', e=>{
      if(!document.getElementById('screen-dungeon').classList.contains('active')) return;
      const k = e.key.toLowerCase();
      if(k==='arrowup'||k==='w') tryMove('forward');
      else if(k==='arrowdown'||k==='s') tryMove('back');
      else if(k==='arrowleft'||k==='q') tryMove('strafeLeft');
      else if(k==='arrowright'||k==='e') tryMove('strafeRight');
      else if(k==='a') turn('left');
      else if(k==='d') turn('right');
    });
  }

  document.addEventListener('DOMContentLoaded', wireControls);

  window.CF.Dungeon = { startRun, render, bankLootAndReturn, getRun:()=>run, generateFloor, generateMaze, bfsFarthest };
})();
