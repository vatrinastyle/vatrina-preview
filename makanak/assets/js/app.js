/* مَكانك — المرحلة ١ (نسخة تجريبية) */
(function () {
  "use strict";

  var DATA = window.MAKANAK_DATA || { areas: [], sections: [], businesses: [], meta: {} };
  var S = { q: "", area: "", open: false, near: null, sub: "" };
  var headSearchHook = null;

  var DAYS = ["sat", "sun", "mon", "tue", "wed", "thu", "fri"];
  var DAY_NAMES = { sat: "السبت", sun: "الأحد", mon: "الاثنين", tue: "الثلاثاء", wed: "الأربعاء", thu: "الخميس", fri: "الجمعة" };

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function section(id) { return DATA.sections.filter(function (s) { return s.id === id; })[0]; }
  function area(id) { return DATA.areas.filter(function (a) { return a.id === id; })[0]; }
  function biz(id) { return DATA.businesses.filter(function (b) { return b.id === id; })[0]; }
  function subName(sec, subId) {
    var s = section(sec); if (!s) return "";
    var f = (s.subs || []).filter(function (x) { return x.id === subId; })[0];
    return f ? f.name : "";
  }
  function ui(id, cls) { return '<svg class="' + (cls || "uic") + '"><use href="#' + id + '"></use></svg>'; }
  function countBiz(secId) {
    return DATA.businesses.filter(function (b) { return b.section === secId; }).length;
  }

  /* ---------- dates ---------- */
  function paintDates() {
    var now = new Date();
    try {
      document.getElementById("date-greg").textContent = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
        weekday: "long", day: "numeric", month: "long", year: "numeric"
      }).format(now);
    } catch (e) {}
    try {
      document.getElementById("date-hijri").textContent = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", {
        day: "numeric", month: "long", year: "numeric"
      }).format(now) + " هـ";
    } catch (e) {}
  }

  /* ---------- open now ---------- */
  function cairoNow() {
    var p = new Intl.DateTimeFormat("en-US", {
      timeZone: "Africa/Cairo", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false
    }).formatToParts(new Date());
    var o = {};
    p.forEach(function (x) { o[x.type] = x.value; });
    var map = { Sat: "sat", Sun: "sun", Mon: "mon", Tue: "tue", Wed: "wed", Thu: "thu", Fri: "fri" };
    var day = map[o.weekday] || "sat";
    var h = parseInt(o.hour, 10) % 24;
    var m = parseInt(o.minute, 10);
    return { day: day, t: h + m / 60 };
  }
  function prevDay(d) { var i = DAYS.indexOf(d); return DAYS[(i + 6) % 7]; }
  function isOpenNow(hours) {
    if (!hours) return { open: false, today: null };
    var n = cairoNow();
    var today = hours[n.day] || null;
    var yest = hours[prevDay(n.day)] || null;
    var open = false;
    if (today) {
      if (today.c > today.o) open = n.t >= today.o && n.t < today.c;
      else open = n.t >= today.o || n.t < today.c;
    }
    if (!open && yest && yest.c > 24 && n.t < yest.c - 24) open = true;
    return { open: open, today: today };
  }
  function fmtHour(v) {
    var h = Math.floor(v) % 24, m = Math.round((v - Math.floor(v)) * 60);
    var ap = h < 12 ? "ص" : "م";
    var hh = h % 12; if (hh === 0) hh = 12;
    return hh + ":" + (m < 10 ? "0" + m : m) + " " + ap;
  }
  function hoursText(t) {
    if (!t) return "مقفول";
    if (t.o === 0 && t.c >= 24) return "مفتوح ٢٤ ساعة";
    var c = t.c > 24 ? t.c - 24 : t.c;
    return fmtHour(t.o) + " – " + fmtHour(c) + (t.c <= t.o ? " (تاني يوم)" : "");
  }

  /* ---------- distance ---------- */
  function dist(a, b) {
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(s));
  }
  function nearText(b) {
    if (!S.near) return "";
    var a = area(b.area); if (!a || !a.center) return "";
    var d = dist(S.near, a.center);
    return "≈ " + (d < 1 ? Math.round(d * 1000) + " م" : d.toFixed(1) + " كم") + " (تقريبي)";
  }

  /* ---------- filter ---------- */
  function match(b, opts) {
    opts = opts || {};
    if (opts.section && b.section !== opts.section) return false;
    if (opts.sub && b.sub !== opts.sub) return false;
    if (S.area && b.area !== S.area) return false;
    if (S.open && !isOpenNow(b.hours).open) return false;
    if (S.q) {
      var hay = [b.name, b.tagline, b.about, (b.tags || []).join(" "),
        (section(b.section) || {}).name || "", subName(b.section, b.sub),
        (area(b.area) || {}).name || ""].join(" ").toLowerCase();
      var words = S.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) === -1) return false;
    }
    return true;
  }
  function results(opts) {
    var list = DATA.businesses.filter(function (b) { return match(b, opts); });
    if (S.near) {
      list = list.slice().sort(function (a, b) {
        var aa = area(a.area), bb = area(b.area);
        if (!aa || !bb) return 0;
        return dist(S.near, aa.center) - dist(S.near, bb.center);
      });
    }
    return list;
  }

  /* ---------- toast / modal ---------- */
  var toastT;
  function toast(msg) {
    var box = document.getElementById("toast");
    box.querySelector("span").textContent = msg;
    box.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { box.classList.remove("on"); }, 2600);
  }
  function closeModal() {
    document.getElementById("modal-bg").classList.remove("on");
    document.getElementById("modal").innerHTML = "";
  }
  document.getElementById("modal-bg").addEventListener("click", function (e) {
    if (e.target.id === "modal-bg") closeModal();
  });

  /* ---------- storage ---------- */
  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }

  /* ---------- views ---------- */
  function cardHTML(b) {
    var sec = section(b.section) || { name: "", color: "#0E9C95", icon: "•" };
    var ar = area(b.area) || { name: "" };
    var st = isOpenNow(b.hours);
    var nt = nearText(b);
    return '' +
      '<article class="bcard">' +
        '<div class="top">' +
          '<div class="logo" style="background:linear-gradient(145deg,' + sec.color + ',#0B3B39)">' + esc(b.name.slice(0, 1)) + '</div>' +
          '<div style="flex:1">' +
            '<h3><a href="#/b/' + b.id + '">' + esc(b.name) + '</a></h3>' +
            '<div class="meta">' +
              '<span class="pill soft">' + esc(sec.name) + '</span>' +
              '<span>' + ui("i-pin") + ' ' + esc(ar.name) + '</span>' +
            '</div>' +
            '<div class="meta" style="margin-top:6px">' +
              '<span class="pill ' + (st.open ? "open" : "closed") + '">' + (st.open ? "مفتوح دلوقتي" : "مقفول دلوقتي") + '</span>' +
              (b.sample ? '<span class="pill sample">نموذج</span>' : '') +
              (nt ? '<span style="font-size:11.5px">' + nt + '</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<p class="desc">' + esc(b.tagline) + '</p>' +
        actionsHTML(b, "ibtn") +
      '</article>';
  }

  function filtersHTML(opts) {
    var areas = DATA.areas.map(function (a) {
      return '<option value="' + a.id + '"' + (S.area === a.id ? " selected" : "") + '>' + esc(a.name) + '</option>';
    }).join("");
    return '' +
      '<div class="filters">' +
        '<div class="field">' + ui("i-search") + '<input id="q" type="search" placeholder="دوّر بالاسم أو النوع…" value="' + esc(S.q) + '"></div>' +
        '<div class="field">' + ui("i-pin") + '<select id="f-area"><option value="">كل المناطق</option>' + areas + '</select></div>' +
        '<button class="chipbtn' + (S.open ? " on" : "") + '" id="f-open">' + ui("i-clock") + ' مفتوح دلوقتي</button>' +
        '<button class="chipbtn' + (S.near ? " on" : "") + '" id="f-near">' + ui("i-nav") + ' الأقرب ليّا</button>' +
        '<span class="spacer"></span>' +
        '<span class="count" id="res-count"></span>' +
      '</div>';
  }

  function wireFilters(container, opts, rerender) {
    var q = container.querySelector("#q");
    if (q) {
      var t;
      q.addEventListener("input", function () {
        clearTimeout(t);
        t = setTimeout(function () { S.q = q.value.trim(); rerender(true); }, 180);
      });
    }
    var fa = container.querySelector("#f-area");
    if (fa) fa.addEventListener("change", function () { S.area = fa.value; rerender(); });
    var fo = container.querySelector("#f-open");
    if (fo) fo.addEventListener("click", function () { S.open = !S.open; rerender(); });
    var fn = container.querySelector("#f-near");
    if (fn) fn.addEventListener("click", function () {
      if (S.near) { S.near = null; rerender(); return; }
      if (!navigator.geolocation) { toast("المتصفح مش بيدعم تحديد الموقع"); return; }
      toast("بنجيب موقعك…");
      navigator.geolocation.getCurrentPosition(function (pos) {
        S.near = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        rerender();
        toast("اترتّب حسب الأقرب لمنطقتك (مسافات تقريبية)");
      }, function () {
        toast("مش قادرين نحدد موقعك — اختاري المنطقة من الفلتر");
      }, { timeout: 8000, maximumAge: 60000 });
    });
  }

  function sectionsHTML() {
    return '<div class="grid-sections" id="sections">' + DATA.sections.map(function (s) {
      return '<a class="scard" href="#/s/' + s.id + '">' +
        '<div class="ico" style="background:' + s.color + '1f;color:' + s.color + '">' + ui(s.icon, "sic") + '</div>' +
        '<div class="nm">' + esc(s.name) + '</div>' +
        '<div class="cnt">' + (countBiz(s.id) ? countBiz(s.id) + ' أنشطة' : 'قريبًا') + '</div>' +
      '</a>';
    }).join("") + '</div>';
  }

  function voteHTML() {
    var votes = store("makanak_votes_v1") || {};
    var btns = DATA.areas.map(function (a) {
      return '<button data-vote="' + a.id + '" class="' + (votes[a.id] ? "voted" : "") + '">' + esc(a.name) +
        (votes[a.id] ? ' <b>(' + votes[a.id] + ')</b>' : '') + '</button>';
    }).join("");
    return '' +
      '<section class="vote" id="vote">' +
        '<h2>من برّا أوسيم؟ صوّت لمنطقتك</h2>' +
        '<p>لو منطقتك مش في القائمة، قولنا عليها — المنطقة اللي تاخد أعلى تصويت بنضمّها الأول.</p>' +
        '<div class="areas">' + btns + '</div>' +
        '<div class="result" id="vote-res"></div>' +
        '<p class="note">التصويت في النسخة التجريبية بيتحفظ على جهازك بس (مش أونلاين)، والأرقام اللي بتظهر هي أصوات جهازك. أول ما قاعدة البيانات تتوصل، الأصوات هتتجمع من كل الناس.</p>' +
      '</section>';
  }
  function wireVote(container) {
    var votes = store("makanak_votes_v1") || {};
    container.querySelectorAll("[data-vote]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-vote");
        votes[id] = (votes[id] || 0) + 1;
        store("makanak_votes_v1", votes);
        var res = container.querySelector("#vote-res");
        if (res) res.textContent = "صوتك اتسجل: " + (area(id) || {}).name + " — إجمالي أصواتك على الجهاز: " + votes[id];
        toast("تم تسجيل صوتك على الجهاز");
        var v2 = voteHTML();
        container.querySelector("#vote").outerHTML = v2;
        wireVote(container);
        var res2 = container.querySelector("#vote-res");
        if (res2) res2.textContent = "صوتك اتسجل: " + (area(id) || {}).name + " — إجمالي أصواتك على الجهاز: " + votes[id];
      });
    });
  }

  function renderHome() {
    var view = document.getElementById("view");
    var list = DATA.businesses.slice(0, 6);
    view.innerHTML = '' +
      '<section class="hero">' +
        '<div class="hero-txt">' +
          '<span class="kicker">' + ui("i-star") + ' دليل أوسيم والمناطق حواليها</span>' +
          '<h1>احتياجاتك <span class="hl">أقرب</span> مما تتخيل</h1>' +
          '<p class="sub">محلات، عيادات، صيدليات، مدارس، صنايعية وخدمات — كل اللي محتاجه في منطقتك، في مكان واحد.</p>' +
          '<form class="hero-form" id="hero-form">' +
            '<input id="hero-q" type="search" placeholder="بتدوّر على إيه؟ (صيدلية، سباك، مدرس…)" aria-label="بحث">' +
            '<select id="hero-area" aria-label="المنطقة"><option value="">كل المناطق</option>' +
              DATA.areas.map(function (a) { return '<option value="' + a.id + '">' + esc(a.name) + '</option>'; }).join("") +
            '</select>' +
            '<button type="submit">دوّر</button>' +
          '</form>' +
          '<div class="hero-stats">' +
            '<div><b>' + DATA.sections.length + '</b>قسم</div>' +
            '<div><b>' + DATA.areas.length + '</b>منطقة</div>' +
            '<div><b>' + DATA.businesses.length + '</b>نشاط في الدليل</div>' +
          '</div>' +
        '</div>' +
        '<div class="hero-art"><img src="assets/img/village.png" alt="قرية مَكانك الكرتونية"></div>' +
      '</section>' +

      '<div class="sec-title"><div><h2>الأقسام</h2><p>اختاري القسم اللي محتاجه</p></div></div>' +
      sectionsHTML() +

      '<div class="sec-title"><div><h2>أحدث الأنشطة</h2><p>اللي اتضاف آخر — والمعلّم عليه «نموذج» للعرض فقط</p></div><a class="more" href="#/search">كل الأنشطة ←</a></div>' +
      '<div class="grid-biz">' + list.map(cardHTML).join("") + '</div>' +

      voteHTML();

    var f = view.querySelector("#hero-form");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      S.q = view.querySelector("#hero-q").value.trim();
      S.area = view.querySelector("#hero-area").value;
      location.hash = "#/search";
    });
    wireVote(view);
  }

  function renderSection(id) {
    var sec = section(id);
    var view = document.getElementById("view");
    if (!sec) { renderSearch(); return; }
    var subs = (sec.subs || []);
    view.innerHTML = '' +
      '<div class="crumbs"><a href="#/">الرئيسية</a><span>›</span><span>' + esc(sec.name) + '</span></div>' +
      '<div class="sec-title" style="margin-top:0">' +
        '<div style="display:flex;gap:12px;align-items:center">' +
          '<div class="ico" style="width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:' + sec.color + '1f;color:' + sec.color + '">' + ui(sec.icon, "sic") + '</div>' +
          '<div><h2 style="margin:0">' + esc(sec.name) + '</h2><p style="margin:0">' + countBiz(id) + ' نموذج في القسم ده</p></div>' +
        '</div>' +
      '</div>' +
      '<div class="areas" style="margin:6px 0 4px">' +
        '<button data-sub="" class="' + (S.sub ? "" : "voted") + '" style="border-color:var(--turq-line);color:var(--turq-dark)">الكل</button>' +
        subs.map(function (s) {
          return '<button data-sub="' + s.id + '" class="' + (S.sub === s.id ? "voted" : "") + '" style="border-color:var(--turq-line);color:var(--turq-dark)">' + esc(s.name) + '</button>';
        }).join("") +
      '</div>' +
      filtersHTML({ section: id }) +
      '<div id="list"></div>';

    var rerender = function (keepFocus) {
      var list = results({ section: id, sub: S.sub });
      document.getElementById("list").innerHTML = list.length
        ? '<div class="grid-biz">' + list.map(cardHTML).join("") + '</div>'
        : '<div class="empty">مفيش نتايج بالفلتر ده. جرّبي تشيلي «مفتوح دلوقتي» أو تغيّري المنطقة.</div>';
      document.getElementById("res-count").textContent = list.length + " نتيجة";
      if (keepFocus) { var q = document.getElementById("q"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    };
    view.querySelectorAll("[data-sub]").forEach(function (b) {
      b.addEventListener("click", function () { S.sub = b.getAttribute("data-sub"); renderSection(id); });
    });
    wireFilters(view, { section: id }, rerender);
    rerender();
  }

  function renderSearch() {
    var view = document.getElementById("view");
    view.innerHTML = '' +
      '<div class="crumbs"><a href="#/">الرئيسية</a><span>›</span><span>البحث</span></div>' +
      '<div class="sec-title" style="margin-top:0"><div><h2>نتايج البحث</h2><p>بحث بالاسم أو النوع أو المنطقة</p></div></div>' +
      filtersHTML({}) +
      '<div id="list"></div>';
    var rerender = function (keepFocus) {
      var list = results({});
      document.getElementById("list").innerHTML = list.length
        ? '<div class="grid-biz">' + list.map(cardHTML).join("") + '</div>'
        : '<div class="empty">مفيش نشاط بالاسم ده. جرّبي كلمة تانية أو شيلي الفلاتر.</div>';
      document.getElementById("res-count").textContent = list.length + " نتيجة";
      if (keepFocus) { var q = document.getElementById("q"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
    };
    wireFilters(view, {}, rerender);
    headSearchHook = function () { rerender(); };
    rerender();
  }

  function galleryHTML(sec, b) {
    if (b && b.images && b.images.length) {
      return b.images.map(function (u) {
        return '<div class="ph" style="background:#EEE9DF"><img src="' + esc(u) + '" alt="' + esc(b.name) + '"></div>';
      }).join("");
    }
    var colors = ["linear-gradient(135deg,#0E9C95,#0B3B39)", "linear-gradient(135deg,#D9A521,#B8860B)", "linear-gradient(135deg,#3B72C4,#1B3A66)"];
    var label = (b && !b.sample) ? "مفيش صور" : "صورة تجريبية";
    var out = "";
    for (var i = 0; i < 3; i++) {
      out += '<div class="ph" style="background:' + colors[i] + ';opacity:' + ((b && !b.sample) ? '.45' : '1') + '">' + ui(sec.icon, "sic") + '<span>' + label + '</span></div>';
    }
    return out;
  }

  function renderBiz(id) {
    var b = biz(id);
    var view = document.getElementById("view");
    if (!b) { view.innerHTML = '<div class="empty">النشاط ده مش موجود.</div>'; return; }
    var sec = section(b.section) || { name: "", icon: "•", color: "#0E9C95" };
    var ar = area(b.area) || { name: "" };
    var st = isOpenNow(b.hours);
    var today = cairoNow().day;

    view.innerHTML = '' +
      '<div class="crumbs"><a href="#/">الرئيسية</a><span>›</span><a href="#/s/' + sec.id + '">' + esc(sec.name) + '</a><span>›</span><span>' + esc(b.name) + '</span></div>' +
      '<section class="biz-head">' +
        '<div class="logo" style="background:linear-gradient(145deg,' + sec.color + ',#0B3B39)">' + esc(b.name.slice(0, 1)) + '</div>' +
        '<div style="flex:1;min-width:220px">' +
          '<h1>' + esc(b.name) + (b.sample ? ' <span style="font-size:15px;font-weight:600;color:var(--muted)">(نموذج)</span>' : '') + '</h1>' +
          '<div class="meta">' +
            '<span class="pill soft">' + esc(sec.name) + '</span>' +
            (subName(b.section, b.sub) ? '<span class="pill soft">' + esc(subName(b.section, b.sub)) + '</span>' : '') +
            '<span>' + ui("i-pin") + ' ' + esc(ar.name) + '</span>' +
            '<span class="pill ' + (st.open ? "open" : "closed") + '">' + (st.open ? "مفتوح دلوقتي" : "مقفول دلوقتي") + '</span>' +
            (b.sample ? '<span class="pill sample">بيانات نموذج — للعرض فقط</span>' : '') +
          '</div>' +
        '</div>' +
        actionsHTML(b, "btn") +
        ((SESSION.user && (b.owner_id === SESSION.user.id || isAdmin())) ? '<a class="btn ghost" href="#/account/edit/' + b.id + '">تعديل</a>' : '') +
      '</section>' +
      '<div class="biz-body">' +
        '<div>' +
          '<div class="panel"><h2>صور</h2><div class="gallery">' + galleryHTML(sec, b) + '</div>' +
            ((b.images && b.images.length) ? '' : '<div class="note-line">مفيش صور مرفوعة للنشاط ده لسه.</div>') + '</div>' +
          '<div class="panel"><h2>عن النشاط</h2><p style="margin:0;color:var(--muted)">' + esc(b.about) + '</p></div>' +
          '<div class="panel"><h2>التقييمات</h2>' +
            '<div class="empty">لسه مفيش تقييمات.<br>التقييم في مَكانك بيتكتب بس من حد جرب النشاط أو تواصل معاه — مفيش نجوم من غير تجربة.</div>' +
            '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost" data-nodata>' + ui("i-pen") + ' جرّبته</button><button class="btn ghost" data-nodata>' + ui("i-chat") + ' تواصلت معاه</button></div>' +
          '</div>' +
          '<div class="panel"><h2>في حاجة غلط؟</h2>' +
            '<p style="margin:0 0 12px;color:var(--muted);font-size:13.5px">لو البيانات غلط أو النشاط مش موجود، ابعت بلاغ وهنراجعه.</p>' +
            '<button class="btn ghost" id="report-btn">' + ui("i-flag") + ' بلاغ عن النشاط</button></div>' +
        '</div>' +
        '<div>' +
          '<div class="panel"><h2>المواعيد</h2><ul class="hours">' +
            DAYS.map(function (d) {
              var t = b.hours ? b.hours[d] : null;
              return '<li class="' + (d === today ? "today" : "") + '"><span>' + DAY_NAMES[d] + (d === today ? " (النهاردة)" : "") + '</span><span class="t">' + hoursText(t) + '</span></li>';
            }).join("") +
          '</ul></div>' +
          '<div class="panel"><h2>التواصل</h2>' +
            '<ul class="contact-list">' +
              '<li>' + ui("i-phone") + ' <b>تليفون:</b> ' + (b.phone ? '<a href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a>' : 'مش متاح') + '</li>' +
              '<li>' + ui("i-chat") + ' <b>واتساب:</b> ' + ((b.whatsapp || b.phone) ? '<a href="' + waHref(b) + '" target="_blank" rel="noopener">' + esc(b.whatsapp || b.phone) + '</a>' : 'مش متاح') + '</li>' +
              '<li>' + ui("i-pin") + ' <b>العنوان:</b> ' + esc(b.address || ar.name) + '</li>' +
            '</ul>' +
            (b.phone ? '' : '<div class="note-line">ده نموذج للعرض، عشان كده مفيش أرقام تواصل. الأنشطة الحقيقية بتظهر بأرقامها وعنوانها.</div>') +
            ((SESSION.user && (b.owner_id === SESSION.user.id || isAdmin())) ? '<div class="note-line">المشاهدات: <b>' + (b.views || 0) + '</b></div>' : '') +
          '</div>' +
        '</div>' +
      '</div>';

    view.querySelector("#report-btn").addEventListener("click", function () { openReport(b); });
    if (MODE === "live" && !b.sample) {
      try {
        var vk = "makanak_view_" + b.id;
        if (!sessionStorage.getItem(vk)) { sessionStorage.setItem(vk, "1"); API.view(b.id); }
      } catch (e) {}
    }
  }

  function openReport(b) {
    var modal = document.getElementById("modal");
    modal.innerHTML = '' +
      '<h3>بلاغ عن «' + esc(b.name) + '»</h3>' +
      '<p>قوللنا المشكلة وهنراجعها.</p>' +
      '<label for="rep-reason">نوع البلاغ</label>' +
      '<select id="rep-reason">' +
        '<option>بيانات غلط (اسم/مواعيد/منطقة)</option>' +
        '<option>النشاط مش موجود</option>' +
        '<option>محتوى غير مناسب</option>' +
        '<option>حاجة تانية</option>' +
      '</select>' +
      '<label for="rep-note">تفاصيل (اختياري)</label>' +
      '<textarea id="rep-note" placeholder="اكتب التفاصيل…"></textarea>' +
      '<div class="row"><button class="btn primary" id="rep-send" style="flex:1;justify-content:center">ابعت البلاغ</button>' +
      '<button class="btn ghost" id="rep-cancel">إلغاء</button></div>';
    document.getElementById("modal-bg").classList.add("on");
    modal.querySelector("#rep-cancel").addEventListener("click", closeModal);
    modal.querySelector("#rep-send").addEventListener("click", function () {
      var payload = {
        business_id: b.id,
        reason: modal.querySelector("#rep-reason").value,
        note: modal.querySelector("#rep-note").value
      };
      if (MODE === "live") {
        API.report(payload).then(function () {
          closeModal(); toast("البلاغ وصل للإدارة — شكرًا");
        }).catch(function (err) { toast(err.message); });
        return;
      }
      var list = store("makanak_reports_v1") || [];
      list.push({
        biz: b.id, name: b.name,
        reason: modal.querySelector("#rep-reason").value,
        note: modal.querySelector("#rep-note").value,
        at: new Date().toISOString()
      });
      store("makanak_reports_v1", list);
      closeModal();
      toast("البلاغ اتسجل على الجهاز — هيتبعت للإدارة أول ما قاعدة البيانات تتوصل");
    });
  }

  /* ================= المرحلة ٢: حسابات + لوحة إدارة ================= */
  var API = window.MakanakAPI;
  var FLAGS = (window.MAKANAK_CONFIG && window.MAKANAK_CONFIG.flags) || {};
  function packagesOn() { return !!FLAGS.packages; }
  var MODE = "static";
  var SESSION = { user: null };

  function isAdmin() { return !!(SESSION.user && SESSION.user.role === "admin"); }
  function goLogin() { location.hash = "#/login"; }
  function normalizeBiz(b) {
    b.images = b.images || [];
    b.views = b.views || 0;
    if (!b.hours) b.hours = null;
    return b;
  }
  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 16);
    try {
      return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
    } catch (e) { return String(iso).slice(0, 16); }
  }
  function statusPill(st) {
    var m = { pending: ["قيد المراجعة", "pending"], approved: ["معتمد", "approved"], rejected: ["مرفوض", "rejected"] };
    var v = m[st] || m.pending;
    return '<span class="status ' + v[1] + '">' + v[0] + '</span>';
  }
  function renderHeaderAuth() {
    var a = document.getElementById("nav-auth"), c = document.getElementById("nav-account"), d = document.getElementById("nav-admin");
    var pk = document.getElementById("nav-packages");
    if (pk) pk.hidden = !packagesOn();
    if (!a) return;
    if (SESSION.user) {
      a.hidden = true; c.hidden = false; d.hidden = !isAdmin();
      c.textContent = (SESSION.user.name || "").split(" ")[0] || "حسابي";
    } else { a.hidden = false; c.hidden = true; d.hidden = true; }
  }

  function refreshData() {
    if (MODE !== "live") return Promise.resolve();
    return API.listApproved().then(function (d) { DATA.businesses = (d.businesses || []).map(normalizeBiz); }).catch(function () {});
  }

  function boot() {
    var p = API.health().then(function () { return API.listApproved(); }).then(function (d) {
      if (d && d.businesses) { DATA.businesses = d.businesses.map(normalizeBiz); MODE = "live"; }
    }).catch(function () { MODE = "static"; });
    var q = API.token() ? API.me().then(function (d) { SESSION.user = d.user; }).catch(function () { API.setToken(null); }) : Promise.resolve();
    return Promise.all([p, q]).then(function () { renderHeaderAuth(); route(); });
  }

  /* --- روابط التواصل --- */
  function telHref(b) { return b.phone ? "tel:" + b.phone : null; }
  function waHref(b) {
    var p = b.whatsapp || b.phone;
    if (!p) return null;
    return "https://wa.me/2" + String(p).replace(/^0/, "");
  }
  function mapsHref(b) {
    var q = (b.address && b.address.trim()) ? b.address : ((area(b.area) || {}).name || "");
    if (!q) return null;
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q + "، " + ((area(b.area) || {}).name || "") + "، مصر");
  }
  function actionsHTML(b, cls) {
    var t = telHref(b), w = waHref(b), m = mapsHref(b);
    var c = cls || "ibtn";
    function one(href, icon, label) {
      if (href) return '<a class="' + c + '" href="' + href + '" target="_blank" rel="noopener">' + ui(icon) + ' ' + label + '</a>';
      return '<button class="' + c + ' disabled" data-nodata>' + ui(icon) + ' ' + label + '</button>';
    }
    return '<div class="acts">' + one(t, "i-phone", "اتصال") + one(w, "i-chat", "واتساب") + one(m, "i-nav", "اتجاهات") + '</div>';
  }

  /* --- أدوات الفورم --- */
  function timeToDec(v) {
    if (!v) return null;
    var p = v.split(":"); return parseInt(p[0], 10) + parseInt(p[1], 10) / 60;
  }
  function decToTime(v) {
    if (v === null || v === undefined) return "";
    var h = Math.floor(v) % 24, m = Math.round((v - Math.floor(v)) * 60);
    if (m === 60) { m = 0; h = (h + 1) % 24; }
    return (h < 10 ? "0" + h : h) + ":" + (m < 10 ? "0" + m : m);
  }
  var DEFAULT_HOURS = { sat: { o: 9, c: 23 }, sun: { o: 9, c: 23 }, mon: { o: 9, c: 23 }, tue: { o: 9, c: 23 }, wed: { o: 9, c: 23 }, thu: { o: 9, c: 23 }, fri: null };
  function hoursEditor(hours) {
    if (!hours || !Object.keys(hours).length) hours = DEFAULT_HOURS;
    return '<div class="hours-edit">' + DAYS.map(function (d) {
      var t = hours[d] || null;
      return '<div class="hrow" data-day="' + d + '">' +
        '<span>' + DAY_NAMES[d] + '</span>' +
        '<input type="time" data-open value="' + decToTime(t ? t.o : null) + '"' + (t ? "" : " disabled") + '>' +
        '<input type="time" data-close value="' + decToTime(t ? t.c : null) + '"' + (t ? "" : " disabled") + '>' +
        '<label><input type="checkbox" data-closed' + (t ? "" : " checked") + '> مقفول</label>' +
        '</div>';
    }).join("") + '</div>';
  }
  function readHours(root) {
    var out = {};
    root.querySelectorAll(".hrow").forEach(function (row) {
      var d = row.getAttribute("data-day");
      var closed = row.querySelector("[data-closed]").checked;
      if (closed) { out[d] = null; return; }
      var o = timeToDec(row.querySelector("[data-open]").value);
      var c = timeToDec(row.querySelector("[data-close]").value);
      out[d] = (o === null || c === null) ? null : { o: o, c: c };
    });
    return out;
  }
  function subOptions(secId, selected) {
    var s = section(secId);
    if (!s || !s.subs || !s.subs.length) return '<option value="">—</option>';
    return '<option value="">اختار</option>' + s.subs.map(function (x) {
      return '<option value="' + x.id + '"' + (selected === x.id ? " selected" : "") + '>' + esc(x.name) + '</option>';
    }).join("");
  }
  function sectionOptions(selected) {
    return DATA.sections.map(function (s) {
      return '<option value="' + s.id + '"' + (selected === s.id ? " selected" : "") + '>' + esc(s.name) + '</option>';
    }).join("");
  }
  function areaOptions(selected) {
    return DATA.areas.map(function (a) {
      return '<option value="' + a.id + '"' + (selected === a.id ? " selected" : "") + '>' + esc(a.name) + '</option>';
    }).join("");
  }

  /* ---------- دخول / تسجيل ---------- */
  function renderLogin() {
    var v = document.getElementById("view");
    v.innerHTML = '<div class="auth-wrap"><div class="auth-card">' +
      '<h1>تسجيل الدخول</h1><p class="hint">برقم الموبايل والباسورد اللي سجلت بيهم.</p>' +
      '<div class="msg" id="m"></div>' +
      '<form id="f" novalidate>' +
      '<div class="f"><label for="phone">رقم الموبايل</label><input id="phone" type="tel" inputmode="numeric" placeholder="01012345678" autocomplete="username"></div>' +
      '<div class="f"><label for="password">الباسورد</label><input id="password" type="password" autocomplete="current-password"></div>' +
      '<button class="btn primary block" type="submit" id="go">دخول</button>' +
      '</form>' +
      '<div class="alt-line">معندكش حساب؟ <a href="#/signup">سجّل حساب جديد</a></div>' +
      '</div></div>';
    var f = v.querySelector("#f"), m = v.querySelector("#m"), btn = v.querySelector("#go");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      m.className = "msg";
      btn.disabled = true; btn.textContent = "بنحاول…";
      API.login({ phone: v.querySelector("#phone").value, password: v.querySelector("#password").value })
        .then(function (d) { API.setToken(d.token); SESSION.user = d.user; renderHeaderAuth(); toast("أهلاً " + d.user.name); location.hash = "#/account"; })
        .catch(function (err) { m.className = "msg err"; m.textContent = err.message; btn.disabled = false; btn.textContent = "دخول"; });
    });
  }

  function renderSignup() {
    var v = document.getElementById("view");
    v.innerHTML = '<div class="auth-wrap"><div class="auth-card">' +
      '<h1>حساب جديد</h1><p class="hint">بالاسم ورقم الموبايل والباسورد — من غير كود تأكيد.</p>' +
      '<div class="msg" id="m"></div>' +
      '<form id="f" novalidate>' +
      '<div class="f"><label for="name">الاسم</label><input id="name" autocomplete="name" placeholder="اسمك"></div>' +
      '<div class="f"><label for="phone">رقم الموبايل</label><input id="phone" type="tel" inputmode="numeric" placeholder="01012345678" autocomplete="username"><div class="help">الرقم ده هو اسم الدخول بتاعك.</div></div>' +
      '<div class="f"><label for="password">الباسورد</label><input id="password" type="password" autocomplete="new-password"><div class="help">٦ حروف أو أرقام على الأقل.</div></div>' +
      '<button class="btn primary block" type="submit" id="go">سجّل</button>' +
      '</form>' +
      '<div class="alt-line">عندك حساب؟ <a href="#/login">دخول</a></div>' +
      '</div></div>';
    var f = v.querySelector("#f"), m = v.querySelector("#m"), btn = v.querySelector("#go");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      m.className = "msg"; btn.disabled = true; btn.textContent = "بنعمل الحساب…";
      API.signup({ name: v.querySelector("#name").value, phone: v.querySelector("#phone").value, password: v.querySelector("#password").value })
        .then(function (d) { API.setToken(d.token); SESSION.user = d.user; renderHeaderAuth(); toast("اتعمل الحساب — أهلاً " + d.user.name); location.hash = "#/account"; })
        .catch(function (err) { m.className = "msg err"; m.textContent = err.message; btn.disabled = false; btn.textContent = "سجّل"; });
    });
  }

  /* ---------- حسابي ---------- */
  function renderAccount() {
    if (!SESSION.user) { goLogin(); return; }
    var v = document.getElementById("view");
    v.innerHTML = '<div class="panel-head"><div><h2>حسابي</h2><p style="margin:0;color:var(--muted);font-size:13.5px">' +
      esc(SESSION.user.name) + ' — ' + esc(SESSION.user.phone) + (isAdmin() ? ' — إدارة' : '') + '</p></div>' +
      '<div style="display:flex;gap:8px">' + (packagesOn() ? '<a class="btn ghost" href="#/packages">الباقات</a>' : '') + '<a class="btn primary" href="#/account/new">+ إضافة نشاط</a>' +
      '<button class="btn ghost" id="logout">خروج</button></div></div>' +
      (MODE === "live" ? "" : '<div class="modebar">مفيش سيرفر شغال دلوقتي — الحساب محتاج السيرفر المحلي. شغّل <code>python3 server/app.py</code> وافتح من جديد.</div>') +
      '<div class="stat-row" id="stats"><div class="stat"><b>—</b><span>أنشطتي</span></div></div>' +
      '<div id="list"><div class="empty-state">بنجيب أنشطتك…</div></div>';
    v.querySelector("#logout").addEventListener("click", function () {
      API.logout().then(function () { SESSION.user = null; renderHeaderAuth(); toast("خرجت"); location.hash = "#/"; });
    });
    API.myBusinesses().then(function (d) {
      if (!v.querySelector("#stats") || !v.querySelector("#list")) return;
      var list = d.businesses || [];
      var ap = list.filter(function (b) { return b.status === "approved"; }).length;
      var pd = list.filter(function (b) { return b.status === "pending"; }).length;
      var vw = list.reduce(function (s, b) { return s + (b.views || 0); }, 0);
      v.querySelector("#stats").innerHTML =
        '<div class="stat"><b>' + list.length + '</b><span>أنشطتي</span></div>' +
        '<div class="stat"><b>' + ap + '</b><span>معتمدة</span></div>' +
        '<div class="stat"><b>' + pd + '</b><span>قيد المراجعة</span></div>' +
        '<div class="stat"><b>' + vw + '</b><span>مشاهدة</span></div>';
      if (!list.length) {
        v.querySelector("#list").innerHTML = '<div class="empty-state">لسه مضفتش نشاط.<br><a href="#/account/new" style="color:var(--turq);font-weight:700">ضيف نشاطك الأول</a> — هيظهر في الدليل بعد موافقة الإدارة.</div>';
        return;
      }
      v.querySelector("#list").innerHTML = list.map(function (b) {
        var sec = section(b.section) || {};
        return '<div class="rowcard">' +
          '<div class="grow"><h3>' + esc(b.name) + ' ' + statusPill(b.status) + '</h3>' +
          '<div class="sub">' + esc(sec.name || "") + ' • ' + esc((area(b.area) || {}).name || "") + ' • ' + (b.views || 0) + ' مشاهدة</div>' +
          (b.status === "rejected" && b.reject_reason ? '<div class="sub" style="color:#A83A2C">سبب الرفض: ' + esc(b.reject_reason) + '</div>' : '') +
          '</div>' +
          '<div class="acts2">' +
          (b.status === "approved" ? '<a class="mini" href="#/b/' + b.id + '">عرض</a>' : '') +
          '<a class="mini" href="#/account/edit/' + b.id + '">تعديل</a>' +
          '<button class="mini danger" data-del="' + b.id + '">حذف</button>' +
          '</div></div>';
      }).join("");
      v.querySelectorAll("[data-del]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (!confirm("تحذف النشاط ده نهائي؟")) return;
          API.remove(btn.getAttribute("data-del")).then(function () { toast("اتحذف"); return refreshData(); }).then(function () { renderAccount(); })
            .catch(function (e) { toast(e.message); });
        });
      });
    }).catch(function (e) {
      var box = v.querySelector("#list");
      if (box) box.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>';
    });
  }

  /* ---------- فورم النشاط ---------- */
  function renderBizForm(id) {
    if (!SESSION.user) { goLogin(); return; }
    var v = document.getElementById("view");
    var edit = !!id;
    v.innerHTML = '<div class="empty-state">بنحمّل…</div>';
    var ready = edit ? API.get(id).then(function (d) { return d.business; }) : Promise.resolve({});
    ready.then(function (b) {
      if (edit && b.owner_id !== SESSION.user.id && !isAdmin()) {
        v.innerHTML = '<div class="empty-state">النشاط ده مش بتاعك.</div>'; return;
      }
      var sec = b.section || DATA.sections[0].id;
      v.innerHTML = '<div class="panel-head"><div><h2>' + (edit ? "تعديل النشاط" : "إضافة نشاط") + '</h2>' +
        '<p style="margin:0;color:var(--muted);font-size:13.5px">' + (edit ? "أي تعديل بيرجع النشاط للمراجعة تاني." : "بعد ما تبعت، الإدارة بتراجعه قبل ما يظهر في الدليل.") + '</p></div>' +
        '<a class="btn ghost" href="#/account">رجوع</a></div>' +
        '<div class="msg" id="m"></div>' +
        '<form id="f" class="panel" novalidate>' +
        '<div class="f"><label for="f-name">اسم النشاط *</label><input id="f-name" value="' + esc(b.name || "") + '" placeholder="مثال: صيدلية النور"></div>' +
        '<div class="f2">' +
          '<div class="f"><label for="f-section">القسم *</label><select id="f-section">' + sectionOptions(sec) + '</select></div>' +
          '<div class="f"><label for="f-sub">التصنيف</label><select id="f-sub">' + subOptions(sec, b.sub) + '</select></div>' +
        '</div>' +
        '<div class="f2">' +
          '<div class="f"><label for="f-area">المنطقة *</label><select id="f-area"><option value="">اختار</option>' + areaOptions(b.area) + '</select></div>' +
          '<div class="f"><label for="f-phone">تليفون النشاط *</label><input id="f-phone" type="tel" inputmode="numeric" value="' + esc(b.phone || "") + '" placeholder="01012345678"></div>' +
        '</div>' +
        '<div class="f"><label for="f-wa">واتساب (اختياري)</label><input id="f-wa" type="tel" inputmode="numeric" value="' + esc(b.whatsapp || "") + '" placeholder="لو مختلف عن التليفون"><div class="help">لو سبته فاضي، زرار الواتساب هيستخدم رقم التليفون.</div></div>' +
        '<div class="f"><label for="f-address">العنوان بالتفصيل</label><input id="f-address" value="' + esc(b.address || "") + '" placeholder="مثال: شارع الجمهورية، جنب مسجد النور"></div>' +
        '<div class="f"><label for="f-tagline">جملة قصيرة</label><input id="f-tagline" value="' + esc(b.tagline || "") + '" placeholder="مثال: صيدلية ٢٤ ساعة"></div>' +
        '<div class="f"><label for="f-about">عن النشاط</label><textarea id="f-about" placeholder="اكتب عن خدماتك ومواعيدك…">' + esc(b.about || "") + '</textarea></div>' +
        '<div class="f"><label>المواعيد</label>' + hoursEditor(b.hours) + '</div>' +
        '<div class="f"><label>صور (٣ كحد أقصى)</label>' +
        '<label class="btn ghost" for="f-images" style="cursor:pointer;display:inline-flex">' + ui("i-photo") + ' اختار صور</label>' +
        '<input id="f-images" type="file" accept="image/*" multiple hidden>' +
        '<div class="thumbs" id="thumbs"></div><div class="help">الصور بتتصغّر تلقائي قبل الرفع.</div></div>' +
        '<button class="btn primary block" type="submit" id="go">' + (edit ? "حفظ التعديلات" : "ابعت النشاط للمراجعة") + '</button>' +
        '</form>';

      var imgs = (b.images || []).slice();
      function paintThumbs() {
        v.querySelector("#thumbs").innerHTML = imgs.map(function (u, i) {
          return '<div class="th"><img src="' + u + '" alt=""><button type="button" data-rm="' + i + '">×</button></div>';
        }).join("");
        v.querySelectorAll("[data-rm]").forEach(function (x) {
          x.addEventListener("click", function () { imgs.splice(parseInt(x.getAttribute("data-rm"), 10), 1); paintThumbs(); });
        });
      }
      paintThumbs();

      v.querySelector("#f-section").addEventListener("change", function (e) {
        v.querySelector("#f-sub").innerHTML = subOptions(e.target.value, "");
      });
      v.querySelectorAll(".hrow [data-closed]").forEach(function (cb) {
        cb.addEventListener("change", function () {
          var row = cb.closest(".hrow");
          var o = row.querySelector("[data-open]"), c = row.querySelector("[data-close]");
          o.disabled = cb.checked; c.disabled = cb.checked;
          if (!cb.checked && !o.value) o.value = "09:00";
          if (!cb.checked && !c.value) c.value = "23:00";
        });
      });
      v.querySelector("#f-images").addEventListener("change", function (e) {
        var files = Array.prototype.slice.call(e.target.files || []).slice(0, 3 - imgs.length);
        if (!files.length) return;
        files.forEach(function (file) {
          var fr = new FileReader();
          fr.onload = function () {
            var img = new Image();
            img.onload = function () {
              var max = 900, w = img.width, h = img.height;
              if (w > max) { h = Math.round(h * max / w); w = max; }
              var cv = document.createElement("canvas");
              cv.width = w; cv.height = h;
              cv.getContext("2d").drawImage(img, 0, 0, w, h);
              var dataUrl = cv.toDataURL("image/jpeg", 0.82);
              API.upload(dataUrl).then(function (r) { imgs.push(r.url); paintThumbs(); })
                .catch(function (err) { toast(err.message); });
            };
            img.src = fr.result;
          };
          fr.readAsDataURL(file);
        });
        e.target.value = "";
      });

      var f = v.querySelector("#f"), m = v.querySelector("#m"), btn = v.querySelector("#go");
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        m.className = "msg"; btn.disabled = true; btn.textContent = "بنحفظ…";
        var payload = {
          name: v.querySelector("#f-name").value,
          section: v.querySelector("#f-section").value,
          sub: v.querySelector("#f-sub").value,
          area: v.querySelector("#f-area").value,
          phone: v.querySelector("#f-phone").value,
          whatsapp: v.querySelector("#f-wa").value,
          address: v.querySelector("#f-address").value,
          tagline: v.querySelector("#f-tagline").value,
          about: v.querySelector("#f-about").value,
          hours: readHours(v),
          images: imgs
        };
        var p = edit ? API.update(id, payload) : API.create(payload);
        p.then(function () { return refreshData(); }).then(function () {
          toast(edit ? "اتحفظ — ورجع للمراجعة" : "اتبعت — هيظهر بعد موافقة الإدارة");
          location.hash = "#/account";
        }).catch(function (err) {
          m.className = "msg err"; m.textContent = err.message;
          btn.disabled = false; btn.textContent = edit ? "حفظ التعديلات" : "ابعت النشاط للمراجعة";
          window.scrollTo(0, 0);
        });
      });
    }).catch(function (e) {
      v.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>';
    });
  }

  /* ---------- لوحة الإدارة ---------- */
  var adminTab = "pending";
  function renderAdmin() {
    if (!SESSION.user) { goLogin(); return; }
    var v = document.getElementById("view");
    if (!isAdmin()) {
      v.innerHTML = '<div class="empty-state">الصفحة دي للإدارة بس.<br><a href="#/" style="color:var(--turq);font-weight:700">رجوع للرئيسية</a></div>';
      return;
    }
    v.innerHTML = '<div class="panel-head"><div><h2>لوحة الإدارة</h2><p style="margin:0;color:var(--muted);font-size:13.5px">مراجعة الأنشطة، البلاغات، والإحصائيات</p></div></div>' +
      '<div class="tabs" id="tabs">' +
      '<button data-t="pending"' + (adminTab === "pending" ? ' class="on"' : '') + '>قيد المراجعة</button>' +
      '<button data-t="all"' + (adminTab === "all" ? ' class="on"' : '') + '>كل الأنشطة</button>' +
      '<button data-t="reports"' + (adminTab === "reports" ? ' class="on"' : '') + '>البلاغات</button>' +
      '<button data-t="stats"' + (adminTab === "stats" ? ' class="on"' : '') + '>إحصائيات</button>' +
      '</div><div id="pane"><div class="empty-state">بنحمّل…</div></div>';
    v.querySelectorAll("[data-t]").forEach(function (b) {
      b.addEventListener("click", function () { adminTab = b.getAttribute("data-t"); renderAdmin(); });
    });
    var pane = v.querySelector("#pane");
    if (adminTab === "pending" || adminTab === "all") {
      var call = adminTab === "pending" ? API.adminPending() : API.adminAll();
      call.then(function (d) {
        var list = d.businesses || [];
        if (!list.length) { pane.innerHTML = '<div class="empty-state">مفيش أنشطة هنا.</div>'; return; }
        pane.innerHTML = list.map(function (b) {
          var sec = section(b.section) || {};
          return '<div class="rowcard">' +
            '<div class="grow"><h3>' + esc(b.name) + ' ' + statusPill(b.status) + (b.sample ? ' <span class="pill sample">نموذج</span>' : '') + '</h3>' +
            '<div class="sub">' + esc(sec.name || "") + ' • ' + esc((area(b.area) || {}).name || "") + ' • ' + esc(b.phone || "بدون رقم") + ' • ' + (b.views || 0) + ' مشاهدة</div>' +
            (b.address ? '<div class="sub">' + esc(b.address) + '</div>' : '') +
            (b.reject_reason ? '<div class="sub" style="color:#A83A2C">' + esc(b.reject_reason) + '</div>' : '') +
            '</div><div class="acts2">' +
            '<a class="mini" href="#/b/' + b.id + '">معاينة</a>' +
            (b.status !== "approved" ? '<button class="mini ok" data-ok="' + b.id + '">موافقة</button>' : '') +
            (b.status !== "rejected" ? '<button class="mini danger" data-no="' + b.id + '">رفض</button>' : '') +
            '</div></div>';
        }).join("");
        pane.querySelectorAll("[data-ok]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            API.adminSetStatus(btn.getAttribute("data-ok"), "approved").then(function () { toast("اتعتمد"); return refreshData(); }).then(function () { renderAdmin(); })
              .catch(function (e) { toast(e.message); });
          });
        });
        pane.querySelectorAll("[data-no]").forEach(function (btn) {
          btn.addEventListener("click", function () { rejectModal(btn.getAttribute("data-no")); });
        });
      }).catch(function (e) { pane.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; });
    } else if (adminTab === "reports") {
      API.adminReports().then(function (d) {
        var list = d.reports || [];
        if (!list.length) { pane.innerHTML = '<div class="empty-state">مفيش بلاغات.</div>'; return; }
        pane.innerHTML = list.map(function (r) {
          return '<div class="rowcard"><div class="grow"><h3>' + esc(r.business_name || r.business_id) + ' ' +
            (r.status === "open" ? '<span class="status pending">مفتوح</span>' : '<span class="status approved">اتحل</span>') + '</h3>' +
            '<div class="sub">' + esc(r.reason) + (r.note ? ' — ' + esc(r.note) : '') + '</div>' +
            '<div class="sub">' + esc(fmtDate(r.created_at)) + '</div></div>' +
            '<div class="acts2"><a class="mini" href="#/b/' + r.business_id + '">النشاط</a>' +
            (r.status === "open" ? '<button class="mini ok" data-res="' + r.id + '">تم</button>' : '') + '</div></div>';
        }).join("");
        pane.querySelectorAll("[data-res]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            API.adminResolve(btn.getAttribute("data-res")).then(function () { toast("اتحل"); renderAdmin(); })
              .catch(function (e) { toast(e.message); });
          });
        });
      }).catch(function (e) { pane.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; });
    } else {
      API.adminStats().then(function (d) {
        var s = d.stats;
        pane.innerHTML = '<div class="stat-row">' +
          '<div class="stat"><b>' + s.users + '</b><span>حساب</span></div>' +
          '<div class="stat"><b>' + s.approved + '</b><span>نشاط معتمد</span></div>' +
          '<div class="stat"><b>' + s.pending + '</b><span>قيد المراجعة</span></div>' +
          '<div class="stat"><b>' + s.views + '</b><span>مشاهدة</span></div>' +
          '<div class="stat"><b>' + s.reports_open + '</b><span>بلاغ مفتوح</span></div>' +
          '<div class="stat"><b>' + s.rejected + '</b><span>مرفوض</span></div>' +
          '<div class="stat"><b>' + s.sample + '</b><span>نموذج</span></div>' +
          '<div class="stat"><b>' + s.businesses + '</b><span>إجمالي الأنشطة</span></div>' +
          '</div><div class="note-line">الأرقام دي حقيقية من قاعدة البيانات، مش تقديرية.</div>';
      }).catch(function (e) { pane.innerHTML = '<div class="empty-state">' + esc(e.message) + '</div>'; });
    }
  }
  function rejectModal(id) {
    var modal = document.getElementById("modal");
    modal.innerHTML = '<h3>سبب الرفض</h3><p>السبب هيظهر لصاحب النشاط.</p>' +
      '<label for="rj">السبب</label><select id="rj"><option>بيانات ناقصة</option><option>الرقم مش صحيح</option><option>النشاط مش في المنطقة</option><option>محتوى غير مناسب</option></select>' +
      '<label for="rjn">تفاصيل (اختياري)</label><textarea id="rjn"></textarea>' +
      '<div class="row"><button class="btn primary" id="rj-ok" style="flex:1;justify-content:center">ارفض</button><button class="btn ghost" id="rj-no">إلغاء</button></div>';
    document.getElementById("modal-bg").classList.add("on");
    modal.querySelector("#rj-no").addEventListener("click", closeModal);
    modal.querySelector("#rj-ok").addEventListener("click", function () {
      var reason = modal.querySelector("#rj").value + (modal.querySelector("#rjn").value ? " — " + modal.querySelector("#rjn").value : "");
      API.adminSetStatus(id, "rejected", reason).then(function () { closeModal(); toast("اترفض"); return refreshData(); }).then(function () { renderAdmin(); })
        .catch(function (e) { toast(e.message); });
    });
  }

  /* ---------- router ---------- */
  /* ---------- الباقات والاشتراكات (مقفولة ورا flag: MAKANAK_CONFIG.flags.packages) ---------- */
  var PKG_YEARLY = false;
  var PACKAGES = [
    {
      id: "basic", name: "الأساسية", tag: "للبداية", m: 99, y: 990,
      feats: ["نشاط واحد", "صفحة كاملة بالصور والمواعيد", "أزرار اتصال وواتساب واتجاهات", "ظهور في البحث والأقسام"]
    },
    {
      id: "plus", name: "المميزة", tag: "الأكثر طلبًا", m: 199, y: 1990,
      feats: ["كل اللي في الأساسية", "أولوية في نتائج منطقتك", "شارة «مميز» على النشاط", "٣ صور بدل صورة"]
    },
    {
      id: "pro", name: "الأعمال", tag: "لأكتر من نشاط", m: 349, y: 3490,
      feats: ["كل اللي في المميزة", "لحد ٣ أنشطة على نفس الحساب", "إعلان مدفوع واحد كل شهر (متوسم «إعلان مدفوع»)", "دعم بأولوية"]
    }
  ];
  function renderPackages() {
    var v = document.getElementById("view");
    var yearly = PKG_YEARLY;
    var cards = PACKAGES.map(function (p) {
      var price = yearly ? p.y : p.m;
      var per = yearly ? "في السنة" : "في الشهر";
      return '<div class="pk-card' + (p.id === "plus" ? " hot" : "") + '">' +
        (p.tag ? '<span class="pk-tag">' + p.tag + '</span>' : '') +
        '<h3>' + p.name + '</h3>' +
        '<div class="pk-price"><b>' + price + '</b> ج.م <span>' + per + '</span></div>' +
        (yearly ? '<div class="pk-save">بدل ' + (p.m * 12) + ' ج.م في السنة</div>' : '<div class="pk-save">أو ' + p.y + ' ج.م في السنة</div>') +
        '<ul class="pk-feats">' + p.feats.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>' +
        '<button class="btn primary block" data-pk="' + p.id + '">اختار ' + p.name + '</button>' +
        '</div>';
    }).join("");
    v.innerHTML = '<div class="pk-wrap">' +
      '<div class="pk-head"><h1>باقات مَكانك</h1>' +
      '<p>٣٠ يوم تجربة مجانية من تاريخ اعتماد نشاطك — من غير بطاقة ومن غير أي دفع أونلاين.</p>' +
      '<div class="pk-toggle"><button data-y="0"' + (!yearly ? ' class="on"' : '') + '>شهري</button>' +
      '<button data-y="1"' + (yearly ? ' class="on"' : '') + '>سنوي</button></div></div>' +
      '<div class="pk-grid">' + cards + '</div>' +
      '<p class="pk-note">الاشتراك والدفع بيتفقوا مع الإدارة مباشرة — مفيش دفع إلكتروني جوه مَكانك.</p>' +
      '</div>';
    v.querySelectorAll("[data-y]").forEach(function (b) {
      b.addEventListener("click", function () { PKG_YEARLY = b.getAttribute("data-y") === "1"; renderPackages(); });
    });
    v.querySelectorAll("[data-pk]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!SESSION.user) { goLogin(); return; }
        toast("الاشتراك بيتفق مع الإدارة — الباقات هتتفعّل قريب");
      });
    });
  }

  function route() {
    var raw = location.hash.replace(/^#/, "") || "/";
    var parts = raw.split("#");
    var path = parts[0] || "/";
    var anchor = parts[1];
    var seg = path.split("/").filter(Boolean);

    headSearchHook = null;
    if (seg[0] === "b" && seg[1]) renderBiz(seg[1]);
    else if (seg[0] === "s" && seg[1]) { S.sub = ""; renderSection(seg[1]); }
    else if (seg[0] === "search") renderSearch();
    else if (seg[0] === "login") renderLogin();
    else if (seg[0] === "signup") renderSignup();
    else if (seg[0] === "account" && seg[1] === "new") renderBizForm(null);
    else if (seg[0] === "account" && seg[1] === "edit" && seg[2]) renderBizForm(seg[2]);
    else if (seg[0] === "account") renderAccount();
    else if (seg[0] === "packages") { if (packagesOn()) renderPackages(); else renderHome(); }
    else if (seg[0] === "admin") renderAdmin();
    else renderHome();

    if (anchor) {
      setTimeout(function () {
        var el = document.getElementById(anchor);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } else {
      window.scrollTo(0, 0);
    }
  }

  /* ---------- global wiring ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-nodata]");
    if (t) { e.preventDefault(); toast("ده لسه مش متاح — التقييمات هتفتح قريب"); }
  });

  var headQ = document.getElementById("q-head");
  headQ.addEventListener("input", function () {
    S.q = headQ.value.trim();
    if (location.hash.indexOf("#/search") === 0 && headSearchHook) headSearchHook();
    else location.hash = "#/search";
  });

  paintDates();
  setInterval(paintDates, 60000);
  window.addEventListener("hashchange", route);
  boot();
})();
