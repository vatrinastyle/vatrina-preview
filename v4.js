/* Vatrina v4 — clear sections, search + filters, sticky cart, per-product URLs */
(function () {
  'use strict';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var ar = function (n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); };
  var money = function (n) { return (typeof window.fmt === 'function' ? window.fmt(n) : ar(n) + ' ج.م'); };
  var CAT = (typeof catalog !== 'undefined' && catalog) || [];
  var SEC = (window.SECTIONS || []).filter(Boolean);
  var PR = window.PRICES || {};
  var S = window.SITE || {};
  var WA = S.whatsapp || '201022648899';
  var img = function (k) { try { return (typeof src === 'function') ? src(k) : k; } catch (e) { return k; } };
  var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); };
  var norm = function (s) { return String(s || '').replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ـ/g, '').toLowerCase(); };

  /* ---------------- sticky cart bar (every page) ---------------- */
  (function () {
    var bar = document.createElement('div');
    bar.className = 'cartbar';
    bar.innerHTML = '<button type="button" class="cartbar-btn" id="cartBarBtn">' +
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l1.2 12.2a1 1 0 0 1-1 1.1H5.8a1 1 0 0 1-1-1.1L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>' +
      '<span class="cb-label">سلتك</span><span class="cb-n" id="cartBarCount">٠</span><span class="cb-sum" id="cartBarSum"></span></button>';
    document.body.appendChild(bar);
    var sync = function () {
      var c = (window.cart || []), n = 0, sum = 0, un = false;
      for (var i = 0; i < c.length; i++) {
        var q = +c[i].qty || 1; n += q;
        var p = PR[c[i].slug];
        if (typeof p === 'number') sum += p * q; else un = true;
      }
      var nEl = document.getElementById('cartBarCount'), sEl = document.getElementById('cartBarSum');
      if (nEl) nEl.textContent = ar(n);
      if (sEl) sEl.textContent = n ? (sum ? money(sum) + (un ? ' +' : '') : 'السعر على واتساب') : '';
      if (n) bar.removeAttribute('hidden'); else bar.setAttribute('hidden', '');
    };
    var btn = document.getElementById('cartBarBtn');
    if (btn) btn.addEventListener('click', function () { var b = document.getElementById('cartBtn'); if (b) b.click(); });
    var cc = document.getElementById('cartCount');
    if (cc && window.MutationObserver) new MutationObserver(sync).observe(cc, { childList: true, characterData: true, subtree: true });
    document.addEventListener('click', function () { setTimeout(sync, 80); }, true);
    document.addEventListener('change', function () { setTimeout(sync, 80); }, true);
    sync();
  })();


  /* ---------------- product gallery: several photos per product ---------------- */
  (function () {
    var slug = window.__PRODUCT__;
    if (!slug) return;
    var p = null;
    for (var i = 0; i < CAT.length; i++) { if (CAT[i].slug === slug) { p = CAT[i]; break; } }
    if (!p) return;
    var fig = document.querySelector('.detail-image');
    if (!fig) return;
    var main = fig.querySelector('img');
    if (!main) return;
    var shots = ((p.photos && p.photos.length) ? p.photos : [p.photo]).filter(Boolean);
    if (shots.length < 2) return;
    fig.classList.add('has-gallery');
    var strip = document.createElement('div');
    strip.className = 'pdp-thumbs';
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'صور المنتج');
    shots.forEach(function (s, idx) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pdp-thumb' + (idx === 0 ? ' is-on' : '');
      b.setAttribute('aria-label', 'صورة ' + ar(idx + 1));
      var th = String(s).replace('img/', 'img/t/');
      b.innerHTML = '<img src="' + img(th) + '" alt="" loading="lazy" decoding="async">';
      b.addEventListener('click', function () {
        main.src = img(s);
        var on = strip.querySelector('.is-on');
        if (on) on.classList.remove('is-on');
        b.classList.add('is-on');
      });
      strip.appendChild(b);
    });
    fig.appendChild(strip);
  })();

  /* photo note under the product image (per-product, from products.json) */
  (function () {
    var slug = window.__PRODUCT__;
    if (!slug) return;
    var p = null;
    for (var i = 0; i < CAT.length; i++) { if (CAT[i].slug === slug) { p = CAT[i]; break; } }
    if (!p || !p.photoNote) return;
    var fig = document.querySelector('.detail-image');
    if (!fig) return;
    var el = document.createElement('p');
    el.className = 'photo-note';
    el.textContent = p.photoNote;
    var im = fig.querySelector('img');
    if (im) im.insertAdjacentElement('afterend', el); else fig.appendChild(el);
  })();

  /* sizes/material not published yet -> ask on WhatsApp instead of an empty list */
  (function () {
    var sz = document.querySelector('.detail .sizes');
    if (!sz || sz.children.length) return;
    var lab = document.querySelector('.detail .size-label');
    if (lab) lab.remove();
    sz.remove();
    var note = document.querySelector('.detail .size-note');
    if (note) note.textContent = 'المقاسات والخامة على واتساب.';
  })();


  /* ---------------- rug matrix: material + size pickers, live price ---------------- */
  (function () {
    var slug = window.__PRODUCT__;
    if (!slug) return;
    var MX = (window.MATRIX || {})[slug];
    if (!MX || !MX.mats || !MX.mats.length) return;
    var copy = document.querySelector('.detail-copy');
    if (!copy) return;
    var fmtM = function (n) {
      var s = String(Math.round(n)), out = '', c = 0;
      for (var i = s.length - 1; i >= 0; i--) { out = s[i] + out; if (++c % 3 === 0 && i > 0) out = '٬' + out; }
      return ar(out) + ' ج.م';
    };
    var raw = function (cm) { return Array.isArray(cm) ? cm[0] : cm; };
    var szLabel = function (cm) { var q = String(raw(cm)).split('x'); return ar(q[0]) + 'x' + ar(q[1] || ''); };
    var szPrice = function (cm) { return Array.isArray(cm) && typeof cm[1] === 'number' ? cm[1] : null; };

    var priceEl = copy.querySelector('.detail-price');
    var lab = copy.querySelector('.size-label'); if (lab) lab.remove();
    var ul = copy.querySelector('.sizes'); if (ul) ul.remove();
    var note = copy.querySelector('.size-note');
    if (note) note.textContent = 'الشحن بياخد أسبوع · رسوم التوصيل حسب المكان';

    var state = { m: 0, s: 0, fr: (MX.fringe && MX.fringe[0]) || '' };
    (function () {
      var sz = MX.mats[0].sizes || [];
      for (var i = 0; i < sz.length; i++) if (String(raw(sz[i])) === '160x230') { state.s = i; break; }
    })();
    (function () {
      var q = new URLSearchParams(location.search);
      var pm = q.get('mat'), ps = q.get('size'), i, j;
      if (pm) { for (i = 0; i < MX.mats.length; i++) if (MX.mats[i].name === pm) { state.m = i; break; } }
      if (ps) { var szs = MX.mats[state.m].sizes || []; for (j = 0; j < szs.length; j++) if (String(raw(szs[j])) === ps) { state.s = j; break; } }
    })();

    var wrap = document.createElement('div');
    wrap.className = 'mx';
    var mk = function (label) {
      var row = document.createElement('div'); row.className = 'mx-row';
      var l = document.createElement('span'); l.className = 'mx-lab'; l.textContent = label;
      var chips = document.createElement('div'); chips.className = 'mx-chips';
      row.appendChild(l); row.appendChild(chips);
      return { row: row, chips: chips };
    };
    var mBox = mk('الخامة'), sBox = mk('المقاس'), fBox = mk('الشراشيب');
    var mNote = document.createElement('p'); mNote.className = 'mx-note';
    wrap.appendChild(mBox.row); wrap.appendChild(mNote); wrap.appendChild(sBox.row);
    if ((MX.fringe || []).length > 1) wrap.appendChild(fBox.row);
    var orderBox = copy.querySelector('.order-box');
    if (orderBox) copy.insertBefore(wrap, orderBox); else copy.appendChild(wrap);

    var chip = function (label, on, fn, extra) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mx-chip' + (extra ? ' ' + extra : '') + (on ? ' is-on' : '');
      b.textContent = label;
      b.addEventListener('click', fn);
      return b;
    };
    var render = function () {
      var mat = MX.mats[state.m];
      mBox.chips.innerHTML = '';
      MX.mats.forEach(function (m, i) {
        mBox.chips.appendChild(chip(m.name, i === state.m, function () { state.m = i; state.s = 0; render(); }));
      });
      mNote.textContent = mat.note || '';
      sBox.chips.innerHTML = '';
      mat.sizes.forEach(function (sz, i) {
        sBox.chips.appendChild(chip(szLabel(sz), i === state.s, function () { state.s = i; render(); }, 'mx-size'));
      });
      if ((MX.fringe || []).length > 1) {
        fBox.chips.innerHTML = '';
        MX.fringe.forEach(function (f) {
          fBox.chips.appendChild(chip(f, f === state.fr, function () { state.fr = f; render(); }));
        });
      }
      var picked = mat.sizes[state.s] || mat.sizes[0];
      var pp = szPrice(picked);
      if (priceEl) priceEl.textContent = (pp != null) ? fmtM(pp) : 'السعر على واتساب';
      var wa = copy.querySelector('.order-box .button');
      var h1 = document.querySelector('.detail h1');
      if (wa && picked) {
        var txt = 'مرحباً فاترينا، حابة أطلب ' + (h1 ? h1.textContent : '') + ' — خامة ' + mat.name + '، مقاس ' + szLabel(picked) + (state.fr ? '، ' + state.fr : '') + ((pp != null) ? '، السعر ' + fmtM(pp) : '') + '. ممكن تأكيد التوصيل؟';
        wa.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(txt);
      }
    };
    render();
  })();

  /* bidi: keep latin runs intact inside arabic product copy */
  (function () {
    var d = document.querySelector('.detail .description');
    if (d && !d.querySelector('bdi')) {
      d.innerHTML = d.innerHTML.replace(/[A-Za-z][A-Za-z0-9 .,%/\-]*[A-Za-z0-9.%]|[A-Za-z]/g, function (m) { return '<bdi>' + m + '</bdi>'; });
    }
    var sz = document.querySelectorAll('.detail .sizes li');
  })();

  var root = document.getElementById('content');
  if (window.__PRODUCT__ || !root) return;
  var col = root.querySelector('#collection');
  if (!col || !CAT.length) return;

  var qs = new URLSearchParams(location.search);
  var state = { sec: qs.get('sec') || 'الكل', q: qs.get('q') || '', size: qs.get('size') || '', price: qs.get('price') || '' };
  var countOf = function (s) { var n = 0; for (var i = 0; i < CAT.length; i++) if (CAT[i].category === s) n++; return n; };

  /* ---------------- section bar ---------------- */
  var sbar = document.createElement('nav');
  sbar.className = 'sectbar';
  sbar.setAttribute('aria-label', 'أقسام المتجر');
  var GROUPS = (window.SECTION_GROUPS || []).filter(function (g) { return g && g.name && (g.children || []).length; });
  var PARENT_OF = {};
  GROUPS.forEach(function (g) { (g.children || []).forEach(function (c) { PARENT_OF[c] = g.name; }); });
  var ICONS = {
    'بديل سجاد': '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><rect x="4.5" y="4.5" width="15" height="12" rx="1.5"/><path d="M8 8.5 12 11l4-2.5M8 12.5 12 15l4-2.5"/><path d="M5 18.5v2M8 18.5v2M11 18.5v2M14 18.5v2M17 18.5v2"/></svg>',
    'مكرمية': '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4h16"/><path d="M12 4v3.5"/><path d="M8.5 7.5h7l-1.8 4.5h-3.4z"/><path d="M9.2 12v6M12 12v7M14.8 12v6"/><path d="M8.2 18h2M11 19h2M13.8 18h2"/></svg>'
  };
  var iconOf = function (x) { return ICONS[x] || '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="7"/></svg>'; };
  var chipHtml = function (name, n, isSub) {
    return '<button type="button"' + (isSub ? ' class="sub"' : '') + ' data-sec="' + esc(name) + '" aria-pressed="' + (state.sec === name) + '">' +
      (isSub ? iconOf(name) : '') + esc(name) + ' <b>' + (n ? ar(n) : 'قريبًا') + '</b></button>';
  };
  var barHtml = function () {
    var out = ['<button type="button" data-sec="الكل" aria-pressed="' + (state.sec === 'الكل') + '">الكل <b>' + ar(CAT.length) + '</b></button>'];
    var shown = {};
    SEC.forEach(function (name) {
      if (shown[name] || PARENT_OF[name]) return;
      shown[name] = 1;
      out.push(chipHtml(name, countOf(name)));
    });
    SEC.forEach(function (name) { if (!shown[name]) { shown[name] = 1; out.push(chipHtml(name, countOf(name))); } });
    var html = '<div class="in">' + out.join('') + '</div>';
    var g = GROUPS.filter(function (x) { return x.name === state.sec || (x.children || []).indexOf(state.sec) > -1; })[0];
    if (g) {
      html += '<div class="in subrow">' + (g.children || []).filter(function (c) { return SEC.indexOf(c) > -1; })
        .map(function (c) { return chipHtml(c, countOf(c), true); }).join('') + '</div>';
    }
    return html;
  };
  var refreshBar = function () { sbar.innerHTML = barHtml(); };
  refreshBar();
  col.parentNode.insertBefore(sbar, col);

  /* ---------------- toolbar ---------------- */
  var sizes = [];
  CAT.forEach(function (p) { (p.sizes || []).forEach(function (s) { if (s && sizes.indexOf(s) < 0) sizes.push(s); }); });
  var bands = [['', 'كل الأسعار'], ['0-999', 'أقل من ١٬٠٠٠'], ['1000-1700', '١٬٠٠٠ – ١٬٧٠٠'], ['1701-', 'أكثر من ١٬٧٠٠'], ['none', 'السعر على واتساب']];
  var tools = document.createElement('div');
  tools.className = 'tools';
  tools.innerHTML =
    '<div class="srow"><input type="search" id="qSearch" placeholder="دوّري على قطعة… اسم أو خامة" aria-label="بحث في التشكيلة">' +
    '<select id="qSize" aria-label="المقاس"><option value="">كل المقاسات</option>' + sizes.map(function (s) { return '<option value="' + esc(s) + '">' + esc(s) + '</option>'; }).join('') + '</select></div>' +
    '<div class="srow"><select id="qPrice" aria-label="السعر">' + bands.map(function (b) { return '<option value="' + b[0] + '">' + b[1] + '</option>'; }).join('') + '</select></div>' +
    '<div class="tcount"><span id="qCount"></span><button type="button" class="treset" id="qReset" hidden>امسحي الفلاتر</button></div>';

  var oldCircles = col.querySelector('.circles');
  if (oldCircles) oldCircles.remove();
  Array.prototype.forEach.call(col.querySelectorAll('.group'), function (g) { g.remove(); });
  col.appendChild(tools);
  var body = document.createElement('div');
  body.className = 'coll-body';
  col.appendChild(body);

  var dots = function (p) {
    var vs = (window.VARIANTS && window.VARIANTS[p.slug]) || [];
    vs = vs.filter(function (v) { return v && v.name; });
    if (vs.length < 2) return '';
    return '<div class="dots" role="group" aria-label="الألوان">' + vs.map(function (v, i) {
      return '<button type="button" class="sw' + (i === 0 ? ' on' : '') + '" data-vi="' + i + '" aria-pressed="' + (i === 0) + '" aria-label="' + esc(v.name) + '"></button>';
    }).join('') + '</div><p class="vname">اللون: ' + esc(vs[0].name) + '</p>';
  };
  var COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"></rect><path d="M5.6 15H4.7A1.7 1.7 0 0 1 3 13.3V4.7A1.7 1.7 0 0 1 4.7 3h8.6A1.7 1.7 0 0 1 15 4.7v.9"></path></svg>';
  var copyBtn = function (p) {
    return '<button type="button" class="copybtn" data-copy="p/' + esc(p.slug) + '.html" title="انسخ الرابط" aria-label="انسخ الرابط — رابط المنتج">' + COPY_ICON + '<span>انسخ الرابط</span></button>';
  };
  var cardHtml = function (p) {
    return '<article class="card" data-slug="' + esc(p.slug) + '"><a href="p/' + esc(p.slug) + '.html"><div class="product-image">' + (p.badge ? '<span class="new-tag">' + esc(p.badge) + '</span>' : '') + '<img src="' + esc(img(p.photo)) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async"></div><div class="card-copy">' + (p.price ? '<bdi class="price">' + esc(p.price) + '</bdi>' : '') + '<h3>' + esc(p.name) + '</h3><span class="go">شوفي القطعة</span></div></a>' + dots(p) + copyBtn(p) + '</article>';
  };
  var waAsk = function (s) { return 'https://wa.me/' + WA + '?text=' + encodeURIComponent('عايزة أعرف المتاح في ' + s); };
  var soon = function (s) {
    return '<section class="group soon" data-group="' + esc(s) + '"><div class="group-head"><h3>' + esc(s) + '</h3><span class="gcount">قريبًا</span></div>' +
      '<div class="soon-card"><span class="ico">' + iconOf(s) + '</span><p class="soon-k">' + esc(s) + '</p>' +
      '<p class="soon-t">القسم ده لسه بيتجهّز — الصور بتوصل قريب.</p>' +
      '<a class="soon-a" href="' + waAsk(s) + '" target="_blank" rel="noopener">اسألي عن المتاح على واتساب</a></div></section>';
  };
  var soonGroup = function (name, children) {
    var tiles = (children || []).filter(function (c) { return SEC.indexOf(c) > -1; }).map(function (c) {
      return '<button type="button" class="soon-tile" data-goto="' + esc(c) + '"><span class="ico">' + iconOf(c) + '</span><b>' + esc(c) + '</b><small>قريبًا</small></button>';
    }).join('');
    return '<section class="group soon" data-group="' + esc(name) + '"><div class="group-head"><h3>' + esc(name) + '</h3><span class="gcount">قريبًا</span></div>' +
      '<div class="soon-grid">' + tiles + '</div><p class="soon-note">القسمين بيتجهّزوا دلوقتي — أول ما الصور توصل بنعرضهم.</p>' +
      '<a class="soon-a" href="' + waAsk(name) + '" target="_blank" rel="noopener">اسألي عن المتاح على واتساب</a></section>';
  };

  var match = function (p) {
    if (state.sec !== 'الكل' && p.category !== state.sec) return false;
    if (state.q) { var q = norm(state.q).trim(); if (q && norm(p.name + ' ' + (p.description || '') + ' ' + p.category + ' ' + (p.code || '')).indexOf(q) < 0) return false; }
    if (state.size && (p.sizes || []).indexOf(state.size) < 0) return false;
    if (state.price) {
      var pr = (typeof PR[p.slug] === 'number') ? PR[p.slug] : (window.FROM || {})[p.slug];
      if (state.price === 'none') { if (typeof pr === 'number') return false; }
      else {
        if (typeof pr !== 'number') return false;
        var r = state.price.split('-'), lo = +r[0], hi = r[1] === '' ? 1e9 : +r[1];
        if (pr < lo || pr > hi) return false;
      }
    }
    return true;
  };

  var PAGE = 24;
  var shown = {};
  var firstPass = true, passNo = 0;
  var idle = function (fn) { if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 1500 }); else setTimeout(fn, 120); };
  var paint = function (parts) {
    var my = ++passNo;
    if (!firstPass) { body.innerHTML = parts.join(''); return; }
    firstPass = false;
    body.innerHTML = parts.slice(0, 2).join('');
    var rest2 = parts.slice(2);
    var pump = function () {
      if (my !== passNo || !rest2.length) return;
      body.insertAdjacentHTML('beforeend', rest2.splice(0, 2).join(''));
      if (rest2.length) idle(pump);
    };
    if (rest2.length) idle(pump);
  };
  var render = function () {
    var list = CAT.filter(match);
    var secs = SEC.filter(function (s) { return state.sec === 'الكل' || s === state.sec; });
    var extra = [];
    CAT.forEach(function (p) { if (SEC.indexOf(p.category) < 0 && extra.indexOf(p.category) < 0) extra.push(p.category); });
    secs = secs.concat(extra);
    var parts = [];
    secs.forEach(function (s) {
      var items = list.filter(function (p) { return p.category === s; });
      if (!items.length) {
        var empty = countOf(s) === 0;
        var grp = GROUPS.filter(function (x) { return x.name === s; })[0];
        if (empty && !state.q && !state.size && !state.price) parts.push(grp ? soonGroup(s, grp.children) : soon(s));
        return;
      }
      var lim = shown[s] || PAGE;
      var vis = items.slice(0, lim);
      var rest = items.length - vis.length;
      var moreBtn = rest > 0 ? '<button type="button" class="gmore-btn" data-more="' + esc(s) + '">عرض المزيد <b>+' + ar(Math.min(PAGE, rest)) + '</b> <span class="grest">(' + ar(vis.length) + ' من ' + ar(items.length) + ')</span></button>' : '';
      parts.push('<section class="group" data-group="' + esc(s) + '"><div class="group-head"><h3>' + esc(s) + '</h3><span class="gcount">' + ar(items.length) + ' قطعة</span>' + (state.sec === 'الكل' ? '<a class="gmore" href="?sec=' + encodeURIComponent(s) + '#collection">شوفي القسم كله</a>' : '') + '</div>' +
        '<div class="catalog">' + vis.map(cardHtml).join('') + '</div>' + moreBtn + '</section>');
    });
    if (!parts.length) parts.push('<p class="nores">مفيش حاجة بالفلتر ده. <button type="button" id="noRes">امسحي الفلاتر</button></p>');
    paint(parts);
    var cnt = document.getElementById('qCount');
    if (cnt) cnt.textContent = (state.q || state.size || state.price) ? (ar(list.length) + ' نتيجة') : '';
    var rst = document.getElementById('qReset');
    if (rst) rst.hidden = !(state.q || state.size || state.price || state.sec !== 'الكل');
    var nr = document.getElementById('noRes');
    if (nr) nr.addEventListener('click', clear);
  };

  body.addEventListener('click', function (e) {
    var b = e.target.closest('[data-more]');
    if (!b) return;
    var sec = b.getAttribute('data-more');
    shown[sec] = (shown[sec] || PAGE) + PAGE;
    render();
  });

  var clear = function () {
    shown = {};
    state = { sec: 'الكل', q: '', size: '', price: '' };
    var q = document.getElementById('qSearch'), sz = document.getElementById('qSize'), pr = document.getElementById('qPrice');
    if (q) q.value = ''; if (sz) sz.value = ''; if (pr) pr.value = '';
    Array.prototype.forEach.call(sbar.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.sec === 'الكل')); });
    render();
  };

  sbar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sec]'); if (!b) return;
    state.sec = b.dataset.sec;
    shown = {};
    refreshBar();
    render();
    col.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  var t = null;
  tools.addEventListener('input', function (e) {
    if (e.target.id === 'qSearch') state.q = e.target.value;
    if (e.target.id === 'qSize') state.size = e.target.value;
    if (e.target.id === 'qPrice') state.price = e.target.value;
    clearTimeout(t); t = setTimeout(render, 130);
  });
  tools.addEventListener('change', function (e) {
    if (e.target.id === 'qSize') state.size = e.target.value;
    if (e.target.id === 'qPrice') state.price = e.target.value;
    render();
  });
  tools.addEventListener('click', function (e) { if (e.target.id === 'qReset') clear(); });

  (function prefill(){var q=document.getElementById('qSearch'),sz=document.getElementById('qSize'),pr=document.getElementById('qPrice');
   if(q&&state.q)q.value=state.q; if(sz&&state.size)sz.value=state.size; if(pr&&state.price)pr.value=state.price;
   })();
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-goto]') : null;
    if (!b) return;
    state.sec = b.getAttribute('data-goto');
    refreshBar();
    render();
    col.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  render();
})();

/* keep the sticky section bar flush under the sticky header */
(function () {
  var h = document.querySelector('header.site');
  if (!h) return;
  var root = document.documentElement, last = '';
  function sync() {
    var v = Math.round(h.getBoundingClientRect().height) + 'px';
    if (v !== last) { last = v; root.style.setProperty('--hdr', v); }
  }
  sync();
  addEventListener('resize', sync, { passive: true });
  addEventListener('load', sync);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
})();
