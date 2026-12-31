/* Vatrina — نسخ أو مشاركة رابط المنتج */
(function () {
  'use strict';

  var COPY_LABEL = 'انسخ الرابط';
  var SHARE_LABEL = 'شيري الرابط';

  function shareOK() {
    try {
      return !!navigator.share && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820);
    } catch (e) { return false; }
  }

  function label() { return shareOK() ? SHARE_LABEL : COPY_LABEL; }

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

  function titleFor(btn) {
    var card = btn.closest ? btn.closest('.card') : null;
    var h = card && card.querySelector('h3');
    if (h && h.textContent.trim()) return h.textContent.trim();
    var h1 = document.querySelector('.detail h1') || document.querySelector('h1');
    if (h1 && h1.textContent.trim()) return h1.textContent.trim();
    return (document.title || '').replace(/\s*\|.*$/, '');
  }

  function paint(root) {
    var spans = (root || document).querySelectorAll('.copybtn > span');
    var lab = label();
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      if (s.getAttribute('data-vc') === '1') continue;
      s.textContent = lab;
      s.setAttribute('data-vc', '1');
      var b = s.parentNode;
      if (b && b.setAttribute) {
        b.setAttribute('title', lab);
        b.setAttribute('aria-label', lab + ' — رابط المنتج');
      }
    }
  }

  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.copybtn') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var url = urlFor(btn.getAttribute('data-copy'));
    var title = titleFor(btn);

    if (shareOK()) {
      navigator.share({ title: title, text: title, url: url }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyText(url).then(function (ok) { toast(ok ? 'اتنسخ الرابط' : url, ok ? 1900 : 5200); });
      });
      return;
    }

    copyText(url).then(function (ok) {
      toast(ok ? 'اتنسخ الرابط' : url, ok ? 1900 : 5200);
    });
  }, true);

  function boot() {
    if (document.querySelector('.detail')) document.documentElement.classList.add('vc-detail');
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  if (window.MutationObserver && document.body) {
    var t = 0;
    new MutationObserver(function () {
      if (t) return;
      t = setTimeout(function () { t = 0; paint(); }, 150);
    }).observe(document.body, { childList: true, subtree: true });
  }

  window.VC = { shareOK: shareOK, copy: copyText, urlFor: urlFor, label: label };
})();
