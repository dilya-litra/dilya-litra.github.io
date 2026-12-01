/* =========================================================
   dilya.litra: игры для отдыха (без учёбы, без таймеров)
   Открываются после урока дня, 3 партии в день.
   Комната Дили всегда без лимита.
   ========================================================= */
(function(){
'use strict';

const ENERGY = 3;
const $ = s => document.querySelector(s);
const rint = n => Math.floor(Math.random() * n);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rint(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- доступ и энергия ---------- */
function unlocked(){ return !!(store.days && store.days[today()]); }
function energyLeft(){ const f = store.fun || {}; return f.d === today() ? Math.max(0, ENERGY - (f.n || 0)) : ENERGY; }
function spend(){ const f = store.fun && store.fun.d === today() ? store.fun : { d: today(), n: 0 }; f.n++; store.fun = f; store.funPlays = (store.funPlays || 0) + 1; persist(); }
function best(k, v){ store.funBest = store.funBest || {}; const old = store.funBest[k] || 0; const rec = v > old; if (rec) store.funBest[k] = v; persist(); return { rec, best: Math.max(old, v) }; }

let cleanup = null;
function stop(){ if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; } }

function shell(title, inner, extra){
  document.body.classList.add('duo-test');
  app.innerHTML = `<div class="fun">
    <div class="funtop"><a class="dx" href="#/games" aria-label="Выйти">✕</a><b>${title}</b>${extra || '<span></span>'}</div>
    ${inner}
  </div>`;
}
function finish(k, title, score, unit, note){
  stop();
  const r = best(k, score);
  sfx('done');
  app.innerHTML = `<div class="dtest dend">${r.rec && score ? confetti() : ''}
    <div class="endbox">${MASCOT(score ? 'happy' : 'wave')}
      <h2>${r.rec && score ? 'Новый рекорд!' : 'Хорошо отдохнули!'}</h2><p>${title}</p>
      <div class="endstats"><div><span>Сейчас</span><b>${score} ${unit}</b></div><div><span>Рекорд</span><b>🏆 ${r.best}</b></div><div><span>Осталось партий</span><b>🎮 ${energyLeft()} из ${ENERGY}</b></div></div>
      ${note ? `<p class="endnote">${note}</p>` : ''}
      <div class="endbtns">${energyLeft() ? `<a class="dbtn" href="#/games/${k.replace(/\d$/, '')}">Ещё раз</a>` : '<p class="endnote">Партии на сегодня закончились. Завтра будут новые 💗</p>'}<a class="dbtn ghost" href="#/games">Другие игры</a></div>
    </div></div>`;
}

/* =========================================================
   1. ТРИ В РЯД: «Сладкий садик»
   ========================================================= */
const SWEETS = ['🍓', '🌸', '🧁', '🎀', '💗', '🍑'];
function match3(){
  const N = 7, MOVES = 25;
  let grid = [], sel = null, score = 0, moves = MOVES, busy = false;
  const at = (r, c) => grid[r * N + c];
  function fill(){
    grid = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      let v; do { v = rint(SWEETS.length); } while ((c >= 2 && grid[r * N + c - 1] === v && grid[r * N + c - 2] === v) || (r >= 2 && grid[(r - 1) * N + c] === v && grid[(r - 2) * N + c] === v));
      grid.push(v);
    }
  }
  function matches(){
    const m = new Set();
    for (let r = 0; r < N; r++) for (let c = 0; c < N - 2; c++) { const v = at(r, c); if (v != null && v === at(r, c + 1) && v === at(r, c + 2)) [0, 1, 2].forEach(k => m.add(r * N + c + k)); }
    for (let c = 0; c < N; c++) for (let r = 0; r < N - 2; r++) { const v = at(r, c); if (v != null && v === at(r + 1, c) && v === at(r + 2, c)) [0, 1, 2].forEach(k => m.add((r + k) * N + c)); }
    return m;
  }
  function draw(pop, drop){
    const b = $('#m3'); if (!b) return;
    b.innerHTML = grid.map((v, i) => `<button class="m3c${sel === i ? ' sel' : ''}${pop && pop.has(i) ? ' pop' : ''}${drop && drop.has(i) ? ' drop' : ''}" data-i="${i}">${v == null ? '' : SWEETS[v]}</button>`).join('');
    $('#m3s').textContent = score; $('#m3m').textContent = moves;
  }
  async function resolve(){
    let chain = 0, m;
    while ((m = matches()).size) {
      chain++; score += m.size * 10 * chain; draw(m); sfx('right'); if (chain > 1) floatTxt('Каскад x' + chain + '! ✨');
      await wait(260);
      m.forEach(i => grid[i] = null);
      const fresh = new Set();
      for (let c = 0; c < N; c++) {
        const col = []; for (let r = N - 1; r >= 0; r--) if (at(r, c) != null) col.push(at(r, c));
        for (let r = N - 1, k = 0; r >= 0; r--, k++) { if (k < col.length) grid[r * N + c] = col[k]; else { grid[r * N + c] = rint(SWEETS.length); fresh.add(r * N + c); } }
      }
      draw(null, fresh); await wait(240);
    }
  }
  function floatTxt(t){ const f = $('#m3f'); if (!f) return; f.textContent = t; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  async function tap(i){
    if (busy || moves <= 0) return;
    if (sel == null) { sel = i; sfx('tap'); draw(); return; }
    const a = sel, r1 = Math.floor(a / N), c1 = a % N, r2 = Math.floor(i / N), c2 = i % N;
    if (a === i) { sel = null; draw(); return; }
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) { sel = i; sfx('tap'); draw(); return; }
    busy = true; sel = null;
    [grid[a], grid[i]] = [grid[i], grid[a]]; draw();
    await wait(140);
    if (!matches().size) { [grid[a], grid[i]] = [grid[i], grid[a]]; await wait(120); draw(); busy = false; return; }
    moves--; await resolve(); busy = false;
    if (moves <= 0) { await wait(400); finish('match', 'Сладкий садик', score, 'очков'); }
  }
  fill();
  shell('🍓 Сладкий садик', `<div class="m3wrap"><div class="m3info"><span>Очки <b id="m3s">0</b></span><span>Ходы <b id="m3m">${MOVES}</b></span></div>
    <div class="m3" id="m3" style="--n:${N}"></div><div class="m3f" id="m3f"></div>
    <p class="funhint">Нажми на сладость, потом на соседнюю, чтобы поменять их местами. Собери 3 одинаковых в ряд 💗</p></div>`);
  draw();
  $('#m3').addEventListener('click', e => { const b = e.target.closest('.m3c'); b && tap(+b.dataset.i); });
}
const wait = ms => new Promise(r => setTimeout(r, ms));

/* =========================================================
   2. ПОЙМАЙ СЕРДЕЧКИ
   ========================================================= */
function hearts(){
  const TOTAL = 45;
  shell('💗 Поймай сердечки', `<div class="catchf" id="cf"><div class="cbask" id="cb">${MASCOT('happy')}<span class="cbowl">🧺</span></div><div class="cinfo"><span>Поймано <b id="cs">0</b></span><span>Осталось <b id="cl">${TOTAL}</b></span></div></div>
    <p class="funhint">Води пальцем или мышкой, и Диля будет ловить. Промахи не страшны, просто лови сколько получится ✨</p>`);
  const f = $('#cf'), bask = $('#cb');
  let W = f.clientWidth, H = f.clientHeight, bx = W / 2, items = [], spawned = 0, caught = 0, raf = 0, lastT = performance.now(), nextAt = 0, done = false;
  const KINDS = [['💗', 1], ['💖', 1], ['🌸', 1], ['⭐', 2], ['🍓', 1], ['🎀', 1]];
  function move(x){ const r = f.getBoundingClientRect(); bx = Math.max(30, Math.min(W - 30, x - r.left)); }
  const pm = e => move(e.touches ? e.touches[0].clientX : e.clientX);
  f.addEventListener('pointermove', pm); f.addEventListener('touchmove', pm, { passive: true }); f.addEventListener('pointerdown', pm);
  const onKey = e => { if (e.key === 'ArrowLeft') bx = Math.max(30, bx - 40); if (e.key === 'ArrowRight') bx = Math.min(W - 30, bx + 40); };
  document.addEventListener('keydown', onKey);
  const onRs = () => { W = f.clientWidth; H = f.clientHeight; };
  window.addEventListener('resize', onRs);
  function loop(t){
    const dt = Math.min(50, t - lastT) / 1000; lastT = t;
    if (spawned < TOTAL && t > nextAt) {
      const k = KINDS[rint(KINDS.length)], el = document.createElement('i'); el.className = 'citem'; el.textContent = k[0];
      f.appendChild(el); items.push({ el, x: 20 + Math.random() * (W - 40), y: -30, v: 110 + Math.random() * 70 + spawned * 2, sw: Math.random() * 6, pts: k[1] });
      spawned++; nextAt = t + 650 + Math.random() * 500; $('#cl').textContent = TOTAL - spawned;
    }
    bask.style.transform = `translateX(${bx - 40}px)`;
    items = items.filter(it => {
      it.y += it.v * dt; const x = it.x + Math.sin((it.y + it.sw * 40) / 40) * 10;
      it.el.style.transform = `translate(${x - 14}px,${it.y}px)`;
      if (it.y > H - 95 && it.y < H - 40 && Math.abs(x - bx) < 44) {
        caught += it.pts; $('#cs').textContent = caught; sfx('tap', 1 + (caught % 6) * .1);
        it.el.classList.add('got'); setTimeout(() => it.el.remove(), 300); return false;
      }
      if (it.y > H + 10) { it.el.remove(); return false; }
      return true;
    });
    if (spawned >= TOTAL && !items.length && !done) { done = true; setTimeout(() => finish('hearts', 'Поймай сердечки', caught, '💗'), 300); return; }
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  cleanup = () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onRs); };
}

/* =========================================================
   3. ПАЗЛ С ДИЛЕЙ
   ========================================================= */
const PICS = ['happy', 'love', 'star', 'wave', 'read', 'wow', 'sleepbook', 'think'];
function puzzle(n){
  if (!n) {
    shell('🧩 Пазл с Дилей', `<div class="pzpick"><p class="funhint" style="margin-top:0">Выбери размер. Нажимай на два кусочка, чтобы поменять их местами, и собери картинку 💗</p>
      <div class="pzbtns"><button class="dbtn" data-n="3">3 × 3 · легко</button><button class="dbtn" data-n="4">4 × 4 · посложнее</button></div></div>`);
    app.querySelectorAll('[data-n]').forEach(b => b.addEventListener('click', () => puzzle(+b.dataset.n)));
    return;
  }
  const pic = 'mascot/' + PICS[rint(PICS.length)] + '.svg', K = n * n;
  let order; do { order = shuffle([...Array(K).keys()]); } while (order.every((v, i) => v === i));
  let sel = null, moves = 0;
  shell('🧩 Пазл с Дилей', `<div class="pzwrap"><div class="pzinfo"><span>Ходы <b id="pm">0</b></span><button class="pzpeek" id="pp">👀 Подсмотреть</button></div>
    <div class="pz" id="pz" style="--n:${n}"></div><img class="pzfull" id="pf" src="${pic}" alt="" hidden></div>`);
  function draw(win){
    $('#pz').innerHTML = order.map((v, i) => `<button class="pzc${sel === i ? ' sel' : ''}${v === i ? ' ok' : ''}" data-i="${i}" style="background-image:url(${pic});background-size:${n * 100}% ${n * 100}%;background-position:${(v % n) / (n - 1) * 100}% ${Math.floor(v / n) / (n - 1) * 100}%"></button>`).join('');
    $('#pz').classList.toggle('win', !!win); $('#pm').textContent = moves;
  }
  draw();
  $('#pz').addEventListener('click', e => {
    const b = e.target.closest('.pzc'); if (!b) return; const i = +b.dataset.i;
    if (sel == null) { sel = i; sfx('tap'); draw(); return; }
    if (sel === i) { sel = null; draw(); return; }
    [order[sel], order[i]] = [order[i], order[sel]]; sel = null; moves++;
    const ok = order[i] === i; sfx(ok ? 'right' : 'tap');
    if (order.every((v, k) => v === k)) { draw(true); setTimeout(() => finish('puzzle' + n, 'Пазл ' + n + ' × ' + n, Math.max(10, 200 - moves * (n === 3 ? 10 : 4)), 'очков', 'Собрано за ' + moves + ' ' + plural(moves, 'ход', 'хода', 'ходов')), 900); return; }
    draw();
  });
  const pf = $('#pf'), peek = on => { pf.hidden = !on; };
  const pp = $('#pp');
  pp.addEventListener('pointerdown', () => peek(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => pp.addEventListener(ev, () => peek(false)));
}

/* =========================================================
   4. КОМНАТА ДИЛИ (без лимита, сохраняется)
   ========================================================= */
const DECOR = ['🛋️', '🪴', '🖼️', '🧸', '📚', '🕯️', '🎀', '💐', '🪞', '🛏️', '💡', '🧁', '🍰', '☕', '🐱', '🐶', '🎹', '🧺', '🌙', '⭐', '🍓', '🌷', '📻', '🪟', '🎈', '🫖', '🪑', '🗝️'];
const WALLS = [['rose', 'Розовые полоски'], ['cream', 'Кремовые'], ['mint', 'Мятные'], ['sky', 'Голубые'], ['lilac', 'Сиреневые']];
function room(){
  const R = store.room = store.room || { wall: 'rose', items: [] };
  let selI = null;
  shell('🏡 Комната Дили', `<div class="room wall-${R.wall}" id="rm"><div class="rfloor"></div><div class="rdilya">${MASCOT('happy')}</div><div id="ritems"></div></div>
    <div class="rtools" id="rt" hidden><button data-a="small">➖</button><button data-a="big">➕</button><button data-a="front">⬆️ вперёд</button><button data-a="del">🗑️</button></div>
    <div class="rwalls">${WALLS.map(w => `<button class="rw wall-${w[0]}${R.wall === w[0] ? ' on' : ''}" data-w="${w[0]}" title="${w[1]}"></button>`).join('')}</div>
    <div class="rpal">${DECOR.map(d => `<button data-d="${d}">${d}</button>`).join('')}</div>
    <p class="funhint">Нажми на предмет внизу, чтобы поставить его в комнату. Перетаскивай пальцем. Всё сохраняется само 💗</p>`, '<span class="rcount" id="rc"></span>');
  const rm = $('#rm'), box = $('#ritems');
  function draw(){
    box.innerHTML = R.items.map((it, i) => `<span class="ritem${selI === i ? ' sel' : ''}" data-i="${i}" style="left:${it.x}%;top:${it.y}%;font-size:${it.s}px;z-index:${10 + i}">${it.d}</span>`).join('');
    $('#rt').hidden = selI == null; $('#rc').textContent = R.items.length + ' / 40';
  }
  const keep = () => persist();
  draw();
  app.querySelector('.rpal').addEventListener('click', e => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    if (R.items.length >= 40) { toast('🏡', 'Комната полная', 'Убери что-нибудь, чтобы поставить новое'); return; }
    R.items.push({ d: b.dataset.d, x: 35 + Math.random() * 30, y: 40 + Math.random() * 30, s: 44 }); selI = R.items.length - 1; sfx('tap'); keep(); draw();
  });
  app.querySelector('.rwalls').addEventListener('click', e => {
    const b = e.target.closest('[data-w]'); if (!b) return; R.wall = b.dataset.w; keep();
    rm.className = 'room wall-' + R.wall; app.querySelectorAll('.rw').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#rt').addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a || selI == null) return; const it = R.items[selI];
    if (a.dataset.a === 'small') it.s = Math.max(24, it.s - 8);
    if (a.dataset.a === 'big') it.s = Math.min(110, it.s + 8);
    if (a.dataset.a === 'front') { R.items.splice(selI, 1); R.items.push(it); selI = R.items.length - 1; }
    if (a.dataset.a === 'del') { R.items.splice(selI, 1); selI = null; }
    keep(); draw();
  });
  let drag = null;
  box.addEventListener('pointerdown', e => {
    const el = e.target.closest('.ritem'); if (!el) return;
    e.preventDefault(); selI = +el.dataset.i; draw();
    const nel = box.querySelector(`[data-i="${selI}"]`); nel.setPointerCapture && nel.setPointerCapture(e.pointerId);
    drag = { i: selI, el: nel };
  });
  rm.addEventListener('pointermove', e => {
    if (!drag) return; const r = rm.getBoundingClientRect(), it = R.items[drag.i];
    it.x = Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)); it.y = Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100));
    drag.el.style.left = it.x + '%'; drag.el.style.top = it.y + '%';
  });
  const end = () => { if (drag) { drag = null; keep(); } };
  rm.addEventListener('pointerup', end); rm.addEventListener('pointercancel', end);
  rm.addEventListener('click', e => { if (!e.target.closest('.ritem') && selI != null) { selI = null; draw(); } });
}

/* ---------- запуск с проверкой доступа ---------- */
function gate(k, fn){
  stop();
  if (k !== 'room') {
    if (!unlocked()) { location.hash = '#/games'; toast('🔒', 'Сначала урок', 'Пройди хотя бы один урок сегодня, и игры откроются'); return; }
    if (!energyLeft()) { location.hash = '#/games'; toast('🌙', 'На сегодня всё', 'Партии закончились. Завтра будут новые 💗'); return; }
    spend();
  } else if (!unlocked()) { location.hash = '#/games'; toast('🔒', 'Сначала урок', 'Пройди хотя бы один урок сегодня, и комната откроется'); return; }
  window.scrollTo(0, 0); fn();
}

window.FUN = {
  ENERGY, unlocked, energyLeft, stop,
  list: {
    match: { name: 'Сладкий садик', e: '🍓', d: 'Три в ряд со сладостями и цветами. Без таймера, 25 спокойных ходов', run: () => gate('match', match3) },
    hearts: { name: 'Поймай сердечки', e: '💗', d: 'Диля ловит сердечки и звёздочки. Промахи не страшны', run: () => gate('hearts', hearts) },
    puzzle: { name: 'Пазл с Дилей', e: '🧩', d: 'Собери картинку с Дилей: 3 × 3 или 4 × 4', run: () => gate('puzzle', () => puzzle(0)) },
    room: { name: 'Комната Дили', e: '🏡', d: 'Обустрой уютную комнату: мебель, цветы, котики. Без лимита', run: () => gate('room', room), free: true }
  }
};
})();
