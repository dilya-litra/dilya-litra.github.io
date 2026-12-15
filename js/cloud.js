/* =========================================================
   dilya.litra: копия прогресса в облаке Телеграма (CloudStorage)
   Телеграм иногда чистит память телефона, и тогда пропадали
   пройденные тесты, серия и опыт. Теперь всё лежит ещё и в облаке
   бота: прогресс вернётся сам, даже на другом телефоне.
   Одно значение в облаке до 4096 символов, поэтому большие данные
   режем на кусочки: имя_n (сколько кусочков) и имя_0, имя_1…
   ========================================================= */
(function(){
  'use strict';
  const PART = 4000, MAXP = 250;

  function cloudTg(){
    const ok = W => W && W.initData && W.CloudStorage && (!W.isVersionAtLeast || W.isVersionAtLeast('6.9')) ? W : null;
    try { if (window.parent && window.parent !== window && window.parent.Telegram) { const w = ok(window.parent.Telegram.WebApp); if (w) return w; } } catch (e) {}
    try { return ok(window.Telegram && Telegram.WebApp); } catch (e) { return null; }
  }

  const sent = {};   // что уже лежит в облаке: шлём только изменившиеся кусочки
  function cloudPut(name, str){
    const T = cloudTg(); if (!T || typeof str !== 'string') return false;
    const parts = []; for (let i = 0; i < str.length && parts.length < MAXP; i += PART) parts.push(str.slice(i, i + PART));
    if (!parts.length) parts.push('');
    const old = sent[name] || [];
    try {
      parts.forEach((p, i) => { if (old[i] !== p) T.CloudStorage.setItem(name + '_' + i, p); });
      if (old.length !== parts.length) T.CloudStorage.setItem(name + '_n', String(parts.length));
      if (old.length > parts.length) T.CloudStorage.removeItems(old.slice(parts.length).map((_, k) => name + '_' + (parts.length + k)));
    } catch (e) { return false; }
    sent[name] = parts;
    return true;
  }
  /* cb(err, строка или null) */
  function cloudGet(name, cb){
    const T = cloudTg(); if (!T) { cb('no'); return; }
    let done = false; const fin = (e, v) => { if (!done) { done = true; cb(e, v); } };
    setTimeout(() => fin('timeout'), 8000);
    try {
      T.CloudStorage.getItem(name + '_n', (err, n) => {
        if (err) return fin(err);
        n = +n || 0; if (!n) return fin(null, null);
        const keys = Array.from({ length: n }, (_, i) => name + '_' + i);
        T.CloudStorage.getItems(keys, (e2, vals) => {
          if (e2 || !vals) return fin(e2 || 'empty');
          const parts = keys.map(k => vals[k] || '');
          sent[name] = parts.slice();
          fin(null, parts.join(''));
        });
      });
    } catch (e) { fin(e); }
  }
  window.cloudTg = cloudTg; window.cloudPut = cloudPut; window.cloudGet = cloudGet;

  /* ---------- сайт (index.html): весь store + рабочие тетради ---------- */
  if (typeof store === 'undefined' || typeof persist !== 'function') return;
  let ready = false, timer = null;

  function rtAll(){
    const o = {};
    try { Object.keys(localStorage).forEach(k => { const m = k.match(/^dilyaRT\.v1\.w(\d+)$/); if (m) { try { o[m[1]] = JSON.parse(localStorage.getItem(k)); } catch (e) {} } }); } catch (e) {}
    return o;
  }
  function upload(){
    clearTimeout(timer); timer = null;
    if (!ready) return;
    const s = Object.assign({}, store); delete s.code;
    cloudPut('site', JSON.stringify({ t: Date.now(), s, rt: rtAll() }));
  }
  window.cloudSoon = function(ms){ if (!ready) return; clearTimeout(timer); timer = setTimeout(upload, ms == null ? 2500 : ms); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) upload(); });
  window.addEventListener('pagehide', () => { if (timer) upload(); });

  const isEmpty = s => !Object.keys(s.lessons || {}).length && !Object.keys(s.days || {}).length && !(s.mocks || []).length;
  function restore(c){
    let changed = false;
    const cs = c.s || {};
    if (isEmpty(store)) {
      /* память телефона почистили: возвращаем всё из облака */
      const keep = { stream: store.stream, set: store.set };
      Object.keys(cs).forEach(k => { store[k] = cs[k]; });
      if (keep.stream) store.stream = keep.stream;
      if (keep.set) store.set = keep.set;
      store.lessons = store.lessons || {};
      changed = !isEmpty(store);
    } else {
      /* на телефоне что-то есть: складываем лучшее из двух */
      const before = JSON.stringify(store);
      try { if (typeof mergeRemote === 'function') Object.assign(store, mergeRemote(cs)); } catch (e) {}
      Object.keys(cs).forEach(k => { if (store[k] == null && k !== 'code') store[k] = cs[k]; });
      changed = JSON.stringify(store) !== before;
    }
    /* рабочие тетради */
    Object.keys(c.rt || {}).forEach(w => {
      const k = 'dilyaRT.v1.w' + w, r = c.rt[w]; if (!r) return;
      let loc = null; try { loc = JSON.parse(localStorage.getItem(k)); } catch (e) {}
      if (!loc || (!loc.done && (r.done || Object.keys(r.A || {}).length > Object.keys(loc.A || {}).length))) { try { localStorage.setItem(k, JSON.stringify(r)); changed = true; } catch (e) {} }
    });
    return changed;
  }

  cloudGet('site', (err, str) => {
    if (err) return;              // облако недоступно: ничего не трогаем и не перезаписываем
    let c = null; try { c = str ? JSON.parse(str) : null; } catch (e) {}
    const changed = c ? restore(c) : false;
    ready = true;
    if (changed) {
      try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
      if (!document.body.classList.contains('duo-test')) { try { headerUser(); } catch (e) {} try { route(); } catch (e) {} }
      try { toast('☁️', 'Прогресс восстановлен', 'Твои тесты и серия вернулись из облака'); } catch (e) {}
    }
    upload();
  });
})();
