(function () {
  "use strict";
  var SB = {
    url: "https://thsgkxetpbqlokmgwncs.supabase.co/rest/v1/",
    key: "sb_publishable_vzsGb_E8B7_uOvKOAMlZ6A_pYotcEr1"
  };
  var app = document.getElementById("app");
  var sub = document.getElementById("sub");
  var S = { code: "", pid: "", name: "", answered: {}, room: null, timer: 0, lastIdx: -2, pick: -1 };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function uid() {
    return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function store(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  function load(k) {
    try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; }
  }
  function sb(path, opt) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      var m = (opt && opt.method) || "GET";
    if (m === "GET") path += (path.indexOf("?") >= 0 ? "&" : "?") + "_=" + Date.now();
    x.open(m, SB.url + path, true);
      x.setRequestHeader("apikey", SB.key);
      x.setRequestHeader("Authorization", "Bearer " + SB.key);
      x.setRequestHeader("Content-Type", "application/json");
      x.setRequestHeader("Prefer", "return=representation");
      x.onload = function () {
        if (x.status >= 200 && x.status < 300) {
          var d = null;
          try { d = JSON.parse(x.responseText); } catch (e) {}
          res(d);
        } else { rej(new Error("sb" + x.status)); }
      };
      x.onerror = function () { rej(new Error("net")); };
      x.send(opt && opt.body ? JSON.stringify(opt.body) : null);
    });
  }

  /* ---------- شاشة الدخول ---------- */
  function screenJoin(msg) {
    stop();
    sub.textContent = "تحدي مباشر";
    app.innerHTML =
      '<div class="card">' +
        '<label>الكود اللي خدته من المعلمة</label>' +
        '<input id="code" class="code" inputmode="numeric" maxlength="4" placeholder="0000" value="' + esc(S.code) + '">' +
        '<label>اسمك</label>' +
        '<input id="name" placeholder="اكتب اسمك" value="' + esc(S.name) + '">' +
        '<button class="btn" id="go">دخول التحدي</button>' +
        (msg ? '<div class="err">' + esc(msg) + "</div>" : "") +
      "</div>" +
      '<div class="note">محتاج نت عشان تدخل. مفيش حساب ولا تسجيل.</div>';
    document.getElementById("go").onclick = join;
    document.getElementById("code").addEventListener("input", function (e) {
      e.target.value = e.target.value.replace(/[^0-9]/g, "").slice(0, 4);
    });
  }

  function join() {
    var code = (document.getElementById("code").value || "").trim();
    var name = (document.getElementById("name").value || "").trim();
    if (code.length !== 4) { screenJoin("الكود ٤ أرقام"); return; }
    if (!name) { screenJoin("اكتب اسمك الأول"); return; }
    S.code = code; S.name = name;
    sub.textContent = "بندخل…";
    sb("hz_rooms?code=eq." + code + "&select=code,title,idx,state,secs").then(function (r) {
      if (!r || !r.length) { screenJoin("مفيش تحدي بالكود ده. راجع الأرقام مع المعلمة."); return; }
      if (r[0].state === "end") { screenJoin("التحدي ده خلص خلاص."); return; }
      if (!S.pid) S.pid = uid();
      return sb("hz_players?on_conflict=id", { method: "POST", body: [{ id: S.pid, code: code, name: name }] })
        .then(function () { store("hissa.play", { code: code, pid: S.pid, name: name }); tick(); start(); })
        ["catch"](function () { screenJoin("مش عارفين ندخّلك. جرّب تاني."); });
    })["catch"](function () { screenJoin("النت مش واصل. جرّب تاني."); });
  }

  /* ---------- المتابعة ---------- */
  function start() {
    stop();
    S.timer = setInterval(tick, 2000);
  }
  function stop() { if (S.timer) { clearInterval(S.timer); S.timer = 0; } }

  function tick() {
    if (!S.code) return;
    sb("hz_rooms?code=eq." + S.code + "&select=code,title,idx,state,secs,q_at,qs").then(function (r) {
      if (!r || !r.length) { stop(); screenJoin("التحدي اتقفل."); return; }
      var room = r[0];
      var changed = (S.lastIdx !== room.idx) || (S.room && S.room.state !== room.state);
      S.room = room;
      if (room.state === "end") { stop(); screenEnd(); return; }
      if (room.idx < 0) { paintWait(); return; }
      if (changed) S.pick = -1;
      S.lastIdx = room.idx;
      paintQuestion();
    })["catch"](function () {});
  }

  function paintWait() {
    sub.textContent = "في الانتظار";
    app.innerHTML =
      '<div class="card" style="text-align:center">' +
        '<div class="big">' + esc(S.code) + "</div>" +
        '<div style="font-size:17px">أهلاً ' + esc(S.name) + "</div>" +
        '<div class="note" style="margin-top:10px">استنى المعلمة تبدأ أول سؤال…</div>' +
      "</div>";
  }

  function paintQuestion() {
    var room = S.room, q = room.qs[room.idx];
    if (!q) { paintWait(); return; }
    var done = S.answered[room.idx];
    var left = "";
    if (room.q_at && room.secs) {
      var el = Math.floor((Date.now() - Date.parse(room.q_at)) / 1000);
      var rem = Math.max(0, room.secs - el);
      left = rem + " ث";
    }
    sub.textContent = "سؤال " + (room.idx + 1) + " من " + room.qs.length;
    var h = '<div class="card">' +
      '<div class="meta"><span>سؤال ' + (room.idx + 1) + " من " + room.qs.length + "</span><span>" + esc(left) + "</span></div>" +
      '<div class="q">' + esc(q.q) + "</div>";
    if (done) {
      h += '<div class="note" style="margin-top:6px">جاوبت. استنى المعلمة تعدّي للسؤال اللي بعده.</div>';
    } else {
      for (var i = 0; i < q.o.length; i++) {
        h += '<button class="opt" data-i="' + i + '">' + esc(q.o[i]) + "</button>";
      }
    }
    h += "</div>";
    app.innerHTML = h;
    if (!done) {
      var btns = app.querySelectorAll(".opt");
      for (var k = 0; k < btns.length; k++) btns[k].onclick = answer;
    }
  }

  function answer(e) {
    var i = +e.currentTarget.getAttribute("data-i");
    var room = S.room, q = room.qs[room.idx];
    if (S.answered[room.idx]) return;
    S.answered[room.idx] = 1;
    var ms = room.q_at ? Math.max(0, Date.now() - Date.parse(room.q_at)) : 0;
    var btns = app.querySelectorAll(".opt");
    for (var k = 0; k < btns.length; k++) btns[k].classList.remove("sel");
    e.currentTarget.classList.add("sel");
    sb("hz_answers", {
      method: "POST",
      body: [{ id: uid(), code: S.code, qidx: room.idx, pid: S.pid, choice: i, ok: i === q.c, ms: ms }]
    }).then(function () {
      paintQuestion();
    })["catch"](function () {
      delete S.answered[room.idx];
      paintQuestion();
    });
  }

  function screenEnd() {
    sub.textContent = "النتيجة";
    app.innerHTML = '<div class="card"><div class="note">بنحسب النتيجة…</div></div>';
    Promise.all([
      sb("hz_players?code=eq." + S.code + "&select=id,name&order=joined_at.asc"),
      sb("hz_answers?code=eq." + S.code + "&select=pid,ok,ms")
    ]).then(function (a) {
      var m = {}, i;
      var pl = a[0] || [], an = a[1] || [];
      for (i = 0; i < pl.length; i++) m[pl[i].id] = { name: pl[i].name, ok: 0, ms: 0 };
      for (i = 0; i < an.length; i++) {
        if (!m[an[i].pid]) continue;
        if (an[i].ok) m[an[i].pid].ok++;
        m[an[i].pid].ms += an[i].ms || 0;
      }
      var list = [], k;
      for (k in m) if (m.hasOwnProperty(k)) list.push({ id: k, name: m[k].name, ok: m[k].ok, ms: m[k].ms });
      list.sort(function (x, y) { return y.ok - x.ok || x.ms - y.ms; });
      var h = '<div class="card"><div class="big">🏁</div><div class="note">خلص التحدي</div><ul class="rank">';
      for (i = 0; i < list.length; i++) {
        h += '<li class="' + (list[i].id === S.pid ? "me" : "") + '"><span>' + (i + 1) + ". " + esc(list[i].name) + "</span><b>" + list[i].ok + "</b></li>";
      }
      h += "</ul></div>";
      h += '<div class="note">لو عايز تدخل تحدي تاني، امسح الكود من المعلمة.</div>';
      app.innerHTML = h;
      store("hissa.play", null);
      S.code = ""; S.pid = ""; S.answered = {};
    })["catch"](function () {
      app.innerHTML = '<div class="card"><div class="note">التحدي خلص.</div></div>';
    });
  }

  /* ---------- البداية ---------- */
  var saved = load("hissa.play");
  if (saved && saved.code && saved.pid) {
    S.code = saved.code; S.pid = saved.pid; S.name = saved.name || "";
    sb("hz_rooms?code=eq." + S.code + "&select=code,state").then(function (r) {
      if (r && r.length && r[0].state !== "end") { start(); tick(); }
      else { store("hissa.play", null); screenJoin(); }
    })["catch"](function () { screenJoin(); });
  } else {
    screenJoin();
  }
})();
