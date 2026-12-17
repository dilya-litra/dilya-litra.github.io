/* =====================================================================
   dilya.litra · сервер для панели кураторов
   Где лежит: Google Таблица → Расширения → Apps Script
   Что делает:
     1) принимает прогресс учениц из бота (план, тесты, пересказы)
     2) отдает панель тебе и кураторам (только по их Телеграму)
     3) хранит баллы: пересказы, зачеты, практики (ставит куратор)
     4) сам начисляет баллы за тесты и РТ (первая попытка, по верным ответам)
   Токен бота НЕ пишется в код: он хранится в «Свойствах скрипта» (BOT_TOKEN)
   ===================================================================== */

const ADMIN_IDS_DEFAULT = '7280220015';   // твой Телеграм
const ADMIN_NICKS = ['zhannikkd'];          // твой ник (на случай, если id другой)
const CURATORS_START = [['@mdrvkx', 'Айгерим', '3']];   // Сабину добавишь в панели: Еще → Добавить куратора
const SH = { st: 'Ученицы', cu: 'Кураторы', pt: 'Баллы' };
const HEAD = {
  st: ['tg_id', 'Имя', 'Ник', 'Поток', 'Куратор', 'Начала', 'Последний заход', 'Серия', 'Опыт', 'Заданий сделано', 'Заданий всего', 'Тестов', 'Средний % тестов', 'Цель', 'ЕНТ', 'Данные'],
  cu: ['Ник', 'tg_id', 'Имя', 'Роль', 'Потоки'],
  pt: ['id', 'Дата', 'tg_id', 'Ученица', 'Тип', 'Баллы', 'Произведение', 'Комментарий', 'Поставил', 'Записано', 'Кто (ключ)'],
};
const TYPES = ['Пересказ', 'Пятничный повтор', 'Зачет', 'Практика', 'Тест', 'РТ', 'Другое'];
const MANUAL = ['Пересказ', 'Пятничный повтор', 'Зачет', 'Практика', 'Другое'];   // эти ставит куратор
const TEST_MAX = 20;   // тест по уроку: до 20 баллов по верным ответам
const RT_MAX = 60;     // рабочая тетрадь: до 60 баллов по верным ответам

/* ---------- запуск один раз ---------- */
function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(SH).forEach((k) => {
    let s = ss.getSheetByName(SH[k]);
    if (!s) s = ss.insertSheet(SH[k]);
    if (s.getLastRow() === 0) {
      s.appendRow(HEAD[k]);
      s.getRange(1, 1, 1, HEAD[k].length).setFontWeight('bold').setBackground('#F6E7E5');
      s.setFrozenRows(1);
    }
  });
  const cu = SpreadsheetApp.getActive().getSheetByName(SH.cu);
  const have = cu.getDataRange().getValues().map((r) => String(r[0]).toLowerCase());
  CURATORS_START.forEach(([nick, name, streams]) => { if (have.indexOf(nick.toLowerCase()) < 0) cu.appendRow([nick, '', name, 'curator', streams || '']); });
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('ADMIN_IDS')) p.setProperty('ADMIN_IDS', ADMIN_IDS_DEFAULT);
  if (!p.getProperty('BOT_TOKEN')) Logger.log('⚠️ Добавь BOT_TOKEN: Настройки проекта → Свойства скрипта');
  else Logger.log('Готово! Теперь Развернуть → Новое развертывание → Веб-приложение');
}

/* ---------- вход ---------- */
function doGet() { return out({ ok: true, hello: 'dilya.litra' }); }
function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: false, error: 'bad json' }); }
  const user = checkInit(req.init);
  if (!user) return out({ ok: false, error: 'Открой через бота @dilya_litra_bot' });
  if (req.action === 'pdf') return out(sendPdf(user, req.id, req.name));
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const who = roleOf(user);
    const a = req.action;
    if (a === 'hello') return out(Object.assign({ ok: true, role: who.role, name: who.name }, who.role === 'student' ? myDays(user) : {}));
    if (a === 'sync') return out(sync(user, req.data || {}));
    if (a === 'rt') { autoPoints(String(user.id), String(user.first_name || ''), { rt: { [req.week]: [0, req.g, req.m] } }); return out({ ok: true }); }
    if (a === 'board') return out(board(user));
    if (who.role === 'student') return out({ ok: false, error: 'Нет доступа' });
    if (a === 'panel') return out(panel(who));
    if (a === 'points') return out(addPoints(who, req));
    if (a === 'unpoint') return out(delPoints(who, req.id));
    if (who.role !== 'admin') return out({ ok: false, error: 'Только для Дили' });
    if (a === 'assign') return out(assign(req));
    if (a === 'curator') return out(curator(req));
    return out({ ok: false, error: 'unknown action' });
  } catch (x) {
    return out({ ok: false, error: String(x && x.message || x) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- проверка, что запрос правда из Телеграма ---------- */
function checkInit(init) {
  if (!init || typeof init !== 'string') return null;
  const token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  if (!token) return null;
  const pairs = {};
  init.split('&').forEach((kv) => {
    const i = kv.indexOf('=');
    if (i > 0) pairs[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
  });
  const hash = pairs.hash; if (!hash) return null;
  const dcs = Object.keys(pairs).filter((k) => k !== 'hash').sort().map((k) => k + '=' + pairs[k]).join('\n');
  const secret = Utilities.computeHmacSha256Signature(Utilities.newBlob(token).getBytes(), Utilities.newBlob('WebAppData').getBytes());
  const sig = Utilities.computeHmacSha256Signature(Utilities.newBlob(dcs).getBytes(), secret);
  const hex = sig.map((b) => ('0' + (b & 255).toString(16)).slice(-2)).join('');
  if (hex !== hash) return null;
  const age = Date.now() / 1000 - Number(pairs.auth_date || 0);
  if (age > 60 * 60 * 24 * 30) return null;   // ссылка старше месяца
  try { return JSON.parse(pairs.user); } catch (x) { return null; }
}

/* ---------- роли ---------- */
function admins() { return String(PropertiesService.getScriptProperties().getProperty('ADMIN_IDS') || ADMIN_IDS_DEFAULT).split(/[,\s]+/).filter(String); }
function roleOf(u) {
  const id = String(u.id);
  if (admins().indexOf(id) >= 0 || ADMIN_NICKS.indexOf(String(u.username || '').toLowerCase()) >= 0) return { role: 'admin', id, key: 'admin', name: 'Диля' };
  const s = sheet('cu'), v = s.getDataRange().getValues();
  const nick = String(u.username || '').toLowerCase();
  for (let r = 1; r < v.length; r++) {
    const rn = String(v[r][0]).replace('@', '').toLowerCase();
    if (String(v[r][1]) === id || (nick && rn === nick)) {
      if (String(v[r][1]) !== id) s.getRange(r + 1, 2).setValue(id);
      const nm = v[r][2] || u.first_name || rn;
      if (!v[r][2]) s.getRange(r + 1, 3).setValue(nm);
      return { role: v[r][3] === 'admin' ? 'admin' : 'curator', id, key: rn, name: nm };
    }
  }
  return { role: 'student', id, name: u.first_name || '' };
}

/* ---------- таблицы ---------- */
function sheet(k) {
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(SH[k]);
  if (!s) { setup(); s = ss.getSheetByName(SH[k]); }
  return s;
}
function rows(k) {
  const v = sheet(k).getDataRange().getValues(); const h = HEAD[k];
  return v.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((c, j) => { o[c] = r[j]; }); return o; });
}
function tz() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone(); }
function fmtDate(d) { return d instanceof Date ? Utilities.formatDate(d, tz(), 'yyyy-MM-dd') : String(d || '').slice(0, 10); }
function fmtDT(d) { return d instanceof Date ? Utilities.formatDate(d, tz(), 'yyyy-MM-dd HH:mm') : String(d || ''); }
function now() { return Utilities.formatDate(new Date(), 'Asia/Almaty', 'yyyy-MM-dd HH:mm'); }

/* ---------- ученица присылает прогресс ---------- */
function sync(u, d) {
  const s = sheet('st'), id = String(u.id);
  const list = rows('st'); let row = list.find((r) => String(r.tg_id) === id);
  const nick = u.username ? '@' + u.username : '';
  const t = d.tests || {}; const tk = Object.keys(t);
  const avg = tk.length ? Math.round(tk.reduce((a, k) => a + (t[k][1] ? t[k][0] / t[k][1] : 0), 0) / tk.length * 100) : '';
  /* дни серии: склеиваем то, что прислал телефон, с тем, что уже было в таблице (дни не теряются) */
  let old = {}; try { old = row ? JSON.parse(row['Данные'] || '{}') : {}; } catch (e) {}
  const days = mergeDays(old.days, d.days), frozen = mergeDays(old.frozen, d.frozen);
  let data = JSON.stringify({ tests: t, wrong: d.wrong || {}, retell: d.retell || {}, week: d.week || [], hard: d.hard || [], plan: d.plan || {}, days, frozen });
  if (data.length > 45000) data = JSON.stringify({ tests: t, retell: d.retell || {}, week: d.week || [], hard: d.hard || [], plan: d.plan || {}, days, frozen });
  const vals = [id, String(d.name || u.first_name || '').slice(0, 60), nick, d.stream ? String(d.stream) : (row ? row['Поток'] : ''), (row && row['Куратор']) ? row['Куратор'] : curByStream(d.stream || (row ? row['Поток'] : '')),
    row ? fmtDate(row['Начала']) : String(d.created || now().slice(0, 10)), now(), days.length ? streakOf(days, frozen) : (Number(d.streak) || 0), Number(d.xp) || 0,
    Number(d.done) || 0, Number(d.total) || 0, tk.length, avg, String(d.goal || '').slice(0, 10), String(d.ent || ''), data];
  if (row) s.getRange(row._row, 1, 1, vals.length).setValues([vals]);
  else s.appendRow(vals);
  autoPoints(id, vals[1], d);
  xpPoints(id, vals[1], d);
  const mine = rows('pt').filter((p) => String(p.tg_id) === id);
  const wk = weekStart();
  return { ok: true, role: 'student', week: mine.filter((p) => fmtDate(p['Дата']) >= wk).reduce((a, p) => a + Number(p['Баллы'] || 0), 0), total: mine.reduce((a, p) => a + Number(p['Баллы'] || 0), 0) };
}
/* ---------- серия считается на сервере по дням, поэтому всегда свежая ----------
   сб и вс, а также дни с заморозкой серию не обрывают; если сегодня еще не занималась, считаем со вчера */
function mergeDays(a, b) {
  const lim = Utilities.formatDate(new Date(Date.now() - 150 * 864e5), 'Asia/Almaty', 'yyyy-MM-dd'), o = {};
  [].concat(a || [], b || []).forEach((k) => { k = String(k); if (/^\d{4}-\d{2}-\d{2}$/.test(k) && k >= lim) o[k] = 1; });
  return Object.keys(o).sort();
}
/* праздники и каникулы курса тоже не обрывают серию */
var OFF_DAYS = ['2026-12-16','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03'];
function streakOf(days, frozen) {
  const set = {}, fr = {}; (days || []).forEach((k) => set[k] = 1); (frozen || []).forEach((k) => fr[k] = 1);
  if (!Object.keys(set).length) return 0;
  const p = now().slice(0, 10).split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  const key = () => Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
  if (!set[key()]) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  for (let g = 0; g < 400; g++) {
    const k = key(), wd = d.getUTCDay();
    if (set[k]) n++; else if (wd !== 0 && wd !== 6 && !fr[k] && OFF_DAYS.indexOf(k) < 0) break;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}
function dataOf(r) { try { return JSON.parse(r['Данные'] || '{}'); } catch (e) { return {}; } }
function liveStreak(r) { const x = dataOf(r); return x.days ? streakOf(x.days, x.frozen) : (Number(r['Серия']) || 0); }
function myDays(u) {
  const r = rows('st').find((x) => String(x.tg_id) === String(u.id)); if (!r) return {};
  const x = dataOf(r); return { days: x.days || [], frozen: x.frozen || [] };
}

/* ---------- куратор по потоку: новая ученица сама попадает к куратору своего потока ----------
   В листе «Кураторы» в столбце «Потоки» напиши номер потока (например 3, или 2, 3) */
function curByStream(stream) {
  stream = String(stream || '').trim();
  if (!stream) return '';
  const c = rows('cu').find((x) => String(x['Роль']) !== 'admin' && String(x['Потоки'] || '').split(/[,\s]+/).indexOf(stream) >= 0);
  return c ? String(c['Ник']).replace('@', '').toLowerCase() : '';
}
/* ---------- баллы за тесты и РТ считаются сами ----------
   Засчитывается первый результат: запись появляется один раз и потом не меняется. */
function autoPoints(id, name, d) {
  const s = sheet('pt');
  const have = new Set(s.getRange(1, 1, Math.max(1, s.getLastRow()), 1).getValues().map((r) => String(r[0])));
  const add = [], t = d.tests || {}, rt = d.rt || {}, at = now();
  Object.keys(t).forEach((les) => {
    const got = Number(t[les][0]), max = Number(t[les][1]);
    if (!(max > 0) || !(got >= 0) || got > max) return;
    const key = 'auto-t-' + id + '-' + les;
    if (have.has(key)) return;
    add.push([key, at.slice(0, 10), id, name, 'Тест', Math.round(TEST_MAX * got / max), les, got + ' из ' + max, 'авто', at, 'auto']);
  });
  Object.keys(rt).forEach((w) => {
    const g = Number(rt[w][1]), m = Number(rt[w][2]);
    if (!/^\d{1,2}$/.test(w) || !(m > 0) || !(g >= 0) || g > m) return;
    const key = 'auto-r-' + id + '-w' + w;
    if (have.has(key)) return;
    add.push([key, at.slice(0, 10), id, name, 'РТ', Math.round(RT_MAX * g / m), 'Неделя ' + w, g + ' из ' + m + ' верных', 'авто', at, 'auto']);
  });
  if (add.length) s.getRange(s.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
}
function weekStart() {
  const p = now().slice(0, 10).split('-').map(Number);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
}

/* ---------- панель ---------- */
function panel(who) {
  const cur = rows('cu').map((c) => ({ nick: String(c['Ник']).replace('@', ''), id: String(c.tg_id || ''), name: String(c['Имя'] || c['Ник']), role: c['Роль'] === 'admin' ? 'admin' : 'curator', streams: String(c['Потоки'] || '') }));
  const all = rows('st').map((r) => {
    let x = {}; try { x = JSON.parse(r['Данные'] || '{}'); } catch (e) {}
    return { id: String(r.tg_id), name: r['Имя'], nick: r['Ник'], stream: String(r['Поток'] || ''), curator: String(r['Куратор'] || ''), started: fmtDate(r['Начала']), last: fmtDT(r['Последний заход']),
      streak: x.days ? streakOf(x.days, x.frozen) : (Number(r['Серия']) || 0), xp: Number(r['Опыт']) || 0, done: Number(r['Заданий сделано']) || 0, total: Number(r['Заданий всего']) || 0, tests: Number(r['Тестов']) || 0, avg: r['Средний % тестов'] === '' ? null : Number(r['Средний % тестов']),
      goal: r['Цель'], ent: fmtDate(r['ЕНТ']), data: x };
  });
  const mineIds = who.role === 'admin' ? null : new Set(all.filter((s) => s.curator.toLowerCase() === who.key).map((s) => s.id));
  const students = mineIds ? all.filter((s) => mineIds.has(s.id)) : all;
  const pts = rows('pt').filter((p) => !mineIds || mineIds.has(String(p.tg_id)))
    .map((p) => ({ id: String(p.id), date: fmtDate(p['Дата']), sid: String(p.tg_id), type: p['Тип'], pts: Number(p['Баллы']) || 0, work: String(p['Произведение'] || ''), note: String(p['Комментарий'] || ''), by: String(p['Поставил'] || ''), byKey: String(p['Кто (ключ)'] || '') }));
  // рейтинг видят все кураторы целиком, чтобы сравнивать потоки
  const rating = all.map((s) => ({ id: s.id, name: s.name, stream: s.stream, curator: s.curator }));
  const allPts = who.role === 'admin' ? null : rows('pt').map((p) => ({ sid: String(p.tg_id), date: fmtDate(p['Дата']), pts: Number(p['Баллы']) || 0 }));
  return { ok: true, role: who.role, me: { id: who.id, key: who.key, name: who.name }, curators: cur, students, points: pts, rating, ratingPts: allPts, week: weekStart(), types: MANUAL };
}

function canTouch(who, sid) {
  if (who.role === 'admin') return true;
  const r = rows('st').find((x) => String(x.tg_id) === String(sid));
  return !!r && String(r['Куратор']).toLowerCase() === who.key;
}
function addPoints(who, q) {
  const list = Array.isArray(q.items) ? q.items : [q];
  const s = sheet('pt'); const names = {}; rows('st').forEach((r) => { names[String(r.tg_id)] = r['Имя']; });
  const ids = [];
  for (const it of list) {
    if (!canTouch(who, it.sid)) return { ok: false, error: 'Это не твоя ученица' };
    if (TYPES.indexOf(it.type) < 0) return { ok: false, error: 'Неизвестный тип' };
    const pts = Number(it.pts); if (!isFinite(pts) || Math.abs(pts) > 500) return { ok: false, error: 'Проверь баллы' };
    const id = Utilities.getUuid().slice(0, 8);
    s.appendRow([id, String(it.date || now().slice(0, 10)), String(it.sid), names[String(it.sid)] || '', it.type, pts, String(it.work || '').slice(0, 80), String(it.note || '').slice(0, 200), who.name, now(), who.key]);
    ids.push(id);
  }
  return { ok: true, ids };
}
function delPoints(who, id) {
  const r = rows('pt').find((p) => String(p.id) === String(id));
  if (!r) return { ok: true };
  if (who.role !== 'admin' && String(r['Кто (ключ)']) !== who.key) return { ok: false, error: 'Удалить может тот, кто поставил' };
  sheet('pt').deleteRow(r._row);
  return { ok: true };
}
function assign(q) {
  const r = rows('st').find((x) => String(x.tg_id) === String(q.sid));
  if (!r) return { ok: false, error: 'Нет такой ученицы' };
  const s = sheet('st');
  if (q.curator !== undefined) s.getRange(r._row, 5).setValue(String(q.curator).replace('@', '').toLowerCase());
  if (q.stream !== undefined) s.getRange(r._row, 4).setValue(String(q.stream));
  return { ok: true };
}
function curator(q) {
  const s = sheet('cu');
  const nick = String(q.nick || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//, '');
  if (q.remove) {
    const r = rows('cu').find((c) => String(c['Ник']).replace('@', '').toLowerCase() === nick.toLowerCase() || String(c.tg_id) === String(q.remove));
    if (r) s.deleteRow(r._row);
    return { ok: true };
  }
  if (!/^[A-Za-z0-9_]{4,32}$/.test(nick)) return { ok: false, error: 'Напиши ник в Телеграме, например @aruzhan_k' };
  if (rows('cu').some((c) => String(c['Ник']).replace('@', '').toLowerCase() === nick.toLowerCase())) return { ok: true };
  s.appendRow(['@' + nick, '', String(q.name || '').slice(0, 40), 'curator', String(q.streams || '')]);
  return { ok: true };
}

/* ---------- рейтинг для учениц: свой поток, баллы за неделю и за всё время, серии ---------- */
function board(u){
  const id = String(u.id), st = rows('st');
  const me = st.find((r) => String(r.tg_id) === id);
  const stream = me ? String(me['Поток'] || '') : '';
  const wk = weekStart(), pts = {};
  rows('pt').forEach((p) => {
    const k = String(p.tg_id), v = Number(p['Баллы']) || 0;
    pts[k] = pts[k] || { week: 0, total: 0 };
    pts[k].total += v; if (fmtDate(p['Дата']) >= wk) pts[k].week += v;
  });
  const mask = (n) => { const w = String(n || '').trim().split(/\s+/); return w[0] ? w[0] + (w[1] ? ' ' + w[1][0] + '.' : '') : 'Ученица'; };
  const list = st.filter((r) => !stream || String(r['Поток'] || '') === stream).map((r) => {
    const k = String(r.tg_id), p = pts[k] || { week: 0, total: 0 };
    return { me: k === id, name: mask(r['Имя']), week: p.week, total: p.total, streak: liveStreak(r) };
  });
  return { ok: true, stream, list };
}

/* ---------- конспект в PDF: бот присылает файл ученице в чат ---------- */
function sendPdf(u, id, name) {
  id = String(id || '');
  if (!/^[a-z0-9_-]+$/i.test(id)) return { ok: false, error: 'bad id' };
  const token = PropertiesService.getScriptProperties().getProperty('BOT_TOKEN');
  const r0 = UrlFetchApp.fetch('https://dilya-litra.github.io/pdf/' + id + '.pdf', { muteHttpExceptions: true });
  if (r0.getResponseCode() !== 200) return { ok: false, error: 'нет файла' };
  const fname = String(name || ('dilya.litra ' + id + '.pdf')).replace(/[\\/:*?"<>|]/g, '').slice(0, 120);
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendDocument', {
    method: 'post', muteHttpExceptions: true,
    payload: { chat_id: String(u.id), caption: 'Твой конспект 💗 Нажми на файл, чтобы открыть или сохранить', document: r0.getBlob().setName(fname).setContentType('application/pdf') }
  });
  let j = {}; try { j = JSON.parse(r.getContentText()); } catch (x) {}
  return j.ok ? { ok: true } : { ok: false, error: j.description || 'telegram' };
}

/* ---------- опыт в баллы: каждые 500 XP за уроки и тесты = +10 баллов курса (один раз за каждый шаг) ---------- */
function xpPoints(id, name, d) {
  const n = Math.min(200, Math.floor((Number(d.hxp) || 0) / 500));
  if (!n) return;
  const s = sheet('pt');
  const have = new Set(s.getRange(1, 1, Math.max(1, s.getLastRow()), 1).getValues().map((r) => String(r[0])));
  const add = [], at = now();
  for (let k = 1; k <= n; k++) {
    const key = 'auto-x-' + id + '-' + k;
    if (!have.has(key)) add.push([key, at.slice(0, 10), id, name, 'Опыт', 10, '', 'За ' + (k * 500) + ' XP', 'авто', at, 'auto']);
  }
  if (add.length) s.getRange(s.getLastRow() + 1, 1, add.length, add[0].length).setValues(add);
}

