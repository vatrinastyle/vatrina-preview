/* مَكانك — طبقة الاتصال.
   وضعين: Supabase (لو assets/config.js فيه supabaseUrl) أو السيرفر المحلي /api.
   نفس الواجهة في الحالتين، فباقي الكود مش بيفرق. */
window.MakanakAPI = (function () {
  "use strict";

  var CFG = window.MAKANAK_CONFIG || {};
  var SUPA = CFG.supabaseUrl ? { url: String(CFG.supabaseUrl).replace(/\/+$/, ""), key: CFG.supabaseKey || "" } : null;
  var SESSION_KEY = "makanak_session";
  var TOKEN_KEY = "makanak_token";
  var LOCAL_BASE = CFG.apiBase || "/api";

  /* ---------- تخزين الجلسة ---------- */
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) {} }
  function session() { return lsGet(SESSION_KEY); }
  function setSession(s) {
    lsSet(SESSION_KEY, s);
    try { if (s && s.access_token) localStorage.setItem(TOKEN_KEY, s.access_token); else localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }
  function token() { var s = session(); return s && s.access_token ? s.access_token : null; }

  function normPhone(p) {
    var d = String(p == null ? "" : p).replace(/[^0-9]/g, "");
    if (d.indexOf("0020") === 0) d = d.slice(4);
    if (d.indexOf("20") === 0 && d.length === 12) d = "0" + d.slice(2);
    if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    return d;
  }
  function emailFor(phone) { return normPhone(phone) + "@makanak.local"; }

  function msgFor(status, body) {
    var raw = (body && (body.msg || body.message || body.error_description || body.error || body.hint)) || "";
    var map = {
      "Invalid login credentials": "الرقم أو كلمة السر غلط",
      "User already registered": "الرقم ده متسجل قبل كده — جرّب تدخل",
      "Email not confirmed": "الإيميل محتاج تأكيد — قوللي وأنا أظبطه",
      "Password should be at least 6 characters": "كلمة السر لازم ٦ حروف على الأقل",
      "Signups not allowed for this instance": "التسجيل مقفول على المشروع ده",
      "new row violates row-level security policy for table \"businesses\"": "مش مسموح بالعملية دي",
      "duplicate key value violates unique constraint \"profiles_phone_key\"": "الرقم ده متسجل قبل كده"
    };
    if (map[raw]) return map[raw];
    if (/Could not find the table|does not exist|schema cache/i.test(raw)) return "قاعدة البيانات لسه ما اتظبطتش — لازم يتشغّل schema.sql الأول";
    if (/duplicate key/.test(raw)) return "الرقم ده متسجل قبل كده";
    if (/row-level security/.test(raw)) return "مش مسموح بالعملية دي";
    if (status === 401) return "الجلسة انتهت — سجّل دخول تاني";
    return raw || ("خطأ " + status);
  }

  function fail(status, body) {
    var e = new Error(msgFor(status, body));
    e.status = status; e.raw = body;
    return e;
  }

  function parse(text) {
    if (!text) return {};
    try { return JSON.parse(text); } catch (e) { return { message: text }; }
  }

  /* ---------- Supabase ---------- */
  function supaFetch(method, path, body, opts) {
    opts = opts || {};
    var h = { "apikey": SUPA.key, "Accept": "application/json" };
    var tok = opts.token || null;
    if (tok) h["Authorization"] = "Bearer " + tok;
    if (body !== undefined && !(body instanceof Blob)) h["Content-Type"] = "application/json";
    if (opts.headers) Object.keys(opts.headers).forEach(function (k) { h[k] = opts.headers[k]; });
    return fetch(SUPA.url + path, {
      method: method,
      headers: h,
      body: body === undefined ? undefined : (body instanceof Blob ? body : JSON.stringify(body))
    }).then(function (r) {
      return r.text().then(function (txt) {
        var j = parse(txt);
        if (!r.ok) { var e = fail(r.status, j); e.contentRange = r.headers.get("content-range"); throw e; }
        j.__contentRange = r.headers.get("content-range");
        return j;
      });
    });
  }

  function refreshIfNeeded() {
    var s = session();
    if (!s || !s.refresh_token) return Promise.resolve(s);
    if (s.expires_at && s.expires_at - 60 > Date.now() / 1000) return Promise.resolve(s);
    return supaFetch("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: s.refresh_token })
      .then(function (d) {
        if (!d.access_token) { setSession(null); return null; }
        var ns = { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || (Date.now() / 1000 + 3600), user_id: (d.user && d.user.id) || s.user_id };
        setSession(ns); return ns;
      })
      .catch(function () { setSession(null); return null; });
  }

  function authFetch(method, path, body) {
    return refreshIfNeeded().then(function (s) {
      if (!s) { var e = new Error("لازم تسجل دخول الأول"); e.status = 401; throw e; }
      return supaFetch(method, path, body, { token: s.access_token });
    });
  }

  function profileOf(user) {
    return supaFetch("GET", "/rest/v1/profiles?select=id,name,phone,role&id=eq." + user.id, undefined, { token: session() && session().access_token })
      .then(function (rows) {
        var p = (rows && rows[0]) || null;
        if (p) return { id: p.id, name: p.name, phone: p.phone, role: p.role };
        var md = user.user_metadata || {};
        return { id: user.id, name: md.name || "مستخدم", phone: md.phone || "", role: "owner" };
      })
      .catch(function () {
        var md = user.user_metadata || {};
        return { id: user.id, name: md.name || "مستخدم", phone: md.phone || "", role: "owner" };
      });
  }

  function startSession(d) {
    if (!d || !d.access_token) {
      return Promise.reject(new Error("التسجيل محتاج تأكيد إيميل على المشروع — قوللي وأنا أظبط الإعداد"));
    }
    setSession({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || (Date.now() / 1000 + 3600), user_id: d.user && d.user.id });
    return profileOf(d.user).then(function (u) { return { token: d.access_token, user: u }; });
  }

  function supaMe() {
    return authFetch("GET", "/auth/v1/user").then(function (u) {
      if (!u || !u.id) throw new Error("الجلسة انتهت");
      return profileOf(u).then(function (p) { return { user: p }; });
    });
  }

  function qs(params) {
    return Object.keys(params).filter(function (k) { return params[k] !== undefined && params[k] !== null; })
      .map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
  }
  function bizList(params) {
    return supaFetch("GET", "/rest/v1/businesses?" + qs(params), undefined, { token: token() })
      .then(function (rows) { return { businesses: rows || [] }; });
  }
  function countOf(table, params) {
    return supaFetch("GET", "/rest/v1/" + table + "?" + qs(params) + "&select=id&limit=1", undefined,
      { token: token(), headers: { "Prefer": "count=exact" } })
      .then(function (j) {
        var cr = j.__contentRange || "";
        var n = parseInt(String(cr).split("/")[1], 10);
        return isNaN(n) ? 0 : n;
      }).catch(function () { return 0; });
  }

  var SUPABASE_IMPL = {
    mode: "supabase",
    token: token, setToken: function (t) { if (!t) setSession(null); },
    health: function () {
      return supaFetch("GET", "/rest/v1/businesses?select=id&limit=1").then(function () { return { ok: true }; });
    },
    signup: function (d) {
      var phone = normPhone(d.phone);
      return supaFetch("POST", "/auth/v1/signup", {
        email: emailFor(phone), password: d.password,
        data: { name: d.name, phone: phone }
      }).then(function (res) { return startSession(res); });
    },
    login: function (d) {
      return supaFetch("POST", "/auth/v1/token?grant_type=password", { email: emailFor(d.phone), password: d.password })
        .then(function (res) { return startSession(res); })
        .catch(function (e) {
          if (e.status === 400 || e.status === 401) throw new Error("الرقم أو كلمة السر غلط");
          throw e;
        });
    },
    logout: function () {
      var p = token() ? authFetch("POST", "/auth/v1/logout").catch(function () {}) : Promise.resolve();
      return p.then(function () { setSession(null); return { ok: true }; });
    },
    me: supaMe,
    listApproved: function () { return bizList({ select: "*", status: "eq.approved", order: "created_at.desc" }); },
    get: function (id) {
      return supaFetch("GET", "/rest/v1/businesses?" + qs({ select: "*", id: "eq." + id }), undefined, { token: token() })
        .then(function (rows) {
          if (!rows || !rows.length) throw new Error("النشاط مش موجود");
          return { business: rows[0] };
        });
    },
    create: function (d) {
      var s = session();
      var row = Object.assign({}, d, { owner_id: s && s.user_id, status: "pending", sample: false });
      return supaFetch("POST", "/rest/v1/businesses", row, { token: token(), headers: { "Prefer": "return=representation" } })
        .then(function (rows) { return { business: rows[0] }; });
    },
    update: function (id, d) {
      var row = Object.assign({}, d, { status: "pending", reject_reason: null, approved_at: null });
      return supaFetch("PATCH", "/rest/v1/businesses?id=eq." + id, row, { token: token(), headers: { "Prefer": "return=representation" } })
        .then(function (rows) { return { business: rows[0] }; });
    },
    remove: function (id) {
      return supaFetch("DELETE", "/rest/v1/businesses?id=eq." + id, undefined, { token: token() }).then(function () { return { ok: true }; });
    },
    myBusinesses: function () {
      var s = session();
      return bizList({ select: "*", owner_id: "eq." + (s && s.user_id), order: "created_at.desc" });
    },
    view: function (id) {
      return supaFetch("POST", "/rest/v1/rpc/increment_view", { bid: id }, { token: token() }).then(function () { return { ok: true }; });
    },
    report: function (d) {
      return supaFetch("GET", "/rest/v1/businesses?" + qs({ select: "name", id: "eq." + d.business_id }))
        .then(function (rows) { return (rows && rows[0] && rows[0].name) || ""; })
        .catch(function () { return ""; })
        .then(function (name) {
          return supaFetch("POST", "/rest/v1/reports",
            { business_id: d.business_id, business_name: name, reason: d.reason, note: d.note, status: "open" },
            { headers: { "Prefer": "return=minimal" } });
        })
        .then(function () { return { ok: true }; });
    },
    upload: function (dataUrl) {
      var m = /^data:(image\/[a-z0-9+.-]+);base64,(.*)$/i.exec(dataUrl || "");
      if (!m) return Promise.reject(new Error("صيغة الصورة مش مدعومة"));
      var bin = atob(m[2]);
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      var blob = new Blob([arr], { type: m[1] });
      var s = session();
      var path = (s && s.user_id ? s.user_id : "anon") + "/" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + ".jpg";
      return supaFetch("POST", "/storage/v1/object/business-images/" + path, blob,
        { token: token(), headers: { "Content-Type": m[1], "x-upsert": "false" } })
        .then(function () { return { url: SUPA.url + "/storage/v1/object/public/business-images/" + path }; })
        .catch(function (e) {
          if (e.status === 404 || /bucket/i.test(String(e.message))) throw new Error("رفع الصور محتاج تفعيل التخزين — شغّل الجزء ٧ في schema.sql");
          throw e;
        });
    },
    adminPending: function () { return bizList({ select: "*", status: "eq.pending", order: "created_at.asc" }); },
    adminAll: function () { return bizList({ select: "*", order: "created_at.desc", limit: 200 }); },
    adminReports: function () {
      return supaFetch("GET", "/rest/v1/reports?" + qs({ select: "*", order: "created_at.desc", limit: 200 }), undefined, { token: token() })
        .then(function (rows) { return { reports: rows || [] }; });
    },
    adminStats: function () {
      return Promise.all([
        countOf("profiles", {}),
        countOf("businesses", { status: "eq.approved" }),
        countOf("businesses", { status: "eq.pending" }),
        countOf("businesses", { status: "eq.rejected" }),
        countOf("businesses", { sample: "is.true" }),
        countOf("businesses", {}),
        countOf("reports", { status: "eq.open" }),
        supaFetch("GET", "/rest/v1/businesses?select=views", undefined, { token: token() }).catch(function () { return []; })
      ]).then(function (r) {
        var views = (r[7] || []).reduce(function (s, b) { return s + (b.views || 0); }, 0);
        return { stats: { users: r[0], approved: r[1], pending: r[2], rejected: r[3], sample: r[4], businesses: r[5], reports_open: r[6], views: views } };
      });
    },
    adminSetStatus: function (id, status, reason) {
      var row = { status: status, reject_reason: reason || null };
      if (status === "approved") row.approved_at = new Date().toISOString();
      return supaFetch("PATCH", "/rest/v1/businesses?id=eq." + id, row, { token: token() }).then(function () { return { ok: true }; });
    },
    adminResolve: function (id) {
      return supaFetch("PATCH", "/rest/v1/reports?id=eq." + id, { status: "resolved", resolved_at: new Date().toISOString() }, { token: token() })
        .then(function () { return { ok: true }; });
    }
  };

  /* ---------- السيرفر المحلي ---------- */
  function localReq(method, path, body) {
    var h = { "Content-Type": "application/json" };
    var t = token();
    if (t) h["Authorization"] = "Bearer " + t;
    return fetch(LOCAL_BASE + path, {
      method: method, headers: h,
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function (r) {
      return r.text().then(function (txt) {
        var j = parse(txt);
        if (!r.ok) { var e = new Error(j.error || ("خطأ " + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  var LOCAL_IMPL = {
    mode: "local",
    token: token,
    setToken: function (t) { setSession(t ? { access_token: t } : null); },
    health: function () { return localReq("GET", "/health"); },
    signup: function (d) {
      return localReq("POST", "/signup", d).then(function (r) { setSession({ access_token: r.token }); return r; });
    },
    login: function (d) {
      return localReq("POST", "/login", d).then(function (r) { setSession({ access_token: r.token }); return r; });
    },
    logout: function () { return localReq("POST", "/logout", {}).then(function (x) { setSession(null); return x; }).catch(function () { setSession(null); }); },
    me: function () { return localReq("GET", "/me"); },
    listApproved: function () { return localReq("GET", "/businesses"); },
    get: function (id) { return localReq("GET", "/businesses/" + id); },
    create: function (d) { return localReq("POST", "/businesses", d); },
    update: function (id, d) { return localReq("PUT", "/businesses/" + id, d); },
    remove: function (id) { return localReq("DELETE", "/businesses/" + id); },
    myBusinesses: function () { return localReq("GET", "/my/businesses"); },
    view: function (id) { return localReq("POST", "/businesses/" + id + "/view", {}); },
    report: function (d) { return localReq("POST", "/reports", d); },
    upload: function (dataUrl) { return localReq("POST", "/uploads", { dataUrl: dataUrl }); },
    adminPending: function () { return localReq("GET", "/admin/pending"); },
    adminAll: function () { return localReq("GET", "/admin/businesses"); },
    adminReports: function () { return localReq("GET", "/admin/reports"); },
    adminStats: function () { return localReq("GET", "/admin/stats"); },
    adminSetStatus: function (id, status, reason) { return localReq("POST", "/admin/businesses/" + id + "/status", { status: status, reason: reason }); },
    adminResolve: function (id) { return localReq("POST", "/admin/reports/" + id + "/resolve", {}); }
  };

  var IMPL = SUPA && SUPA.key ? SUPABASE_IMPL : LOCAL_IMPL;
  return IMPL;
})();
