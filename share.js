/* Vatrina — نسخ رابط المنتج */
(function () {
  'use strict';

  var IDLE = 'انسخ الرابط';
  var DONE = 'اتنسخ الرابط';

  function urlFor(rel) {
    try { return new URL(rel || '', document.baseURI).href; } catch (e) { return location.href; }
  }

  var toastEl = null, toastTimer = 0;
  function toast(msg, ms) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'vc-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, ms || 1900);
  }

  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
    document.body.appendChild(ta);
    var ok = false;
    try { ta.select(); ta.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return Promise.resolve(legacyCopy(text));
    return new Promise(function (resolve) {
      var settled = false;
      var finish = function (ok) { if (settled) return; settled = true; resolve(ok); };
      var timer = setTimeout(function () { finish(legacyCopy(text)); }, 700);
      navigator.clipboard.writeText(text).then(
        function () { clearTimeout(timer); finish(true); },
        function () { clearTimeout(timer); finish(legacyCopy(text)); }
      );
    });
  }

  /* التأكيد بيظهر على الزرار نفسه — مفيش أي حاجة بتتغطى على الشاشة */
  function flash(btn) {
    var span = btn.querySelector('span');
    if (!span) return;
    btn.classList.add('is-copied');
    span.textContent = DONE;
    clearTimeout(btn._vcT);
    btn._vcT = setTimeout(function () {
      btn.classList.remove('is-copied');
      span.textContent = IDLE;
    }, 1900);
  }

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.copybtn') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var url = urlFor(btn.getAttribute('data-copy'));
    copyText(url).then(function (ok) {
      if (ok) flash(btn);
      else toast(url, 5200);
    });
  }, true);

  if (document.querySelector('.detail')) document.documentElement.classList.add('vc-detail');

  window.VC = { copy: copyText, urlFor: urlFor, toast: toast, flash: flash };
})();
