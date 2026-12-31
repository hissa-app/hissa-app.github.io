/* ============================================================
   حِصَّة — تطبيق المدرس
   طلاب، مجموعات، حضور، فلوس كل طالب، ومواعيد.
   كل حاجة على الجهاز. مفيش حساب، مفيش سيرفر، مفيش نت.
   ============================================================ */
(function () {
  "use strict";

  var KEY = "hissa.v1";
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  var app = document.getElementById("app");

  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function money(n) { n = Math.round(n || 0); return ar(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")) + " ج.م"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function uid() { return "i" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100).toString(36); }
  function today() { var d = new Date(); return iso(d); }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function monthKey(s) { return String(s || "").slice(0, 7); }
  function nowMonth() { return monthKey(today()); }
  function dayName(dstr) { var d = new Date(dstr + "T12:00:00"); return DAYS[d.getDay()]; }
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  function pretty(dstr) { var p = String(dstr).split("-"); return dayName(dstr) + " " + ar(+p[2]) + " " + MONTHS[+p[1] - 1]; }

  /* ---------------- التخزين ---------------- */
  var DB;
  try { DB = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { DB = null; }
  if (!DB || !DB.students) DB = { students: [], groups: [], sessions: [], att: {}, pays: [], sound: true, seeded: false };
  if (!DB.cert) DB.cert = { teacher: "", design: 1 };
  if (!DB.quiz) DB.quiz = [];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} }

  function student(id) { for (var i = 0; i < DB.students.length; i++) if (DB.students[i].id === id) return DB.students[i]; return null; }
  function group(id) { for (var i = 0; i < DB.groups.length; i++) if (DB.groups[i].id === id) return DB.groups[i]; return null; }
  function studentsOf(gid) { return DB.students.filter(function (s) { return s.group === gid; }); }
  function paysOf(sid) {
    return DB.pays.filter(function (p) { return p.student === sid; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  }
  function paidInMonth(sid, mk) {
    return paysOf(sid).filter(function (p) { return monthKey(p.date) === mk; })
      .reduce(function (n, p) { return n + (+p.amount || 0); }, 0);
  }
  function feeOf(s) { return +s.fee || (group(s.group) ? +group(s.group).fee : 0) || 0; }
  function sessionFor(gid, date) {
    for (var i = 0; i < DB.sessions.length; i++) if (DB.sessions[i].group === gid && DB.sessions[i].date === date) return DB.sessions[i];
    return null;
  }
  function attOf(sid, gid, date) {
    var ss = sessionFor(gid, date);
    if (!ss) return null;
    return (DB.att[ss.id] || {})[sid] || null;
  }
  function attCount(sid) {
    var p = 0, a = 0;
    for (var i = 0; i < DB.sessions.length; i++) {
      var v = (DB.att[DB.sessions[i].id] || {})[sid];
      if (v === "p" || v === "l") p++;
      if (v === "a") a++;
    }
    return { p: p, a: a };
  }

  /* ---------------- الشاشات ---------------- */
  function top(title, back) {
    return '<header class="topbar">' +
      (back ? '<a class="iconbtn" href="' + back + '" aria-label="رجوع">›</a>' : '<span class="iconbtn ghost"></span>') +
      '<b class="brand">' + esc(title) + "</b>" +
      '<a class="iconbtn" href="#/about" aria-label="عن التطبيق">؟</a>' +
      "</header>";
  }

  function viewHome() {
    var mk = nowMonth();
    var due = 0, paid = 0;
    DB.students.forEach(function (s) { due += feeOf(s); paid += Math.min(feeOf(s), paidInMonth(s.id, mk)); });
    var todaySessions = sessionsOn(today());
    var h = top("حِصَّة");
    h += '<p class="hello">أهلاً. النهارده ' + pretty(today()) + "</p>";
    h += '<div class="kpis">' +
      kpi("👦", "طلاب", DB.students.length, "#/students") +
      kpi("👥", "مجموعات", DB.groups.length, "#/groups") +
      kpi("🗓️", "حصص النهارده", todaySessions.length, "#/attend") +
      "</div>";
    h += '<div class="money">' +
      '<div class="mrow"><span>المستحق الشهر ده</span><b>' + money(due) + "</b></div>" +
      '<div class="mrow"><span>اتقبض</span><b class="ok">' + money(paid) + "</b></div>" +
      '<div class="mrow"><span>الباقي</span><b class="warn">' + money(Math.max(0, due - paid)) + "</b></div>" +
      "</div>";
    h += '<h2 class="sec">النهارده</h2>';
    if (!todaySessions.length) h += '<p class="empty">مفيش حصص متسجلة النهارده. ضيف مجموعتك الأول وبعدين سجّل الحضور.</p>';
    else h += todaySessions.map(function (g) {
      return '<a class="card row" href="#/attend/' + g.id + '"><span class="ico">👥</span><span class="grow"><b>' + esc(g.name) + '</b><small>' + esc(g.time || "") + " · " + ar(studentsOf(g.id).length) + " طالب</small></span><span class=\"go\">›</span></a>";
    }).join("");
    h += '<a class="card row" href="#/lesson"><span class="ico">🎲</span><span class="grow"><b>الدرس لألعاب</b><small>الزق الدرس ويطلع منه أسئلة ولعبة للطالب</small></span><span class="go">›</span></a>';
    h += '<a class="card row" href="#/quiz"><span class="ico">⚡</span><span class="grow"><b>تحدي مباشر</b><small>الطلبة يدخلوا بكود من موبايلاتهم والترتيب بيتحرك</small></span><span class="go">›</span></a>';
    h += '<a class="card row" href="#/cert"><span class="ico">🏅</span><span class="grow"><b>شهادة تقدير</b><small>اعمل شهادة لطالب واحفظها صورة أو اطبعها</small></span><span class="go">›</span></a>';
    h += '<div class="quick">' +
      '<a class="btn" href="#/student-new">➕ طالب جديد</a>' +
      '<a class="btn ghost" href="#/group-new">➕ مجموعة</a>' +
      '<a class="btn ghost" href="#/calendar">🗓️ المواعيد</a>' +
      "</div>";
    h += '<div class="note">كل البيانات محفوظة على الجهاز ده بس. مفيش حساب ومفيش سيرفر، فلو مسحت بيانات المتصفح أو غيّرت الموبايل هتحتاج تنقلها بالإيد.</div>';
    return h;
  }

  function kpi(ico, label, n, href) {
    return '<a class="kpi" href="' + href + '"><span>' + ico + '</span><b>' + ar(n) + "</b><small>" + label + "</small></a>";
  }

  function sessionsOn(date) {
    var d = new Date(date + "T12:00:00").getDay();
    return DB.groups.filter(function (g) { return (g.days || []).indexOf(d) >= 0; });
  }

  function viewStudents() {
    var h = top("الطلاب", "#/");
    h += '<div class="toolbar"><input id="q" placeholder="دوّر باسم الطالب" oninput="window.__q(this.value)"><a class="btn" href="#/student-new">➕ طالب</a></div>';
    h += '<div id="slist">' + studentsList("") + "</div>";
    return h;
  }
  function studentsList(q) {
    var list = DB.students.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    if (q) list = list.filter(function (s) { return s.name.indexOf(q) >= 0 || String(s.phone || "").indexOf(q) >= 0; });
    if (!list.length) return '<p class="empty">مفيش طلاب لسه. اضغط «طالب» وابدأ.</p>';
    return list.map(function (s) {
      var g = group(s.group);
      var bal = Math.max(0, feeOf(s) - paidInMonth(s.id, nowMonth()));
      return '<a class="card row" href="#/student/' + s.id + '"><span class="ico">' + (bal ? "🔴" : "🟢") + '</span>' +
        '<span class="grow"><b>' + esc(s.name) + "</b><small>" + esc(g ? g.name : "من غير مجموعة") + " · " + (bal ? "عليه " + money(bal) : "مظبوط") + "</small></span><span class=\"go\">›</span></a>";
    }).join("");
  }
  window.__q = function (v) { var el = document.getElementById("slist"); if (el) el.innerHTML = studentsList(v); };

  function viewStudentNew() {
    var h = top("طالب جديد", "#/students");
    h += '<form class="form" id="f">' +
      field("الاسم", '<input name="name" required placeholder="اسم الطالب">') +
      field("التليفون", '<input name="phone" inputmode="tel" placeholder="01xxxxxxxxx">') +
      field("المجموعة", '<select name="group">' + DB.groups.map(function (g) { return '<option value="' + g.id + '">' + esc(g.name) + "</option>"; }).join("") + "</select>") +
      field("الاشتراك الشهري (ج.م)", '<input name="fee" inputmode="numeric" placeholder="مثلاً 300">') +
      field("ملاحظات", '<input name="note" placeholder="اختياري">') +
      '<button class="btn big" type="button" data-act="add-student">حفظ الطالب</button>' +
      "</form>";
    if (!DB.groups.length) h += '<p class="warnbox">مفيش مجموعات لسه. الأفضل تعمل مجموعة الأول من «مجموعات».</p>';
    return h;
  }

  function viewStudent(id) {
    var s = student(id);
    if (!s) return viewMissing();
    var g = group(s.group);
    var ac = attCount(id), mk = nowMonth();
    var paidM = paidInMonth(id, mk), fee = feeOf(s), bal = Math.max(0, fee - paidM);
    var h = top(s.name, "#/students");
    h += '<div class="profile"><div class="avatar">' + esc(String(s.name).trim().charAt(0)) + "</div><div><b>" + esc(s.name) + "</b><small>" + esc(g ? g.name : "من غير مجموعة") + (s.phone ? " · " + esc(s.phone) : "") + "</small></div></div>";
    h += '<div class="kpis three">' +
      kpi("✅", "حضر", ac.p, "#/student/" + id) +
      kpi("❌", "غاب", ac.a, "#/student/" + id) +
      kpi("💰", "الباقي عليه", bal, "#/student/" + id) +
      "</div>";
    h += '<div class="money"><div class="mrow"><span>الاشتراك الشهري</span><b>' + money(fee) + "</b></div>" +
      '<div class="mrow"><span>دفع الشهر ده</span><b class="ok">' + money(paidM) + "</b></div>" +
      '<div class="mrow"><span>الباقي</span><b class="' + (bal ? "warn" : "ok") + '">' + money(bal) + "</b></div></div>";
    h += '<form class="inline" id="payf"><input name="amount" inputmode="numeric" placeholder="المبلغ" required><input name="note" placeholder="ملاحظة (اختياري)"><button class="btn" type="button" data-act="add-pay" data-id="' + id + '">سجّل دفعة</button></form>';
    var ps = paysOf(id);
    h += '<h2 class="sec">الدفعات</h2>';
    h += ps.length ? ps.map(function (p) {
      return '<div class="card row"><span class="ico">💵</span><span class="grow"><b>' + money(p.amount) + "</b><small>" + pretty(p.date) + (p.note ? " · " + esc(p.note) : "") + "</small></span></div>";
    }).join("") : '<p class="empty">مفيش دفعات متسجلة.</p>';
    h += '<div class="danger"><button class="btn ghost" type="button" data-act="del-student" data-id="' + id + '">امسح الطالب</button></div>';
    return h;
  }

  function viewGroups() {
    var h = top("المجموعات", "#/");
    h += '<div class="toolbar"><span class="muted">' + ar(DB.groups.length) + ' مجموعة</span><a class="btn" href="#/group-new">➕ مجموعة</a></div>';
    h += DB.groups.length ? DB.groups.map(function (g) {
      var days = (g.days || []).map(function (d) { return DAYS[d]; }).join(" · ");
      return '<div class="card"><div class="row"><span class="ico">👥</span><span class="grow"><b>' + esc(g.name) + '</b><small>' + esc(days) + (g.time ? " · " + esc(g.time) : "") + " · " + ar(studentsOf(g.id).length) + ' طالب</small></span><a class="btn sm" href="#/attend/' + g.id + '">حضور</a></div></div>';
    }).join("") : '<p class="empty">مفيش مجموعات. اضغط «مجموعة».</p>';
    return h;
  }

  function viewGroupNew() {
    var h = top("مجموعة جديدة", "#/groups");
    h += '<form class="form" id="f">' +
      field("اسم المجموعة", '<input name="name" required placeholder="مثلاً: تالتة إعدادي — رياضة">') +
      field("أيام الحصة", '<div class="days">' + DAYS.map(function (d, i) { return '<label class="day"><input type="checkbox" name="d" value="' + i + '"> ' + d + "</label>"; }).join("") + "</div>") +
      field("ميعاد الحصة", '<input name="time" placeholder="مثلاً ٥ العصر">') +
      field("الاشتراك الشهري (ج.م)", '<input name="fee" inputmode="numeric" placeholder="مثلاً 300">') +
      '<button class="btn big" type="button" data-act="add-group">حفظ المجموعة</button>' +
      "</form>";
    return h;
  }

  function viewAttend(gid) {
    var g = gid ? group(gid) : null;
    var date = today();
    if (!g) {
      var h0 = top("الحضور", "#/");
      h0 += DB.groups.length ? DB.groups.map(function (x) {
        return '<a class="card row" href="#/attend/' + x.id + '"><span class="ico">👥</span><span class="grow"><b>' + esc(x.name) + "</b><small>" + ar(studentsOf(x.id).length) + ' طالب</small></span><span class="go">›</span></a>';
      }).join("") : '<p class="empty">اعمل مجموعة الأول.</p>';
      return h0;
    }
    var list = studentsOf(g.id);
    var h = top("حضور · " + g.name, "#/attend");
    h += '<div class="toolbar"><span class="muted">' + pretty(date) + '</span><a class="btn ghost sm" href="#/groups">المجموعات</a></div>';
    if (!list.length) return h + '<p class="empty">مفيش طلاب في المجموعة دي.</p>';
    h += '<div class="attend">';
    list.forEach(function (s) {
      var v = attOf(s.id, g.id, date) || "";
      h += '<div class="arow" data-sid="' + s.id + '"><b>' + esc(s.name) + "</b><span class=\"seg\">" +
        seg(s.id, "p", "حاضر", v) + seg(s.id, "a", "غايب", v) + seg(s.id, "l", "متأخر", v) +
        "</span></div>";
    });
    h += "</div>";
    h += '<button class="btn big" type="button" data-act="save-att" data-g="' + g.id + '" data-d="' + date + '">حفظ حضور النهارده</button>';
    return h;
  }
  function seg(sid, val, label, cur) {
    return '<button class="segbtn' + (cur === val ? " on " + val : "") + '" type="button" data-att="' + sid + '" data-val="' + val + '">' + label + "</button>";
  }

  function viewCalendar() {
    var h = top("المواعيد", "#/");
    h += '<p class="hello">جدول الأسبوع، وكل حصة بمواعيدها.</p>';
    h += '<div class="week">';
    for (var d = 0; d < 7; d++) {
      var gs = DB.groups.filter(function (g) { return (g.days || []).indexOf(d) >= 0; });
      h += '<div class="wday"><b>' + DAYS[d] + "</b>";
      h += gs.length ? gs.map(function (g) { return '<span class="pill">' + esc(g.name) + (g.time ? " · " + esc(g.time) : "") + "</span>"; }).join("") : '<span class="muted">—</span>';
      h += "</div>";
    }
    h += "</div>";
    return h;
  }


  /* ---------------- شهادة تقدير ---------------- */
  var CERT = { name: "", what: "", date: "", teacher: "", design: 1 };
  function certInit() {
    CERT.name = "";
    CERT.what = "أتمّ حفظ سورة الملك";
    CERT.date = today();
    CERT.teacher = (DB.cert && DB.cert.teacher) || "";
    CERT.design = (DB.cert && DB.cert.design) || 1;
  }
  function certName(t) { return esc(t || "اسم الطالب"); }
  function certWhat(t) { return esc(t || "أتمّ الدرس بنجاح"); }
  function certDate(t) {
    if (!t) return pretty(today());
    var p = String(t).split("-");
    if (p.length < 3) return esc(t);
    return dayName(t) + " " + ar(+p[2]) + " " + MONTHS[+p[1] - 1] + " " + ar(+p[0]);
  }
  function viewCert() {
    if (!CERT.date) certInit();
    var h = top("شهادة تقدير", "#/");
    h += '<div class="certform">' +
      field("اسم الطالب", '<input id="cname" list="cnames" value="' + esc(CERT.name) + '" placeholder="اكتب اسم الطالب">') +
      '<datalist id="cnames">' + DB.students.map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join("") + "</datalist>" +
      field("اللي عمله", '<input id="cwhat" value="' + esc(CERT.what) + '" placeholder="مثال: أتمّ حفظ سورة الملك">') +
      field("التاريخ", '<input id="cdate" type="date" value="' + esc(CERT.date) + '">') +
      field("اسمك (اختياري)", '<input id="cteacher" value="' + esc(CERT.teacher) + '" placeholder="مثال: أ. منى">') +
      '<div class="fld"><span>الشكل</span><div class="seg">' +
        [1, 2, 3].map(function (n) {
          return '<button type="button" class="segbtn p' + (CERT.design === n ? " on" : "") + '" data-act="cert-design" data-n="' + n + '">' + ["كلاسيك", "أزرق", "وردي"][n - 1] + "</button>";
        }).join("") +
      "</div></div></div>";
    h += certCardHtml();
    h += '<div class="quick">' +
      '<button class="btn" type="button" data-act="cert-png">⬇️ نزّل صورة</button>' +
      '<button class="btn ghost" type="button" data-act="cert-print">🖨️ اطبع</button>' +
      "</div>";
    h += '<div class="note">الشهادة بتتحفظ كصورة على تليفونك، أو تتطبع على ورق. مفيش حاجة بتطلع على نت.</div>';
    return h;
  }
  function certCardHtml() {
    return '<div class="certwrap"><div class="cert d' + CERT.design + '" id="certCard">' +
      '<div class="cert-in">' +
        '<div class="cert-brand">حِصَّة</div>' +
        '<div class="cert-title">شهادة تقدير</div>' +
        '<div class="cert-line"></div>' +
        '<div class="cert-to">تُمنح هذه الشهادة إلى</div>' +
        '<div class="cert-name" id="certName">' + certName(CERT.name) + "</div>" +
        '<div class="cert-what" id="certWhat">' + certWhat(CERT.what) + "</div>" +
        '<div class="cert-foot"><div class="cert-date" id="certDate">' + certDate(CERT.date) + '</div>' +
        '<div class="cert-seal">★</div>' +
        '<div class="cert-sign"><span id="certTeacher">' + esc(CERT.teacher || "المدرس") + '</span><i>التوقيع</i></div></div>' +
      "</div></div></div>";
  }
  function certSync() {
    var n = document.getElementById("certName"), w = document.getElementById("certWhat"),
        d = document.getElementById("certDate"), t = document.getElementById("certTeacher");
    if (n) n.innerHTML = certName(CERT.name);
    if (w) w.innerHTML = certWhat(CERT.what);
    if (d) d.innerHTML = certDate(CERT.date);
    if (t) t.innerHTML = esc(CERT.teacher || "المدرس");
  }

  /* رسم الشهادة على كانفس عشان تتحفظ صورة */
  function certDraw() {
    var W = 1600, H = 1130, c = document.createElement("canvas");
    c.width = W; c.height = H;
    var x = c.getContext("2d");
    var pal = CERT.design === 2 ? { bg: "#F4F8FF", ink: "#12345B", accent: "#1D4ED8", gold: "#C7A24A" }
            : CERT.design === 3 ? { bg: "#FFF6F8", ink: "#5B1230", accent: "#BE185D", gold: "#C7A24A" }
            : { bg: "#FFFBF2", ink: "#0D5A46", accent: "#0D5A46", gold: "#C7A24A" };
    x.fillStyle = pal.bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = pal.accent; x.lineWidth = 14; x.strokeRect(28, 28, W - 56, H - 56);
    x.strokeStyle = pal.gold; x.lineWidth = 3; x.strokeRect(56, 56, W - 112, H - 112);
    x.textAlign = "center";
    x.fillStyle = pal.accent; x.font = "700 40px Tahoma, Arial";
    x.fillText("حِصَّة", W / 2, 150);
    x.fillStyle = pal.ink; x.font = "700 92px Tahoma, Arial";
    x.fillText("شهادة تقدير", W / 2, 280);
    x.strokeStyle = pal.gold; x.lineWidth = 4;
    x.beginPath(); x.moveTo(W / 2 - 190, 320); x.lineTo(W / 2 + 190, 320); x.stroke();
    x.fillStyle = pal.ink; x.font = "400 42px Tahoma, Arial";
    x.fillText("تُمنح هذه الشهادة إلى", W / 2, 420);
    x.fillStyle = pal.accent; x.font = "700 96px Tahoma, Arial";
    x.fillText(CERT.name || "اسم الطالب", W / 2, 545);
    x.fillStyle = pal.ink; x.font = "400 46px Tahoma, Arial";
    var words = String(CERT.what || "أتمّ الدرس بنجاح").split(" "), line = "", lines = [], i;
    for (i = 0; i < words.length; i++) {
      var test = line ? line + " " + words[i] : words[i];
      if (x.measureText(test).width > W - 360 && line) { lines.push(line); line = words[i]; }
      else line = test;
    }
    if (line) lines.push(line);
    for (i = 0; i < lines.length && i < 3; i++) x.fillText(lines[i], W / 2, 640 + i * 66);
    x.fillStyle = pal.gold; x.font = "700 90px Tahoma, Arial";
    x.fillText("★", W / 2, 880);
    x.fillStyle = pal.ink; x.font = "400 36px Tahoma, Arial";
    x.textAlign = "right"; x.fillText(certDate(CERT.date), W - 140, 990);
    x.textAlign = "left"; x.fillText(CERT.teacher || "المدرس", 140, 970);
    x.strokeStyle = pal.ink; x.lineWidth = 2;
    x.beginPath(); x.moveTo(140, 985); x.lineTo(440, 985); x.stroke();
    x.font = "400 28px Tahoma, Arial"; x.fillStyle = "#6B7280";
    x.fillText("التوقيع", 140, 1025);
    return c;
  }
  window.__certDraw = function () { return certDraw(); };
  function certSave() {
    var name = "شهادة-" + (CERT.name || "طالب") + ".png";
    try {
      certDraw().toBlob(function (b) {
        if (!b) { certDownload(); return; }
        var f = null;
        try { f = new File([b], name, { type: "image/png" }); } catch (e) {}
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], title: "شهادة تقدير" })["catch"](function (err) {
            if (err && err.name === "AbortError") return;
            certDownload();
          });
          return;
        }
        certDownload();
      }, "image/png");
    } catch (e) { certDownload(); }
  }
  function certDownload() {
    var c = certDraw();
    try {
      var a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = "شهادة-" + (CERT.name || "طالب") + ".png";
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); }, 600);
    } catch (e) {
      alert("مقدرناش نحفظ الصورة. جرّب زرار الطباعة واختار «حفظ كـ PDF».");
    }
  }


  /* ---------------- تحدي مباشر ---------------- */
  var SB = { url: "https://thsgkxetpbqlokmgwncs.supabase.co/rest/v1/", key: "sb_publishable_vzsGb_E8B7_uOvKOAMlZ6A_pYotcEr1" };
  var QZ = { code: "", title: "", qs: [], idx: -1, state: "", q_at: 0, secs: 30, players: [], answers: [], timer: 0, busy: false, msg: "", bulk: false, c: 0 };

  function sb(path, opt) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      var m = (opt && opt.method) || "GET";
    x.open(m, SB.url + path, true);
    if (m === "GET") x.setRequestHeader("Cache-Control", "no-cache");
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
  function qzStop() { if (QZ.timer) { clearInterval(QZ.timer); QZ.timer = 0; } }
  function qzNew() {
    qzStop();
    QZ.code = ""; QZ.qs = []; QZ.idx = -1; QZ.state = ""; QZ.players = []; QZ.answers = [];
    QZ.msg = ""; QZ.busy = false; QZ.bulk = false; QZ.title = ""; QZ.c = 0;
    DB.live = null; save();
  }
  function qzCode() { return String(Math.floor(1000 + Math.random() * 9000)); }

  function viewQuiz() {
    if (!QZ.code && DB.live && DB.live.code) { QZ.code = DB.live.code; QZ.title = DB.live.title || ""; }
    var h = top("تحدي مباشر", "#/");
    if (!QZ.code) return h + qzSetupHtml();
    if (QZ.state === "end") return h + qzReportHtml();
    h += '<div id="qzLive">' + qzLiveHtml() + "</div>";
    qzStart();
    return h;
  }

  function qzSetupHtml() {
    var h = "";
    h += '<div class="card">' +
      '<div class="fld"><span>اسم التحدي</span><input id="qzTitle" placeholder="مثال: مراجعة الدرس التالت" value="' + esc(QZ.title) + '"></div>' +
      '<div class="fld"><span>السؤال</span><input id="qzQ" placeholder="اكتب السؤال"></div>' +
      '<div class="fld"><span>الاختيارات</span>' +
        [0, 1, 2, 3].map(function (i) { return '<input id="qzO' + i + '" class="qzopt" placeholder="اختيار ' + ar(i + 1) + '">'; }).join("") +
      "</div>" +
      '<div class="fld"><span>الصح فين؟</span><div class="seg">' +
        [0, 1, 2, 3].map(function (i) { return '<button type="button" class="segbtn p' + (QZ.c === i ? " on" : "") + '" data-act="qz-c" data-n="' + i + '">' + ar(i + 1) + "</button>"; }).join("") +
      "</div></div>" +
      '<button class="btn" type="button" data-act="qz-add">➕ ضيف السؤال</button>' +
      "</div>";
    if (QZ.qs.length) {
      h += '<div class="card"><div class="fld"><span>الأسئلة (' + ar(QZ.qs.length) + ")</span></div>" +
        QZ.qs.map(function (q, i) {
          return '<div class="qzrow"><span class="grow"><b>' + ar(i + 1) + ". " + esc(q.q) + "</b><small>" + esc(q.o.join(" · ")) + "</small></span>" +
            '<button class="x" type="button" data-act="qz-del" data-n="' + i + '">✕</button></div>';
        }).join("") + "</div>";
    }
    h += '<div class="card"><div class="fld"><span>أو لزق أسئلة كلها مرة واحدة</span>' +
      '<textarea id="qzBulk" rows="4" placeholder="السؤال | اختيار | اختيار | *الاختيار الصح&#10;كل سؤال في سطر"></textarea></div>' +
      '<button class="btn ghost" type="button" data-act="qz-bulk">ضيف من اللزق</button>' +
      '<div class="note">حط نجمة * قبل الاختيار الصح.</div></div>';
    h += '<button class="btn big" type="button" data-act="qz-start"' + (QZ.qs.length ? "" : " disabled") + ">ابدأ التحدي</button>";
    if (QZ.msg) h += '<div class="note">' + esc(QZ.msg) + "</div>";
    return h;
  }

  function qzLiveHtml() {
    var h = "";
    h += '<div class="card qzcode"><div class="note">كود التحدي</div><div class="qzbig">' + esc(QZ.code) + "</div>" +
      '<div class="note">الطلبة يفتحوا <b>hissa-app.github.io/p</b> ويكتبوا الكود</div></div>';
    var rank = qzRank();
    var n = QZ.players.length;
    var cur = QZ.idx >= 0 ? QZ.qs[QZ.idx] : null;
    if (cur) {
      var ansN = 0, i;
      for (i = 0; i < QZ.answers.length; i++) if (QZ.answers[i].qidx === QZ.idx) ansN++;
      h += '<div class="card"><div class="qzmeta"><span>سؤال ' + ar(QZ.idx + 1) + " من " + ar(QZ.qs.length) + "</span><span>" + ar(ansN) + " من " + ar(n) + " جاوبوا</span></div>" +
        '<div class="qzq">' + esc(cur.q) + "</div>" +
        cur.o.map(function (t, k) { return '<div class="qzop' + (k === cur.c ? " right" : "") + '">' + esc(t) + "</div>"; }).join("") +
        "</div>";
    } else {
      h += '<div class="card"><div class="qzmeta"><span>دخلوا التحدي</span><span>' + ar(n) + "</span></div>" +
        (n ? QZ.players.map(function (p) { return '<span class="chip">' + esc(p.name) + "</span>"; }).join("") : '<div class="note">لسه محدش دخل.</div>') + "</div>";
    }
    if (rank.length) {
      h += '<div class="card"><div class="fld"><span>الترتيب</span></div><ol class="qzrank">' +
        rank.map(function (r, i) {
          return '<li><span class="n">' + ar(i + 1) + '</span><span class="grow">' + esc(r.name) + '</span><b>' + ar(r.ok * 10) + "</b></li>";
        }).join("") + "</ol></div>";
    }
    h += '<div class="quick">' +
      (QZ.idx + 1 < QZ.qs.length
        ? '<button class="btn" type="button" data-act="qz-next">' + (QZ.idx < 0 ? "ابدأ أول سؤال" : "السؤال اللي بعده") + "</button>"
        : '<button class="btn" type="button" data-act="qz-end">خلّص واعرض النتيجة</button>') +
      "</div>";
    if (QZ.idx >= 0 && QZ.idx + 1 < QZ.qs.length) h += '<div class="quick"><button class="btn ghost" type="button" data-act="qz-end">خلّص دلوقتي</button></div>';
    if (QZ.off) h += '<div class="warnbox">النت مش واصل. التحدي محتاج نت عشان الطلبة يدخلوا.</div>';
    if (QZ.msg) h += '<div class="note">' + esc(QZ.msg) + "</div>";
    return h;
  }

  function qzRank() {
    var m = {}, i, a;
    for (i = 0; i < QZ.players.length; i++) m[QZ.players[i].id] = { name: QZ.players[i].name, ok: 0, ms: 0 };
    for (i = 0; i < QZ.answers.length; i++) {
      a = QZ.answers[i];
      if (!m[a.pid]) continue;
      if (a.ok) m[a.pid].ok++;
      m[a.pid].ms += a.ms || 0;
    }
    var list = [];
    for (var k in m) if (m.hasOwnProperty(k)) list.push(m[k]);
    list.sort(function (x, y) { return y.ok - x.ok || x.ms - y.ms; });
    return list;
  }

  function qzReportHtml() {
    var rank = qzRank(), h = "";
    h += '<div class="card"><div class="fld"><span>' + esc(QZ.title || "تحدي") + "</span></div>" +
      '<div class="note">' + ar(QZ.players.length) + " طالب · " + ar(QZ.qs.length) + " سؤال</div></div>";
    h += '<div class="card"><div class="fld"><span>الترتيب النهائي</span></div><ol class="qzrank">' +
      rank.map(function (r, i) {
        return '<li><span class="n">' + ar(i + 1) + '</span><span class="grow">' + esc(r.name) + '</span><b>' + ar(r.ok) + " / " + ar(QZ.qs.length) + "</b></li>";
      }).join("") + "</ol></div>";
    h += '<div class="card"><div class="fld"><span>كل سؤال</span></div>' +
      QZ.qs.map(function (q, i) {
        var ok = 0, tot = 0;
        QZ.answers.forEach(function (a) { if (a.qidx === i) { tot++; if (a.ok) ok++; } });
        return '<div class="qzrow"><span class="grow"><b>' + ar(i + 1) + ". " + esc(q.q) + "</b><small>" + ar(ok) + " صح من " + ar(tot) + "</small></span></div>";
      }).join("") + "</div>";
    h += '<div class="quick"><button class="btn" type="button" data-act="qz-fresh">تحدي جديد</button></div>';
    return h;
  }

  function qzStart() {
    qzStop();
    QZ.timer = setInterval(qzTick, 2200);
    setTimeout(qzTick, 300);
  }
  function qzTick() {
    if (location.hash.indexOf("#/quiz") !== 0 || !QZ.code) { qzStop(); return; }
    sb("hz_rooms?code=eq." + QZ.code + "&select=code,title,idx,state,secs,q_at,qs").then(function (r) {
      if (!r || !r.length) { qzStop(); qzNew(); route(); return; }
      var room = r[0];
      QZ.title = room.title || QZ.title;
      QZ.idx = room.idx; QZ.state = room.state; QZ.secs = room.secs || 30;
      QZ.qs = room.qs || QZ.qs;
      if (QZ.state === "end") { qzFinish(); return; }
      return Promise.all([
        sb("hz_players?code=eq." + QZ.code + "&select=id,name&order=joined_at.asc"),
        sb("hz_answers?code=eq." + QZ.code + "&select=pid,qidx,choice,ok,ms")
      ]).then(function (a) {
        QZ.players = a[0] || [];
        QZ.answers = a[1] || [];
        QZ.off = 0;
        var el = document.getElementById("qzLive");
        if (el) el.innerHTML = qzLiveHtml();
      });
    })["catch"](function () {
      QZ.off = 1;
      var el = document.getElementById("qzLive");
      if (el) el.innerHTML = qzLiveHtml();
    });
  }
  function qzFinish() {
    qzStop();
    if (!QZ.saved) {
      QZ.saved = 1;
      if (!DB.quiz) DB.quiz = [];
      DB.quiz.unshift({ title: QZ.title || "تحدي", date: iso(), n: QZ.players.length, qs: QZ.qs.length, rank: qzRank().slice(0, 20) });
      DB.quiz = DB.quiz.slice(0, 30);
      DB.live = null;
      save();
    }
    route();
  }

  function lsGen() {
    var el = document.getElementById("lsText");
    LS.text = el ? el.value : "";
    var g = lsGenerate(LS.text);
    LS.qs = g.qs;
    LS.sents = g.sents;
    LS.arr = null;
    LS.mode = g.qs.length ? "result" : "setup";
    if (!g.qs.length) LS.text = LS.text + "";
    route();
    if (!g.qs.length) {
      var box = document.querySelector(".note");
      if (box) box.innerHTML = "النص ده قصير أوي أو مش فيه جمل كاملة. الزق فقرة كاملة من الدرس (جمل فيها ٤ كلمات أو أكتر).";
    }
  }
  function qzTitleGrab() {
    var el = document.getElementById("qzTitle");
    if (el) QZ.title = el.value.trim();
  }
  function qzAdd() {
    var q = (document.getElementById("qzQ") || {}).value || "";
    q = q.trim();
    var os = [], i, v;
    for (i = 0; i < 4; i++) {
      v = ((document.getElementById("qzO" + i) || {}).value || "").trim();
      if (v) os.push(v);
    }
    if (!q) { QZ.msg = "اكتب السؤال"; route(); return; }
    if (os.length < 2) { QZ.msg = "اكتب اختيارين على الأقل"; route(); return; }
    qzTitleGrab();
    QZ.qs.push({ q: q, o: os, c: Math.min(QZ.c, os.length - 1) });
    QZ.msg = "";
    route();
  }
  function qzBulk() {
    var el = document.getElementById("qzBulk");
    var txt = el ? el.value : "";
    var lines = txt.split("\n"), added = 0, i;
    for (i = 0; i < lines.length; i++) {
      var ln = lines[i].trim();
      if (!ln) continue;
      var parts = ln.split("|"), q = "", os = [], c = 0, k;
      for (k = 0; k < parts.length; k++) {
        var pz = parts[k].trim();
        if (!pz) continue;
        if (k === 0) { q = pz; continue; }
        if (pz.charAt(0) === "*") { c = os.length; pz = pz.slice(1).trim(); }
        os.push(pz);
      }
      if (q && os.length >= 2) { QZ.qs.push({ q: q, o: os, c: Math.min(c, os.length - 1) }); added++; }
    }
    qzTitleGrab();
    QZ.msg = added ? "زوّدنا " + ar(added) + " سؤال" : "مفيش سطور مفهومة. كل سؤال في سطر والاختيارات بينهم |";
    route();
  }
  function qzCreate() {
    if (QZ.busy) return;
    if (!QZ.qs.length) { QZ.msg = "ضيف سؤال الأول"; route(); return; }
    QZ.busy = true;
    var code = qzCode();
    var title = QZ.title || "تحدي";
    sb("hz_rooms", { method: "POST", body: [{ code: code, title: title, qs: QZ.qs, idx: -1, state: "open", secs: 30 }] })
      .then(function () {
        QZ.code = code; QZ.state = "open"; QZ.idx = -1; QZ.busy = false; QZ.msg = ""; QZ.saved = 0;
        DB.live = { code: code, title: title };
        save();
        route();
        return sb("hz_rooms?created_at=lt." + new Date(Date.now() - 864e5).toISOString(), { method: "DELETE" })["catch"](function () {});
      })
      ["catch"](function (e) {
        QZ.busy = false;
        QZ.msg = /sb409/.test(String(e && e.message)) ? "جرّب تاني" : "محتاج نت عشان تبدأ التحدي";
        route();
      });
  }
  function qzSetIdx(n) {
    sb("hz_rooms?code=eq." + QZ.code, { method: "PATCH", body: { idx: n, state: "q", q_at: new Date().toISOString() } })
      .then(function () { qzTick(); })["catch"](function () { QZ.msg = "النت مش واصل"; route(); });
  }
  function qzEnd() {
    sb("hz_rooms?code=eq." + QZ.code, { method: "PATCH", body: { state: "end" } })
      .then(function () { QZ.state = "end"; qzFinish(); })["catch"](function () { QZ.msg = "النت مش واصل"; route(); });
  }


  /* ---------------- الدرس لألعاب ---------------- */
  var LS = { mode: "setup", text: "", qs: [], arr: null, i: 0, score: 0, picked: -1, feedback: "", done: 0 };
  var STOP = {};
  ("من في على إلى عن أن إن كان كانت هذا هذه ذلك التي الذي مع ثم قد لا ما هو هي هم كل بعض بعد قبل بين عند كما لكن أو و يا به له بها فيه منها عليها إلى ان الى كانوا كذلك حتى إذا لو غير سوى أي أيام يوم سنة سنوات شهر عندما بينما حيث لذلك أيضا كذلك عليه عليها فيه فيها منه منها تسمى يمكن يكون تكون وهو وهي مثل حوالي جميع".split(" ")).forEach(function (w) { STOP[w] = 1; });

  function lsClean(t) {
    return String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
  }
  function lsSentences(t) {
    var raw = lsClean(t).split(/[.؟!؛\n]+/), out = [], i, x;
    for (i = 0; i < raw.length; i++) {
      x = raw[i].replace(/^[\s،,:-]+|[\s،,:-]+$/g, "");
      if (x.length >= 18 && x.split(" ").length >= 4) out.push(x);
    }
    return out;
  }
  function lsStem(w) {
    var x = w.replace(/^(وال|بال|كال|فال|ال|و|ف|ب|ك|ل)/, "");
    return x.length >= 3 ? x : w;
  }
  function lsKeywords(sents) {
    var f = {}, i, j, ws, w, k, list = [];
    for (i = 0; i < sents.length; i++) {
      ws = sents[i].split(" ");
      for (j = 0; j < ws.length; j++) {
        w = ws[j].replace(/[«»"'()\[\]،:؛\-]/g, "");
        if (w.length < 4 || STOP[w]) continue;
        k = lsStem(w);
        if (k.length < 3 || STOP[k]) continue;
        f[k] = (f[k] || 0) + 1;
      }
    }
    for (k in f) if (f.hasOwnProperty(k)) list.push({ w: k, n: f[k] });
    list.sort(function (a, b) { return b.n - a.n || b.w.length - a.w.length; });
    return list.slice(0, 24).map(function (x) { return x.w; });
  }
  function lsShuffle(a) {
    var b = a.slice(), i, j, t;
    for (i = b.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = b[i]; b[i] = b[j]; b[j] = t; }
    return b;
  }
  function lsGenerate(text) {
    var sents = lsSentences(text), keys = lsKeywords(sents), qs = [], used = {}, i, j;
    for (i = 0; i < sents.length && qs.length < 8; i++) {
      var ws = sents[i].split(" "), best = -1, bestLen = 0, stems = [];
      for (j = 0; j < ws.length; j++) stems.push(lsStem(ws[j].replace(/^و/, "").replace(/[«»"'()\[\]،:؛\-]/g, "")));
      for (j = 0; j < ws.length; j++) {
        var st = stems[j], twice = 0, q2;
        for (q2 = 0; q2 < stems.length; q2++) if (stems[q2] === st) twice++;
        if (keys.indexOf(st) >= 0 && st.length > bestLen && !used[st] && twice === 1) { best = j; bestLen = st.length; }
      }
      if (best < 0) continue;
      var word = ws[best].replace(/^و/, "").replace(/[«»"'()\[\]،:؛\-]/g, "");
      var stem = lsStem(word);
      used[stem] = 1;
      var gaps = ws.slice();
      gaps[best] = "_____";
      var opts = [word], k = 0;
      while (opts.length < 4 && k < keys.length) {
        if (keys[k] !== stem && opts.indexOf(keys[k]) < 0) opts.push(keys[k]);
        k++;
      }
      if (opts.length < 3) continue;
      var right = opts.indexOf(word);
      opts = lsShuffle(opts);
      qs.push({ q: gaps.join(" "), o: opts, c: opts.indexOf(word) });
    }
    for (i = 0; i < sents.length && qs.length < 12 && i < 5; i++) {
      var s2 = sents[i], alt = null, kk = 0;
      for (j = 0; j < keys.length; j++) {
        if (s2.indexOf(keys[j]) >= 0) { alt = keys[j]; break; }
      }
      if (!alt || keys.length < 2) continue;
      var other = keys[(keys.indexOf(alt) + 1) % keys.length];
      if (other === alt) continue;
      qs.push({ q: "صح ولا غلط: " + s2.split(alt).join(other), o: ["صح", "غلط"], c: 1 });
    }
    return { qs: qs, sents: sents, keys: keys };
  }

  function viewLesson() {
    var h = top("الدرس لألعاب", "#/");
    if (LS.mode === "play") return h + lsPlayHtml();
    if (LS.mode === "result") return h + lsResultHtml();
    h += '<div class="card">' +
      '<div class="fld"><span>الزق نص الدرس هنا</span><textarea id="lsText" rows="7" placeholder="اكتب أو الزق الدرس زي ما هو في الكتاب">' + esc(LS.text) + "</textarea></div>" +
      '<button class="btn" type="button" data-act="ls-gen">حوّلها لأسئلة ولعبة</button>' +
      "</div>";
    h += '<div class="note">الحاجات دي بتتولّد من نص الدرس على تليفونك، من غير نت ومن غير أي حساب.<br><b>الصور:</b> التطبيق مش بيقرا صور. لو عايز تصوّر صفحة الكتاب وتطلع أسئلة لوحدها، ده محتاج خدمة قراءة صور مدفوعة — مش معمول هنا.</div>';
    return h;
  }

  function lsResultHtml() {
    var h = "";
    h += '<div class="card"><div class="fld"><span>' + ar(LS.qs.length) + " سؤال + لعبة ترتيب</span></div>" +
      '<div class="note">اتولّدوا من الدرس اللي لزقته. راجعهم قبل ما تستخدمهم.</div></div>';
    h += '<div class="card">' + LS.qs.map(function (q, i) {
      return '<div class="qzrow"><span class="grow"><b>' + ar(i + 1) + ". " + esc(q.q) + "</b><small>" + esc(q.o.join(" · ")) + " — الصح: " + esc(q.o[q.c]) + "</small></span></div>";
    }).join("") + "</div>";
    h += '<div class="quick"><button class="btn" type="button" data-act="ls-play">▶️ العبها</button>' +
      '<button class="btn ghost" type="button" data-act="ls-toquiz">⚡ ابعتهم للتحدي المباشر</button></div>';
    h += '<div class="quick"><button class="btn ghost" type="button" data-act="ls-reset">درس جديد</button></div>';
    return h;
  }

  function lsPlayHtml() {
    var q = LS.qs[LS.i], h = "";
    if (!q) return lsScoreHtml();
    h += '<div class="card"><div class="qzmeta"><span>سؤال ' + ar(LS.i + 1) + " من " + ar(LS.qs.length) + "</span><span>نقطتك: " + ar(LS.score) + "</span></div>" +
      '<div class="qzq">' + esc(q.q) + "</div>";
    for (var i = 0; i < q.o.length; i++) {
      var cls = "opt2";
      if (LS.picked >= 0) {
        if (i === q.c) cls += " right";
        else if (i === LS.picked) cls += " wrong";
      }
      h += '<button class="' + cls + '" type="button" data-act="ls-pick" data-n="' + i + '">' + esc(q.o[i]) + "</button>";
    }
    if (LS.picked >= 0) {
      h += '<div class="note">' + (LS.picked === q.c ? "صح 👏" : "الصح: " + esc(q.o[q.c])) + "</div>" +
        '<button class="btn" type="button" data-act="ls-next">' + (LS.i + 1 < LS.qs.length ? "السؤال اللي بعده" : "خلاص، شوف النتيجة") + "</button>";
    }
    h += "</div>";
    return h;
  }

  function lsScoreHtml() {
    var h = '<div class="card"><div class="fld"><span>خلصت الأسئلة</span></div>' +
      '<div class="qzbig">' + ar(LS.score) + " / " + ar(LS.qs.length) + "</div></div>";
    if (LS.arr) h += lsArrHtml();
    h += '<div class="quick"><button class="btn" type="button" data-act="ls-again">العب تاني</button>' +
      '<button class="btn ghost" type="button" data-act="ls-reset">درس جديد</button></div>';
    return h;
  }

  function lsStartArr() {
    var s = (LS.sents && LS.sents[0]) || "";
    if (!s) { LS.arr = null; return; }
    var ws = s.split(" ");
    LS.arr = { words: lsShuffle(ws), built: [], answer: ws, done: 0, ok: 0 };
  }
  function lsArrHtml() {
    var a = LS.arr, h = '<div class="card"><div class="fld"><span>لعبة: رتّب الجملة</span></div>' +
      '<div class="lsline">' + (a.built.length ? a.built.map(function (i) { return '<span class="chip2">' + esc(a.words[i]) + "</span>"; }).join("") : '<span class="muted">دوس على الكلمات بالترتيب</span>') + "</div>";
    h += '<div class="lsbank">' + a.words.map(function (w, i) {
      return a.built.indexOf(i) >= 0 ? "" : '<button class="chip2 btnish" type="button" data-act="ls-word" data-n="' + i + '">' + esc(w) + "</button>";
    }).join("") + "</div>";
    if (a.done) {
      h += '<div class="note">' + (a.ok ? "تمام 👏 الجملة صح" : "الترتيب الصح: " + esc(a.answer.join(" "))) + "</div>";
    }
    h += '<div class="quick"><button class="btn ghost" type="button" data-act="ls-arr-reset">امسح</button></div></div>';
    return h;
  }

  function viewAbout() {
    var h = top("عن حِصَّة", "#/");
    h += '<div class="about">' +
      "<h2>إيه اللي بيشتغل من غير نت</h2>" +
      "<ul><li>الطلاب والمجموعات والحضور والدفعات والمواعيد — كلها على الجهاز.</li>" +
      "<li>مفيش حساب ولا تسجيل ولا رقم بيتسجل عند حد.</li>" +
      "<li>لو قفلت النت، التطبيق بيفضل شغال بعد أول فتحة.</li></ul>" +
      "<h2>إيه اللي محتاج نت</h2>" +
      "<ul><li>التحدي المباشر بس — وقت التحدي المعلمة والطلبة لازم يكون عندهم نت. باقي التطبيق شغال من غيره.</li></ul>" +
      "<h2>إيه اللي لسه مش موجود</h2>" +
      "<ul><li>مزامنة بين موبايلين أو أكتر — يعني تفتح نفس البيانات من التليفون واللاب.</li>" +
      "<li>رسايل واتساب أو إشعارات تلقائية للأهل.</li>" +
      "<li>قراءة صورة صفحة من الكتاب وتحويلها لأسئلة لوحدها — دي محتاجة خدمة قراءة صور مدفوعة.</li>" +
      "<li>نسخة احتياطية على السحابة.</li></ul>" +
      "<p>الحاجات دي محتاجة سيرفر مدفوع ونت، فمش موجودة هنا عن قصد — عشان محدش يوعد المدرس بحاجة مش هتشتغل على موبايل واحد.</p>" +
      "<h2>نسخة احتياطية</h2>" +
      "<p>البيانات في المتصفح. اعمل تصدير من وقت للتاني واحتفظ بالملف.</p>" +
      '<div class="quick"><button class="btn" type="button" data-act="export">⬇️ صدّر نسخة</button><button class="btn ghost" type="button" data-act="import">⬆️ رجّع نسخة</button></div>' +
      '<input type="file" id="imp" accept="application/json" style="display:none">' +
      "</div>";
    return h;
  }

  function viewMissing() { return top("مش موجود", "#/") + '<p class="empty">الصفحة دي مش موجودة.</p>'; }
  function field(label, input) { return '<label class="fld"><span>' + label + "</span>" + input + "</label>"; }

  /* ---------------- الراوتر ---------------- */
  var ROUTES = {
    "": viewHome,
    students: viewStudents,
    "student-new": viewStudentNew,
    student: function (id) { return viewStudent(id); },
    groups: viewGroups,
    "group-new": viewGroupNew,
    attend: function (gid) { return viewAttend(gid); },
    calendar: viewCalendar,
    cert: viewCert,
    quiz: viewQuiz,
    lesson: viewLesson,
    about: viewAbout
  };
  function route() {
    var parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    var key = parts[0] || "";
    var fn = ROUTES[key];
    app.innerHTML = fn ? fn(parts[1]) : viewMissing();
    window.scrollTo(0, 0);
  }
  document.addEventListener("input", function (e) {
    var id = e.target && e.target.id;
    if (!id) return;
    if (id === "cname") CERT.name = e.target.value;
    else if (id === "cwhat") CERT.what = e.target.value;
    else if (id === "cdate") CERT.date = e.target.value;
    else if (id === "cteacher") { CERT.teacher = e.target.value; DB.cert.teacher = CERT.teacher; save(); }
    else return;
    certSync();
  });

  window.addEventListener("hashchange", route);

  /* ---------------- الأحداث ---------------- */
  var draft = {};   /* الحضور اللي لسه ما اتحفظش */

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-act],[data-att]") : null;
    if (!t) return;
    if (t.hasAttribute("data-att")) {
      var sid = t.getAttribute("data-att");
      draft[sid] = t.getAttribute("data-val");
      var row = t.parentNode;
      [].forEach.call(row.querySelectorAll(".segbtn"), function (b) { b.className = "segbtn" + (b === t ? " on " + draft[sid] : ""); });
      return;
    }
    var a = t.getAttribute("data-act");
    if (a === "ls-gen") { lsGen(); return; }
    if (a === "ls-play") { LS.mode = "play"; LS.i = 0; LS.score = 0; LS.picked = -1; LS.arr = null; route(); return; }
    if (a === "ls-pick") {
      if (LS.picked >= 0) return;
      LS.picked = +t.getAttribute("data-n");
      if (LS.picked === LS.qs[LS.i].c) LS.score++;
      route();
      return;
    }
    if (a === "ls-next") {
      LS.i++; LS.picked = -1;
      if (LS.i >= LS.qs.length) { LS.i = LS.qs.length; lsStartArr(); }
      route();
      return;
    }
    if (a === "ls-again") { LS.mode = "play"; LS.i = 0; LS.score = 0; LS.picked = -1; LS.arr = null; route(); return; }
    if (a === "ls-reset") { LS.mode = "setup"; LS.text = ""; LS.qs = []; LS.arr = null; route(); return; }
    if (a === "ls-word") {
      if (!LS.arr || LS.arr.done) return;
      LS.arr.built.push(+t.getAttribute("data-n"));
      if (LS.arr.built.length === LS.arr.words.length) {
        var got = LS.arr.built.map(function (i) { return LS.arr.words[i]; }).join(" ");
        LS.arr.done = 1;
        LS.arr.ok = got === LS.arr.answer.join(" ");
      }
      route();
      return;
    }
    if (a === "ls-arr-reset") { if (LS.arr) { LS.arr.built = []; LS.arr.done = 0; LS.arr.ok = 0; } route(); return; }
    if (a === "ls-toquiz") {
      LS.mode = "setup";
      QZ.code = ""; QZ.idx = -1; QZ.state = ""; QZ.players = []; QZ.answers = []; QZ.msg = "";
      QZ.qs = LS.qs.slice(0, 12);
      location.hash = "#/quiz";
      route();
      return;
    }
    if (a === "qz-c") {
      QZ.c = +t.getAttribute("data-n");
      var bs = t.parentNode.querySelectorAll(".segbtn"), bi;
      for (bi = 0; bi < bs.length; bi++) bs[bi].className = "segbtn p" + (+bs[bi].getAttribute("data-n") === QZ.c ? " on" : "");
      return;
    }
    if (a === "qz-add") { qzAdd(); return; }
    if (a === "qz-bulk") { qzBulk(); return; }
    if (a === "qz-del") { QZ.qs.splice(+t.getAttribute("data-n"), 1); route(); return; }
    if (a === "qz-start") { qzTitleGrab(); qzCreate(); return; }
    if (a === "qz-next") { qzSetIdx(QZ.idx + 1); return; }
    if (a === "qz-end") { qzEnd(); return; }
    if (a === "qz-fresh") { qzNew(); route(); return; }
    if (a === "cert-png") { certSave(); return; }
    if (a === "cert-print") { window.print(); return; }
    if (a === "cert-design") {
      CERT.design = +t.getAttribute("data-n");
      DB.cert.design = CERT.design; save();
      route();
      return;
    }
    if (a === "add-student") {
      var f = document.getElementById("f");
      var name = f.name.value.trim();
      if (name.length < 2) { alert("اكتب اسم الطالب."); return; }
      DB.students.push({ id: uid(), name: name, phone: f.phone.value.trim(), group: f.group.value, fee: +f.fee.value || 0, note: f.note.value.trim() });
      save(); location.hash = "#/students"; return;
    }
    if (a === "add-group") {
      var g2 = document.getElementById("f");
      var nm = g2.name.value.trim();
      if (nm.length < 2) { alert("اكتب اسم المجموعة."); return; }
      var days = [].slice.call(g2.querySelectorAll('input[name="d"]:checked')).map(function (x) { return +x.value; });
      DB.groups.push({ id: uid(), name: nm, days: days, time: g2.time.value.trim(), fee: +g2.fee.value || 0 });
      save(); location.hash = "#/groups"; return;
    }
    if (a === "add-pay") {
      var pf = document.getElementById("payf");
      var amt = +pf.amount.value;
      if (!amt) { alert("اكتب المبلغ."); return; }
      DB.pays.push({ id: uid(), student: t.getAttribute("data-id"), amount: amt, date: today(), note: pf.note.value.trim() });
      save(); route(); return;
    }
    if (a === "save-att") {
      var gid = t.getAttribute("data-g"), d = t.getAttribute("data-d");
      var ss = sessionFor(gid, d);
      if (!ss) { ss = { id: uid(), group: gid, date: d }; DB.sessions.push(ss); }
      DB.att[ss.id] = DB.att[ss.id] || {};
      Object.keys(draft).forEach(function (sid) { DB.att[ss.id][sid] = draft[sid]; });
      draft = {};
      save();
      alert("اتحفظ. الحضور اتسجل لـ " + ar(Object.keys(DB.att[ss.id]).length) + " طالب.");
      location.hash = "#/"; return;
    }
    if (a === "del-student") {
      if (!confirm("تمسح الطالب؟ ده مش بيتمسح منه حاجة غير بياناته.")) return;
      var id = t.getAttribute("data-id");
      DB.students = DB.students.filter(function (s) { return s.id !== id; });
      DB.pays = DB.pays.filter(function (p) { return p.student !== id; });
      save(); location.hash = "#/students"; return;
    }
    if (a === "export") {
      var blob = new Blob([JSON.stringify(DB, null, 1)], { type: "application/json" });
      var u = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = u; link.download = "hissa-" + today() + ".json"; link.click();
      setTimeout(function () { URL.revokeObjectURL(u); }, 3000); return;
    }
    if (a === "import") { var inp = document.getElementById("imp"); if (inp) inp.click(); return; }
  });

  document.addEventListener("change", function (e) {
    if (e.target.id !== "imp" || !e.target.files || !e.target.files[0]) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d.students) throw 0;
        DB = d; save(); route();
      } catch (err) { alert("الملف مش نسخة صالحة."); }
    };
    r.readAsText(e.target.files[0]);
  });

  document.title = "حِصَّة — للمدرس";
  route();
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
