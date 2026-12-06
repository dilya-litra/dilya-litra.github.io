/* =========================================================
   dilya.litra: игры для отдыха
   Чай и Раскраска открыты всегда и без лимита.
   Остальные открываются после урока дня, 5 партий в день.
   ========================================================= */
(function(){
'use strict';

const ENERGY = 5;
const FREE = ['tea', 'paint'];
const $ = s => document.querySelector(s);
const rint = n => Math.floor(Math.random() * n);
const pickOne = a => a[rint(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rint(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- доступ и энергия ---------- */
function unlocked(){ return !!(store.days && store.days[today()]); }
function energyLeft(){ const f = store.fun || {}; return f.d === today() ? Math.max(0, ENERGY - (f.n || 0)) : ENERGY; }
function spend(){ const f = store.fun && store.fun.d === today() ? store.fun : { d: today(), n: 0 }; f.n++; store.fun = f; store.funPlays = (store.funPlays || 0) + 1; persist(); }
function best(k, v){ store.funBest = store.funBest || {}; const old = store.funBest[k] || 0; const rec = v > old; if (rec) store.funBest[k] = v; persist(); return { rec, best: Math.max(old, v) }; }

let cleanups = [];
function onStop(fn){ cleanups.push(fn); }
function stop(){ cleanups.forEach(fn => { try { fn(); } catch (e) {} }); cleanups = []; }

function shell(title, inner, extra){
  document.body.classList.add('duo-test');
  app.innerHTML = `<div class="fun">
    <div class="funtop"><a class="dx" href="#/games" aria-label="Выйти">✕</a><b>${title}</b>${extra || '<span></span>'}</div>
    ${inner}
  </div>`;
}
function finish(k, title, score, unit, note){
  stop();
  const r = best(k, score), free = FREE.includes(k);
  sfx('done');
  app.innerHTML = `<div class="dtest dend">${r.rec && score ? confetti() : ''}
    <div class="endbox">${MASCOT(score ? 'happy' : 'wave')}
      <h2>${r.rec && score ? 'Новый рекорд!' : 'Хорошо отдохнули!'}</h2><p>${title}</p>
      <div class="endstats"><div><span>Сейчас</span><b>${score} ${unit}</b></div><div><span>Рекорд</span><b>🏆 ${r.best}</b></div>${free ? '' : `<div><span>Осталось партий</span><b>🎮 ${energyLeft()} из ${ENERGY}</b></div>`}</div>
      ${note ? `<p class="endnote">${note}</p>` : ''}
      <div class="endbtns">${free || energyLeft() ? `<a class="dbtn" href="#/games/${k}" onclick="FUN.again('${k}');return false">Ещё раз</a>` : '<p class="endnote">Партии на сегодня закончились. Завтра будут новые 💗</p>'}<a class="dbtn ghost" href="#/games">Другие игры</a></div>
    </div></div>`;
}

/* ---------- холст и игровой цикл ---------- */
function mkCanvas(host, W, H, maxVh){
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = W * dpr; c.height = H * dpr; c.className = 'fcv';
  host.appendChild(c);
  const fit = () => { const s = Math.min(host.clientWidth / W, (window.innerHeight * (maxVh || .66)) / H); c.style.width = W * s + 'px'; c.style.height = H * s + 'px'; };
  fit(); window.addEventListener('resize', fit); onStop(() => window.removeEventListener('resize', fit));
  const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
  const pos = e => { const r = c.getBoundingClientRect(); const p = e.touches ? e.touches[0] : e; return { x: (p.clientX - r.left) * W / r.width, y: (p.clientY - r.top) * H / r.height }; };
  return { c, ctx, pos };
}
function runLoop(step, draw){
  let acc = 0, last = performance.now(), raf = 0, alive = true;
  const f = t => {
    if (!alive) return;
    acc += Math.min(100, t - last); last = t;
    while (acc >= 1000 / 60) { acc -= 1000 / 60; if (step() === false) { alive = false; return; } }
    draw(); raf = requestAnimationFrame(f);
  };
  raf = requestAnimationFrame(f);
  onStop(() => { alive = false; cancelAnimationFrame(raf); });
}
function rrect(ctx, x, y, w, h, r){ ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function shade(hex, k){ const n = parseInt(hex.slice(1), 16); const f = v => clamp(Math.round(v * k), 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
const IMG = {};
function img(name){ if (!IMG[name]) { IMG[name] = new Image(); IMG[name].src = 'mascot/' + name + '.svg'; } return IMG[name]; }
function emo(ctx, e, x, y, size){ ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y + size * .06); }
const wait = ms => new Promise(r => setTimeout(r, ms));
function info(items){ return `<div class="finfo">${items.map(([l, id, v]) => `<span>${l} <b id="${id}">${v}</b></span>`).join('')}</div>`; }
function setTxt(id, v){ const e = document.getElementById(id); if (e) e.textContent = v; }

/* =========================================================
   1. БЛОК БЛАСТ
   ========================================================= */
const SHAPES = [
  [[0,0]], [[0,0],[0,1]], [[0,0],[1,0]], [[0,0],[0,1],[0,2]], [[0,0],[1,0],[2,0]],
  [[0,0],[0,1],[0,2],[0,3]], [[0,0],[1,0],[2,0],[3,0]], [[0,0],[0,1],[0,2],[0,3],[0,4]], [[0,0],[1,0],[2,0],[3,0],[4,0]],
  [[0,0],[0,1],[1,0],[1,1]], [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]],
  [[0,0],[1,0],[1,1]], [[0,1],[1,0],[1,1]], [[0,0],[0,1],[1,0]], [[0,0],[0,1],[1,1]],
  [[0,0],[1,0],[2,0],[2,1]], [[0,1],[1,1],[2,1],[2,0]], [[0,0],[0,1],[1,0],[2,0]], [[0,0],[0,1],[1,1],[2,1]],
  [[0,0],[0,1],[0,2],[1,1]], [[1,0],[1,1],[1,2],[0,1]], [[0,0],[0,1],[1,1],[1,2]], [[0,1],[0,2],[1,0],[1,1]],
  [[0,0],[0,1],[0,2],[1,0],[2,0]], [[0,0],[0,1],[0,2],[1,2],[2,2]], [[0,0],[1,0],[2,0],[2,1],[2,2]]
];
const BCOL = ['#F4A3B4', '#F7C59F', '#C9A3E0', '#A9C98E', '#9DB7E0', '#F2D17A', '#E07A8F'];
function blast(){
  const N = 8;
  let grid = Array(N * N).fill(null), tray = [], score = 0, combo = 0, drag = null;
  shell('🧱 Блок Бласт', `${info([['Очки', 'bsc', 0], ['Рекорд', 'bbe', (store.funBest || {}).blast || 0]])}
    <div class="bb" id="bb">${Array.from({ length: N * N }, (_, i) => `<i data-i="${i}"></i>`).join('')}<div class="bfx" id="bfx"></div></div>
    <div class="btray" id="btray"></div>
    <p class="funhint">Перетаскивай фигурки на поле. Заполни ряд или столбец целиком, и он взорвётся 💥</p>`);
  const board = $('#bb'), cells = [...board.querySelectorAll('i')], trayEl = $('#btray');
  const fits = (sh, r, c) => sh.every(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && cc >= 0 && rr < N && cc < N && grid[rr * N + cc] == null; });
  const anyFit = sh => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (fits(sh, r, c)) return true; return false; };
  function newTray(){
    for (let t = 0; t < 40; t++) {
      tray = [0, 1, 2].map(() => ({ sh: pickOne(SHAPES), col: pickOne(BCOL) }));
      if (tray.some(p => anyFit(p.sh))) break;
    }
  }
  function drawBoard(){ cells.forEach((el, i) => { el.style.background = grid[i] || ''; el.className = grid[i] ? 'on' : ''; }); }
  function pieceHtml(p, sz){
    const h = Math.max(...p.sh.map(x => x[0])) + 1, w = Math.max(...p.sh.map(x => x[1])) + 1;
    return `<div class="bpc" style="--w:${w};--h:${h};--s:${sz}px">${p.sh.map(([r, c]) => `<i style="grid-row:${r + 1};grid-column:${c + 1};background:${p.col}"></i>`).join('')}</div>`;
  }
  function drawTray(){
    trayEl.innerHTML = tray.map((p, k) => `<div class="bslot${p && !anyFit(p.sh) ? ' no' : ''}" data-k="${k}">${p ? pieceHtml(p, 20) : ''}</div>`).join('');
  }
  function geom(){ const a = cells[0].getBoundingClientRect(), b = cells[1].getBoundingClientRect(); return { x: a.left, y: a.top, step: b.left - a.left, size: a.width }; }
  function clearPreview(){ cells.forEach(el => el.classList.remove('pv', 'pvx')); }
  function target(e){
    const g = geom(), gh = drag.ghost.getBoundingClientRect();
    return { r: Math.round((gh.top - g.y) / g.step), c: Math.round((gh.left - g.x) / g.step) };
  }
  function moveGhost(e){
    const g = geom(), p = drag.p, h = Math.max(...p.sh.map(x => x[0])) + 1, w = Math.max(...p.sh.map(x => x[1])) + 1;
    const lift = e.pointerType === 'mouse' ? 0 : 60;
    drag.ghost.style.left = (e.clientX - (w * g.step) / 2) + 'px';
    drag.ghost.style.top = (e.clientY - (h * g.step) / 2 - lift) + 'px';
    clearPreview();
    const t = target(e);
    if (fits(p.sh, t.r, t.c)) {
      const tmp = grid.slice(); p.sh.forEach(([dr, dc]) => { tmp[(t.r + dr) * N + t.c + dc] = 1; });
      const full = lines(tmp);
      p.sh.forEach(([dr, dc]) => cells[(t.r + dr) * N + t.c + dc].classList.add('pv'));
      full.forEach(i => cells[i].classList.add('pvx'));
      drag.t = t;
    } else drag.t = null;
  }
  function lines(g){
    const out = new Set();
    for (let r = 0; r < N; r++) { let ok = true; for (let c = 0; c < N; c++) if (g[r * N + c] == null) { ok = false; break; } if (ok) for (let c = 0; c < N; c++) out.add(r * N + c); }
    for (let c = 0; c < N; c++) { let ok = true; for (let r = 0; r < N; r++) if (g[r * N + c] == null) { ok = false; break; } if (ok) for (let r = 0; r < N; r++) out.add(r * N + c); }
    return [...out];
  }
  function countLines(g){ let n = 0; for (let r = 0; r < N; r++) if ([...Array(N).keys()].every(c => g[r * N + c] != null)) n++; for (let c = 0; c < N; c++) if ([...Array(N).keys()].every(r => g[r * N + c] != null)) n++; return n; }
  function pop(text){ const f = $('#bfx'); if (!f) return; f.textContent = text; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  function place(k, t){
    const p = tray[k];
    p.sh.forEach(([dr, dc]) => { grid[(t.r + dr) * N + t.c + dc] = p.col; });
    score += p.sh.length; tray[k] = null; sfx('tap');
    const n = countLines(grid), full = lines(grid);
    drawBoard();
    if (full.length) {
      combo++;
      const pts = n * 10 * n + (combo > 1 ? combo * 5 : 0); score += pts;
      full.forEach(i => { cells[i].classList.add('boom'); });
      sfx('right');
      pop(n >= 3 ? 'Супер! +' + pts : n === 2 ? 'Двойной! +' + pts : (combo > 1 ? 'Комбо ×' + combo + '! +' : '+') + pts);
      setTimeout(() => { full.forEach(i => { grid[i] = null; }); drawBoard(); after(); }, 280);
    } else { combo = 0; after(); }
    setTxt('bsc', score);
  }
  function after(){
    if (tray.every(p => !p)) newTray();
    drawTray();
    if (!tray.some(p => p && anyFit(p.sh))) setTimeout(() => finish('blast', 'Блок Бласт', score, 'очков', 'Места на поле не осталось. Попробуй ещё раз 💗'), 700);
  }
  trayEl.addEventListener('pointerdown', e => {
    const s = e.target.closest('.bslot'); if (!s) return;
    const k = +s.dataset.k, p = tray[k]; if (!p) return;
    e.preventDefault();
    const g = geom();
    const ghost = document.createElement('div'); ghost.className = 'bghost'; ghost.innerHTML = pieceHtml(p, g.size); ghost.firstChild.style.gap = (g.step - g.size) + 'px';
    document.body.appendChild(ghost);
    s.classList.add('drag');
    drag = { k, p, ghost, slot: s, t: null };
    moveGhost(e);
  });
  const mv = e => { if (drag) { e.preventDefault(); moveGhost(e); } };
  const up = () => {
    if (!drag) return;
    const d = drag; drag = null; d.ghost.remove(); clearPreview();
    if (d.t) place(d.k, d.t); else d.slot.classList.remove('drag');
  };
  window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  onStop(() => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); document.querySelectorAll('.bghost').forEach(x => x.remove()); });
  newTray(); drawBoard(); drawTray();
}

/* =========================================================
   2. АРБУЗНАЯ ИГРА: сливай одинаковые, пока не получится Диля
   ========================================================= */
const SK = [
  ['🍓', '#F9C4CE', 15], ['🍒', '#F4A7B3', 20], ['🌸', '#FBD5E0', 26], ['🍑', '#F9CBAE', 32], ['🧁', '#E9D3F2', 39],
  ['🍩', '#F4D8B6', 47], ['🍰', '#FBE7C8', 55], ['🎀', '#F4AFC0', 63], ['📚', '#E2C3A8', 72], ['🌙', '#D3DCF3', 82], ['D', '#F6C3CF', 94]
];
function suika(){
  const W = 360, H = 580, TOP = 96, WL = 10, WR = W - 10, FLOOR = H - 12, GR = 0.32;
  let bodies = [], score = 0, cur = rint(4), nxt = rint(4), dropX = W / 2, cool = 0, over = 0, ended = false, fx = [];
  shell('🍓 Арбузная игра', `${info([['Очки', 'ssc', 0], ['Рекорд', 'sbe', (store.funBest || {}).suika || 0], ['Дальше', 'snx', SK[nxt][0]]])}
    <div class="fcvwrap" id="sw"></div>
    <div class="schain">${SK.map((s, i) => i === 10 ? `<img src="mascot/happy.svg" alt="Диля">` : `<span>${s[0]}</span>`).join('<em>›</em>')}</div>
    <p class="funhint">Води пальцем и отпусти, чтобы уронить. Два одинаковых сливаются в следующий. Собери Дилю 💗 Не дай банке переполниться!</p>`);
  const { c, ctx, pos } = mkCanvas($('#sw'), W, H, .6);
  const dil = img('happy');
  const add = (lv, x, y) => { const s = SK[lv]; bodies.push({ lv, x, y, vx: 0, vy: 0, r: s[2], m: s[2] * s[2], age: 0, sc: 1 }); };
  const setX = e => { dropX = clamp(pos(e).x, WL + SK[cur][2], WR - SK[cur][2]); };
  let down = false;
  c.addEventListener('pointerdown', e => { down = true; setX(e); });
  c.addEventListener('pointermove', e => { setX(e); });
  const up = e => { if (!down) return; down = false; if (cool > 0 || ended) return; add(cur, dropX, 52); cur = nxt; nxt = rint(5); setTxt('snx', SK[nxt][0]); cool = 28; sfx('tap'); dropX = clamp(dropX, WL + SK[cur][2], WR - SK[cur][2]); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', () => { down = false; });
  function step(){
    if (cool > 0) cool--;
    for (const b of bodies) { b.vy += GR; b.vx *= .995; b.x += b.vx; b.y += b.vy; b.age++; if (b.sc < 1) b.sc = Math.min(1, b.sc + .06); }
    const merged = new Set(), born = [];
    for (let it = 0; it < 4; it++) {
      for (const b of bodies) {
        if (b.x - b.r < WL) { b.x = WL + b.r; b.vx = Math.abs(b.vx) * .3; }
        if (b.x + b.r > WR) { b.x = WR - b.r; b.vx = -Math.abs(b.vx) * .3; }
        if (b.y + b.r > FLOOR) { b.y = FLOOR - b.r; b.vy = -Math.abs(b.vy) * .15; b.vx *= .96; }
      }
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j]; if (merged.has(a) || merged.has(b)) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), mn = a.r + b.r;
        if (d >= mn || d === 0) continue;
        if (a.lv === b.lv) {
          merged.add(a); merged.add(b);
          if (a.lv < SK.length - 1) born.push([a.lv + 1, (a.x + b.x) / 2, (a.y + b.y) / 2]);
          score += (a.lv + 1) * (a.lv + 2) / 2 + (a.lv === SK.length - 1 ? 300 : 0);
          fx.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, t: 0, r: a.r });
          continue;
        }
        const nx = dx / d, ny = dy / d, ov = mn - d, tm = a.m + b.m;
        a.x -= nx * ov * (b.m / tm); a.y -= ny * ov * (b.m / tm); b.x += nx * ov * (a.m / tm); b.y += ny * ov * (a.m / tm);
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { const imp = -(1.1) * rv / (1 / a.m + 1 / b.m); a.vx -= imp * nx / a.m; a.vy -= imp * ny / a.m; b.vx += imp * nx / b.m; b.vy += imp * ny / b.m; }
      }
    }
    if (merged.size) {
      bodies = bodies.filter(b => !merged.has(b));
      born.forEach(([lv, x, y]) => { add(lv, x, y); const nb = bodies[bodies.length - 1]; nb.sc = .55; nb.age = 30; nb.vy = -1; if (lv === SK.length - 1) { toast('🎀', 'Ты собрала Дилю!', 'Вот это да! +300 очков'); } });
      sfx('right', 1 + Math.min(.8, born.length * .1)); setTxt('ssc', score);
    }
    fx.forEach(f => f.t++); fx = fx.filter(f => f.t < 18);
    const danger = bodies.some(b => b.age > 70 && b.y - b.r < TOP && Math.abs(b.vy) < 1.2);
    over = danger ? over + 1 : Math.max(0, over - 2);
    if (over > 150 && !ended) { ended = true; setTimeout(() => finish('suika', 'Арбузная игра', score, 'очков', 'Банка переполнилась. В следующий раз Диля точно получится 💗'), 400); return false; }
  }
  function ball(lv, x, y, r){
    const s = SK[lv];
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .2, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(.35, s[1]); g.addColorStop(1, shade(s[1], .86));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = shade(s[1], .7); ctx.stroke();
    if (s[0] === 'D') { if (dil.complete) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, 7); ctx.clip(); ctx.drawImage(dil, x - r * .95, y - r * .95, r * 1.9, r * 1.9); ctx.restore(); } }
    else emo(ctx, s[0], x, y, r * 1.15);
  }
  function draw(){
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#FDF1F2'); bg.addColorStop(1, '#F7E3DA');
    ctx.fillStyle = bg; rrect(ctx, 0, 0, W, H, 22); ctx.fill();
    ctx.setLineDash([8, 8]); ctx.strokeStyle = over > 30 ? `rgba(224,71,95,${.5 + Math.sin(over / 4) * .4})` : 'rgba(138,52,66,.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(WL, TOP); ctx.lineTo(WR, TOP); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#EBCDB5'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    if (!ended) {
      ctx.strokeStyle = 'rgba(138,52,66,.18)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(dropX, 52 + SK[cur][2]); ctx.lineTo(dropX, FLOOR); ctx.stroke();
      ctx.globalAlpha = cool > 0 ? .4 : 1; ball(cur, dropX, 52, SK[cur][2]); ctx.globalAlpha = 1;
    }
    bodies.forEach(b => ball(b.lv, b.x, b.y, b.r * b.sc));
    fx.forEach(f => { ctx.strokeStyle = `rgba(255,255,255,${1 - f.t / 18})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r + f.t * 2, 0, 7); ctx.stroke(); });
  }
  runLoop(step, draw);
}

/* =========================================================
   3. СОРТИРОВКА ЧАЯ (всегда открыта)
   ========================================================= */
const TEAS = [['#F29BB0', 'розовый'], ['#9CC77F', 'матча'], ['#F0C75E', 'медовый'], ['#A9774F', 'кофе'], ['#8FB0E6', 'анчан'], ['#C39BE0', 'лавандовый'], ['#F5A86E', 'персиковый'], ['#8E4A63', 'ягодный'], ['#6FC7BC', 'мятный']];
function tea(){
  const CAP = 4;
  let lvl = store.teaLvl || 1, cups = [], sel = null, hist = [], moves = 0;
  function gen(){
    const k = Math.min(3 + Math.floor((lvl - 1) / 2), TEAS.length);
    for (let t = 0; t < 50; t++) {
      const pool = shuffle([].concat(...Array.from({ length: k }, (_, i) => Array(CAP).fill(i))));
      cups = Array.from({ length: k }, (_, i) => pool.slice(i * CAP, i * CAP + CAP));
      if (!cups.some(cp => cp.every(x => x === cp[0]))) break;
    }
    cups.push([], []);
    hist = []; sel = null; moves = 0;
  }
  const solved = () => cups.every(cp => !cp.length || (cp.length === CAP && cp.every(x => x === cp[0])));
  function render(){
    shell('🫖 Сортировка чая', `${info([['Уровень', 'tl', lvl], ['Ходы', 'tm', moves]])}
      <div class="teas" id="teas">${cups.map((cp, i) => `<button class="cup${sel === i ? ' sel' : ''}${cp.length === CAP && cp.every(x => x === cp[0]) ? ' full' : ''}" data-i="${i}"><span class="tea">${cp.map(x => `<i style="background:${TEAS[x][0]}"></i>`).join('')}</span><b class="handle"></b></button>`).join('')}</div>
      <div class="teabtns"><button class="chip" id="tundo" ${hist.length ? '' : 'disabled'}>↩️ Отменить</button><button class="chip" id="treset">🔄 Заново</button></div>
      <p class="funhint">Нажми на кружку, потом на другую, чтобы перелить чай. Сверху можно доливать только такой же чай. Собери в каждой кружке один вкус ☕</p>`);
    $('#teas').addEventListener('click', e => { const b = e.target.closest('.cup'); b && tap(+b.dataset.i); });
    $('#tundo').onclick = () => { if (!hist.length) return; cups = hist.pop(); moves--; sel = null; render(); };
    $('#treset').onclick = () => { gen(); render(); };
  }
  function tap(i){
    if (sel === null) { if (!cups[i].length) return; sel = i; sfx('tap'); render(); return; }
    if (sel === i) { sel = null; render(); return; }
    const a = cups[sel], b = cups[i], top = a[a.length - 1];
    if (b.length >= CAP || (b.length && b[b.length - 1] !== top)) { sfx('wrong'); const el = document.querySelector(`.cup[data-i="${i}"]`); el && el.classList.add('shake'); setTimeout(() => { sel = null; render(); }, 300); return; }
    hist.push(cups.map(cp => cp.slice()));
    while (a.length && a[a.length - 1] === top && b.length < CAP) b.push(a.pop());
    moves++; sel = null; sfx('tap', 1.3); render();
    if (solved()) {
      sfx('done'); best('tea', lvl);
      lvl++; store.teaLvl = lvl; persist();
      setTimeout(() => {
        app.querySelector('.fun').insertAdjacentHTML('beforeend', `${confetti()}<div class="overlay"><div class="endbox">${MASCOT('happy')}<h2>Уровень ${lvl - 1} пройден!</h2><p>Все чашки разлиты идеально ☕💗</p><div class="endbtns"><button class="dbtn" id="tnext">Следующий уровень</button><a class="dbtn ghost" href="#/games">Другие игры</a></div></div></div>`);
        $('#tnext').onclick = () => { gen(); render(); };
      }, 450);
    }
  }
  gen(); render();
}

/* =========================================================
   4. ЗМЕЙКА
   ========================================================= */
function snake(){
  const N = 15, CS = 24, W = N * CS, H = N * CS;
  let sn = [[7, 7], [7, 6], [7, 5]], dir = [0, 1], nd = [0, 1], food = null, star = null, score = 0, tick = 0, started = false, dead = false, eat = 0;
  shell('🎀 Змейка', `${info([['Клубнички', 'nsc', 0], ['Рекорд', 'nbe', (store.funBest || {}).snake || 0]])}
    <div class="fcvwrap" id="nw"></div>
    <div class="dpad"><button data-d="u">▲</button><button data-d="l">◀</button><button data-d="d">▼</button><button data-d="r">▶</button></div>
    <p class="funhint">Свайпай по полю или нажимай стрелки. Собирай клубнички 🍓, а звёздочка даёт +3. Не врезайся в стенки и в себя!</p>`);
  const { c, ctx } = mkCanvas($('#nw'), W, H, .5);
  const free = () => { let p; do { p = [rint(N), rint(N)]; } while (sn.some(s => s[0] === p[0] && s[1] === p[1]) || (food && food[0] === p[0] && food[1] === p[1])); return p; };
  food = free();
  const D = { u: [-1, 0], d: [1, 0], l: [0, -1], r: [0, 1] };
  const turn = k => { const v = D[k]; if (!v) return; if (v[0] === -dir[0] && v[1] === -dir[1]) return; nd = v; started = true; };
  document.querySelector('.dpad').addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); turn(b.dataset.d); } });
  let sx = 0, sy = 0;
  c.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  c.addEventListener('pointerup', e => { const dx = e.clientX - sx, dy = e.clientY - sy; if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) { started = true; return; } turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); });
  const key = e => { const m = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r' }[e.key]; if (m) { e.preventDefault(); turn(m); } };
  document.addEventListener('keydown', key); onStop(() => document.removeEventListener('keydown', key));
  function step(){
    if (!started || dead) return;
    if (eat > 0) eat--;
    if (++tick < Math.max(7, 14 - Math.floor(score / 5))) return;
    tick = 0; dir = nd;
    const h = [sn[0][0] + dir[0], sn[0][1] + dir[1]];
    if (h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= N || sn.some((s, i) => i < sn.length - 1 && s[0] === h[0] && s[1] === h[1])) {
      dead = true; sfx('wrong'); setTimeout(() => finish('snake', 'Змейка', score, '🍓', 'Ой! Змейка врезалась. Попробуй ещё 💗'), 700); return false;
    }
    sn.unshift(h);
    if (h[0] === food[0] && h[1] === food[1]) { score++; eat = 8; sfx('right', 1 + (score % 5) * .08); food = free(); if (!star && score % 5 === 0) star = { p: free(), t: 0 }; }
    else if (star && h[0] === star.p[0] && h[1] === star.p[1]) { score += 3; eat = 8; sfx('chest'); star = null; sn.push(sn[sn.length - 1]); sn.push(sn[sn.length - 1]); }
    else sn.pop();
    if (star && ++star.t > 45) star = null;
    setTxt('nsc', score);
  }
  function draw(){
    ctx.clearRect(0, 0, W, H);
    for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) { ctx.fillStyle = (r + q) % 2 ? '#FBEFEA' : '#F6E1DF'; ctx.fillRect(q * CS, r * CS, CS, CS); }
    emo(ctx, '🍓', food[1] * CS + CS / 2, food[0] * CS + CS / 2, CS * .85);
    if (star) emo(ctx, '⭐', star.p[1] * CS + CS / 2, star.p[0] * CS + CS / 2, CS * (.8 + Math.sin(star.t / 3) * .08));
    for (let i = sn.length - 1; i >= 0; i--) {
      const [r, q] = sn[i], k = i / sn.length;
      ctx.fillStyle = i === 0 ? '#E07A8F' : `hsl(${350 - k * 20},${70 - k * 15}%,${76 + k * 8}%)`;
      rrect(ctx, q * CS + 2, r * CS + 2, CS - 4, CS - 4, 8); ctx.fill();
    }
    const [hr, hq] = sn[0], cx = hq * CS + CS / 2, cy = hr * CS + CS / 2;
    ctx.fillStyle = '#3B2A2A';
    const ex = dir[1] === 0 ? 4.5 : 0, ey = dir[0] === 0 ? 4.5 : 0;
    ctx.beginPath(); ctx.arc(cx - ex + dir[1] * 3, cy - ey + dir[0] * 3, 2.4, 0, 7); ctx.arc(cx + ex + dir[1] * 3, cy + ey + dir[0] * 3, 2.4, 0, 7); ctx.fill();
    emo(ctx, '🎀', cx - dir[1] * 9, cy - dir[0] * 9 - 7, 13);
    if (!started) { ctx.fillStyle = 'rgba(251,248,244,.85)'; rrect(ctx, 40, 24, W - 80, 52, 16); ctx.fill(); ctx.fillStyle = '#6B2633'; ctx.font = '700 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Свайпни, чтобы начать', W / 2, 56); }
  }
  runLoop(step, draw);
}

/* =========================================================
   5. КАФЕ ДИЛИ
   ========================================================= */
const ING = [['🫖', 'чай'], ['🥛', 'молоко'], ['🍓', 'клубника'], ['🧁', 'капкейк'], ['🍰', 'тортик'], ['🍪', 'печенье'], ['🍩', 'пончик'], ['🍫', 'шоколадка'], ['🍦', 'мороженое']];
const GUESTS = ['🐱', '🐰', '🐻', '🦊', '🐼', '🐨', '🐹', '🐶', '🐸', '🐯'];
function cafe(){
  let lives = 3, coins = 0, served = 0, order = null, pat = 0, patMax = 0, busy = false, ended = false;
  shell('🧁 Кафе Дили', `${info([['Монетки', 'csc', 0], ['Гости', 'csv', 0], ['Сердечки', 'clv', '❤️❤️❤️']])}
    <div class="cafe">
      <div class="guest" id="guest"><span class="gface" id="gface"></span><div class="gbub" id="gbub"></div></div>
      <div class="pbar"><i id="pbar"></i></div>
      <div class="ctray" id="ctray"></div>
      <div class="cdil">${MASCOT('happy')}</div>
    </div>
    <div class="cing" id="cing">${ING.map((x, i) => `<button data-i="${i}"><span>${x[0]}</span><small>${x[1]}</small></button>`).join('')}</div>
    <p class="funhint">Собери заказ гостя: нажимай нужные угощения, пока гость не заскучал. Лишнее не клади!</p>`);
  const avail = () => Math.min(ING.length, 5 + Math.floor(served / 3));
  function newOrder(){
    const n = Math.min(5, 2 + Math.floor(served / 4)), av = avail();
    const need = Array.from({ length: n }, () => rint(av));
    patMax = Math.max(5, 11 - served * .25) + n * .8; pat = patMax;
    order = { g: pickOne(GUESTS), need, got: [] };
    busy = false; draw();
    document.querySelectorAll('#cing button').forEach((b, i) => { b.disabled = i >= av; });
    const g = $('#guest'); g.classList.remove('leave', 'happy'); g.classList.add('come'); setTimeout(() => g.classList.remove('come'), 400);
  }
  function draw(){
    if (!order) return;
    $('#gface').textContent = order.g;
    const left = order.need.slice(); order.got.forEach(x => { const k = left.indexOf(x); if (k >= 0) left.splice(k, 1); });
    const done = order.need.slice(); left.forEach(x => { const k = done.indexOf(x); if (k >= 0) done.splice(k, 1); });
    $('#gbub').innerHTML = done.map(x => `<span class="ok">${ING[x][0]}</span>`).join('') + left.map(x => `<span>${ING[x][0]}</span>`).join('');
    $('#ctray').innerHTML = order.got.map(x => `<span>${ING[x][0]}</span>`).join('') || '<em>поднос пустой</em>';
  }
  $('#cing').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || busy || ended) return;
    const i = +b.dataset.i;
    const need = order.need.filter(x => x === i).length, got = order.got.filter(x => x === i).length;
    if (got < need) {
      order.got.push(i); sfx('tap', 1 + order.got.length * .1); draw();
      if (order.got.length === order.need.length) {
        busy = true; served++; const tip = Math.ceil(pat); coins += 10 + tip;
        setTxt('csc', coins); setTxt('csv', served); sfx('right');
        const g = $('#guest'); g.classList.add('happy'); $('#gbub').innerHTML = `<span>💗 +${10 + tip}</span>`;
        setTimeout(() => { g.classList.add('leave'); }, 450); setTimeout(newOrder, 800);
      }
    } else {
      sfx('wrong'); pat = Math.max(0, pat - 1.5); b.classList.add('shake'); setTimeout(() => b.classList.remove('shake'), 300);
    }
  });
  const iv = setInterval(() => {
    if (busy || ended || !order) return;
    pat -= .1;
    const bar = $('#pbar'); if (bar) { bar.style.width = Math.max(0, pat / patMax * 100) + '%'; bar.style.background = pat / patMax < .3 ? '#E0475F' : pat / patMax < .6 ? '#F0C75E' : '#9CC77F'; }
    if (pat <= 0) {
      busy = true; lives--; sfx('wrong'); setTxt('clv', '❤️'.repeat(lives) + '🤍'.repeat(3 - lives));
      $('#gbub').innerHTML = '<span>😿 не дождался</span>'; $('#guest').classList.add('leave');
      if (lives <= 0) { ended = true; setTimeout(() => finish('cafe', 'Кафе Дили', coins, '🪙', `Ты обслужила гостей: ${served} 💗`), 700); }
      else setTimeout(newOrder, 900);
    }
  }, 100);
  onStop(() => clearInterval(iv));
  newOrder();
}

/* =========================================================
   6. ПУЗЫРИ
   ========================================================= */
const BUB = ['#F29BB0', '#F5B57E', '#C39BE0', '#9CC77F', '#F0D06A', '#8FB0E6'];
function bubbles(){
  const W = 360, H = 580, R = 20, COLS = 9, RH = R * Math.sqrt(3), TP = 6, SX = W / 2, SY = H - 46, MAXR = 13;
  let grid = [], shift = 0, shot = null, aim = null, score = 0, shots = 0, cur, nxt, ended = false, pops = [], falling = [];
  const nC = Math.min(BUB.length, 5);
  const off = r => (r + shift) % 2 === 1, cols = r => off(r) ? COLS - 1 : COLS;
  const cx = (r, c) => R + c * 2 * R + (off(r) ? R : 0), cy = r => TP + R + r * RH;
  const row = () => Array.from({ length: COLS }, () => rint(nC));
  for (let r = 0; r < 6; r++) { grid.push(row()); if (off(r)) grid[r][COLS - 1] = null; }
  const colorsLeft = () => { const s = new Set(); grid.forEach(rw => rw.forEach(v => v != null && s.add(v))); return s.size ? [...s] : [rint(nC)]; };
  cur = pickOne(colorsLeft()); nxt = pickOne(colorsLeft());
  shell('🫧 Пузыри', `${info([['Очки', 'usc', 0], ['Рекорд', 'ube', (store.funBest || {}).bubbles || 0]])}
    <div class="fcvwrap" id="uw"></div>
    <p class="funhint">Веди пальцем, чтобы прицелиться, и отпусти. Собери 3 пузыря одного цвета, и они лопнут. Пузыри могут отскакивать от стенок 🫧</p>`);
  const { c, ctx, pos } = mkCanvas($('#uw'), W, H, .62);
  const nb = (r, q) => { const o = off(r), out = [[r, q - 1], [r, q + 1]]; [r - 1, r + 1].forEach(rr => { if (o) out.push([rr, q], [rr, q + 1]); else out.push([rr, q - 1], [rr, q]); }); return out.filter(([a, b]) => a >= 0 && a < grid.length && b >= 0 && b < cols(a)); };
  const get = (r, q) => grid[r] ? grid[r][q] : null;
  function setAim(e){ const p = pos(e); let a = Math.atan2(p.y - SY, p.x - SX); a = clamp(a, -Math.PI + .14, -.14); aim = a; }
  c.addEventListener('pointerdown', e => { if (!shot && !ended) setAim(e); });
  c.addEventListener('pointermove', e => { if (aim != null) setAim(e); });
  c.addEventListener('pointerup', () => { if (aim == null || shot || ended) return; shot = { x: SX, y: SY, vx: Math.cos(aim) * 13, vy: Math.sin(aim) * 13, col: cur }; aim = null; cur = nxt; nxt = pickOne(colorsLeft()); sfx('tap'); });
  function snap(s){
    let br = -1, bq = -1, bd = 1e9;
    const r0 = clamp(Math.round((s.y - TP - R) / RH), 0, MAXR + 1);
    for (let r = Math.max(0, r0 - 1); r <= r0 + 1; r++) {
      while (grid.length <= r) { const nr = Array(COLS).fill(null); grid.push(nr); }
      for (let q = 0; q < cols(r); q++) {
        if (get(r, q) != null) continue;
        if (r > 0 && !nb(r, q).some(([a, b]) => get(a, b) != null)) continue;
        const d = Math.hypot(cx(r, q) - s.x, cy(r) - s.y); if (d < bd) { bd = d; br = r; bq = q; }
      }
    }
    if (br < 0) return;
    grid[br][bq] = s.col;
    const same = [[br, bq]], seen = new Set([br + ',' + bq]);
    for (let i = 0; i < same.length; i++) nb(...same[i]).forEach(([a, b]) => { const k = a + ',' + b; if (!seen.has(k) && get(a, b) === s.col) { seen.add(k); same.push([a, b]); } });
    if (same.length >= 3) {
      same.forEach(([a, b]) => { pops.push({ x: cx(a, b), y: cy(a), col: grid[a][b], t: 0 }); grid[a][b] = null; });
      score += same.length * 10;
      const conn = new Set(), st = [];
      (grid[0] || []).forEach((v, q) => { if (v != null) { conn.add('0,' + q); st.push([0, q]); } });
      while (st.length) { const p = st.pop(); nb(...p).forEach(([a, b]) => { const k = a + ',' + b; if (!conn.has(k) && get(a, b) != null) { conn.add(k); st.push([a, b]); } }); }
      let dropped = 0;
      grid.forEach((rw, a) => rw.forEach((v, b) => { if (v != null && !conn.has(a + ',' + b)) { falling.push({ x: cx(a, b), y: cy(a), vy: -2 - Math.random() * 2, vx: (Math.random() - .5) * 3, col: v }); rw[b] = null; dropped++; } }));
      score += dropped * 20; sfx('right', 1 + Math.min(.6, (same.length + dropped) * .05)); setTxt('usc', score);
    } else shots++;
    while (grid.length && grid[grid.length - 1].every(v => v == null)) grid.pop();
    if (!grid.length) { score += 200; toast('🫧', 'Поле чистое!', '+200 очков'); for (let r = 0; r < 5; r++) { grid.push(row()); if (off(r)) grid[r][COLS - 1] = null; } }
    if (shots >= 6) { shots = 0; shift ^= 1; const nr = row(); grid.unshift(nr); if (off(0)) nr[COLS - 1] = null; }
    if (!colorsLeft().includes(cur)) cur = pickOne(colorsLeft());
    if (!colorsLeft().includes(nxt)) nxt = pickOne(colorsLeft());
    if (grid.length > MAXR && grid.slice(MAXR).some(rw => rw.some(v => v != null))) { ended = true; setTimeout(() => finish('bubbles', 'Пузыри', score, 'очков', 'Пузыри добрались до низа. Ещё разок? 💗'), 600); }
  }
  function step(){
    if (shot) for (let k = 0; k < 2; k++) {
      shot.x += shot.vx / 2; shot.y += shot.vy / 2;
      if (shot.x < R) { shot.x = R; shot.vx = -shot.vx; }
      if (shot.x > W - R) { shot.x = W - R; shot.vx = -shot.vx; }
      let hit = shot.y <= TP + R;
      if (!hit) for (let r = 0; r < grid.length && !hit; r++) for (let q = 0; q < cols(r); q++) if (grid[r][q] != null && Math.hypot(cx(r, q) - shot.x, cy(r) - shot.y) < 2 * R * .88) { hit = true; break; }
      if (hit) { const s = shot; shot = null; snap(s); break; }
    }
    pops.forEach(p => p.t++); pops = pops.filter(p => p.t < 14);
    falling.forEach(f => { f.vy += .5; f.y += f.vy; f.x += f.vx; }); falling = falling.filter(f => f.y < H + 30);
    if (ended && !pops.length && !falling.length) return false;
  }
  function bub(x, y, col, r, a){
    ctx.globalAlpha = a == null ? 1 : a;
    const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .15, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(.4, BUB[col]); g.addColorStop(1, shade(BUB[col], .82));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.ellipse(x - r * .35, y - r * .42, r * .22, r * .13, -.6, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function draw(){
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#FDF3F4'); bg.addColorStop(1, '#F4E2DC');
    ctx.fillStyle = bg; rrect(ctx, 0, 0, W, H, 22); ctx.fill();
    const ly = cy(MAXR) - R; ctx.setLineDash([6, 8]); ctx.strokeStyle = 'rgba(138,52,66,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, ly); ctx.lineTo(W, ly); ctx.stroke(); ctx.setLineDash([]);
    grid.forEach((rw, r) => rw.forEach((v, q) => { if (v != null) bub(cx(r, q), cy(r), v, R); }));
    pops.forEach(p => bub(p.x, p.y, p.col, R * (1 + p.t / 10), 1 - p.t / 14));
    falling.forEach(f => bub(f.x, f.y, f.col, R, .9));
    if (aim != null) {
      let x = SX, y = SY, vx = Math.cos(aim) * 14, vy = Math.sin(aim) * 14;
      ctx.fillStyle = BUB[cur];
      for (let i = 0; i < 26 && y > TP + R; i++) { x += vx; y += vy; if (x < R || x > W - R) { vx = -vx; x = clamp(x, R, W - R); } if (i % 2) { ctx.globalAlpha = 1 - i / 30; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 7); ctx.fill(); } }
      ctx.globalAlpha = 1;
    }
    if (shot) bub(shot.x, shot.y, shot.col, R);
    else bub(SX, SY, cur, R);
    bub(SX + 62, SY + 12, nxt, R * .65); ctx.fillStyle = '#8A5A50'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('дальше', SX + 62, SY + 36);
  }
  runLoop(step, draw);
}

/* =========================================================
   7. РАСКРАСКА ПО НОМЕРАМ (всегда открыта)
   ========================================================= */
const PICS = [
  { k: 'heart', name: 'Сердечко', pal: { d: '#8A1F35', r: '#E0475F', p: '#F8B4C0' }, px: [
    '............', '..ddd..ddd..', '.drrrddrrrd.', 'drprrrrrrrrd', 'drprrrrrrrrd', 'drrrrrrrrrrd', '.drrrrrrrrd.', '..drrrrrrd..', '...drrrrd...', '....drrd....', '.....dd.....', '............'] },
  { k: 'straw', name: 'Клубничка', pal: { g: '#7FB069', d: '#8A1F35', r: '#E5566B', s: '#F7D774' }, px: [
    '.....gg.....', '...gggggg...', '..dggddggd..', '.drrrrrrrrd.', '.drsrrrrsrd.', '.drrrrsrrrd.', '.drsrrrrrrd.', '..drrrsrrd..', '..drrrrrrd..', '...drsrrd...', '....drrd....', '.....dd.....'] },
  { k: 'cake', name: 'Капкейк', pal: { c: '#E5566B', p: '#F6B8C8', w: '#FFFFFF', d: '#C98C6A', b: '#B5835A', f: '#E2B98F' }, px: [
    '.....cc.....', '....pppp....', '...pppppp...', '..pwpppppp..', '..pppppwpp..', '.pppppppppp.', '.dddddddddd.', '..bfbfbfbf..', '..bfbfbfbf..', '..bfbfbfbf..', '...bfbfbf...', '............'] },
  { k: 'flower', name: 'Цветочек', pal: { p: '#F29BB0', y: '#F0C75E', g: '#7FB069', l: '#A9C98E' }, px: [
    '............', '...pp..pp...', '..pppppppp..', '..ppyyyypp..', '...pyyyyp...', '..ppyyyypp..', '..pppppppp..', '...pp..pp...', '.....gg.....', '..ll.gg.....', '...llgg.....', '.....gg.....'] },
  { k: 'cat', name: 'Котик', pal: { d: '#8A5A4A', p: '#F6A5B5', w: '#FFF3EC', k: '#3B2A2A', n: '#E5566B' }, px: [
    '............', '.dd......dd.', '.dpd....dpd.', '.dwwddddwwd.', 'dwwwwwwwwwwd', 'dwwkwwwwkwwd', 'dwwkwwwwkwwd', 'dpwwwnnwwwpd', 'dwwwwkkwwwwd', '.dwwwwwwwwd.', '..dddddddd..', '............'] },
  { k: 'bow', name: 'Бантик', pal: { d: '#8A1F35', p: '#F4A6B8', k: '#C2185B' }, px: [
    '............', 'dd........dd', 'dpdd....ddpd', 'dpppd..dpppd', 'dppppddppppd', 'dpppdkkdpppd', 'dpppdkkdpppd', 'dppppddppppd', 'dpppd..dpppd', 'dpdd....ddpd', 'dd........dd', '............'] }
];
function thumb(p, done, sz){
  return `<div class="pthumb" style="--n:${p.px[0].length};--s:${sz}px">${p.px.join('').split('').map(ch => `<i style="background:${ch === '.' ? 'transparent' : done ? p.pal[ch] : '#EFE3E0'}"></i>`).join('')}</div>`;
}
function paint(){
  const dn = store.paintDone || {};
  shell('🎨 Раскраска', `<p class="lead" style="text-align:center;margin:0 0 12px">Выбери картинку 💗 Раскрашено: <b>${PICS.filter(p => dn[p.k]).length} из ${PICS.length}</b></p>
    <div class="ppick">${PICS.map((p, i) => `<button data-i="${i}">${thumb(p, dn[p.k], 9)}<b>${p.name}</b><small>${dn[p.k] ? '✓ готово' : 'раскрасить'}</small></button>`).join('')}</div>`);
  document.querySelector('.ppick').addEventListener('click', e => { const b = e.target.closest('button'); b && paintPic(+b.dataset.i); });
}
function paintPic(idx){
  stop();
  const p = PICS[idx], keys = Object.keys(p.pal), n = p.px[0].length, cellsArr = p.px.join('').split('');
  const filled = cellsArr.map(ch => ch === '.');
  let cur = keys[0], painting = false;
  shell('🎨 ' + p.name, `<div class="pgrid" id="pg" style="--n:${n}">${cellsArr.map((ch, i) => ch === '.' ? '<i class="bgc"></i>' : `<i data-i="${i}" data-k="${ch}"><span>${keys.indexOf(ch) + 1}</span></i>`).join('')}</div>
    <div class="ppal" id="pp">${keys.map((k, i) => `<button data-k="${k}" style="--c:${p.pal[k]}"><b>${i + 1}</b><small id="pl${k}"></small></button>`).join('')}</div>
    <p class="funhint">Выбери цвет снизу и закрашивай клеточки с таким же номером. Можно водить пальцем 🖌️</p>`, `<a class="chip" href="#/games/paint">Картинки</a>`);
  const grid = $('#pg'), els = [...grid.querySelectorAll('i')];
  function counts(){ keys.forEach(k => { const left = cellsArr.filter((ch, i) => ch === k && !filled[i]).length; const el = document.getElementById('pl' + k); if (el) el.textContent = left ? left : '✓'; const b = document.querySelector(`#pp button[data-k="${k}"]`); b && b.classList.toggle('done', !left); }); }
  function choose(k){ cur = k; document.querySelectorAll('#pp button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); els.forEach(el => el.classList.toggle('hl', el.dataset.k === k && !el.classList.contains('f'))); }
  function fill(el){
    if (!el || !el.dataset.i || el.classList.contains('f')) return;
    const i = +el.dataset.i;
    if (el.dataset.k !== cur) { el.classList.add('wr'); setTimeout(() => el.classList.remove('wr'), 250); return; }
    filled[i] = true; el.classList.add('f'); el.classList.remove('hl'); el.style.background = p.pal[cur]; sfx('tap', 1 + Math.random() * .3);
    counts();
    if (filled.every(Boolean)) {
      store.paintDone = Object.assign({}, store.paintDone, { [p.k]: 1 }); persist();
      grid.classList.add('win'); sfx('done');
      const nextI = PICS.findIndex((q, j) => j !== idx && !(store.paintDone || {})[q.k]);
      setTimeout(() => { app.querySelector('.fun').insertAdjacentHTML('beforeend', `${confetti()}<div class="overlay"><div class="endbox">${thumb(p, true, 16)}<h2>${p.name} готов!</h2><p>Красота 💗 Раскрашено картинок: ${Object.keys(store.paintDone).length} из ${PICS.length}</p><div class="endbtns">${nextI >= 0 ? `<button class="dbtn" id="pnext">Следующая картинка</button>` : ''}<a class="dbtn ghost" href="#/games">Другие игры</a></div></div></div>`); const nb2 = $('#pnext'); if (nb2) nb2.onclick = () => paintPic(nextI); }, 500);
    }
  }
  $('#pp').addEventListener('click', e => { const b = e.target.closest('button'); b && choose(b.dataset.k); });
  grid.addEventListener('pointerdown', e => { painting = true; fill(e.target.closest('i')); });
  const mv = e => { if (!painting) return; const el = document.elementFromPoint(e.clientX, e.clientY); if (el && grid.contains(el)) fill(el.closest('i')); };
  const up = () => { painting = false; };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  onStop(() => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); });
  choose(keys[0]); counts();
}

/* =========================================================
   8. ПРЫГАЛКА С ДИЛЕЙ
   ========================================================= */
function jump(){
  const W = 360, H = 580, GR = .38, JV = -12.6, PW = 50;
  let pl = { x: W / 2, y: H - 120, vx: 0, vy: JV, face: 1 }, plats = [], stars = [], score = 0, coinsN = 0, hold = 0, ended = false, tx = null;
  shell('☁️ Прыгалка', `${info([['Высота', 'jsc', '0 м'], ['Звёзды', 'jst', 0], ['Рекорд', 'jbe', ((store.funBest || {}).jump || 0) + ' м']])}
    <div class="fcvwrap" id="jw"></div>
    <p class="funhint">Держи палец слева или справа, и Диля полетит туда. Прыгай по облачкам всё выше ☁️ Звёздочки дают бонус</p>`);
  const { c, ctx, pos } = mkCanvas($('#jw'), W, H, .64);
  const dil = img('happy');
  function addPlat(y){
    const h = score;
    const type = h > 2500 && Math.random() < .25 ? 'm' : h > 1200 && Math.random() < .15 ? 'b' : 'n';
    const p = { x: 20 + Math.random() * (W - 110), y, w: 70, type, dir: Math.random() < .5 ? -1 : 1, br: 0 };
    plats.push(p);
    if (type !== 'b' && Math.random() < .18) stars.push({ x: p.x + p.w / 2, y: y - 26, t: rint(60) });
  }
  plats.push({ x: W / 2 - 35, y: H - 40, w: 70, type: 'n', dir: 1, br: 0 });
  for (let y = H - 110; y > -60; y -= 62 + Math.random() * 20) addPlat(y);
  const press = e => { const p = pos(e); tx = p.x; hold = p.x < W / 2 ? -1 : 1; };
  c.addEventListener('pointerdown', press); c.addEventListener('pointermove', e => { if (hold) press(e); });
  const rel = () => { hold = 0; tx = null; };
  c.addEventListener('pointerup', rel); c.addEventListener('pointercancel', rel); c.addEventListener('pointerleave', rel);
  const key = e => { if (e.key === 'ArrowLeft') hold = -1; if (e.key === 'ArrowRight') hold = 1; };
  const keyU = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') hold = 0; };
  document.addEventListener('keydown', key); document.addEventListener('keyup', keyU);
  onStop(() => { document.removeEventListener('keydown', key); document.removeEventListener('keyup', keyU); });
  function step(){
    if (ended) return false;
    if (hold) { pl.vx = clamp(pl.vx + hold * .7, -6.5, 6.5); pl.face = hold; } else pl.vx *= .88;
    pl.vy += GR; pl.x += pl.vx; pl.y += pl.vy;
    if (pl.x < -PW / 2) pl.x = W + PW / 2; if (pl.x > W + PW / 2) pl.x = -PW / 2;
    plats.forEach(p => { if (p.type === 'm') { p.x += p.dir * 1.6; if (p.x < 6 || p.x + p.w > W - 6) p.dir *= -1; } if (p.br) p.br++; });
    if (pl.vy > 0) for (const p of plats) {
      const feet = pl.y + PW / 2;
      if (!p.br && feet >= p.y && feet <= p.y + 14 + pl.vy && pl.x > p.x - 12 && pl.x < p.x + p.w + 12) {
        if (p.type === 'b') { p.br = 1; continue; }
        pl.vy = JV; pl.y = p.y - PW / 2; sfx('tap', 1.1); break;
      }
    }
    stars.forEach(s => { s.t++; if (!s.got && Math.hypot(s.x - pl.x, s.y - pl.y) < 30) { s.got = 1; coinsN++; score += 300; sfx('chest'); setTxt('jst', coinsN); } });
    const lim = H * .4;
    if (pl.y < lim) {
      const d = lim - pl.y; pl.y = lim; score += d;
      plats.forEach(p => { p.y += d; }); stars.forEach(s => { s.y += d; });
      plats = plats.filter(p => p.y < H + 20 && p.br < 30); stars = stars.filter(s => s.y < H + 20 && !s.got);
      let top = Math.min(...plats.map(p => p.y));
      while (top > -40) { top -= 60 + Math.random() * (22 + Math.min(40, score / 150)); addPlat(top); }
      setTxt('jsc', Math.floor(score / 10) + ' м');
    }
    if (pl.y > H + 60) { ended = true; sfx('wrong'); const m = Math.floor(score / 10); setTimeout(() => finish('jump', 'Прыгалка', m, 'м', `Звёздочек собрано: ${coinsN} ⭐`), 300); return false; }
  }
  function cloud(p){
    const a = p.br ? Math.max(0, 1 - p.br / 25) : 1, y = p.y + (p.br ? p.br * 2 : 0);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.type === 'm' ? '#E9DDF7' : p.type === 'b' ? '#F3D9D9' : '#FFFFFF';
    ctx.shadowColor = 'rgba(138,52,66,.15)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, y + 6, p.w / 2, 9, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + p.w * .32, y + 1, 11, 0, 7); ctx.arc(p.x + p.w * .62, y - 1, 13, 0, 7); ctx.fill();
    ctx.shadowColor = 'transparent';
    if (p.type === 'b') { ctx.strokeStyle = 'rgba(138,52,66,.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p.x + p.w / 2 - 4, y - 8); ctx.lineTo(p.x + p.w / 2 + 2, y + 2); ctx.lineTo(p.x + p.w / 2 - 3, y + 12); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function draw(){
    ctx.clearRect(0, 0, W, H);
    const k = Math.min(1, score / 20000);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, k > .5 ? '#D7D2F0' : '#F9DCE4'); bg.addColorStop(1, '#FDF3EC');
    ctx.fillStyle = bg; rrect(ctx, 0, 0, W, H, 22); ctx.fill();
    plats.forEach(cloud);
    stars.forEach(s => { if (!s.got) emo(ctx, '⭐', s.x, s.y + Math.sin(s.t / 8) * 3, 22); });
    ctx.save(); ctx.translate(pl.x, pl.y); ctx.scale(pl.face < 0 ? -1 : 1, 1);
    const sq = pl.vy < -9 ? 1.08 : 1;
    if (dil.complete) ctx.drawImage(dil, -PW / 2, -PW / 2 * sq, PW, PW * sq); else emo(ctx, '🎀', 0, 0, 36);
    ctx.restore();
  }
  runLoop(step, draw);
}

/* ---------- запуск с проверкой доступа ---------- */
const LIST = {
  blast: { name: 'Блок Бласт', e: '🧱', d: 'Ставь фигурки на поле, собирай ряды и взрывай их', fn: blast },
  suika: { name: 'Арбузная игра', e: '🍓', d: 'Сливай одинаковые вкусняшки, пока не получится Диля', fn: suika },
  tea: { name: 'Сортировка чая', e: '🫖', d: 'Разлей чай по кружкам, чтобы в каждой был один вкус', fn: tea, free: true },
  bubbles: { name: 'Пузыри', e: '🫧', d: 'Стреляй пузырями и лопай по три одного цвета', fn: bubbles },
  cafe: { name: 'Кафе Дили', e: '🧁', d: 'Собирай заказы гостям, пока они не заскучали', fn: cafe },
  jump: { name: 'Прыгалка', e: '☁️', d: 'Диля прыгает по облачкам всё выше и выше', fn: jump },
  snake: { name: 'Змейка', e: '🎀', d: 'Змейка-бантик собирает клубнички и растёт', fn: snake },
  paint: { name: 'Раскраска', e: '🎨', d: 'Раскрашивай милые картинки по номерам', fn: paint, free: true }
};
function gate(k){
  stop();
  const g = LIST[k];
  if (!g.free) {
    if (!unlocked()) { location.hash = '#/games'; toast('🔒', 'Сначала урок', 'Пройди хотя бы один урок сегодня, и эта игра откроется. Чай и раскраска открыты всегда 💗'); return; }
    if (!energyLeft()) { location.hash = '#/games'; toast('🌙', 'На сегодня всё', 'Партии закончились. Завтра будут новые 💗 Чай и раскраска открыты всегда'); return; }
    spend();
  }
  window.scrollTo(0, 0); g.fn();
}
function rec(k){
  const fb = store.funBest || {};
  if (k === 'tea') return '🫖 уровень ' + (store.teaLvl || 1);
  if (k === 'paint') return '🎨 ' + PICS.filter(p => (store.paintDone || {})[p.k]).length + ' из ' + PICS.length;
  if (k === 'jump') return fb.jump ? 'рекорд ⭐ ' + fb.jump + ' м' : 'ещё не играла';
  return fb[k] ? 'рекорд ⭐ ' + fb[k] : 'ещё не играла';
}

window.FUN = {
  ENERGY, unlocked, energyLeft, stop, rec,
  again: k => { if (location.hash === '#/games/' + k) gate(k); else location.hash = '#/games/' + k; },
  list: Object.fromEntries(Object.entries(LIST).map(([k, g]) => [k, { name: g.name, e: g.e, d: g.d, free: !!g.free, run: () => gate(k) }]))
};
})();
