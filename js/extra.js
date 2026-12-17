/* =========================================================
   dilya.litra: пробный ЕНТ, карта, игры, профиль, значки
   ========================================================= */
'use strict';

/* =========================================================
   ПРОБНЫЙ ЕНТ (экран как на настоящем компьютерном ЕНТ)
   1-25 один ответ, 26-30 по тексту, 31-35 соответствие (2 балла),
   36-40 от 1 до 3 ответов (2 балла). Максимум 50.
   Два вида: «по курсу» (вопросы из уроков) и «варианты» 5-7 класс.
   ========================================================= */
const MOCK_MIN = 80, VAR_MIN = 60;
let M = null, VDATA = null;
function forecast(){
  const ms = (store.mocks || []).slice(-3); if (!ms.length) return 0;
  const w = ms.map((_, i) => i + 1), sw = w.reduce((a, b) => a + b, 0);
  return Math.round(ms.reduce((s, m, i) => s + m.score * w[i], 0) / sw);
}
function mockSection(i){ return i < 25 ? 0 : i < 30 ? 1 : i < 35 ? 2 : 3; }
function mockPts(q){ return q.type === 'one' ? 1 : 2; }
function mockScore(q, a){
  if (a == null) return 0;
  if (q.type === 'one') return a[0] === q.right[0] ? 1 : 0;
  if (q.type === 'many') return qScore(q, a);
  const err = q.pairs.reduce((s, p, i) => s + (a[i] === p[1] ? 0 : 1), 0);
  return err === 0 ? 2 : err === 1 ? 1 : 0;
}
function loadVariants(){
  if (VDATA) return Promise.resolve(VDATA);
  return fetch('data/probniki.json?v=1').then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => (VDATA = d));
}
/* вопрос варианта → формат сайта */
function varItem(V, q){
  const type = q.t === 'K' ? 'many' : q.t === 'M' ? 'match' : 'one';
  const it = { type, text: q.q };
  if (type === 'match') { it.pairs = q.l.map((x, k) => [x, q.o[q.a[k]]]); it.mopts = q.o; }
  else { it.opts = q.o; it.right = q.a; }
  if (q.t === 'C') it.passage = V.p;
  return { L: null, qi: 0, q: it, w: q.w, th: !/«/.test(q.w) };
}
function courseWork(L){
  if (!L) return '';
  const a = L.author || '', t = L.title || '';
  if (!a || /^(Теория литературы|Библия|Былины|Мифология)$/.test(a)) return t;
  const sur = a.split(/[\s.]+/).filter(Boolean).pop();
  if (sur && t.includes(sur)) return t;
  return a + ', ' + (t.includes('«') ? t : '«' + t + '»');
}
function vKeyOf(g, v){ return g + '-' + v; }
function renderMock(){
  document.body.classList.remove('duo-test', 'ent-on');
  if (store.mockRun && Date.now() < store.mockRun.end) return resumeMock();
  if (store.mockRun) return finishMock(true);
  const ms = store.mocks || [], fc = forecast();
  const cw = curWeek(), passed = READY_ORDER.filter(x => x.week <= cw).length;
  const vd = store.vdone || {};
  let selG = store.vLastG || '5';
  app.innerHTML = `
  <div class="wrap page">
    <section class="card pagehead">
      ${MASCOT('wave')}
      <div><p class="label">Тренировка перед экзаменом</p><h1 class="h1">Пробный ЕНТ</h1>
      <p class="lead">40 заданий, экран как на настоящем ЕНТ, максимум 50 баллов. У каждого вопроса написано, из какого он произведения.</p></div>
    </section>
    <div class="revgrid">
      <div class="card">
        <p class="label">Пробники по вариантам</p>
        <p class="muted" style="margin:4px 0 12px">Готовые варианты по школьным книгам · таймер ${VAR_MIN} минут</p>
        <div class="stream vgr" role="group">${['5', '6', '7'].map(g => `<button type="button" data-g="${g}" aria-pressed="${g === selG}">${g} класс</button>`).join('')}</div>
        <div class="vvars" id="vvars"></div>
      </div>
      <div class="card">
        <p class="label">Пробник по курсу</p>
        <p class="muted" style="margin:4px 0 12px">Каждый раз новый вариант из вопросов уроков · таймер ${MOCK_MIN} минут · ошибки попадут в «Работу над ошибками»</p>
        <div class="stream mscope" role="group">
          <button type="button" data-s="mine" aria-pressed="true">Что уже прошли (${passed})</button>
          <button type="button" data-s="all" aria-pressed="false">Весь курс</button>
        </div>
        <div style="margin-top:16px"><button class="dbtn" id="mgo">Начать пробник</button></div>
      </div>
      <div class="card">
        <p class="label">Структура</p>
        <ul class="ent">
          <li><b>1-25</b>один правильный ответ · 1 балл</li>
          <li><b>26-30</b>вопросы по тексту-контексту · 1 балл</li>
          <li><b>31-35</b>на соответствие · 2 балла</li>
          <li><b>36-40</b>от 1 до 3 правильных ответов · 2 балла</li>
        </ul>
      </div>
      <div class="card">
        <p class="label">Прогноз балла</p>
        <p class="big">${fc || '?'} <small>из 50</small></p>
        <p class="muted">${fc ? 'Средний по последним пробникам, свежие весят больше' : 'Пройди первый пробник, и Диля посчитает прогноз'}</p>
        ${ms.length ? `<div class="mhist">${ms.slice(-10).map(m => `<div title="${esc(m.d)}: ${m.score}"><i style="height:${Math.max(6, m.score * 2)}%"></i><span>${m.score}</span></div>`).join('')}</div>` : ''}
      </div>
    </div>
  </div>`;
  const drawVars = () => {
    document.getElementById('vvars').innerHTML = [1, 2, 3, 4, 5, 6].map(v => { const r = vd[vKeyOf(selG, v)]; return `<button type="button" data-v="${v}"${r != null ? ' class="vdone"' : ''}><b>Вариант ${v}</b><small>${r != null ? 'лучший: ' + r + ' из 50' : 'не решён'}</small></button>`; }).join('');
    app.querySelectorAll('#vvars button').forEach(b => b.addEventListener('click', () => startVariant(selG, +b.dataset.v)));
  };
  app.querySelectorAll('.vgr button').forEach(b => b.addEventListener('click', () => { selG = b.dataset.g; store.vLastG = selG; persist(); app.querySelectorAll('.vgr button').forEach(x => x.setAttribute('aria-pressed', x === b)); drawVars(); }));
  drawVars();
  let scope = 'mine';
  app.querySelectorAll('.mscope button').forEach(b => b.addEventListener('click', () => { scope = b.dataset.s; app.querySelectorAll('.mscope button').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  document.getElementById('mgo').addEventListener('click', () => buildMock(scope));
}
function startVariant(g, v){
  loader('Открываю вариант ' + v + '…');
  loadVariants().then(() => {
    store.mockRun = { start: Date.now(), end: Date.now() + VAR_MIN * 60e3, src: { g, v }, ans: {}, cur: 0, scope: 'v' + vKeyOf(g, v) };
    persist(); resumeMock();
  }).catch(loadFail);
}
function buildMock(scope){
  const cw = curWeek();
  let ids = (scope === 'all' ? READY_ORDER : READY_ORDER.filter(x => x.week <= cw)).map(x => x.id);
  if (ids.length < 5) ids = READY_ORDER.map(x => x.id);
  loader('Собираю вариант из ' + ids.length + ' ' + plural(ids.length, 'урока', 'уроков', 'уроков') + '…');
  loadMany(ids, (n, t) => { const b = document.getElementById('lbar'); if (b) b.style.width = Math.round(n / t * 100) + '%'; }).then(Ls => {
    const one = [], ctx = [], match = [], many = [];
    Ls.forEach(L => {
      const groups = {};
      L.questions.forEach((q, qi) => {
        const r = { id: L.id, qi };
        if (q.ctx) (groups[q.ctx] = groups[q.ctx] || []).push(r);
        else if (q.type === 'one') one.push(r); else if (q.type === 'match') match.push(r); else if (q.type === 'many') many.push(r);
      });
      Object.values(groups).forEach(g => ctx.push(g));
    });
    const spread = (arr, n) => { const used = {}, out = []; mix(arr).forEach(r => { if (out.length < n && !used[r.id]) { used[r.id] = 1; out.push(r); } }); mix(arr).forEach(r => { if (out.length < n && !out.includes(r)) out.push(r); }); return out; };
    let cq = []; mix(ctx).forEach(g => { if (cq.length < 5) cq = cq.concat(g.slice(0, 5 - cq.length)); });
    const qs = spread(one, 25).concat(cq, spread(match, 5), spread(many, 5));
    store.mockRun = { start: Date.now(), end: Date.now() + MOCK_MIN * 60e3, qs, ans: {}, cur: 0, scope };
    persist(); resumeMock();
  }).catch(loadFail);
}
/* собрать вопросы текущего прогона; null, если что-то ещё не загружено */
function runItems(run){
  if (run.src) {
    if (!VDATA) return null;
    const V = (VDATA[run.src.g] || []).find(x => x.v === run.src.v);
    return V ? V.qs.map(q => varItem(V, q)) : [];
  }
  const ids = [...new Set(run.qs.map(r => r.id))];
  if (!ids.every(id => LCACHE[id])) return null;
  return run.qs.map(r => { const L = LCACHE[r.id]; return { L, qi: r.qi, q: L.questions[r.qi], w: courseWork(L), th: L.author === 'Теория литературы' }; });
}
function loadRun(run){ return run.src ? loadVariants() : loadMany([...new Set(run.qs.map(r => r.id))]); }
function resumeMock(){
  const run = store.mockRun;
  const go = () => { if (!/^#\/?mock/.test(location.hash)) return; const items = runItems(run); if (!items || !items.length) return loadFail(); M = { run, items }; document.body.classList.add('duo-test'); drawMock(); tickMock(); };
  if (runItems(run)) return go();
  loader('Возвращаю твой пробник…'); loadRun(run).then(go).catch(loadFail);
}
function fmtTime(ms){ ms = Math.max(0, ms); const s = Math.floor(ms / 1e3); return [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':'); }
function tickMock(){
  clearInterval(tickMock.t);
  tickMock.t = setInterval(() => {
    const el = document.getElementById('mtime');
    if (!el || !store.mockRun) { clearInterval(tickMock.t); return; }
    const left = store.mockRun.end - Date.now();
    el.textContent = fmtTime(left); el.classList.toggle('low', left < 5 * 60e3);
    if (left <= 0) { clearInterval(tickMock.t); finishMock(true); }
  }, 1000);
}
function answered(i){ const a = M.run.ans[i], q = M.items[i].q; return a != null && (q.type === 'match' ? a.filter(Boolean).length === q.pairs.length : a.length > 0); }
function workLine(w, th){ if (!w) return ''; const isWork = !th; return `<div class="e-work"><span>${isWork ? 'Произведение' : 'Тема'}:</span> ${esc(w)}</div>`; }
function passageHtml(p){
  return `<div class="e-pass"><h3>${esc(p.title)}</h3>${p.text.map(l => l.trim() ? `<p>${esc(l)}</p>` : '<div class="gap"></div>').join('')}</div>`;
}
const E_ICONS = {
  user: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="7" r="4.5"/><path d="M3 22c0-5 4-8 9-8s9 3 9 8z"/></svg>',
  sec: '<svg viewBox="0 0 24 24" fill="#fff"><rect x="4" y="3" width="16" height="18" rx="2"/><rect x="7" y="8" width="10" height="1.6" fill="#8ec5ef"/><rect x="7" y="12" width="10" height="1.6" fill="#8ec5ef"/></svg>',
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg>'
};
function drawMock(){
  const run = M.run, i = run.cur, it = M.items[i], q = it.q, a = run.ans[i];
  const LT = q.type === 'many' ? 'ABCDEF' : 'ABCDEF';
  let body = '';
  if (q.type === 'one' || q.type === 'many') {
    body = (q.type === 'many' ? '<div class="e-note">Выберите от 1 до 3 правильных ответов</div>' : '') +
      q.opts.map((o, oi) => `<button class="e-opt${a && a.includes(oi) ? ' on' : ''}" data-o="${oi}"><span class="e-box"></span><span class="e-lt">${LT[oi]})</span><span>${esc(o)}</span></button>`).join('');
  } else {
    const list = q.mopts || (run.sh = run.sh || {}, run.sh[i] = run.sh[i] || mix(q.pairs.map(p => p[1])));
    body = `<table class="e-match"><tbody>${q.pairs.map((p, pi) => `<tr><td><b>${'АБВГД'[pi]})</b> ${esc(p[0])}</td><td><select data-p="${pi}" class="${a && a[pi] ? 'set' : ''}"><option value="">Выберите ответ</option>${list.map((v, vi) => `<option value="${esc(v)}" ${a && a[pi] === v ? 'selected' : ''}>${vi + 1}) ${esc(v)}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table>
      <div class="e-mlist">${list.map((v, vi) => `<p><b>${vi + 1})</b> ${esc(v)}</p>`).join('')}</div>`;
  }
  const ctx = q.passage ? passageHtml(q.passage) : q.ctx ? `<div class="e-pass"><p>${esc(q.ctx)}</p></div>` : '';
  const who = (store.name || (store.stream ? store.stream + ' поток' : 'Пробный ЕНТ'));
  const title = run.src ? run.src.g + ' класс · Вариант ' + run.src.v : 'Пробник по курсу';
  app.innerHTML = `
  <div class="ent">
    <div class="e-top"><a class="e-back" href="#/">← На главную</a><span>${esc(title)} · dilya.litra</span></div>
    <div class="e-bar">
      <span class="e-burger" aria-hidden="true"></span>
      <span class="e-name">${esc(who)}</span>
      <span class="e-timer" id="mtime">${fmtTime(run.end - Date.now())}</span>
      <button class="e-fin" id="mfin">Завершить тест</button>
    </div>
    <div class="e-layout">
      <nav class="e-side">
        <button type="button" title="${esc(who)}">${E_ICONS.user}<span>Ученик</span></button>
        <button type="button" id="msec">${E_ICONS.sec}<span>Разделы</span></button>
        <button type="button" id="mmap">${E_ICONS.map}<span>Карта ответов</span></button>
      </nav>
      <div class="e-main">
        <div class="e-nums" id="mnums">${M.items.map((_, k) => `<button class="${k === i ? 'cur ' : ''}${answered(k) ? 'done' : ''}" data-go="${k}">${k + 1}</button>`).join('')}</div>
        <div class="e-head">
          <button class="e-nav" id="mprev" ${i ? '' : 'disabled'}>‹ Назад</button>
          <span class="e-sec">Раздел: Русская литература</span>
          <span class="e-qn">Вопрос № ${i + 1}</span>
          <button class="e-nav" id="mnext">${i < 39 ? 'Далее ›' : 'Завершить'}</button>
        </div>
        <div class="e-stage"><div class="e-q">
          ${workLine(it.w, it.th)}
          ${ctx}
          <div class="e-qt">${esc(q.text)}</div>
          ${body}
        </div></div>
      </div>
    </div>
  </div>`;
  const cur = document.querySelector('#mnums .cur'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
  const setA = v => { run.ans[i] = v; persist(); };
  app.querySelectorAll('.e-opt').forEach(b => b.addEventListener('click', () => {
    const oi = +b.dataset.o;
    if (q.type === 'one') setA([oi]);
    else { const c = (run.ans[i] || []).slice(); const k = c.indexOf(oi); if (k >= 0) c.splice(k, 1); else if (c.length < 3) c.push(oi); else return toast('☝️', 'Не больше трёх ответов', 'Сними одну галочку, чтобы выбрать другой'); setA(c); }
    sfx('tap'); drawMock();
  }));
  app.querySelectorAll('.e-match select').forEach(s => s.addEventListener('change', () => { const c = (run.ans[i] || q.pairs.map(() => '')).slice(); c[+s.dataset.p] = s.value; setA(c); drawMock(); }));
  const goTo = k => { run.cur = k; persist(); drawMock(); window.scrollTo(0, 0); };
  app.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => goTo(+b.dataset.go)));
  document.getElementById('mprev').addEventListener('click', () => goTo(i - 1));
  document.getElementById('mnext').addEventListener('click', () => { if (i < 39) goTo(i + 1); else confirmFinish(); });
  document.getElementById('mfin').addEventListener('click', confirmFinish);
  document.getElementById('mmap').addEventListener('click', answerMap);
  document.getElementById('msec').addEventListener('click', answerMap);
}
function answerMap(){
  const names = ['Один ответ', 'По тексту', 'Соответствие', 'Несколько ответов'];
  const d = document.createElement('div'); d.className = 'e-modal';
  d.innerHTML = `<div class="e-dlg"><h2>Карта ответов</h2>${[0, 1, 2, 3].map(s => `<p class="e-mh">${names[s]}</p><div class="e-map">${M.items.map((_, k) => k).filter(k => mockSection(k) === s).map(k => `<button class="${answered(k) ? 'done' : ''}" data-k="${k}">${k + 1}</button>`).join('')}</div>`).join('')}<button class="e-fin wide" data-x>Закрыть</button></div>`;
  d.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { M.run.cur = +b.dataset.k; persist(); d.remove(); drawMock(); return; } if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
  document.body.appendChild(d);
}
function confirmFinish(){
  const left = 40 - M.items.filter((_, k) => answered(k)).length;
  if (confirm(left ? `Осталось без ответа: ${left}. Точно завершить?` : 'Завершить тест и посмотреть результат?')) finishMock(false);
}
function finishMock(timeout){
  const run = store.mockRun; if (!run) return renderMock();
  const items = runItems(run);
  if (!items) { loader('Считаю баллы…'); loadRun(run).then(() => finishMock(timeout)).catch(loadFail); return; }
  clearInterval(tickMock.t);
  const sec = [0, 0, 0, 0], secMax = [25, 5, 10, 10]; let score = 0;
  const wrong = [];
  items.forEach((it, i) => {
    const s = mockScore(it.q, run.ans[i]); score += s; sec[mockSection(i)] += s;
    if (s < mockPts(it.q)) { wrong.push({ it, i, a: run.ans[i] }); if (it.L) addMistake(it.L.id, it.qi); }
  });
  const mins = Math.round((Math.min(Date.now(), run.end) - run.start) / 60e3);
  store.mocks = (store.mocks || []).concat({ d: today(), score, min: mins, scope: run.scope }).slice(-30);
  if (run.src) { store.vdone = store.vdone || {}; const k = vKeyOf(run.src.g, run.src.v); store.vdone[k] = Math.max(store.vdone[k] || 0, score); }
  delete store.mockRun; addBonus(score); save(); sfx('done');
  document.body.classList.add('duo-test'); document.body.classList.remove('ent-on');
  const names = ['Один ответ (1-25)', 'По тексту (26-30)', 'Соответствие (31-35)', 'Несколько ответов (36-40)'];
  const optTxt = (q, k) => q.opts[k];
  const ansTxt = (q, a) => a == null ? 'нет ответа' : q.type === 'match' ? q.pairs.map((p, k) => p[0] + ' → ' + (a[k] || '?')).join('; ') : a.map(k => optTxt(q, k)).join('; ');
  const rightTxt = q => q.type === 'match' ? q.pairs.map(p => p[0] + ' → ' + p[1]).join('; ') : q.right.map(k => optTxt(q, k)).join('; ');
  app.innerHTML = `
  <div class="dtest dend mockend">${score >= 35 ? confetti() : ''}
    <div class="endbox wide">${MASCOT(score >= 25 ? 'happy' : 'wave')}
      <h2>${timeout ? 'Время вышло!' : score >= 40 ? 'Блестяще!' : score >= 30 ? 'Отличный результат!' : 'Пробник завершён'}</h2>
      ${run.src ? `<p class="muted">${run.src.g} класс · Вариант ${run.src.v}</p>` : ''}
      <p class="mscore"><b>${score}</b> из 50</p>
      <p class="muted">${mins} мин · прогноз на ЕНТ: <b>${forecast()} из 50</b></p>
      <div class="msecs">${sec.map((v, k) => `<div><span>${names[k]}</span><b>${v} / ${secMax[k]}</b><i><u style="width:${Math.round(v / secMax[k] * 100)}%"></u></i></div>`).join('')}</div>
      ${wrong.length ? `<details class="mwrong"><summary>Разбор ошибок (${wrong.length})</summary>${wrong.map(w => `<div class="mw"><p class="mwq"><b>${w.i + 1}.</b> ${esc(w.it.q.text)} <small>${esc(w.it.w || '')}</small></p><p class="no">Твой ответ: ${esc(ansTxt(w.it.q, w.a))}</p><p class="ok">Правильно: ${esc(rightTxt(w.it.q))}</p></div>`).join('')}</details>
      ${run.src ? '' : '<p class="endnote">🩹 Все ошибки уже в «Работе над ошибками»</p>'}` : ''}
      <div class="endbtns"><a class="dbtn" href="#/">На тропинку</a><a class="dbtn ghost" href="#/mock">Ещё пробник</a></div>
    </div>
  </div>`;
}

/* =========================================================
   КАРТА ПО СПЕЦИФИКАЦИИ ЕНТ
   ========================================================= */
const SPEC = [
  { n: 'Теория литературы', e: '📐', f: L => L.author === 'Теория литературы' },
  { n: 'Народное творчество и мифы', e: '🏺', f: L => /Былины|Мифология|Библия/.test(L.author) },
  { n: 'Литература XVIII века', e: '🎩', f: L => /Фонвизин/.test(L.author) },
  { n: 'Литература XIX века', e: '🪶', f: L => (L.ow || L.week) <= 15 },
  { n: 'Литература XX века', e: '🌾', f: L => (L.ow || L.week) > 15 && (L.ow || L.week) <= 25 },
  { n: 'Литература о войне', e: '🎖️', f: L => /Быков|Кондратьев|Б\. Л\. Васильев|Твардовский|Самойлов|Окуджава|Заболоцкий|Евтушенко/.test(L.author) },
  { n: 'Литература Казахстана', e: '🏔️', f: L => /Шаханов|Сулейменов|Жунусов|П\. Н\. Васильев/.test(L.author) },
  { n: 'Зарубежная литература', e: '🌍', f: L => /Айтматов|Андерсен|Уайльд|Гофман|Блейк|Толкин|Брэдбери|Шекспир|Сент-Экзюпери|Ремарк/.test(L.author) }
];
function specGroups(){
  const used = {};
  const gs = SPEC.map(g => ({ g, list: [] }));
  // сначала точные группы (не «по неделе»), потом XIX и XX
  [0, 1, 2, 5, 6, 7, 3, 4].forEach(gi => { READY_ORDER.forEach(x => { const L = byId(x.id); if (!used[L.id] && SPEC[gi].f(L)) { used[L.id] = 1; gs[gi].list.push(L); } }); });
  return gs;
}
function specPct(){ const n = READY_ORDER.length; return n ? Math.round(READY_ORDER.filter(x => lessonDone(x.id)).length / n * 100) : 0; }
function renderMap(){
  document.body.classList.remove('duo-test', 'ent-on');
  const gs = specGroups(), cw = curWeek();
  app.innerHTML = `
  <div class="wrap page">
    <section class="card pagehead">
      ${MASCOT('happy')}
      <div><p class="label">Спецификация ЕНТ · русская литература</p><h1 class="h1">Карта ЕНТ</h1>
      <p class="lead">Весь список произведений к экзамену. Зелёное ты уже знаешь, розовое начато, светлое ждёт впереди. Всего пройдено <b>${specPct()}%</b>.</p>
      <div class="legend"><span class="ch done">✓ пройдено</span><span class="ch part">✎ начато</span><span class="ch">○ впереди</span></div></div>
    </section>
    <div class="specs">
    ${gs.map(({ g, list }) => {
      const d = list.filter(L => pathDone(L.id, tgDone())).length, pct = list.length ? Math.round(d / list.length * 100) : 0;
      return `<section class="card spec">
        <div class="spech"><span class="se">${g.e}</span><div><h3>${esc(g.n)}</h3><p>${d} из ${list.length}</p></div><b>${pct}%</b></div>
        <div class="pbar"><i style="width:${pct}%"></i></div>
        <div class="chips2">${list.map(L => { const st = pathDone(L.id, tgDone()) ? 'done' : lessonStarted(L.id) ? 'part' : ''; return `<a class="ch ${st}${L.week === cw ? ' now' : ''}" href="#/lesson/${L.id}" title="${esc(L.author)}">${st === 'done' ? '✓ ' : st === 'part' ? '✎ ' : ''}${esc(shortTitle(L))}</a>`; }).join('')}</div>
      </section>`;
    }).join('')}
    </div>
    ${scheduleHtml()}
    ${pointsHtml()}
  </div>`;
}
function shortTitle(L){ const sur = L.author && !/Теория|Былины|Мифология|Библия/.test(L.author) ? L.author.split(' ').pop() + ' ' : ''; return sur + L.title; }
function scheduleHtml(){
  const cw = curWeek();
  return `
  <div class="sec-title" id="schedule"><h2>Расписание курса</h2><span class="script">${WEEKS.length} ${plural(WEEKS.length, 'неделя', 'недели', 'недель')}</span></div>
  <div class="map">
  ${ERAS.map((e, ei) => {
    /* неделя попадает в главу по своему первому уроку: в сжатом плане номера недель сдвинуты */
    const ws = WEEKS.filter(w => w[0] && w[0].ow >= e.from && w[0].ow <= e.to), items = ws.flat().filter(x => x.id && byId(x.id)), dn = items.filter(x => pathDone(x.id, tgDone())).length;
    if (!ws.length) return '';
    const wa = ws[0][0].week, wb = ws[ws.length - 1][0].week;
    return `<section class="chapter" style="--c:${e.c}">
      <div class="chap-h"><div class="num">глава ${ei + 1}</div><h3>${esc(e.name)}</h3><p>${esc(e.note)}<br>${wa === wb ? 'неделя ' + wa : 'недели ' + wa + '-' + wb}</p><div class="pbar"><i style="width:${items.length ? Math.round(dn / items.length * 100) : 0}%"></i></div></div>
      <div class="weeks">
      ${ws.map((w, k) => {
        const n = w[0].week, cls = n === cw ? ' cur' : n < cw ? ' past' : '', nt = new Set(w.map(x => x.day)).size;
        return `<details class="week card${cls}"${n === cw ? ' open' : ''}>
          <summary><span class="wnum">${n}</span><span class="wt">Неделя ${n}${weekStart(n) ? ' · ' + weekStart(n) : ''}${n === cw ? ' <em>сейчас</em>' : ''}<small>${esc(weekNames(w))}</small></span><span class="wc">${nt} ${plural(nt, 'тема', 'темы', 'тем')}</span></summary>
          <ol>${w.map(x => {
            const L = x.id && byId(x.id), ok = L && pathDone(L.id, tgDone());
            const label = `<span class="ln">${DAYN[x.day] || ''}</span><span class="lt">${x.author ? '<b>' + esc(x.author) + '</b> ' : ''}${esc(x.title)}</span>`;
            return L ? `<li><a href="#/lesson/${L.id}">${label}<span class="ls ${ok ? 'ok' : 'go'}">${ok ? '✓ пройден' : 'открыть →'}</span></a></li>` : `<li><div>${label}<span class="ls">скоро</span></div></li>`;
          }).join('')}</ol>
        </details>${weekBeforeOff(n) ? '<p class="muted" style="margin:4px 0 8px;text-align:center">🎄 Каникулы с 28 декабря по 3 января, новых тем нет</p>' : ''}`;
      }).join('')}
      </div>
    </section>`;
  }).join('')}
  </div>`;
}
function pointsHtml(){
  return `
  <div class="two" id="points">
    <div class="card dark">
      <p class="label">Тренажёр</p>
      <h2 class="h1" style="font-size:40px;color:var(--cream)">Тест точь-в-точь как на ЕНТ</h2>
      <ul class="ent">
        <li><b>1-25</b>один правильный ответ</li>
        <li><b>26-30</b>вопросы по тексту-контексту</li>
        <li><b>31-35</b>на соответствие</li>
        <li><b>36-40</b>от 1 до 3 правильных ответов</li>
      </ul>
    </div>
    <div class="card">
      <p class="label">Как начисляются баллы</p>
      <h2 class="h1" style="font-size:40px;margin-bottom:18px">Правила рейтинга</h2>
      <div class="rule"><span>Рабочая тетрадь</span><b>30 / 60</b></div>
      <div class="rule"><span>Практика</span><b>150</b></div>
      <div class="rule"><span>Зачёт</span><b>150</b></div>
      <p class="muted" style="margin-top:14px">Пропускаешь практику или зачёт? Предупреди минимум за 4 часа, тогда просто 0. Без предупреждения <b style="color:var(--bad)">-50</b>.</p>
    </div>
  </div>`;
}

/* =========================================================
   МИНИ-ИГРЫ
   ========================================================= */
const GAMES = window.FUN ? FUN.list : {};
const GAME_SEC = 60, GAME_XP_DAY = 60;
let HEROES = null, G = null;
function loadHeroes(){ return HEROES ? Promise.resolve(HEROES) : fetch('data/heroes.json').then(r => r.json()).then(h => (HEROES = h.filter(x => byId(x[0]) && !/лирическ|автор|рассказчик|повествовател|^герои?$/i.test(x[1])))); }
function renderGames(){
  document.body.classList.remove('duo-test', 'ent-on');
  const on = FUN.unlocked(), en = FUN.energyLeft();
  app.innerHTML = `
  <div class="wrap page">
    <section class="card pagehead">
      ${MASCOT(on ? 'happy' : 'sleep')}
      <div><p class="label">Минутка отдыха</p><h1 class="h1">Игры</h1>
      <p class="lead">${on ? 'Здесь никакой учёбы, просто отдыхай 💗 Сегодня осталось партий: <b>' + en + ' из ' + FUN.ENERGY + '</b>. Чай и раскраска без лимита' : 'Чай и раскраска открыты всегда 💗 Остальные игры откроются, когда пройдёшь хотя бы один урок сегодня'}</p>
      ${on ? `<div class="energy">${Array.from({ length: FUN.ENERGY }, (_, i) => `<i class="${i < en ? 'on' : ''}">💗</i>`).join('')}</div>` : '<a class="btn btn-dark" href="#/" style="margin-top:12px">К урокам 🌸</a>'}</div>
    </section>
    <div class="games">${Object.entries(GAMES).map(([k, g]) => { const ok = g.free || (on && en); return `<a class="card game${ok ? '' : ' locked'}${g.free ? ' free' : ''}" href="#/games/${k}"><span class="ge">${g.e}</span><h3>${esc(g.name)}</h3><p>${esc(g.d)}</p><em>${g.free ? '✨ всегда · ' + FUN.rec(k).replace(/^\S+ /, '') : !on ? '🔒 после урока' : !en ? '🌙 завтра' : FUN.rec(k)}</em></a>`; }).join('')}</div>
  </div>`;
}
function maskName(name, text){
  let t = text;
  name.split(/[\s,()«»-]+/).filter(w => w.length >= 4 && /^[А-ЯЁA-Z]/.test(w)).forEach(w => {
    const stem = w.slice(0, Math.max(4, w.length - 2)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp('(^|[^а-яёА-ЯЁ])' + stem + '[а-яё]*', 'gi'), '$1***');
  });
  return t.length > 300 ? t.slice(0, 300).replace(/\s\S*$/, '') + '…' : t;
}
function heroQ(){
  const h = pick(HEROES), same = HEROES.filter(x => x[0] === h[0] && x[1] !== h[1]).map(x => x[1]);
  const pool = mix(same).concat(mix(HEROES.map(x => x[1]))).filter((n, i, a) => n !== h[1] && a.indexOf(n) === i);
  return { kind: 'Кто это?', text: maskName(h[1], h[2]), sub: byId(h[0]).title, opts: mix([h[1]].concat(pool.slice(0, 3))), right: h[1] };
}
function whoseQ(){
  const h = pick(HEROES), L = byId(h[0]), t = w => '«' + w.title.replace(/[«»]/g, '') + '»';
  const others = mix(LESSONS.filter(x => x.id !== L.id && x.author !== 'Теория литературы')).map(t).filter((v, i, a) => v !== t(L) && a.indexOf(v) === i);
  return { kind: 'Из какого произведения?', text: h[1], sub: '', opts: mix([t(L)].concat(others.slice(0, 3))), right: t(L) };
}
function authorQ(){
  const pool = LESSONS.filter(L => !/Теория|Былины|Мифология|Библия/.test(L.author)), L = pick(pool);
  const others = mix([...new Set(pool.map(x => x.author))].filter(a => a !== L.author));
  return { kind: 'Кто автор?', text: L.title, sub: '', opts: mix([L.author].concat(others.slice(0, 3))), right: L.author };
}
function blitzQ(){
  const ids = G.blitzIds, L = LCACHE[pick(ids)], qs = L.questions.filter(q => q.type === 'one' && !q.ctx), q = pick(qs);
  return { kind: 'Молния', text: q.text, sub: L.title, opts: q.opts, right: q.opts[q.right[0]] };
}
function startGame(k){
  if (!GAMES[k]) { location.hash = '#/games'; return; }
  if (GAMES[k].run) { FUN.stop(); GAMES[k].run(); return; }
  const prep = k === 'hero' || k === 'whose' ? loadHeroes() : k === 'blitz' ? (() => {
    const done = READY_ORDER.filter(x => lessonStarted(x.id)).map(x => x.id);
    const ids = mix(done.length >= 3 ? done : READY_ORDER.filter(x => x.week <= curWeek()).map(x => x.id)).slice(0, 8);
    return loadMany(ids).then(Ls => { G.blitzIds = Ls.map(L => L.id); });
  })() : Promise.resolve();
  G = { k, score: 0, combo: 0, end: 0, q: null, lock: false, total: 0 };
  loader('Готовлю игру…');
  prep.then(() => { G.end = Date.now() + GAME_SEC * 1000; document.body.classList.add('duo-test'); nextGameQ(); G.t = setInterval(gameTick, 250); }).catch(loadFail);
}
function nextGameQ(){
  G.q = ({ hero: heroQ, whose: whoseQ, author: authorQ, blitz: blitzQ })[G.k](); G.lock = false;
  const g = GAMES[G.k];
  app.innerHTML = `
  <div class="dtest gamebox">
    <div class="dtop"><a class="dx" href="#/games" aria-label="Выйти">✕</a><div class="dprog gtime"><i id="gt" style="width:100%"></i></div><span class="gsc">${g.e} <b id="gs">${G.score}</b></span></div>
    <div class="dq">
      <p class="dkind">${esc(G.q.kind)}${G.combo >= 3 ? ` · <span class="combo">серия ${G.combo} 🔥</span>` : ''}</p>
      <h2 class="${G.k === 'hero' ? 'gdesc' : ''}">${esc(G.q.text)}</h2>
      ${G.q.sub && G.k !== 'hero' ? `<p class="muted">${esc(G.q.sub)}</p>` : ''}
      <div class="dopts">${G.q.opts.map((o, i) => `<button class="dopt" data-i="${i}"><span class="dk">${i + 1}</span>${esc(o)}</button>`).join('')}</div>
    </div>
  </div>`;
  gameTick();
  app.querySelectorAll('.dopt').forEach(b => b.addEventListener('click', () => gameAnswer(b)));
}
function gameAnswer(b){
  if (G.lock) return; G.lock = true; G.total++;
  const ok = G.q.opts[+b.dataset.i] === G.q.right;
  app.querySelectorAll('.dopt').forEach(x => { if (G.q.opts[+x.dataset.i] === G.q.right) x.classList.add('r'); x.disabled = true; });
  if (ok) { G.score++; G.combo++; sfx('right'); } else { b.classList.add('w'); G.combo = 0; sfx('wrong'); }
  const s = document.getElementById('gs'); if (s) s.textContent = G.score;
  setTimeout(() => { if (Date.now() < G.end) nextGameQ(); }, ok ? 450 : 1300);
}
document.addEventListener('keydown', e => {
  if (!G || !G.end || G.lock || !document.querySelector('.gamebox')) return;
  const n = +e.key; const b = app.querySelector(`.dopt[data-i="${n - 1}"]`); b && b.click();
});
function gameTick(){
  if (!G || !G.end) return;
  const left = G.end - Date.now(), el = document.getElementById('gt');
  if (!document.querySelector('.gamebox')) { clearInterval(G.t); G.end = 0; return; }
  if (el) el.style.width = Math.max(0, left / (GAME_SEC * 10)) + '%';
  if (left <= 0) endGame();
}
function endGame(){
  clearInterval(G.t); G.end = 0;
  const g = GAMES[G.k], best = (store.games || {})[G.k] || 0, rec = G.score > best;
  store.games = store.games || {}; if (rec) store.games[G.k] = G.score;
  store.gameRight = (store.gameRight || 0) + G.score;
  store.gxp = store.gxp || {}; const used = store.gxp[today()] || 0, gain = Math.max(0, Math.min(G.score, GAME_XP_DAY - used));
  Object.keys(store.gxp).forEach(d => { if (d !== today()) delete store.gxp[d]; });
  store.gxp[today()] = used + gain; addBonus(gain); save(); sfx('done');
  app.innerHTML = `
  <div class="dtest dend">${rec && G.score ? confetti() : ''}
    <div class="endbox">${MASCOT(G.score ? 'happy' : 'wave')}
      <h2>${rec && G.score ? 'Новый рекорд!' : 'Время вышло!'}</h2><p>${esc(g.name)}</p>
      <div class="endstats"><div><span>Верно</span><b>✅ ${G.score}/${G.total}</b></div><div><span>Рекорд</span><b>🏆 ${Math.max(best, G.score)}</b></div><div><span>Опыт</span><b>⚡ ${gain}</b></div></div>
      ${gain < G.score ? '<p class="endnote">Дневной лимит XP за игры набран, но рекорды считаются всегда 💗</p>' : ''}
      <div class="endbtns"><button class="dbtn" onclick="startGame('${G.k}')">Ещё раз</button><a class="dbtn ghost" href="#/games">Другие игры</a></div>
    </div>
  </div>`;
}

/* =========================================================
   ЗНАЧКИ
   ========================================================= */
const AUTHORS = [['Пушкина', 'А. С. Пушкин', '🪶'], ['Лермонтова', 'М. Ю. Лермонтов', '⛰️'], ['Гоголя', 'Н. В. Гоголь', '🎭'], ['Тургенева', 'И. С. Тургенев', '🐕'], ['Толстого', 'Л. Н. Толстой', '🕊️'], ['Крылова', 'И. А. Крылов', '🐺'], ['Чехова', 'А. П. Чехов', '🦎'], ['Есенина', 'С. А. Есенин', '🌾'], ['Ахматову', 'А. А. Ахматова', '🖤'], ['Зощенко', 'М. М. Зощенко', '😄'], ['Высоцкого', 'В. С. Высоцкий', '🎸'], ['Шукшина', 'В. М. Шукшин', '👢'], ['Айтматова', 'Ч. Т. Айтматов', '🍎'], ['Шекспира', 'У. Шекспир', '🌹']];
function doneCount(){ return READY_ORDER.filter(x => lessonDone(x.id)).length; }
const BADGES = [
  { k: 'first', e: '🌱', n: 'Первый шаг', d: 'Пройти первый урок', t: () => doneCount() >= 1 },
  { k: 'l10', e: '📚', n: 'Книжный червячок', d: 'Пройти 10 уроков', t: () => doneCount() >= 10 },
  { k: 'l50', e: '🎒', n: 'Полпути', d: 'Пройти 50 уроков', t: () => doneCount() >= 50 },
  { k: 'l100', e: '🏛️', n: 'Сотня', d: 'Пройти 100 уроков', t: () => doneCount() >= 100 },
  { k: 'lall', e: '👑', n: 'Весь курс', d: 'Пройти все уроки', t: () => doneCount() >= READY_ORDER.length },
  { k: 's3', e: '🔥', n: 'Разгорается', d: '3 дня подряд', t: () => (store.best || 0) >= 3 },
  { k: 's7', e: '🌟', n: 'Неделя без пропусков', d: '7 дней подряд', t: () => (store.best || 0) >= 7 },
  { k: 's30', e: '☄️', n: 'Месяц огня', d: '30 дней подряд', t: () => (store.best || 0) >= 30 },
  { k: 'perfect', e: '💯', n: 'Без единой ошибки', d: 'Тест на максимум', t: () => Object.keys(store.perf || {}).length >= 1 },
  { k: 'perfect10', e: '✨', n: 'Перфекционистка', d: '10 тестов на максимум', t: () => Object.keys(store.perf || {}).length >= 10 },
  { k: 'mock1', e: '📝', n: 'Первый пробник', d: 'Пройти пробный ЕНТ', t: () => (store.mocks || []).length >= 1 },
  { k: 'mock40', e: '🏆', n: 'Почти грант', d: '40+ баллов на пробнике', t: () => (store.mocks || []).some(m => m.score >= 40) },
  { k: 'fix10', e: '🩹', n: 'Работа над ошибками', d: 'Исправить 10 ошибок', t: () => (store.fixed || 0) >= 10 },
  { k: 'fix50', e: '💪', n: 'Ничего не забываю', d: 'Исправить 50 ошибок', t: () => (store.fixed || 0) >= 50 },
  { k: 'games', e: '🎮', n: 'Умеет отдыхать', d: 'Сыграть 20 партий в играх', t: () => (store.funPlays || 0) >= 20 },
  { k: 'kind', e: '💗', n: 'Люблю себя', d: '10 добрых слов о себе', t: () => (store.kindN || (store.kind || []).length) >= 10 },
  { k: 'chest5', e: '🗝️', n: 'Хранительница ключа', d: 'Открыть 5 сундучков', t: () => Object.keys(store.chests || {}).length >= 5 },
  { k: 'xp1000', e: '⚡', n: 'Тысяча', d: 'Набрать 1000 XP', t: () => xpTotal() >= 1000 },
  ...AUTHORS.map(([acc, a, e]) => ({ k: 'a_' + acc, e, n: 'Прочла всего ' + acc, d: 'Все уроки: ' + a, t: () => { const ls = LESSONS.filter(L => L.author === a); return ls.length > 0 && ls.every(L => lessonDone(L.id)); } }))
];
function checkBadges(){
  store.badges = store.badges || {}; let got = 0;
  BADGES.forEach(b => { if (!store.badges[b.k] && b.t()) { store.badges[b.k] = today(); got++; if (got <= 2) setTimeout(() => { toast(b.e, 'Новый значок: ' + b.n, b.d); sfx('chest'); }, 500 + got * 700); } });
  store.fseen = store.fseen || { straw: 1 };
  FRAMES.forEach(f => { if (!store.fseen[f.k] && frameOwned(f.k)) { store.fseen[f.k] = 1; got++; setTimeout(() => { toast('🖼️', 'Новая рамка: ' + f.name, 'Выбери её в профиле'); sfx('chest'); }, 900 + got * 700); } });
  if (got) { persist(); push(); }
}

/* =========================================================
   ПРОФИЛЬ
   ========================================================= */
let installEv = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; });
function isStandalone(){ return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone; }
let RATING = null;
function renderRating(){
  document.body.classList.remove('duo-test', 'ent-on');
  const mode = renderRating.rt || 'week';
  app.innerHTML = `
  <div class="wrap page">
    <section class="card pagehead">
      ${AVATAR(130, myFrame(), myPose())}
      <div><p class="label">${store.stream ? esc(store.stream) + ' поток' : 'Мой поток'}</p><h1 class="h1">Рейтинг</h1>
      <p class="lead">Кубки 🏆 это баллы курса твоего потока. Их дают за тест урока (до 20, считается первая сдача), РТ недели (до 60), пересказы, практики и зачёты (ставит куратор) и +10 за каждые 500 XP. Конспекты и игры дают опыт ⚡, он копится и тоже превращается в кубки. Топ-3 недели получают корону и рамку «Королева лиги» 👑</p><a class="btn btn-light" href="#/shop" style="margin-top:10px">🛍️ Магазин за опыт</a></div>
    </section>
    <div class="card rate">
      <div class="stream rtabs" role="group">${[['week', 'Лига недели'], ['streak', 'Серии'], ['xp', 'За всё время']].map(([k, t]) => `<button type="button" data-rt="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div>
      <div id="rbox"><p class="muted">Загружаем…</p></div>
    </div>
  </div>`;
  app.querySelectorAll('[data-rt]').forEach(b => b.addEventListener('click', () => { renderRating.rt = b.dataset.rt; app.querySelectorAll('[data-rt]').forEach(x => x.setAttribute('aria-pressed', x === b)); sfx('tap'); drawRating(); }));
  loadRating();
}
let RATING_PTS = false;
function loadRating(){
  const T = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
  if (T && CONFIG.panel) {
    if (RATING) drawRating();
    siteSyncNow().catch(() => {}).then(() => fetch(CONFIG.panel, { method: 'POST', body: JSON.stringify({ action: 'board', init: T.initData }) }).then(r => r.json()).then(r => {
      if (r && r.ok) { RATING_PTS = true; RATING = (r.list || []).map(x => ({ name: x.name, me: x.me, weekXp: x.week, xp: x.total, streak: x.me ? streak() : x.streak })); }
      drawRating();
    })).catch(() => drawRating());
    return;
  }
  if (!(CONFIG.api && store.code)) { RATING = null; drawRating(); return; }
  if (RATING) drawRating();
  api({ action: 'board', code: store.code }).then(r => { if (r.ok) { RATING = r.list || []; drawRating(); } }).catch(() => drawRating());
}
function drawRating(){
  const box = document.getElementById('rbox'); if (!box) return;
  const mode = renderRating.rt || 'week';
  const me = { name: firstName() || 'Это ты', me: true, weekXp: weekXp(), streak: streak(), best: store.best || 0, xp: xpTotal(), frame: myFrame(), pose: myPose() };
  if (!RATING) {
    box.innerHTML = `<div class="myplace"><span class="num">?</span><div><b>Рейтинг видно, когда заходишь через бота</b><span>Открой @dilya_litra_bot → «Курс dilya.litra», и здесь появятся девочки твоего потока</span></div></div>
      <div class="rlist"><div class="rrow mine"><span class="rp">1</span>${AVATAR(44, me.frame, me.pose)}<span class="rn">${esc(me.name)}${firstName() ? ' (ты)' : ''}</span><span class="rv">${valTxt(me, mode)}</span></div></div>`;
    return;
  }
  const list = RATING_PTS ? RATING.map(x => x.me ? Object.assign({}, x, { frame: me.frame, pose: me.pose }) : x) : RATING.map(x => x.me ? Object.assign({}, x, me, { name: x.name }) : x);
  if (!list.some(x => x.me)) list.push(me);
  const key = mode === 'week' ? 'weekXp' : mode === 'streak' ? 'streak' : 'xp';
  const v = x => x[key] || 0;
  list.sort((a, b) => v(b) - v(a) || (b.me ? 1 : 0) - (a.me ? 1 : 0) || (b.best || 0) - (a.best || 0));
  /* одинаковые баллы делят одно место; у кого пока 0, у тех места и медали нет */
  const placeOf = x => v(x) > 0 ? 1 + list.filter(y => v(y) > v(x)).length : 0;
  const mi = list.findIndex(x => x.me), mine = list[mi], place = placeOf(mine), n = list.length;
  const ahead = list.filter(y => v(y) > v(mine)).pop(), gap = ahead ? v(ahead) - v(mine) : 0;
  const unit = mode === 'streak' ? plural(gap + 1, 'день', 'дня', 'дней') : RATING_PTS ? plural(gap + 1, 'балл', 'балла', 'баллов') : 'XP';
  const zeroTxt = mode === 'streak' ? 'Позанимайся сегодня, и серия начнётся' : mode === 'week' ? 'Сдай тест урока или РТ, и кубки появятся здесь' : 'Сдай первый тест, и кубки появятся здесь';
  const sub = !place ? zeroTxt : place === 1 ? (n > 1 ? 'Ты на первом месте! Держи корону 👑' : 'Пока ты одна в рейтинге')
    : `До ${placeOf(ahead)} места: ${mode === 'streak' ? (gap + 1) + ' ' + unit + ' подряд' : (gap + 1) + ' ' + unit}. Ты сможешь!`;
  const head = !place ? (mode === 'streak' ? 'Серии пока нет' : mode === 'week' ? 'На этой неделе пока 0 🏆' : 'Пока 0 🏆') : `${place} место из ${n}`;
  const row = x => { const p = placeOf(x); return `<div class="rrow${x.me ? ' mine' : ''}${p && p <= 3 ? ' top' : ''}"><span class="rp">${p || '·'}</span>${AVATAR(44, x.frame, x.pose)}<span class="rn">${esc(x.name)}${x.me ? ' (ты)' : ''}</span><span class="rv">${valTxt(x, mode)}</span></div>`; };
  let rows = list.slice(0, 10).map(row).join('');
  if (mi >= 10) rows += '<div class="rgap">· · ·</div>' + row(mine);
  const note = mode === 'week' ? `<p class="muted" style="margin:0 0 10px;font-size:13px">Лига недели начинается заново каждый понедельник. Все баллы, что ты уже набрала, видно во вкладке «За всё время».</p>` : '';
  box.innerHTML = `${note}<div class="myplace"><span class="num">${place || '0'}</span><div><b>${head}</b><span>${esc(sub)}</span></div></div><div class="rlist">${rows}</div>`;
}
function valTxt(x, mode){ if (RATING_PTS && mode !== 'streak') return '🏆 ' + ((mode === 'week' ? x.weekXp : x.xp) || 0); return mode === 'week' ? (x.weekXp || 0) + ' XP' : mode === 'streak' ? '🔥 ' + (x.streak || 0) : '⚡ ' + (x.xp || 0); }
function avItems(t){
  if (t === 'f') return FRAMES.map(f => { const ok = frameOwned(f.k), on = myFrame() === f.k; return `<button class="avit${on ? ' on' : ''}${ok ? '' : ' lock'}" data-av="f:${f.k}" ${ok ? '' : 'disabled'}>${AVATAR(96, f.k, myPose())}<b>${esc(f.name)}</b>${ok ? '' : `<small>🔒 ${esc(f.cond)} или в сундучке</small>`}</button>`; }).join('');
  if (t === 'p') return POSES.map(p => { const ok = poseOwned(p.k), on = myPose() === p.k; return `<button class="avit${on ? ' on' : ''}${ok ? '' : ' lock'}" data-av="p:${p.k}" ${ok ? '' : 'disabled'}><span class="avpose"><img src="mascot/${p.k}.svg" alt=""></span><b>${esc(p.name)}</b>${ok ? '' : '<small>🔒 в сундучке</small>'}</button>`; }).join('');
  return BGS.map(b => { const ok = bgOwned(b.k), on = (store.pathbg || '') === b.k; return `<button class="avit${on ? ' on' : ''}${ok ? '' : ' lock'}" data-av="b:${b.k}" ${ok ? '' : 'disabled'}><span class="rbg bgsw-${b.k || 'def'}"></span><b>${esc(b.name)}</b>${ok ? '' : '<small>🔒 в сундучке</small>'}</button>`; }).join('');
}
function renderMe(){
  document.body.classList.remove('duo-test', 'ent-on');
  const st = stats(), xp = xpTotal(), bd = store.badges || {}, nb = BADGES.filter(b => bd[b.k]).length;
  const next = OUTFITS.find(o => !owned(o.k));
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  app.innerHTML = `
  <div class="wrap page">
    <section class="card mehead">
      <div class="mecat">${AVATAR(180, myFrame(), myPose())}</div>
      <div><p class="label">${store.code ? esc(store.stream || '') + ' поток' : 'Мой профиль'}</p><h1 class="h1">${esc(store.name || 'Привет!')}</h1>
      <div class="mestats">
        <div><b>🔥 ${st.streak}</b><span>серия</span></div>
        <div><b>🏅 ${store.best || 0}</b><span>рекорд серии</span></div>
        <div><b>❄️ ${store.freezes || 0}</b><span>заморозки</span></div>
        <a href="#/shop" style="color:inherit;text-decoration:none"><b>⚡ ${xpBalance()}</b><span>опыт · магазин 🛍️</span></a>
        <div><b>📚 ${st.done}</b><span>уроков</span></div>
        <div><b>🎯 ${st.max ? Math.round(st.got / st.max * 100) : 0}%</b><span>средний балл</span></div>
      </div>
      <p class="muted">Заморозка даётся за каждые 7 дней подряд (максимум 2) и иногда лежит в сундучке. Если пропустишь день, она сама спасёт серию.${store.spare ? ` Запасных сердечек: ${store.spare} ❤️` : ''}</p></div>
    </section>

    ${boostOn() ? `<div class="card boostcard"><b>x2</b><div><h3>Двойной опыт включён</h3><p class="muted">Осталось <span class="boostleft">${boostLeft()}</span>. Весь опыт сейчас удваивается!</p></div></div>` : ''}
    <div class="sec-title"><h2>Моя аватарка</h2><span class="script">рамки, позы и фоны</span></div>
    <div class="card avpick">
      <div class="stream avtabs" role="group">${[['f', 'Рамки'], ['p', 'Позы Дили'], ['b', 'Фон тропинки']].map(([k, t]) => `<button type="button" data-avt="${k}" aria-pressed="${(renderMe.tab || 'f') === k}">${t}</button>`).join('')}</div>
      <div class="avgrid">${avItems(renderMe.tab || 'f')}</div>
    </div>

    <div class="sec-title"><h2>Значки</h2><span class="script">${nb} из ${BADGES.length}</span></div>
    <div class="bdgs">${BADGES.map(b => `<div class="bdg${bd[b.k] ? ' on' : ''}"><span>${b.e}</span><b>${esc(b.n)}</b><small>${esc(b.d)}</small></div>`).join('')}</div>

    <div class="sec-title"><h2>Гардероб Дили</h2><span class="script">${next ? 'следующий наряд на ' + next.xp + ' XP' : 'все наряды открыты!'}</span></div>
    <div class="wardrobe">
      <button class="outfit${!store.outfit ? ' on' : ''}" data-k="">${MASCOT('idle', '')}<b>Без наряда</b></button>
      ${OUTFITS.map(o => { const ok = owned(o.k); return `<button class="outfit${store.outfit === o.k ? ' on' : ''}${ok ? '' : ' lock'}" data-k="${o.k}" ${ok ? '' : 'disabled'}>${MASCOT('idle', o.k, true)}<b>${esc(o.name)}</b>${ok ? '' : `<small>🔒 ${o.xp} XP</small>`}</button>`; }).join('')}
    </div>

    <div class="sec-title"><h2>Настройки</h2></div>
    <div class="card settings">
      <label class="sw"><span>🔊 Звуки</span><input type="checkbox" id="s_sound" ${opt('sound') ? 'checked' : ''}><i></i></label>
      <label class="sw"><span>📳 Вибрация</span><input type="checkbox" id="s_vib" ${opt('vib') ? 'checked' : ''}><i></i></label>
      <div class="sw"><span>🌙 Тема</span><div class="stream" role="group">${[['auto', 'Как в телефоне'], ['light', 'Светлая'], ['dark', 'Тёмная']].map(([k, t]) => `<button type="button" data-th="${k}" aria-pressed="${opt('theme') === k}">${t}</button>`).join('')}</div></div>
      ${store.code ? '' : `<div class="sw"><span>👭 Мой поток</span><div class="stream" role="group">${['2', '3', '4'].map(s => `<button type="button" aria-pressed="${stream() === s}" onclick="setStream('${s}')">${s} поток</button>`).join('')}</div></div>`}
    </div>

    ${store.code ? '<p style="text-align:center;margin:30px 0 0"><button class="btn btn-light" onclick="logout()">Выйти из кабинета</button></p>' : ''}
  </div>`;
  app.querySelectorAll('[data-avt]').forEach(b => b.addEventListener('click', () => { renderMe.tab = b.dataset.avt; renderMe(); setTimeout(() => { const c = document.querySelector('.avpick'); c && c.scrollIntoView({ block: 'center' }); }, 30); }));
  app.querySelectorAll('[data-av]').forEach(b => b.addEventListener('click', () => {
    const [t, k] = b.dataset.av.split(':');
    if (t === 'f') store.frame = k; if (t === 'p') store.pose = k; if (t === 'b') store.pathbg = k;
    persist(); push(); sfx('tap'); renderMe();
    setTimeout(() => { const c = document.querySelector('.avpick'); c && c.scrollIntoView({ block: 'center' }); }, 30);
  }));
  app.querySelectorAll('.outfit').forEach(b => b.addEventListener('click', () => { store.outfit = b.dataset.k; persist(); push(); sfx('tap'); renderMe(); const h = document.getElementById('hopper'); h && h.remove(); }));
  document.getElementById('s_sound').addEventListener('change', e => { setOpt('sound', e.target.checked); sfx('right'); });
  document.getElementById('s_vib').addEventListener('change', e => { setOpt('vib', e.target.checked); sfx('right'); });
  app.querySelectorAll('[data-th]').forEach(b => b.addEventListener('click', () => { setOpt('theme', b.dataset.th); applyTheme(); renderMe(); }));
  const inst = document.getElementById('inst');
  inst && inst.addEventListener('click', () => { if (installEv) { installEv.prompt(); installEv = null; } else toast('📲', 'Через меню браузера', 'Открой меню браузера ⋮ и выбери «Установить приложение» или «Добавить на главный экран»'); });
  const offl = document.getElementById('offl'); offl && offl.addEventListener('click', e => {
    const b = e.target; b.disabled = true;
    loadMany(READY_ORDER.map(x => x.id), (n, t) => { b.textContent = 'Скачиваю ' + n + ' / ' + t; }).then(() => fetch('data/heroes.json')).then(() => { b.textContent = '✓ Все уроки на устройстве'; toast('✈️', 'Готово!', 'Теперь уроки откроются даже без интернета'); });
  });
}

/* =========================================================
   РОУТЕР И ЗАПУСК
   ========================================================= */
function setPathBg(on){
  BGS.forEach(b => b.k && document.body.classList.remove('bg-' + b.k));
  document.body.classList.toggle('pathpage', !!on);
  const k = store.pathbg; if (on && k && bgOwned(k)) document.body.classList.add('bg-' + k);
}

/* ---------- магазин за опыт ---------- */
function xpFocus(){ return Object.values(store.fxp || {}).reduce((a, b) => a + (+b || 0), 0); }
function xpHonest(){ return Math.max(0, xpTotal() - xpFocus()); }
function xpBalance(){ return Math.max(0, xpTotal() - (store.spent || 0)); }
const XP_STEP = 500, XP_STEP_PTS = 10;
function shopItems(){
  const items = [
    { id: 'freeze', e: '❄️', n: 'Заморозка серии', d: 'Если пропустишь день, серия не сгорит. Можно держать до 3', price: 150, ok: () => (store.freezes || 0) < 3, why: 'Уже 3 заморозки', buy: () => { store.freezes = (store.freezes || 0) + 1; } },
    { id: 'heart', e: '❤️', n: 'Запасное сердечко', d: 'Спасёт тест, когда закончатся сердечки. Можно держать до 3', price: 100, ok: () => (store.spare || 0) < 3, why: 'Уже 3 сердечка', buy: () => { store.spare = (store.spare || 0) + 1; } },
    { id: 'x2', e: '⚡', n: 'Двойной опыт на 30 минут', d: 'Весь опыт за уроки и тесты удваивается', price: 200, ok: () => !boostOn(), why: 'Уже включён', buy: () => { store.boost = Date.now() + 30 * 60e3; } }
  ];
  FRAMES.filter(f => f.k !== 'royal' && f.k !== 'straw' && !frameOwned(f.k)).forEach(f => items.push({ id: 'f:' + f.k, e: '🖼️', av: AVATAR(56, f.k, myPose()), n: 'Рамка «' + f.name + '»', d: 'Сразу, без условия «' + f.cond + '»', price: 300, ok: () => !frameOwned(f.k), why: 'Уже есть', buy: () => { store.ownF = Object.assign({}, store.ownF, { [f.k]: 1 }); } }));
  POSES.filter(x => !poseOwned(x.k)).forEach(x => items.push({ id: 'p:' + x.k, e: '🐱', img: 'mascot/' + x.k + '.svg', n: 'Диля: ' + x.name, d: 'Новая поза для аватарки', price: 250, ok: () => !poseOwned(x.k), why: 'Уже есть', buy: () => { store.ownP = Object.assign({}, store.ownP, { [x.k]: 1 }); } }));
  BGS.filter(b => b.k && !bgOwned(b.k)).forEach(b => items.push({ id: 'b:' + b.k, e: '🌄', n: 'Фон тропинки «' + b.name + '»', d: 'Новый фон для пути', price: 200, ok: () => !bgOwned(b.k), why: 'Уже есть', buy: () => { store.ownB = Object.assign({}, store.ownB, { [b.k]: 1 }); } }));
  return items;
}
function renderShop(){
  const bal = xpBalance(), hx = xpHonest(), got = Math.floor(hx / XP_STEP), next = (got + 1) * XP_STEP;
  app.innerHTML = `
  <div class="wrap page">
    <section class="card pagehead">
      ${MASCOT('happy')}
      <div><p class="label">Магазин Дили</p><h1 class="h1">Твой опыт: ⚡ ${bal}</h1>
      <p class="lead">Опыт можно тратить на полезные штучки 💗 А ещё каждые <b>${XP_STEP} XP</b> за уроки и тесты превращаются в <b>+${XP_STEP_PTS} баллов курса</b> в рейтинг. Покупки баллы не отнимают.</p>
      <div class="xpbar"><i style="width:${Math.round((hx % XP_STEP) / XP_STEP * 100)}%"></i></div>
      <p class="muted" style="margin:6px 0 0">До следующих +${XP_STEP_PTS} баллов: ${next - hx} XP. Уже получено баллов за опыт: ${got * XP_STEP_PTS}</p></div>
    </section>
    <div class="shop">${shopItems().map(it => { const can = it.ok(), money = bal >= it.price; return `<div class="card shopit${can && money ? '' : ' off'}">
      <span class="se">${it.av || (it.img ? `<img src="${it.img}" alt="">` : it.e)}</span>
      <div><h3>${esc(it.n)}</h3><p class="muted">${esc(it.d)}</p></div>
      <button class="btn ${can && money ? 'btn-dark' : 'btn-light'}" data-buy="${esc(it.id)}" ${can && money ? '' : 'disabled'}>${!can ? esc(it.why) : '⚡ ' + it.price}</button></div>`; }).join('')}</div>
    <p class="muted" style="text-align:center;margin-top:16px">Опыт за фокус в планере тратить можно, а в баллы курса идёт только опыт за уроки, тесты и задания 🌸</p>
  </div>`;
  app.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
    const it = shopItems().find(x => x.id === b.dataset.buy); if (!it || !it.ok() || xpBalance() < it.price) return;
    store.spent = (store.spent || 0) + it.price; it.buy(); save(); sfx('chest');
    toast(it.e, 'Куплено: ' + it.n, 'Осталось опыта: ⚡ ' + xpBalance()); renderShop();
  }));
}
function setNav(h){
  const cur = ['review', 'mock', 'games', 'me', 'map', 'rating', 'plan'].includes(h) ? h : 'home';
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === cur));
  const n = dueMistakes().length;
  document.querySelectorAll('.navdot').forEach(d => { d.textContent = n; d.hidden = !n; });
}
function route(){
  if (typeof streamReload === 'function' && streamReload()) return;
  const h = location.hash.replace(/^#\/?/, '').split('/');
  if (G && G.end && h[0] !== 'games') { clearInterval(G.t); G.end = 0; }
  if (window.FUN && !(h[0] === 'games' && h[1])) FUN.stop();
  if (h[0] !== 'mock') clearInterval(tickMock.t);
  setNav(h[0]); setPathBg(false);
  if (CONFIG.api && !store.code) { document.body.classList.remove('duo-test', 'ent-on'); renderLogin(); window.scrollTo(0, 0); return; }
  if (h[0] === 'lesson' && h[2] === 'test') { document.body.classList.remove('ent-on'); renderDuoTest(h[1]); window.scrollTo(0, 0); return; }
  document.body.classList.remove('duo-test', 'ent-on');
  if (h[0] === 'lesson') renderLesson(h[1], h[2]);
  else if (h[0] === 'review') renderReview();
  else if (h[0] === 'mock') renderMock();
  else if (h[0] === 'map' || h[0] === 'schedule' || h[0] === 'points') { renderMap(); if (h[0] !== 'map') { const el = document.getElementById(h[0]); el && setTimeout(() => el.scrollIntoView(), 30); return; } }
  else if (h[0] === 'games') { if (h[1]) { startGame(h[1]); window.scrollTo(0, 0); return; } renderGames(); }
  else if (h[0] === 'me') renderMe();
  else if (h[0] === 'rating') renderRating();
  else if (h[0] === 'shop') renderShop();
  else if (h[0] === 'plan') renderPlan(h[1]);
  else { setPathBg(true); renderHome(); return; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
document.getElementById('year') && (document.getElementById('year').textContent = new Date().getFullYear());
freezeCheck();
headerUser();
route();
setTimeout(checkBadges, 1500);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- баллы курса: сайт сам отправляет тесты и РТ на сервер ----------
   Раньше результаты уходили только из плана в боте, поэтому тест, сданный на сайте,
   не попадал в рейтинг, пока ученица не вернется в план. Основа берется из последней
   отправки плана бота (имя, поток, план), сверху свежие тесты, РТ и опыт сайта. */
function siteTg(){ try { const P = window.parent && window.parent !== window && window.parent.Telegram ? window.parent : window; const W = P.Telegram && P.Telegram.WebApp; return W && W.initData ? W : null; } catch (e) { const W = window.Telegram && Telegram.WebApp; return W && W.initData ? W : null; } }
function siteSyncData(){
  let base = null; try { base = JSON.parse(localStorage.getItem('dilyaSync.v1')); } catch (e) {}
  if (!base || !base.stream) return null;
  const L = store.lessons || {}, tests = Object.assign({}, base.tests || {});
  Object.keys(L).forEach(id => { const l = LESSONS.find(x => x.id === id); if (l && L[id].test != null) tests[id] = [L[id].test, l.max || 29]; });
  const rt = Object.assign({}, base.rt || {});
  try { Object.keys(localStorage).forEach(k => { const m = k.match(/^dilyaRT\.v1\.w(\d+)$/); if (!m) return; const x = JSON.parse(localStorage.getItem(k)) || {}; if (x.done) rt[m[1]] = [x.done.pts, x.done.g, x.done.m]; }); } catch (e) {}
  const hxp = Math.max(0, xpLessons() + (store.bonus || 0) - Object.values(store.fxp || {}).reduce((a, b) => a + (+b || 0), 0));
  const lim = addDays(today(), -120), days = {};
  (base.days || []).concat(Object.keys(store.days || {})).forEach(k => { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= lim) days[k] = 1; });
  return Object.assign({}, base, { tests, rt, hxp: Math.max(hxp, base.hxp || 0), days: Object.keys(days).sort() });
}
var siteSyncT = null, siteSyncSent = '';   // var: рейтинг может открыться раньше, чем дочитается этот файл
function siteSyncNow(){
  clearTimeout(siteSyncT); siteSyncT = null;
  const T = siteTg(), d = T && CONFIG.panel ? siteSyncData() : null;
  if (!d) return Promise.resolve(null);
  const body = JSON.stringify(d); if (body === siteSyncSent) return Promise.resolve(null);
  return fetch(CONFIG.panel, { method: 'POST', body: JSON.stringify({ action: 'sync', init: T.initData, data: d }) }).then(r => r.json()).then(r => { if (r && r.ok) { siteSyncSent = body; try { localStorage.setItem('dilyaSync.v1', body); } catch (e) {} } return r; });
}
function siteSyncSoon(ms){ clearTimeout(siteSyncT); siteSyncT = setTimeout(() => siteSyncNow().catch(() => {}), ms == null ? 1500 : ms); }
document.addEventListener('visibilitychange', () => { if (document.hidden && siteSyncT) siteSyncNow().catch(() => {}); });
