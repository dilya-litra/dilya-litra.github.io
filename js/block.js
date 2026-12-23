/* dilya.litra · закрытый доступ
   Ученицы, которые ушли с курса: при входе через бота видят «Доступ закрыт»,
   сайт не открывается и ничего не отправляет в панель.
   Как добавить ещё одну: напиши Claude её ник, он добавит строку ниже.
   В списке не сами Telegram id, а их шифр (чтобы id не лежали открыто). */
(function () {
  var BLOCKED = [
    '154m7na',   // алима, @wke69s, 3 поток (ушла 23.12.2026)
  ];
  function h(s) { var x = 0x811c9dc5; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(36); }
  var u = null;
  try { var T = window.Telegram && Telegram.WebApp; u = T && T.initDataUnsafe && T.initDataUnsafe.user; } catch (e) {}
  if (!u || !u.id || BLOCKED.indexOf(h('dilya.litra:' + u.id)) < 0) return;

  window.DL_BLOCKED = true;
  /* ничего не отправляем и не загружаем */
  var no = function () { return Promise.reject(new Error('blocked')); };
  try { window.fetch = no; } catch (e) {}
  try { window.XMLHttpRequest = function () { throw new Error('blocked'); }; } catch (e) {}
  try { navigator.sendBeacon = function () { return false; }; } catch (e) {}
  try { if (Telegram.WebApp.CloudStorage) Telegram.WebApp.CloudStorage.setItem = function () {}; } catch (e) {}

  var css = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:32px;text-align:center;background:#FBF4EE;color:#3E2A27;font-family:Manrope,system-ui,sans-serif';
  var html = '<img src="logo.jpg" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover">'
    + '<div style="font-family:\'Cormorant Garamond\',Georgia,serif;font-size:30px;font-weight:700;color:#6B2633">Доступ к курсу закрыт</div>'
    + '<div style="font-size:15px;line-height:1.5;max-width:320px;color:#6E5A55">Этот аккаунт больше не числится на курсе dilya.litra. Если это ошибка, напиши своему куратору.</div>';
  function show() {
    if (!document.body || document.getElementById('dl-blocked')) return;
    var d = document.createElement('div'); d.id = 'dl-blocked'; d.style.cssText = css; d.innerHTML = html;
    document.body.appendChild(d);
    document.documentElement.style.overflow = 'hidden';
  }
  show();
  document.addEventListener('DOMContentLoaded', show);
  /* если сайт перерисует страницу, вернём заглушку */
  setInterval(show, 1000);
})();
