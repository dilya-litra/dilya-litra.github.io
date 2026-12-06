/* =========================================================
   dilya.litra: панель для Дили и кураторов (внутри бота)
   Данные приходят из Google Таблицы через server/panel.gs
   ========================================================= */
(function () {
  'use strict';
  const app = () => document.getElementById('app');
  const tgw = window.Telegram && Telegram.WebApp && Telegram.WebApp.initData ? Telegram.WebApp : null;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const dk = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayK = () => dk(new Date());
  const pd = (k) => { const [y, m, d] = String(k).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const diff = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const hd = (k) => { if (!k || k === '?') return 'дата неизвестна'; const d = pd(k); return d.getDate() + ' ' + MON[d.getMonth()]; };
  const ago = (k) => { if (!k) return 'не заходила'; const n = diff(k, todayK()); return n <= 0 ? 'сегодня' : n === 1 ? 'вчера' : n + ' ' + pl(n, 'день', 'дня', 'дней') + ' назад'; };
  const pl = (n, a, b, c) => { n = Math.abs(n) % 100; const d = n % 10; return n > 10 && n < 20 ? c : d === 1 ? a : d >= 2 && d <= 4 ? b : c; };
  const LES = {}; (typeof LESSONS !== 'undefined' ? LESSONS : []).forEach((l) => { LES[l.id] = l; });
  const title = (id) => (LES[id] ? LES[id].title : id);
  const haptic = (t) => { try { tgw && tgw.HapticFeedback && (t === 'ok' ? tgw.HapticFeedback.notificationOccurred('success') : tgw.HapticFeedback.selectionChanged()); } catch (e) {} };
  const toast = (m) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2000); };
  const confirmBox = (msg, fn) => { if (tgw && tgw.showConfirm) tgw.showConfirm(msg, (ok) => ok && fn()); else if (confirm(msg)) fn(); };

  /* пресеты баллов по правилам курса */
  const PRESETS = {
    'Пересказ': [[30, 'в день урока'], [20, 'в течение 48 ч'], [10, '5 шагов вовремя'], [0, 'позже']],
    'Пятничный повтор': [[20, 'повтор']],
    'Зачет': [[150, 'без ошибок'], [0, 'пропуск, предупредила'], [-50, 'пропуск без предупреждения']],
    'Практика': [[150, 'была'], [0, 'пропуск, предупредила'], [-50, 'пропуск без предупреждения']],
    'Другое': [],
  };
  const TICON = { 'Пересказ': '🗣️', 'Пятничный повтор': '🔁', 'Зачет': '🎓', 'Практика': '👩‍🏫', 'Тест': '✅', 'РТ': '📓', 'Другое': '✨' };

  let D = null;            // данные панели
  let demo = false;
  const U = { scr: 'list', tab: 'list', stack: [], filter: 'all', q: '', sid: null, rWeek: true, rStream: 'all', F: null, showAllTests: false };

  /* ---------- стили ---------- */
  const css = `
  .pn .top span{letter-spacing:.08em}
  .pn .ptabs{display:flex;gap:6px;overflow-x:auto;margin:0 -16px;padding:2px 16px 4px;scrollbar-width:none}
  .pn .ptabs::-webkit-scrollbar{display:none}
  .pn .ptabs .chip{flex-shrink:0;font-size:13px;min-height:38px}
  .pn .chip.sm{min-height:34px;font-size:12.5px;padding:0 10px}
  .pn .pst{display:flex;flex-direction:column;gap:7px;text-align:left;width:100%;background:var(--cream);border:2px solid var(--line);border-bottom-width:4px;border-radius:18px;padding:12px 14px;font:inherit;color:inherit}
  .pn .pst:active{transform:translateY(2px)}
  .pn .pst .h{display:flex;align-items:baseline;gap:8px}
  .pn .pst .h b{font-family:var(--serif);font-size:22px;color:var(--ink);line-height:1.05}
  .pn .pst .h em{margin-left:auto;font-style:normal;font-size:11.5px;font-weight:700;color:var(--label);white-space:nowrap}
  .pn .meta{display:flex;gap:10px;flex-wrap:wrap;font-size:12.5px;font-weight:800;color:var(--muted)}
  .pn .flags{display:flex;gap:5px;flex-wrap:wrap}
  .pn .fl{font-size:11.5px;font-weight:800;padding:4px 9px;border-radius:999px;background:#FFF1DE;color:#8A4B12}
  .pn .fl.bad{background:var(--badbg);color:var(--bad)}
  .pn .fl.ok{background:var(--okbg);color:#2F5236}
  .pn .fl.gr{background:var(--pink);color:var(--burg)}
  .pn .sec{display:flex;justify-content:space-between;align-items:baseline;margin-top:6px}
  .pn .sec b{font-family:var(--serif);font-size:24px;color:var(--ink)}
  .pn .sec span{font-size:12px;font-weight:700;color:var(--label)}
  .pn .ln{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid #F1E4E2}
  .pn .ln:first-child{border-top:0}
  .pn .ln .tt{flex-grow:1;min-width:0;display:flex;flex-direction:column;gap:2px}
  .pn .ln .tt b{font-size:14px;color:var(--ink)}
  .pn .ln .tt span{font-size:12px;color:var(--muted);line-height:1.35}
  .pn .ln .num{font-weight:900;font-size:15px;color:var(--burg);white-space:nowrap}
  .pn .ln .num.neg{color:var(--bad)}
  .pn .x{flex-shrink:0;width:30px;height:30px;border-radius:10px;border:0;background:var(--pink);color:var(--burg);font-weight:900}
  .pn .mini{height:7px;border-radius:99px;background:var(--rose);overflow:hidden;margin-top:3px}
  .pn .mini i{display:block;height:100%;background:var(--c);border-radius:99px}
  .pn .mini.lo i{background:var(--bad)} .pn .mini.hi i{background:#58A55C}
  .pn .rk{display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:14px;background:var(--cream);border:2px solid var(--line)}
  .pn .rk.top{border-color:#E7B96B;background:#FFF7EA}
  .pn .rk .n{width:26px;text-align:center;font-weight:900;color:var(--label)}
  .pn .rk b{flex-grow:1;font-size:14.5px;color:var(--ink)}
  .pn .rk em{font-style:normal;font-weight:900;color:var(--burg)}
  .pn .pick{display:flex;flex-wrap:wrap;gap:6px}
  .pn select.inp,.pn textarea.inp{width:100%;border:2px solid var(--line);border-bottom-width:4px;border-radius:14px;padding:10px 12px;font:600 15px var(--sans);background:#fff;color:var(--text)}
  .pn .rv{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:18px;background:var(--cream);border:2px solid var(--line)}
  .pn .rv .top2{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  .pn .rv .top2 b{font-size:15px;color:var(--ink)}
  .pn .rv .top2 span{font-size:12px;font-weight:700;color:var(--label);text-align:right}
  .pn .rv .btns{display:flex;gap:6px}
  .pn .rv .btns .chip{flex:1;min-height:40px;padding:0}
  .pn .chip.sug{border-color:#58A55C;box-shadow:0 0 0 3px rgba(88,165,92,.18)}
  .pn .qbox{padding:10px 12px;border-radius:14px;background:var(--pink);display:flex;flex-direction:column;gap:4px}
  .pn .qbox b{font-size:13.5px;color:var(--ink);line-height:1.35}
  .pn .qbox span{font-size:12px;color:var(--muted)}
  .pn .qbox i{font-style:normal;font-size:12px;font-weight:800;color:#2F5236}
  .pn .demo{border-radius:14px;padding:10px 14px;font-size:13px;font-weight:700;background:#FFF1DE;color:#8A4B12;line-height:1.4}
  .pn .empty{text-align:center;color:var(--muted);font-size:14px;padding:18px 6px;line-height:1.5}
  .pn .empty img{width:110px;height:110px;object-fit:contain;display:block;margin:0 auto 6px}
  .pn .fab{position:fixed;right:18px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:31;width:58px;height:58px;border-radius:50%;border:0;background:var(--burg);color:#fff;font-size:28px;font-weight:700;box-shadow:0 5px 0 #3E121B,0 10px 24px rgba(107,38,51,.25)}
  `;
  function injectCss() { if (document.getElementById('pncss')) return; const st = document.createElement('style'); st.id = 'pncss'; st.textContent = css; document.head.appendChild(st); }

  /* ---------- данные ---------- */
  function api(action, extra) { return window.dlApi(action, extra); }
  function load(quiet) {
    if (demo) { D = D || demoData(); draw(); return Promise.resolve(); }
    if (!quiet) { app().innerHTML = shell(`<div class="empty"><img src="mascot/read.svg" alt="">Загружаю учениц…</div>`); }
    return api('panel').then((r) => {
      if (!r || !r.ok) { app().innerHTML = shell(`<div class="empty"><img src="mascot/sad.svg" alt="">${esc((r && r.error) || 'Не получилось загрузить')}</div><button class="dbtn light" data-pact="reload">Обновить</button>`); return; }
      D = r; draw();
    }).catch(() => { app().innerHTML = shell(`<div class="empty"><img src="mascot/sad.svg" alt="">Нет связи с таблицей. Проверь интернет.</div><button class="dbtn light" data-pact="reload">Обновить</button>`); });
  }
  const isAdmin = () => D && D.role === 'admin';
  const stu = (id) => D.students.find((s) => s.id === id) || (D.rating || []).find((s) => s.id === id);
  const curName = (key) => { if (!key) return ''; if (key === 'admin') return 'Диля'; const c = D.curators.find((x) => x.nick.toLowerCase() === key.toLowerCase()); return c ? c.name : '@' + key; };
  const ptsOf = (sid, from) => (D.points || []).filter((p) => p.sid === sid && (!from || p.date >= from)).reduce((a, p) => a + p.pts, 0);
  function pctOf(s) { return s.avg == null ? null : s.avg; }
  function lateOf(s) { return (s.data && s.data.plan && s.data.plan.late) || 0; }
  function dueOf(s) { const d = s.data && s.data.plan && s.data.plan.due; return d == null ? s.total : Math.max(d, Math.min(s.done, s.total)); }
  function flags(s) {
    const f = []; const away = s.last ? diff(s.last.slice(0, 10), todayK()) : 99;
    if (away >= 3) f.push(['bad', away >= 99 ? 'еще не заходила' : 'не заходила ' + away + ' ' + pl(away, 'день', 'дня', 'дней')]);
    const lt = lateOf(s); if (lt >= 3) f.push([lt >= 8 ? 'bad' : '', 'отстает на ' + lt + ' ' + pl(lt, 'задание', 'задания', 'заданий')]);
    const p = pctOf(s); if (p != null && s.tests >= 2 && p < 60) f.push(['', 'тесты в среднем ' + p + '%']);
    const pend = pending().filter((x) => x.sid === s.id).length; if (pend) f.push(['gr', pend + ' ' + pl(pend, 'пересказ ждет', 'пересказа ждут', 'пересказов ждут') + ' проверки']);
    if (isAdmin() && !s.curator) f.push(['gr', 'без куратора']);
    if (!f.length && s.streak >= 3) f.push(['ok', '🔥 ' + s.streak + ' ' + pl(s.streak, 'день', 'дня', 'дней') + ' подряд']);
    return f;
  }
  /* пересказы, отмеченные ученицей, но еще без баллов */
  function pending() {
    const out = [];
    D.students.forEach((s) => {
      const rt = (s.data && s.data.retell) || {};
      Object.keys(rt).forEach((id) => {
        const [plan, sent] = rt[id]; if (!sent) return;
        const t = title(id);
        if ((D.points || []).some((p) => p.sid === s.id && p.type === 'Пересказ' && p.work === t)) return;
        const late = sent === '?' ? null : diff(plan, sent);
        out.push({ sid: s.id, name: s.name, id, t, plan, sent, sug: late == null ? null : late <= 0 ? 30 : late <= 2 ? 20 : 0 });
      });
    });
    return out.sort((a, b) => String(a.sent).localeCompare(String(b.sent)));
  }
  function missedRetells(s) {
    const rt = (s.data && s.data.retell) || {}, t = todayK();
    return Object.keys(rt).filter((id) => !rt[id][1] && diff(rt[id][0], t) >= 2);
  }

  /* ---------- оболочка ---------- */
  function shell(inner, nav) {
    return `<div class="pn" style="display:flex;flex-direction:column;min-height:100%"><div class="top"><img src="logo.jpg" alt=""><b>dilya.litra</b><span>${D ? (isAdmin() ? 'ПАНЕЛЬ ДИЛИ' : 'ПАНЕЛЬ КУРАТОРА') : 'ПАНЕЛЬ'}</span></div>
      <div class="scr ${nav ? 'nav' : ''}">${demo ? `<div class="demo">Это пример с выдуманными ученицами. Настоящие данные появятся, когда подключим таблицу.</div>` : ''}${inner}</div>${nav ? bnav() : ''}</div>`;
  }
  function bnav() {
    const it = [['list', '👩‍🎓', 'Ученицы'], ['check', '🗣️', 'Проверка'], ['pts', '🏆', 'Баллы'], ['more', '📊', 'Еще']];
    const n = pending().length;
    return `<nav class="bnav"><div>${it.map(([k, e, l]) => `<button class="${U.tab === k ? 'on' : ''}" data-ptab="${k}"><span>${e}${k === 'check' && n ? `<sup style="font-size:11px;background:var(--c);color:#fff;border-radius:99px;padding:1px 6px;margin-left:2px">${n}</sup>` : ''}</span>${l}</button>`).join('')}</div></nav>`;
  }
  const VW = {};

  /* --- ученицы --- */
  VW.list = () => {
    let list = D.students.slice();
    const q = U.q.trim().toLowerCase();
    if (q) list = list.filter((s) => (s.name + ' ' + (s.nick || '')).toLowerCase().includes(q));
    const fl = U.filter;
    if (fl === 'late') list = list.filter((s) => lateOf(s) >= 3);
    if (fl === 'away') list = list.filter((s) => !s.last || diff(s.last.slice(0, 10), todayK()) >= 3);
    if (fl === 'nocur') list = list.filter((s) => !s.curator);
    if (/^s\d+$/.test(fl)) list = list.filter((s) => s.stream === fl.slice(1));
    list.sort((a, b) => flags(b).filter((x) => x[0] === 'bad').length - flags(a).filter((x) => x[0] === 'bad').length || lateOf(b) - lateOf(a) || String(a.name).localeCompare(String(b.name)));
    const streams = [...new Set(D.students.map((s) => s.stream).filter(Boolean))].sort();
    const chips = [['all', 'Все ' + D.students.length], ['late', 'Отстают'], ['away', 'Не заходят']].concat(streams.map((s) => ['s' + s, s + ' поток'])).concat(isAdmin() ? [['nocur', 'Без куратора']] : []);
    return `<div><p class="lbl">${isAdmin() ? 'все ученицы' : 'мои ученицы'}</p><h1 class="ser" style="font-size:36px">Привет, ${esc(D.me.name)}!</h1></div>
      ${D.students.length ? `<input class="inp" data-pin="q" placeholder="🔎 Найти по имени" value="${esc(U.q)}">
      <div class="ptabs">${chips.map(([k, l]) => `<button class="chip ${fl === k ? 'on' : ''}" data-pfilter="${k}">${esc(l)}</button>`).join('')}</div>` : ''}
      ${list.length ? list.map(card).join('') : `<div class="empty"><img src="mascot/think.svg" alt="">${D.students.length ? 'Никого по этому фильтру' : isAdmin() ? 'Пока никто не открыл бота с планом. Как только ученица пройдет анкету, она появится здесь.' : 'Диля еще не закрепила за тобой учениц. Как только закрепит, они появятся здесь.'}</div>`}`;
  };
  function card(s) {
    const due = dueOf(s), p = due ? Math.min(100, Math.round(s.done / due * 100)) : 0, avg = pctOf(s);
    return `<button class="pst" data-psid="${esc(s.id)}">
      <div class="h"><b>${esc(s.name || 'Без имени')}</b>${s.stream ? `<span class="fl gr">${esc(s.stream)} поток</span>` : ''}<em>${esc(ago(s.last && s.last.slice(0, 10)))}</em></div>
      <div class="bar" style="height:9px"><i style="width:${p}%"></i></div>
      <div class="meta"><span>✅ ${s.done} из ${due} к сегодня</span><span>📊 ${avg == null ? 'тестов нет' : avg + '%'}</span><span>🔥 ${s.streak}</span><span>🏆 ${ptsOf(s.id, D.week)}</span>${isAdmin() ? `<span>👩‍🏫 ${esc(curName(s.curator) || 'нет')}</span>` : ''}</div>
      ${flags(s).length ? `<div class="flags">${flags(s).map(([c, t]) => `<span class="fl ${c}">${esc(t)}</span>`).join('')}</div>` : ''}
    </button>`;
  }

  /* --- карточка ученицы --- */
  VW.student = () => {
    const s = D.students.find((x) => x.id === U.sid); if (!s) return '<div class="empty">Ученица не найдена</div>';
    const d = s.data || {}, tests = d.tests || {}, rt = d.retell || {};
    const tk = Object.keys(tests).map((id) => ({ id, got: tests[id][0], max: tests[id][1], p: Math.round(tests[id][0] / (tests[id][1] || 1) * 100) })).sort((a, b) => a.p - b.p);
    const shown = U.showAllTests ? tk : tk.slice(0, 6);
    const pts = (D.points || []).filter((p) => p.sid === s.id).sort((a, b) => b.date.localeCompare(a.date));
    const wk = d.week || [];
    const pl2 = d.plan || {};
    const rtl = Object.keys(rt).sort((a, b) => rt[b][0].localeCompare(rt[a][0])).slice(0, 8);
    return `<div class="card center" style="display:flex;flex-direction:column;gap:6px">
        <p class="lbl">${esc([s.stream ? s.stream + ' поток' : '', pl2.cls].filter(Boolean).join(' · ') || 'ученица')}</p>
        <h1 class="ser" style="font-size:38px">${esc(s.name || 'Без имени')}</h1>
        ${s.nick ? `<a href="https://t.me/${esc(String(s.nick).replace('@', ''))}" style="font-weight:800;font-size:14px;text-decoration:none">${esc(s.nick)} · написать ✉️</a>` : '<span class="small">ник в Телеграме скрыт</span>'}
        <div class="tiles" style="align-self:stretch;margin-top:6px">
          <div class="tile"><b>✅ ${s.done}/${dueOf(s)}</b><span>заданий к сегодня</span></div>
          <div class="tile"><b>📊 ${pctOf(s) == null ? '-' : pctOf(s) + '%'}</b><span>средний тест (${s.tests})</span></div>
          <div class="tile"><b>🔥 ${s.streak}</b><span>серия</span></div>
          <div class="tile"><b>⏰ ${lateOf(s)}</b><span>просрочено</span></div>
          <div class="tile" style="background:var(--rose)"><b>🏆 ${ptsOf(s.id, D.week)}</b><span>баллов за неделю</span></div>
          <div class="tile" style="background:var(--rose)"><b>💎 ${ptsOf(s.id)}</b><span>баллов всего</span></div>
        </div>
        <p class="small" style="margin:4px 0 0">ЕНТ ${esc(hd(s.ent))}${s.goal ? ' · цель ' + esc(s.goal) + ' баллов' : ''}${pl2.wn > 0 ? ' · неделя ' + pl2.wn + ' из ' + pl2.weeks : ''} · весь план ${s.total ? Math.round(s.done / s.total * 100) : 0}% · заходила ${esc(ago(s.last && s.last.slice(0, 10)))}</p>
        ${(d.hard || []).length ? `<div class="flags" style="justify-content:center">${d.hard.map((h) => `<span class="fl gr">${esc(h)}</span>`).join('')}</div>` : ''}
      </div>
      <button class="dbtn" data-padd="${esc(s.id)}">➕ Поставить баллы</button>
      ${isAdmin() ? adminBox(s) : ''}
      <div class="sec"><b>Эта неделя</b><span>${wk.length} ${pl(wk.length, 'тема', 'темы', 'тем')}</span></div>
      <div class="card" style="padding:6px 14px">${wk.length ? wk.map((id) => { const t = tests[id]; const p = t ? Math.round(t[0] / (t[1] || 1) * 100) : null; return `<div class="ln"><div class="tt"><b>${esc(title(id))}</b><span>${p == null ? 'тест еще не решен' : 'тест: ' + t[0] + ' из ' + t[1]}</span>${p != null ? `<div class="mini ${p < 60 ? 'lo' : p >= 85 ? 'hi' : ''}"><i style="width:${p}%"></i></div>` : ''}</div>${p != null ? `<span class="num">${p}%</span>` : ''}</div>`; }).join('') : '<p class="lead" style="padding:8px 0">На этой неделе тем нет</p>'}</div>
      <div class="sec"><b>Пересказы</b><span>${missedRetells(s).length ? missedRetells(s).length + ' не отправлено' : ''}</span></div>
      <div class="card" style="padding:6px 14px">${rtl.length ? rtl.map((id) => { const [plan, sent] = rt[id]; const got = pts.find((p) => p.type === 'Пересказ' && p.work === title(id)); return `<div class="ln"><div class="tt"><b>${esc(title(id))}</b><span>по плану ${esc(hd(plan))}${sent ? ' · отправила ' + esc(hd(sent)) : ''}</span></div>${got ? `<span class="num">+${got.pts}</span>` : sent ? `<button class="chip sm" data-ptab="check">проверить</button>` : diff(plan, todayK()) >= 2 ? '<span class="fl bad">нет</span>' : '<span class="fl">ждем</span>'}</div>`; }).join('') : '<p class="lead" style="padding:8px 0">Пересказов по плану пока не было</p>'}</div>
      <div class="sec"><b>Тесты</b><span>сначала слабые</span></div>
      <div class="card" style="padding:6px 14px">${shown.length ? shown.map((t) => `<div class="ln"><div class="tt"><b>${esc(title(t.id))}</b><span>${t.got} из ${t.max}</span><div class="mini ${t.p < 60 ? 'lo' : t.p >= 85 ? 'hi' : ''}"><i style="width:${t.p}%"></i></div></div><span class="num">${t.p}%</span></div>`).join('') : '<p class="lead" style="padding:8px 0">Тестов пока нет</p>'}
        ${tk.length > 6 && !U.showAllTests ? `<button class="chip sm" style="width:100%;margin:6px 0" data-pact="alltests">Показать все ${tk.length}</button>` : ''}</div>
      <div class="sec"><b>Ошибки</b><span>в каких вопросах путается</span></div>
      <div id="pwrong" style="display:flex;flex-direction:column;gap:6px">${wrongBlock(topWrong([s]), 5)}</div>
      <div class="sec"><b>Баллы</b><span>${pts.length} ${pl(pts.length, 'запись', 'записи', 'записей')}</span></div>
      <div class="card" style="padding:6px 14px">${pts.length ? pts.map(ptLine).join('') : '<p class="lead" style="padding:8px 0">Баллов пока нет</p>'}</div>`;
  };
  function adminBox(s) {
    const opts = [['', 'нет']].concat([['admin', 'Диля']]).concat(D.curators.filter((c) => c.nick !== 'admin').map((c) => [c.nick.toLowerCase(), c.name]));
    const streams = ['2', '3', '4'];
    return `<div class="card" style="display:flex;flex-direction:column;gap:10px">
      <b style="font-size:14px;color:var(--ink)">Куратор</b>
      <div class="pick">${opts.map(([k, l]) => `<button class="chip sm ${String(s.curator || '').toLowerCase() === k ? 'on' : ''}" data-pcur="${esc(k)}">${esc(l)}</button>`).join('')}</div>
      <b style="font-size:14px;color:var(--ink)">Поток</b>
      <div class="pick">${streams.concat(s.stream && !streams.includes(s.stream) ? [s.stream] : []).map((k) => `<button class="chip sm ${s.stream === k ? 'on' : ''}" data-pstream="${k}">${k} поток</button>`).join('')}<button class="chip sm ${!s.stream ? 'on' : ''}" data-pstream="">без потока</button></div>
    </div>`;
  }
  function ptLine(p) {
    const s = stu(p.sid); const mine = isAdmin() || p.byKey === (D.me.key || '');
    return `<div class="ln"><span style="font-size:20px">${TICON[p.type] || '✨'}</span><div class="tt"><b>${esc(p.type)}${p.work ? ': ' + esc(p.type === 'Тест' ? title(p.work) : p.work) : ''}</b><span>${esc(hd(p.date))}${U.scr !== 'student' && s ? ' · ' + esc(s.name) : ''}${p.by ? ' · ' + esc(p.by) : ''}${p.note ? ' · ' + esc(p.note) : ''}</span></div><span class="num ${p.pts < 0 ? 'neg' : ''}">${p.pts > 0 ? '+' : ''}${p.pts}</span>${mine ? `<button class="x" data-pdel="${esc(p.id)}" aria-label="Удалить">✕</button>` : ''}</div>`;
  }

  /* --- проверка пересказов --- */
  VW.check = () => {
    const list = pending();
    const missed = []; D.students.forEach((s) => missedRetells(s).forEach((id) => missed.push({ s, id })));
    return `<div><p class="lbl">пересказы</p><h1 class="ser" style="font-size:36px">На проверку</h1></div>
      <p class="lead">Ученица ставит галочку в плане, когда отправила голосовое. Послушай и поставь баллы. Зеленая кнопка: что подходит по времени отправки.</p>
      ${list.length ? list.map((x, i) => `<div class="rv">
        <div class="top2"><b>${esc(x.name)}</b><span>${esc(x.t)}</span></div>
        <span class="small" style="text-align:left">по плану ${esc(hd(x.plan))} · отправила ${esc(hd(x.sent))}</span>
        <div class="btns">${[30, 20, 0].map((v) => `<button class="chip ${x.sug === v ? 'sug' : ''}" data-prv="${i}" data-v="${v}">${v ? '+' + v : '0'}</button>`).join('')}</div>
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:700;color:var(--burg)"><input type="checkbox" data-p5="${i}" ${U['five' + i] ? 'checked' : ''} style="width:20px;height:20px;accent-color:#8E3442"> все 5 шагов и вовремя: еще +10</label>
      </div>`).join('') : `<div class="empty"><img src="mascot/happy.svg" alt="">Все пересказы проверены 💗</div>`}
      ${missed.length ? `<div class="sec"><b>Не отправили</b><span>прошло 2+ дня</span></div><div class="card" style="padding:6px 14px">${missed.slice(0, 30).map(({ s, id }) => `<div class="ln"><div class="tt"><b>${esc(s.name)}</b><span>${esc(title(id))} · по плану ${esc(hd(s.data.retell[id][0]))}</span></div>${s.nick ? `<a class="chip sm" style="display:flex;align-items:center;text-decoration:none" href="https://t.me/${esc(String(s.nick).replace('@', ''))}">написать</a>` : ''}</div>`).join('')}</div>` : ''}`;
  };

  /* --- баллы: добавить --- */
  function newForm(sid) { return { sids: sid ? [sid] : [], type: 'Зачет', pts: '', work: '', note: '', date: todayK() }; }
  VW.add = () => {
    const F = U.F; const pre = PRESETS[F.type] || [];
    const groups = {}; D.students.forEach((s) => { const g = s.stream ? s.stream + ' поток' : 'без потока'; (groups[g] = groups[g] || []).push(s); });
    const works = (typeof LESSONS !== 'undefined' ? LESSONS : []).map((l) => l.title);
    return `<div><p class="lbl">баллы</p><h1 class="ser" style="font-size:36px">Поставить баллы</h1></div>
      <div class="card" style="display:flex;flex-direction:column;gap:12px">
        <div class="q"><b>Кому? <span style="font-weight:600;color:var(--muted)">можно несколько</span></b>
          ${Object.keys(groups).sort().map((g) => `<div style="display:flex;flex-direction:column;gap:6px"><div style="display:flex;justify-content:space-between;align-items:center"><span class="lbl" style="font-size:10.5px">${esc(g)}</span><button class="chip sm" data-pallg="${esc(g)}" style="min-height:28px;font-size:11.5px">все</button></div><div class="pick">${groups[g].sort((a, b) => String(a.name).localeCompare(String(b.name))).map((s) => `<button class="chip sm ${F.sids.includes(s.id) ? 'on' : ''}" data-pfs="${esc(s.id)}">${esc(s.name || 'без имени')}</button>`).join('')}</div></div>`).join('')}
        </div>
        <div class="q"><b>За что?</b><div class="pick">${D.types.map((t) => `<button class="chip sm ${F.type === t ? 'on' : ''}" data-pft="${esc(t)}">${TICON[t] || ''} ${esc(t)}</button>`).join('')}</div></div>
        <div class="q"><b>Сколько баллов?</b>
          ${pre.length ? `<div class="pick">${pre.map(([v, l]) => `<button class="chip sm ${String(F.pts) === String(v) ? 'on' : ''}" data-pfp="${v}">${v > 0 ? '+' : ''}${v}${l ? ' · ' + esc(l) : ''}</button>`).join('')}</div>` : ''}
          <input class="inp" data-pin="pts" inputmode="numeric" placeholder="${F.type === 'Зачет' ? 'Например, 135 (150 минус ошибки)' : 'Число, можно с минусом'}" value="${esc(F.pts)}"></div>
        <label class="q"><b>Произведение <span style="font-weight:600;color:var(--muted)">если нужно</span></b><input class="inp" data-pin="work" list="pworks" value="${esc(F.work)}" placeholder="Например, Мцыри"><datalist id="pworks">${works.map((w) => `<option value="${esc(w)}">`).join('')}</datalist></label>
        <label class="q"><b>Комментарий</b><input class="inp" data-pin="note" value="${esc(F.note)}" placeholder="Например, путала имена героев"></label>
        <label class="q"><b>Дата</b><input class="inp" type="date" data-pin="date" value="${esc(F.date)}"></label>
      </div>
      <button class="dbtn" data-pact="savepts" ${F.sids.length && F.pts !== '' && !isNaN(Number(F.pts)) ? '' : 'disabled'}>Поставить${F.sids.length > 1 ? ' ' + F.sids.length + ' ученицам' : ''}</button>`;
  };
  /* --- баллы: рейтинг и история --- */
  VW.pts = () => {
    const streams = [...new Set((D.rating || D.students).map((s) => s.stream).filter(Boolean))].sort();
    let list = (D.rating || D.students).slice();
    if (U.rStream !== 'all') list = list.filter((s) => s.stream === U.rStream);
    const src = D.ratingPts || D.points || [];
    const sum = (id) => src.filter((p) => p.sid === id && (!U.rWeek || p.date >= D.week)).reduce((a, p) => a + p.pts, 0);
    list = list.map((s) => ({ s, v: sum(s.id) })).sort((a, b) => b.v - a.v);
    const recent = (D.points || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 25);
    return `<div><p class="lbl">рейтинг ${U.rWeek ? 'недели с ' + esc(hd(D.week)) : 'за все время'}</p><h1 class="ser" style="font-size:36px">Баллы</h1></div>
      <div class="ptabs"><button class="chip ${U.rWeek ? 'on' : ''}" data-prw="1">Неделя</button><button class="chip ${!U.rWeek ? 'on' : ''}" data-prw="0">Все время</button>
        <button class="chip ${U.rStream === 'all' ? 'on' : ''}" data-prs="all">Все потоки</button>${streams.map((s) => `<button class="chip ${U.rStream === s ? 'on' : ''}" data-prs="${esc(s)}">${esc(s)} поток</button>`).join('')}</div>
      ${list.length ? list.map((x, i) => `<div class="rk ${i < 3 && x.v > 0 ? 'top' : ''}"><span class="n">${i < 3 && x.v > 0 ? ['👑', '🥈', '🥉'][i] : i + 1}</span><b>${esc(x.s.name || 'без имени')}${x.s.stream && U.rStream === 'all' ? ` <small style="color:var(--muted);font-weight:700">${esc(x.s.stream)} п.</small>` : ''}</b><em>${x.v}</em></div>`).join('') : '<div class="empty">Пока пусто</div>'}
      <div class="sec"><b>Последние записи</b><span>${isAdmin() ? 'все' : 'твоих учениц'}</span></div>
      <div class="card" style="padding:6px 14px">${recent.length ? recent.map(ptLine).join('') : '<p class="lead" style="padding:8px 0">Баллов пока нет</p>'}</div>
      <button class="fab" data-padd="" aria-label="Поставить баллы">+</button>`;
  };

  /* --- еще: трудные вопросы, кураторы --- */
  function topWrong(list) {
    const agg = {};
    list.forEach((s) => { const w = (s.data && s.data.wrong) || {}; Object.keys(w).forEach((id) => Object.keys(w[id]).forEach((qi) => { const k = id + ':' + qi; agg[k] = agg[k] || { id, qi: +qi, n: 0, who: 0 }; agg[k].n += w[id][qi]; agg[k].who++; })); });
    return Object.values(agg).sort((a, b) => b.who - a.who || b.n - a.n);
  }
  const QC = {};
  function qText(id) { if (QC[id]) return QC[id]; QC[id] = fetch('data/l/' + id + '.json').then((r) => r.json()).then((d) => d.questions || []).catch(() => []); return QC[id]; }
  function wrongBlock(items, n) {
    if (!items.length) return '<div class="card"><p class="lead">Ошибок пока нет</p></div>';
    const top = items.slice(0, n);
    setTimeout(() => fillWrong(top), 0);
    return top.map((w, i) => `<div class="qbox" data-wq="${i}"><span>${esc(title(w.id))} · вопрос ${w.qi + 1} · ${w.who > 1 || U.scr === 'more' ? w.who + ' ' + pl(w.who, 'ученица', 'ученицы', 'учениц') + ', ' : ''}${w.n} ${pl(w.n, 'ошибка', 'ошибки', 'ошибок')}</span><b>…</b></div>`).join('');
  }
  function fillWrong(top) {
    top.forEach((w, i) => qText(w.id).then((qs) => {
      const el = document.querySelector(`.qbox[data-wq="${i}"]`); if (!el) return; const q = qs[w.qi];
      if (!q) { el.querySelector('b').textContent = 'Вопрос не найден'; return; }
      el.querySelector('b').textContent = q.text;
      const ans = q.type === 'match' ? '' : (q.right || []).map((r) => q.opts && q.opts[r]).filter(Boolean).join('; ');
      if (ans) el.insertAdjacentHTML('beforeend', `<i>Верно: ${esc(ans)}</i>`);
    }));
  }
  VW.more = () => {
    const cur = D.curators;
    return `<div><p class="lbl">по всем ${isAdmin() ? 'ученицам' : 'моим ученицам'}</p><h1 class="ser" style="font-size:36px">Трудные вопросы</h1></div>
      <p class="lead">Где ошибается больше всего учениц. Хорошая тема для практики или разбора.</p>
      <div style="display:flex;flex-direction:column;gap:6px">${wrongBlock(topWrong(D.students), 12)}</div>
      ${isAdmin() ? `<div class="sec"><b>Кураторы</b><span>${cur.length}</span></div>
      <div class="card" style="padding:6px 14px">${cur.filter((c) => c.nick !== 'admin').length ? cur.filter((c) => c.nick !== 'admin').map((c) => { const n = D.students.filter((s) => String(s.curator).toLowerCase() === c.nick.toLowerCase()).length; return `<div class="ln"><div class="tt"><b>${esc(c.name)}</b><span>@${esc(c.nick)} · ${n} ${pl(n, 'ученица', 'ученицы', 'учениц')} · ${c.id ? 'панель открывала ✓' : 'еще не открывала бота'}</span></div><button class="x" data-pcdel="${esc(c.nick)}" aria-label="Убрать">✕</button></div>`; }).join('') : '<p class="lead" style="padding:8px 0">Кураторов пока нет</p>'}</div>
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <b style="font-size:14px;color:var(--ink)">Добавить куратора</b>
        <input class="inp" id="pcn" placeholder="Имя, например Аружан">
        <input class="inp" id="pcu" placeholder="Ник в Телеграме, например @aruzhan_k" autocapitalize="off">
        <button class="dbtn light" data-pact="addcur">Добавить</button>
        <p class="small" style="margin:0;text-align:left">Куратору нужно открыть @dilya_litra_bot и нажать кнопку «Курс dilya.litra». Вместо плана у нее откроется эта панель, только со своими ученицами. Учениц закрепляешь в карточке ученицы.</p>
      </div>` : ''}
      <button class="dbtn light" data-pact="student">👀 Открыть приложение как ученица</button>`;
  };

  /* ---------- рисование ---------- */
  function draw() {
    if (!P.active) return;
    const nav = U.scr !== 'student' && U.scr !== 'add';
    app().innerHTML = shell(VW[U.scr](), nav);
    if (tgw && tgw.BackButton) { try { U.stack.length ? tgw.BackButton.show() : tgw.BackButton.hide(); } catch (e) {} }
  }
  function goTo(scr, keep) { if (keep) U.stack.push(U.scr); else U.stack = []; U.scr = scr; draw(); window.scrollTo(0, 0); }

  /* ---------- запись ---------- */
  function write(action, body, local) {
    local(); draw();
    if (demo) { toast('В примере ничего не сохраняется'); return Promise.resolve(); }
    return api(action, body).then((r) => {
      if (!r || !r.ok) { toast((r && r.error) || 'Не сохранилось'); return load(true); }
      if (r.ids && body.items) { /* подставить настоящие id */ load(true); }
    }).catch(() => { toast('Нет связи, попробуй еще раз'); load(true); });
  }
  function addPts(items) {
    const tmp = items.map((it) => Object.assign({ id: 'tmp' + Math.random(), by: D.me.name, byKey: D.me.key }, it));
    return write('points', { items }, () => { D.points = (D.points || []).concat(tmp); if (D.ratingPts) D.ratingPts = D.ratingPts.concat(tmp); });
  }

  /* ---------- клики и ввод ---------- */
  function onClick(e) {
    if (!P.active) return;
    const b = e.target.closest('button,a,input[type=checkbox]'); if (!b) return;
    const d = b.dataset;
    if (d.ptab) { U.tab = d.ptab; haptic(); goTo(d.ptab); return; }
    if (d.pfilter) { U.filter = d.pfilter; haptic(); draw(); return; }
    if (d.psid) { U.sid = d.psid; U.showAllTests = false; haptic(); goTo('student', true); return; }
    if (d.padd !== undefined) { U.F = newForm(d.padd); haptic(); goTo('add', true); return; }
    if (d.pfs) { const F = U.F; F.sids = F.sids.includes(d.pfs) ? F.sids.filter((x) => x !== d.pfs) : F.sids.concat(d.pfs); haptic(); keepScroll(draw); return; }
    if (d.pallg) { const ids = D.students.filter((s) => (s.stream ? s.stream + ' поток' : 'без потока') === d.pallg).map((s) => s.id); const F = U.F; const all = ids.every((x) => F.sids.includes(x)); F.sids = all ? F.sids.filter((x) => !ids.includes(x)) : [...new Set(F.sids.concat(ids))]; haptic(); keepScroll(draw); return; }
    if (d.pft) { U.F.type = d.pft; U.F.pts = ''; haptic(); keepScroll(draw); return; }
    if (d.pfp !== undefined) { U.F.pts = d.pfp; if (U.F.type === 'Зачет' && d.pfp !== '150') U.F.note = U.F.note || ''; haptic(); keepScroll(draw); return; }
    if (d.prw) { U.rWeek = d.prw === '1'; haptic(); draw(); return; }
    if (d.prs) { U.rStream = d.prs; haptic(); draw(); return; }
    if (d.p5 !== undefined) { U['five' + d.p5] = b.checked; return; }
    if (d.prv !== undefined) {
      const x = pending()[+d.prv]; if (!x) return; const v = +d.v; const five = !!U['five' + d.prv];
      const items = [{ sid: x.sid, type: 'Пересказ', pts: v, work: x.t, date: x.sent === '?' ? todayK() : x.sent, note: '' }];
      if (five && v > 0) items.push({ sid: x.sid, type: 'Пересказ', pts: 10, work: x.t + ' (5 шагов)', date: items[0].date, note: 'все 5 шагов вовремя' });
      Object.keys(U).filter((k) => k.startsWith('five')).forEach((k) => delete U[k]);
      haptic('ok'); addPts(items); toast(x.name + ': ' + (v + (five && v > 0 ? 10 : 0) > 0 ? '+' : '') + (v + (five && v > 0 ? 10 : 0)) + ' 💗'); return;
    }
    if (d.pdel) { confirmBox('Удалить эту запись?', () => write('unpoint', { id: d.pdel }, () => { D.points = D.points.filter((p) => p.id !== d.pdel); if (D.ratingPts) D.ratingPts = D.ratingPts.filter((p) => p.id !== d.pdel); })); return; }
    if (d.pcur !== undefined) { const s = D.students.find((x) => x.id === U.sid); haptic('ok'); write('assign', { sid: U.sid, curator: d.pcur }, () => { s.curator = d.pcur; }); toast(d.pcur ? 'Куратор: ' + curName(d.pcur) : 'Куратор снят'); return; }
    if (d.pstream !== undefined) { const s = D.students.find((x) => x.id === U.sid); haptic('ok'); write('assign', { sid: U.sid, stream: d.pstream }, () => { s.stream = d.pstream; }); return; }
    if (d.pcdel) { confirmBox('Убрать куратора @' + d.pcdel + '? Ученицы останутся, их можно закрепить за другим куратором.', () => write('curator', { nick: d.pcdel, remove: true }, () => { D.curators = D.curators.filter((c) => c.nick !== d.pcdel); })); return; }
    if (d.pact === 'reload') { load(); return; }
    if (d.pact === 'alltests') { U.showAllTests = true; keepScroll(draw); return; }
    if (d.pact === 'student') { P.close(); return; }
    if (d.pact === 'addcur') {
      const name = document.getElementById('pcn').value.trim(); const nick = document.getElementById('pcu').value.trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
      if (!/^[A-Za-z0-9_]{4,32}$/.test(nick)) { toast('Проверь ник: латиница, цифры, _'); return; }
      write('curator', { nick, name }, () => { D.curators = D.curators.filter((c) => c.nick.toLowerCase() !== nick.toLowerCase()).concat([{ nick, name: name || '@' + nick, id: '', role: 'curator' }]); }); haptic('ok'); return;
    }
    if (d.pact === 'savepts') {
      const F = U.F; const v = Number(F.pts); if (!F.sids.length || isNaN(v)) return;
      const items = F.sids.map((sid) => ({ sid, type: F.type, pts: v, work: F.work.trim(), note: F.note.trim(), date: F.date || todayK() }));
      haptic('ok'); addPts(items); toast('Готово: ' + (v > 0 ? '+' : '') + v + (items.length > 1 ? ' × ' + items.length : '') + ' 💗');
      back(); return;
    }
  }
  function onInput(e) {
    if (!P.active) return; const k = e.target.dataset.pin; if (!k) return;
    if (k === 'q') { U.q = e.target.value; const pos = e.target.selectionStart; draw(); const i = document.querySelector('[data-pin="q"]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } return; }
    U.F[k] = e.target.value;
    if (k === 'pts') { const b = document.querySelector('[data-pact="savepts"]'); if (b) b.disabled = !(U.F.sids.length && U.F.pts !== '' && !isNaN(Number(U.F.pts))); }
  }
  function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }
  function back() { if (U.stack.length) { U.scr = U.stack.pop(); draw(); window.scrollTo(0, 0); } }

  /* ---------- пример данных ---------- */
  function demoData() {
    const names = ['Азиза', 'Мадина', 'Айлин', 'Дана', 'Камила', 'Алина', 'Сабина', 'Жансая', 'Арайлым', 'Томирис', 'Амина', 'Аружан', 'Инкар', 'Дильназ'];
    const ids = (typeof LESSONS !== 'undefined' ? LESSONS : []).map((l) => l.id).filter((id) => LES[id] && LES[id].max);
    const t0 = new Date(); const back = (n) => { const x = new Date(t0); x.setDate(x.getDate() - n); return dk(x); };
    const mon = new Date(t0); mon.setDate(mon.getDate() - (mon.getDay() + 6) % 7);
    const curators = [{ nick: 'aigerim_cur', name: 'Айгерим', id: '1', role: 'curator' }, { nick: 'sabina_cur', name: 'Сабина', id: '2', role: 'curator' }, { nick: 'admin', name: 'Диля', id: '0', role: 'admin' }];
    const students = names.map((n, i) => {
      const off = (i * 7) % 60; const wk = ids.slice(30 + off, 35 + off); const tests = {}; const wrong = {};
      ids.slice(off, off + 6 + (i % 5)).concat(wk.slice(0, i % 4)).forEach((id, j) => { const m = LES[id].max; tests[id] = [Math.max(6, m - ((i * 3 + j * 5) % 18)), m]; if (j % 2 === 0) wrong[id] = { [(i + j) % 12]: 1 + (j % 3), [(j * 3) % 20]: 1 }; });
      wrong[ids[0]] = { 3: 2 }; if (i % 2) wrong.revizor = { 5: 1 };
      const retell = {}; wk.slice(0, 3).forEach((id, j) => { const plan = back(4 - j); retell[id] = [plan, (i + j) % 4 === 3 ? '' : back(Math.max(0, 4 - j - (i % 3)))]; });
      const total = 40 + i * 2, done = Math.min(total, 6 + i * 3 - (i % 4) * 2);
      return { id: 'd' + i, name: n + ' ' + 'АБДЖКМНСТ'[i % 9] + '.', nick: i % 5 === 4 ? '' : '@' + ['aziza', 'madina', 'ailin', 'dana', 'kamila', 'alina', 'sabina', 'zhansaya', 'arailym', 'tomiris', 'amina', 'aruzhan', 'inkar', 'dilnaz'][i] + '_' + (10 + i),
        stream: ['2', '3', '4'][i % 3], curator: i === 13 ? '' : ['aigerim_cur', 'sabina_cur', 'admin'][i % 3], last: back(i % 6 === 5 ? 5 + i % 3 : i % 3) + ' 18:30', started: back(30), streak: i % 6 === 5 ? 0 : 1 + (i * 5) % 14, xp: 200 + i * 37,
        done, total, tests: Object.keys(tests).length, avg: Math.round(Object.values(tests).reduce((a, t) => a + t[0] / t[1], 0) / Object.keys(tests).length * 100), goal: 40 + (i % 5) * 2, ent: '2027-06-10',
        data: { tests, wrong, retell, week: wk, hard: ['👤 Биографии авторов', '🔗 Задания на соответствие', '📅 Даты и факты'].slice(0, i % 4), plan: { late: (i * 5) % 11, due: done + (i * 5) % 11, wn: 3 + i % 4, weeks: 26, cls: i % 2 ? '11 класс' : '10 класс' } } };
    });
    const points = []; let k = 0;
    students.forEach((s, i) => {
      points.push({ id: 'p' + k++, date: dk(new Date(mon.getTime() + 864e5 * 5)) <= dk(t0) ? dk(new Date(mon.getTime() + 864e5 * 5)) : back(2), sid: s.id, type: 'Зачет', pts: 150 - (i * 13) % 60, work: '', note: i % 3 ? '' : 'путала даты', by: curName.call(null, ''), byKey: s.curator });
      points.push({ id: 'p' + k++, date: back(8), sid: s.id, type: 'Практика', pts: i % 7 === 3 ? -50 : 150, work: '', note: '', by: 'Диля', byKey: 'admin' });
      const r = s.data.retell; const first = Object.keys(r)[0];
      if (first && r[first][1]) points.push({ id: 'p' + k++, date: r[first][1], sid: s.id, type: 'Пересказ', pts: 30, work: title(first), note: '', by: 'Айгерим', byKey: s.curator });
    });
    students.forEach((s, i) => {
      Object.keys(s.data.tests).forEach((id, j) => { const [g, m] = s.data.tests[id]; points.push({ id: 'p' + k++, date: back((i + j * 2) % 9), sid: s.id, type: 'Тест', pts: Math.round(20 * g / m), work: id, note: g + ' из ' + m, by: 'авто', byKey: 'auto' }); });
      const rg = 60 - (i * 7) % 25; points.push({ id: 'p' + k++, date: back(3 + i % 2), sid: s.id, type: 'РТ', pts: rg, work: 'Неделя 10', note: rg + ' из 60 верных', by: 'авто', byKey: 'auto' });
    });
    points.forEach((p) => { if (!p.by) p.by = 'Айгерим'; });
    return { ok: true, role: 'admin', me: { id: '0', key: 'admin', name: 'Диля' }, curators, students, points, rating: null, ratingPts: null, week: dk(mon), types: ['Пересказ', 'Пятничный повтор', 'Зачет', 'Практика', 'Другое'] };
  }

  /* ---------- снаружи ---------- */
  const P = {
    active: false,
    open(o) {
      demo = !!(o && o.demo); injectCss();
      if (!P.active) { P.active = true; document.addEventListener('click', onClick); document.addEventListener('input', onInput); }
      U.scr = 'list'; U.tab = 'list'; U.stack = []; window.scrollTo(0, 0);
      if (D && !demo) { draw(); load(true); } else load();
    },
    close() {
      P.active = false; document.removeEventListener('click', onClick); document.removeEventListener('input', onInput);
      if (tgw && tgw.BackButton) { try { tgw.BackButton.hide(); } catch (e) {} }
      if (typeof window.dlRender === 'function') window.dlRender();
    },
    back() { back(); },
  };
  window.Panel = P;
})();
