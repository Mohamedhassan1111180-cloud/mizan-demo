/* ميزان - نسخة تجريبية (بيانات وهمية بالكامل) */
'use strict';

var D = window.MIZAN_DATA;
var EMP = D.employees.slice();
var DEPTS = [];
EMP.forEach(function (e) { if (DEPTS.indexOf(e.dept) === -1) DEPTS.push(e.dept); });

var USERS = [
  { id: 'owner', email: 'owner@mizan.demo', password: 'Demo@2026', name: 'أحمد المالكي', role: 'owner', title: 'مالك الشركة', dept: null, scope: 'كل الإدارات' },
  { id: 'manager', email: 'manager@mizan.demo', password: 'Demo@2026', name: 'طارق الشامي', role: 'manager', title: 'مدير الإنتاج', dept: 'الإنتاج', scope: 'إدارة الإنتاج فقط' }
];

var ST = {
  user: null,
  view: 'dashboard',
  param: null,
  tab: 'info',
  q: '',
  dept: 'all',
  status: 'all',
  extraLeaves: [],
  toastTimer: null
};

/* ---------------- helpers ---------------- */
function $(s, r) { return (r || document).querySelector(s); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
function money(n) { return Number(n || 0).toLocaleString('en-US'); }
function nf(n) { return Number(n || 0).toLocaleString('en-US'); }
function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
function initials(name) { return name.split(' ').slice(0, 2).map(function (w) { return w[0]; }).join(''); }
function fmtDate(iso) { if (!iso) return '—'; var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function yearsOf(iso) { var d = new Date(iso), now = new Date('2026-12-21'); return ((now - d) / (365.25 * 24 * 3600 * 1000)); }

var STATUS = {
  active: { t: 'على رأس العمل', c: 'ok' },
  suspended: { t: 'موقوف عن العمل', c: 'bad' },
  probation: { t: 'تحت التجربة', c: 'info' },
  ending: { t: 'عقد ينتهي قريبًا', c: 'warn' }
};
var ATT = {
  present: { t: 'حاضر', c: 'ok' },
  absent: { t: 'غائب', c: 'bad' },
  leave: { t: 'في إجازة', c: 'info' },
  suspended: { t: 'موقوف', c: 'gray' }
};

function visible() {
  if (!ST.user) return [];
  return ST.user.role === 'owner' ? EMP : EMP.filter(function (e) { return e.dept === ST.user.dept; });
}
function canSee(what) {
  if (!ST.user) return false;
  if (ST.user.role === 'owner') return true;
  return ['dashboard', 'employees', 'employee', 'attendance', 'leaves', 'discipline'].indexOf(what) !== -1;
}

function payroll(e) {
  var hourly = e.basic / 30 / 8;
  var ot = Math.round(e.overtimeHours * hourly * 1.5);
  var gross = e.basic + e.transport + e.housing + ot;
  var insBase = Math.min(e.basic, 15300);
  var insurance = Math.round(insBase * 0.11);
  var taxable = Math.max(0, gross - insurance);
  var annual = taxable * 12;
  var brackets = [[30000, 0], [15000, 0.10], [15000, 0.15], [140000, 0.20], [200000, 0.25], [Infinity, 0.27]];
  var tax = 0, prev = 0;
  for (var i = 0; i < brackets.length; i++) {
    var w = brackets[i][0], r = brackets[i][1];
    var seg = Math.min(annual, prev + w) - prev;
    if (seg > 0) tax += seg * r;
    prev += w;
    if (annual <= prev) break;
  }
  var monthlyTax = Math.round(tax / 12);
  var net = gross - insurance - monthlyTax - e.advance;
  return { ot: ot, gross: gross, insurance: insurance, tax: monthlyTax, advance: e.advance, net: net };
}

function totals(list) {
  var t = { basic: 0, gross: 0, net: 0, ins: 0, tax: 0, ot: 0 };
  list.forEach(function (e) {
    var p = payroll(e);
    t.basic += e.basic; t.gross += p.gross; t.net += p.net; t.ins += p.insurance; t.tax += p.tax; t.ot += p.ot;
  });
  return t;
}

function toast(msg) {
  var el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(ST.toastTimer);
  ST.toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
}

function demoBlock(what) {
  toast('وضع العرض التجريبي: ' + what + ' غير متاح في النسخة التجريبية');
}

function modal(title, body, actions) {
  var back = document.createElement('div');
  back.className = 'modal-back';
  back.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' +
    '<div class="modal-h"><h3>' + esc(title) + '</h3><button class="iconbtn" data-close>إغلاق</button></div>' +
    '<div class="modal-b">' + body + '</div>' +
    (actions ? '<div class="modal-f">' + actions + '</div>' : '') + '</div>';
  back.addEventListener('click', function (ev) {
    if (ev.target === back || ev.target.hasAttribute('data-close')) back.remove();
  });
  document.body.appendChild(back);
  return back;
}

/* ---------------- login ---------------- */
function renderLogin() {
  var app = $('#app');
  app.innerHTML =
    '<div class="login">' +
      '<div class="login-brand">' +
        '<div>' +
          '<div class="brand-mark"><span class="glyph">م</span> ميزان</div>' +
          '<h1>نظام موارد بشرية ومرتبات عربي كامل، جاهز للتجربة من المتصفح</h1>' +
          '<p class="lead">ملف موظف، حضور وبصمة، إجازات على القانون، مرتبات وقسيمة راتب بكل سطر، صلاحيات وبوابة موظف. هذه نسخة تجريبية ببيانات وهمية تعمل بدون تسجيل.</p>' +
          '<ul class="feature-list">' +
            '<li><span class="tick">✓</span> نفس شاشات النظام: لوحة تحكم، موظفين، حضور، إجازات، مرتبات</li>' +
            '<li><span class="tick">✓</span> حسابان جاهزان: مالك الشركة ومدير قسم، لتشوف فرق الصلاحيات</li>' +
            '<li><span class="tick">✓</span> 58 موظفًا وشركة افتراضية بالكامل، لا بيانات حقيقية</li>' +
            '<li><span class="tick">✓</span> تجربة آمنة: أي تعديل لا يُحفظ ويختفي بمجرد إعادة التحميل</li>' +
          '</ul>' +
        '</div>' +
        '<div class="login-foot">ميزان · نسخة عرض تجريبية · ديسمبر 2026</div>' +
      '</div>' +
      '<div class="login-panel">' +
        '<div class="login-card">' +
          '<h2>الدخول للنظام</h2>' +
          '<p class="sub">سجّل بحساب تجريبي جاهز، أو اضغط على أحد الحسابين بالأسفل.</p>' +
          '<form id="login-form" autocomplete="off">' +
            '<div class="field"><label for="email">البريد الإلكتروني</label>' +
              '<input id="email" name="email" type="text" inputmode="email" placeholder="owner@mizan.demo" dir="ltr"></div>' +
            '<div class="field"><label for="password">كلمة المرور</label>' +
              '<input id="password" name="password" type="password" placeholder="Demo@2026" dir="ltr"></div>' +
            '<div class="login-error" id="login-error">البريد أو كلمة المرور غير صحيحة. استخدم أحد الحسابين التجريبيين بالأسفل.</div>' +
            '<button class="btn block" type="submit">دخول</button>' +
          '</form>' +
          '<div class="demo-accounts">' +
            '<div class="title">حسابان تجريبيان جاهزان <span>اضغط للدخول المباشر</span></div>' +
            USERS.map(function (u) {
              return '<button type="button" class="acct" data-login="' + u.id + '">' +
                '<span><span class="who">' + esc(u.name) + ' · ' + esc(u.title) + '</span>' +
                '<span class="cred">' + esc(u.email) + ' · ' + esc(u.password) + '</span></span>' +
                '<span class="go">دخول ←</span></button>';
            }).join('') +
          '</div>' +
          '<p class="demo-note">بيانات العرض وهمية بالكامل، والشركة والأسماء والأرقام والمرتبات افتراضية. النسخة للعرض فقط ولا تحفظ أي تغييرات.</p>' +
        '</div>' +
      '</div>' +
    '</div>';

  $('#login-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var email = $('#email').value.trim().toLowerCase();
    var pass = $('#password').value;
    var u = USERS.filter(function (x) { return x.email === email && x.password === pass; })[0];
    if (!u) { $('#login-error').classList.add('show'); return; }
    login(u);
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-login]'), function (b) {
    b.addEventListener('click', function () {
      var u = USERS.filter(function (x) { return x.id === b.getAttribute('data-login'); })[0];
      login(u);
    });
  });
}

function login(u) {
  ST.user = u; ST.view = 'dashboard'; ST.param = null; ST.q = ''; ST.dept = 'all'; ST.status = 'all';
  location.hash = '#/dashboard';
  render();
}

function logout() {
  ST.user = null; ST.extraLeaves = [];
  location.hash = '';
  renderLogin();
}


/* ---------------- navigation ---------------- */
var NAV = [
  { id: 'dashboard', t: 'لوحة التحكم', ic: '▦' },
  { id: 'employees', t: 'الموظفين', ic: '👥' },
  { id: 'attendance', t: 'الحضور والانصراف', ic: '⏱' },
  { id: 'leaves', t: 'الإجازات', ic: '🗓' },
  { id: 'payroll', t: 'المرتبات', ic: '💵', ownerOnly: true },
  { id: 'discipline', t: 'الجزاءات', ic: '⚖' },
  { id: 'settings', t: 'الإعدادات', ic: '⚙', ownerOnly: true }
];
function navItems() {
  return NAV.filter(function (n) { return !n.ownerOnly || ST.user.role === 'owner'; });
}
function navTitle(id) {
  var n = NAV.filter(function (x) { return x.id === id; })[0];
  return n ? n.t : '';
}

function render() {
  if (!ST.user) { renderLogin(); return; }
  if (!canSee(ST.view)) { ST.view = 'dashboard'; ST.param = null; }
  var app = $('#app');
  var items = navItems();
  var navHtml = items.map(function (n) {
    return '<button class="nav-item' + (ST.view === n.id ? ' active' : '') + '" data-nav="' + n.id + '">' +
      '<span class="ic">' + n.ic + '</span><span>' + n.t + '</span>' +
      (n.id === 'leaves' && pendingLeaves().length ? '<span class="badge-dot">' + pendingLeaves().length + '</span>' : '') +
      '</button>';
  }).join('');
  var mnavHtml = items.map(function (n) {
    return '<a href="#/' + n.id + '" class="' + (ST.view === n.id ? 'active' : '') + '"><span class="ic">' + n.ic + '</span>' + n.t + '</a>';
  }).join('');

  var view = '';
  if (ST.view === 'dashboard') view = viewDashboard();
  else if (ST.view === 'employees') view = viewEmployees();
  else if (ST.view === 'employee') view = viewEmployee(ST.param);
  else if (ST.view === 'attendance') view = viewAttendance();
  else if (ST.view === 'leaves') view = viewLeaves();
  else if (ST.view === 'payroll') view = viewPayroll();
  else if (ST.view === 'discipline') view = viewDiscipline();
  else if (ST.view === 'settings') view = viewSettings();
  else view = viewDashboard();

  app.innerHTML =
    '<div class="shell">' +
      '<aside class="sidebar">' +
        '<div class="side-brand"><span class="glyph">م</span><span class="txt"><b>ميزان</b><small>موارد بشرية ومرتبات</small></span></div>' +
        '<div class="nav-label">القائمة الرئيسية</div>' + navHtml +
        '<div class="side-foot">نسخة تجريبية ببيانات وهمية<br>' + esc(D.meta.company) + '<br>' + esc(D.meta.month) + '</div>' +
      '</aside>' +
      '<div class="main">' +
        '<div class="topbar">' +
          '<div><div class="page-title">' + esc(navTitle(ST.view)) + '</div>' +
          '<div class="page-sub">' + esc(D.meta.company) + ' · ' + esc(D.meta.month) + '</div></div>' +
          '<div class="spacer"></div>' +
          '<button class="iconbtn" data-act="search-focus">بحث سريع</button>' +
          '<div class="userchip"><span class="av">' + esc(initials(ST.user.name)) + '</span>' +
            '<span><span class="who">' + esc(ST.user.name) + '</span><span class="role">' + esc(ST.user.title) + ' · ' + esc(ST.user.scope) + '</span></span>' +
          '</div>' +
          '<button class="iconbtn" data-act="logout">خروج</button>' +
        '</div>' +
        '<div class="demo-strip"><span class="dot"></span> نسخة تجريبية ببيانات وهمية · كل التعديلات مؤقتة ولا تُحفظ' +
          '<button class="reset" data-act="reset">إعادة ضبط البيانات</button></div>' +
        '<div class="content">' + view +
          '<p class="foot-note">ميزان · نسخة عرض تجريبية · الشركة والأسماء والأرقام افتراضية بالكامل · ' + esc(D.meta.month) + '</p>' +
        '</div>' +
      '</div>' +
      '<nav class="mnav">' + mnavHtml + '</nav>' +
    '</div>';
  window.scrollTo(0, 0);
}

/* ---------------- dashboard ---------------- */
function deptCounts(list) {
  var m = {};
  list.forEach(function (e) { m[e.dept] = (m[e.dept] || 0) + 1; });
  return Object.keys(m).map(function (k) { return { dept: k, n: m[k] }; }).sort(function (a, b) { return b.n - a.n; });
}
function titleCounts(list) {
  var m = {};
  list.forEach(function (e) { m[e.title] = (m[e.title] || 0) + 1; });
  return Object.keys(m).map(function (k) { return { dept: k, n: m[k] }; }).sort(function (a, b) { return b.n - a.n; });
}
function attCounts(list) {
  var m = { present: 0, absent: 0, leave: 0, suspended: 0, late: 0 };
  list.forEach(function (e) { m[e.attendance]++; if (e.lateMinutes > 0) m.late++; });
  return m;
}
function endingSoon(list) {
  var limit = new Date('2027-02-19');
  return list.filter(function (e) { return e.contractEnd && new Date(e.contractEnd) <= limit; });
}
function headcountSeries(list) {
  var out = [];
  for (var i = 11; i >= 0; i--) {
    var d = new Date(2026, 11 - i, 1);
    var end = new Date(2026, 11 - i + 1, 0);
    var n = list.filter(function (e) { return new Date(e.hireDate) <= end; }).length;
    out.push({ label: (d.getMonth() + 1) + '', n: n });
  }
  return out;
}
function lineChart(points) {
  var w = 520, h = 150, pad = 8;
  var max = Math.max.apply(null, points.map(function (p) { return p.n; }));
  var min = Math.min.apply(null, points.map(function (p) { return p.n; }));
  var span = Math.max(1, max - min);
  var step = (w - pad * 2) / (points.length - 1);
  var pts = points.map(function (p, i) {
    var x = pad + i * step;
    var y = h - pad - ((p.n - min) / span) * (h - pad * 2 - 10);
    return [x, y];
  });
  var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
  var area = path + ' L' + pts[pts.length - 1][0].toFixed(1) + ' ' + (h - pad) + ' L' + pts[0][0].toFixed(1) + ' ' + (h - pad) + ' Z';
  return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" height="150" preserveAspectRatio="none" role="img" aria-label="منحنى عدد الموظفين">' +
    '<defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#14b8a6" stop-opacity=".35"/><stop offset="100%" stop-color="#14b8a6" stop-opacity="0"/></linearGradient></defs>' +
    '<path d="' + area + '" fill="url(#g1)"/>' +
    '<path d="' + path + '" fill="none" stroke="#0f9d8f" stroke-width="2.5" stroke-linejoin="round"/>' +
    pts.map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6" fill="#0b2545"/>'; }).join('') +
    '</svg>';
}
function viewDashboard() {
  var list = visible();
  var t = totals(list);
  var a = attCounts(list);
  var dc = ST.user.role === 'owner' ? deptCounts(list) : titleCounts(list);
  var active = list.filter(function (e) { return e.status === 'active' || e.status === 'probation'; }).length;
  var susp = list.filter(function (e) { return e.status === 'suspended'; }).length;
  var prob = list.filter(function (e) { return e.status === 'probation'; }).length;
  var end = endingSoon(list).length;
  var isOwner = ST.user.role === 'owner';
  var maxDept = Math.max.apply(null, dc.map(function (d) { return d.n; }));

  var kpis = '';
  if (isOwner) {
    kpis =
      kpi('على رأس العمل', nf(active), 'من إجمالي ' + nf(list.length) + ' موظفًا', 'accent') +
      kpi('إجمالي الرواتب الأساسية', money(t.basic), 'متوسط الأساسي ' + money(Math.round(t.basic / list.length))) +
      kpi('عقود تنتهي خلال 60 يومًا', nf(end), end ? 'تحتاج تجديد أو إنهاء' : 'لا يوجد', end ? 'warn' : '') +
      kpi('موقوف عن العمل', nf(susp), prob + ' تحت التجربة');
  } else {
    kpis =
      kpi('موظفو الإدارة', nf(list.length), 'إدارة ' + ST.user.dept, 'accent') +
      kpi('حاضر اليوم', nf(a.present), 'منهم ' + nf(a.late) + ' متأخر') +
      kpi('غائب اليوم', nf(a.absent), 'بدون إذن مسجل') +
      kpi('في إجازة', nf(a.leave), 'إجازات معتمدة');
  }

  var attBars = [['present', a.present, '#0f9d8f'], ['late', a.late, '#d97706'], ['absent', a.absent, '#dc2626'], ['leave', a.leave, '#2563eb'], ['suspended', a.suspended, '#94a3b8']]
    .map(function (r) {
      return '<div class="bar-row"><span class="lbl">' + esc(r[0] === 'present' ? 'حاضر' : r[0] === 'late' ? 'متأخر' : r[0] === 'absent' ? 'غائب' : r[0] === 'leave' ? 'إجازة' : 'موقوف') + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + Math.min(100, pct(r[1], r[0] === 'late' ? Math.max(1, a.present) : list.length)) + '%;background:' + r[2] + '"></span></span>' +
        '<span class="n">' + nf(r[1]) + '</span></div>';
    }).join('');

  var alerts = [];
  endingSoon(list).slice(0, 4).forEach(function (e) {
    alerts.push('<div class="payslip-row"><span><b>' + esc(e.name) + '</b> <span class="muted small">· ' + esc(e.dept) + '</span><br><span class="small muted">عقد ' + esc(e.contractType) + ' ينتهي ' + fmtDate(e.contractEnd) + '</span></span><span class="badge warn">تجديد</span></div>');
  });
  list.filter(function (e) { return e.attendance === 'absent'; }).slice(0, 3).forEach(function (e) {
    alerts.push('<div class="payslip-row"><span><b>' + esc(e.name) + '</b> <span class="muted small">· ' + esc(e.dept) + '</span><br><span class="small muted">غياب اليوم بدون إذن</span></span><span class="badge bad">غياب</span></div>');
  });
  if (!alerts.length) alerts.push('<div class="empty">لا توجد تنبيهات اليوم</div>');

  return '' +
    '<div class="section-head"><h2>' + (isOwner ? 'نظرة عامة على الشركة' : 'نظرة عامة على إدارة ' + esc(ST.user.dept)) + '</h2>' +
      '<span class="sub">محدثة اليوم · ' + esc(D.meta.month) + '</span></div>' +
    '<div class="grid kpis">' + kpis + '</div>' +
    '<div class="grid two-col" style="margin-top:14px">' +
      '<div class="card"><div class="card-h"><h3>' + (isOwner ? 'توزيع الموظفين على الإدارات' : 'توزيع موظفي الإدارة على المسميات') + '</h3><span class="spacer"></span><span class="sub">' + nf(list.length) + ' موظفًا</span></div>' +
        '<div class="card-b"><div class="bars">' + dc.map(function (d) {
          return '<div class="bar-row"><span class="lbl">' + esc(d.dept) + '</span><span class="bar-track"><span class="bar-fill" style="width:' + pct(d.n, maxDept) + '%"></span></span><span class="n">' + nf(d.n) + '</span></div>';
        }).join('') + '</div></div></div>' +
      '<div class="card"><div class="card-h"><h3>حضور اليوم</h3><span class="spacer"></span><span class="sub">الأحد 21 ديسمبر 2026</span></div>' +
        '<div class="card-b"><div class="bars">' + attBars + '</div>' +
        '<div class="notice teal" style="margin-top:14px">نسبة الحضور اليوم ' + pct(a.present, list.length) + '% من إجمالي الموظفين.</div></div></div>' +
    '</div>' +
    '<div class="grid two-col" style="margin-top:14px">' +
      '<div class="card"><div class="card-h"><h3>منحنى عدد الموظفين خلال 12 شهرًا</h3></div>' +
        '<div class="card-b">' + lineChart(headcountSeries(list)) + '<div class="legend"><span>آخر نقطة: ' + nf(list.length) + ' موظفًا</span></div></div></div>' +
      '<div class="card"><div class="card-h"><h3>تنبيهات تحتاج إجراء</h3><span class="spacer"></span><span class="badge warn">' + nf(alerts.length) + '</span></div>' +
        '<div class="card-b" style="padding-top:6px">' + alerts.join('') + '</div></div>' +
    '</div>';
}
function kpi(label, value, hint, tone) {
  return '<div class="kpi ' + (tone === 'accent' ? 'accent' : '') + '"><div class="label">' + esc(label) + '</div>' +
    '<div class="value">' + esc(value) + '</div><div class="hint">' + esc(hint) + '</div></div>';
}

/* ---------------- employees list ---------------- */
function filtered() {
  var q = ST.q.trim();
  return visible().filter(function (e) {
    if (ST.dept !== 'all' && e.dept !== ST.dept) return false;
    if (ST.status !== 'all' && e.status !== ST.status) return false;
    if (!q) return true;
    return (e.name + ' ' + e.code + ' ' + e.dept + ' ' + e.title).indexOf(q) !== -1;
  });
}
function viewEmployees() {
  var list = filtered();
  var depts = ST.user.role === 'owner' ? DEPTS : [ST.user.dept];
  var rows = list.map(function (e) {
    var p = payroll(e);
    return '<tr data-emp="' + esc(e.code) + '">' +
      '<td class="name">' + esc(e.name) + '<div class="small muted mono">' + esc(e.code) + '</div></td>' +
      '<td>' + esc(e.dept) + '</td><td>' + esc(e.title) + '</td>' +
      '<td><span class="badge ' + STATUS[e.status].c + '">' + STATUS[e.status].t + '</span></td>' +
      '<td class="tnum">' + fmtDate(e.hireDate) + '</td>' +
      '<td class="tnum">' + money(e.basic) + '</td>' +
      (ST.user.role === 'owner' ? '<td class="tnum">' + money(p.net) + '</td>' : '') +
      '</tr>';
  }).join('');
  return '' +
    '<div class="section-head"><h2>ملفات الموظفين</h2><span class="sub">' + nf(list.length) + ' من ' + nf(visible().length) + ' موظفًا</span></div>' +
    '<div class="card"><div class="card-h">' +
      '<div class="search"><input id="q" type="search" placeholder="ابحث بالاسم أو الكود أو المسمى" value="' + esc(ST.q) + '"></div>' +
      '<select id="dept-filter"><option value="all">كل الإدارات</option>' + depts.map(function (d) {
        return '<option value="' + esc(d) + '"' + (ST.dept === d ? ' selected' : '') + '>' + esc(d) + '</option>';
      }).join('') + '</select>' +
      '<select id="status-filter">' + [['all', 'كل الحالات'], ['active', 'على رأس العمل'], ['probation', 'تحت التجربة'], ['suspended', 'موقوف'], ['ending', 'عقد ينتهي']].map(function (s) {
        return '<option value="' + s[0] + '"' + (ST.status === s[0] ? ' selected' : '') + '>' + s[1] + '</option>';
      }).join('') + '</select>' +
      '<span class="spacer"></span>' +
      '<button class="btn ghost sm" data-act="add-employee">إضافة موظف</button>' +
    '</div>' +
    '<div class="card-b" style="padding-top:10px">' +
      (list.length ? '<div class="table-wrap emp-table"><table><thead><tr><th>الموظف</th><th>الإدارة</th><th>المسمى</th><th>الحالة</th><th>تاريخ التعيين</th><th>الأساسي</th>' +
        (ST.user.role === 'owner' ? '<th>صافي الشهر</th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="emp-cards">' + list.map(function (e) {
          var p2 = payroll(e);
          return '<div class="emp-card" data-emp="' + esc(e.code) + '"><div class="top"><span class="av">' + esc(initials(e.name)) + '</span>' +
            '<span style="min-width:0"><span class="nm">' + esc(e.name) + '</span><br><span class="sub">' + esc(e.title) + ' · ' + esc(e.dept) + '</span></span>' +
            '<span style="margin-inline-start:auto"><span class="badge ' + STATUS[e.status].c + '">' + STATUS[e.status].t + '</span></span></div>' +
            '<div class="row2"><span class="mono">' + esc(e.code) + '</span>' +
            (ST.user.role === 'owner' ? '<span>الأساسي ' + money(e.basic) + ' · الصافي ' + money(p2.net) + '</span>' : '<span>تعيين ' + fmtDate(e.hireDate) + '</span>') +
            '</div></div>';
        }).join('') + '</div>'
        : '<div class="empty">لا يوجد موظف مطابق لهذا البحث.</div>') +
    '</div></div>' +
    '<p class="foot-note">اضغط على أي صف لفتح ملف الموظف.</p>';
}

/* ---------------- employee file ---------------- */
function empByCode(code) { return EMP.filter(function (e) { return e.code === code; })[0]; }
function viewEmployee(code) {
  var e = empByCode(code);
  if (!e) return '<div class="empty">الموظف غير موجود.</div>';
  if (ST.user.role !== 'owner' && e.dept !== ST.user.dept) return '<div class="notice warn">هذا الملف خارج نطاق صلاحيتك.</div>';
  var p = payroll(e);
  var tabs = [['info', 'البيانات الأساسية'], ['contract', 'العقد والمستندات'], ['payroll', 'المرتب'], ['attendance', 'الحضور'], ['leaves', 'الإجازات']];
  var body = '';

  if (ST.tab === 'info') {
    body = '<dl class="dl">' +
      item('كود الموظف', e.code) + item('الإدارة', e.dept) + item('المسمى الوظيفي', e.title) + item('تاريخ التعيين', fmtDate(e.hireDate)) +
      item('مدة الخدمة', yearsOf(e.hireDate).toFixed(1) + ' سنة') + item('الحالة', STATUS[e.status].t) +
      item('الرقم القومي (وهمي)', '<span class="mono">' + esc(e.nationalId) + '</span>') + item('رقم التأمينات (وهمي)', '<span class="mono">' + esc(e.insuranceNo) + '</span>') +
      item('الموبايل', '<span class="mono" dir="ltr">' + esc(e.phone) + '</span>') + item('الحالة الاجتماعية', e.marital + ' · ' + e.dependents + ' معالين') +
      '</dl>';
  } else if (ST.tab === 'contract') {
    body = '<dl class="dl">' + item('نوع العقد', e.contractType) + item('تاريخ البداية', fmtDate(e.hireDate)) +
      item('تاريخ النهاية', e.contractEnd ? fmtDate(e.contractEnd) : 'غير محدد (دائم)') + item('جهة العمل', D.meta.company) + '</dl>' +
      '<div style="margin-top:16px" class="notice">المستندات المرفوعة في النظام الأصلي: عقد العمل، إقرار استلام مهمة، شهادة التأمينات. النسخة التجريبية تعرض أسماء المستندات فقط بدون ملفات.</div>' +
      '<div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>المستند</th><th>النوع</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>' +
      ['عقد العمل', 'PDF', fmtDate(e.hireDate), 'موقّع'].concat(['إقرار استلام مهام', 'PDF', fmtDate(e.hireDate), 'موقّع']).concat(['نموذج تأمينات', 'PDF', '01/07/2026', 'مُرسل']).map(function (r) {
        return '<tr><td class="name">' + r[0] + '</td><td>' + r[1] + '</td><td class="tnum">' + r[2] + '</td><td><span class="badge ok">' + r[3] + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  } else if (ST.tab === 'payroll') {
    if (ST.user.role !== 'owner') {
      body = '<div class="notice warn">بيانات المرتب متاحة لمالك الشركة فقط. حساب مدير القسم لا يرى المرتبات.</div>';
    } else {
      body = '<div class="grid two-col" style="align-items:start">' +
        '<div><div class="card-h" style="padding:0 0 10px;border:0"><h3>قسيمة راتب ' + esc(D.meta.month) + '</h3></div>' +
        '<div class="payslip-row"><span>الراتب الأساسي</span><b>' + money(e.basic) + '</b></div>' +
        '<div class="payslip-row"><span>بدل انتقال</span><b>' + money(e.transport) + '</b></div>' +
        '<div class="payslip-row"><span>بدل سكن</span><b>' + money(e.housing) + '</b></div>' +
        '<div class="payslip-row"><span>إضافي (' + e.overtimeHours + ' ساعة)</span><b>' + money(p.ot) + '</b></div>' +
        '<div class="payslip-row"><span>إجمالي المستحق</span><b>' + money(p.gross) + '</b></div>' +
        '<div class="payslip-row"><span>تأمينات اجتماعية (11%)</span><b>-' + money(p.insurance) + '</b></div>' +
        '<div class="payslip-row"><span>ضريبة كسب عمل (تقديرية)</span><b>-' + money(p.tax) + '</b></div>' +
        '<div class="payslip-row"><span>سلفة مسددة</span><b>-' + money(p.advance) + '</b></div>' +
        '<div class="payslip-total"><span>صافي الراتب</span><span>' + money(p.net) + ' ج.م</span></div></div>' +
        '<div class="notice">كل سطر في القسيمة قابل للتتبع لبنوده وقواعده. الأرقام هنا محسوبة على قواعد تقديرية لأغراض العرض، وليست فاتورة أو مستندًا رسميًا.</div>' +
        '</div>';
    }
  } else if (ST.tab === 'attendance') {
    var days = ['الأحد 21', 'السبت 20', 'الجمعة 19', 'الخميس 18', 'الأربعاء 17', 'الثلاثاء 16'];
    body = '<div class="table-wrap"><table><thead><tr><th>اليوم</th><th>الحضور</th><th>الانصراف</th><th>تأخير</th><th>إضافي</th><th>الحالة</th></tr></thead><tbody>' +
      days.map(function (d, i) {
        var st = i === 0 ? e.attendance : (i === 2 ? 'leave' : (i === 4 ? 'absent' : 'present'));
        return '<tr><td class="name">' + d + '</td><td class="tnum">' + (st === 'present' ? (e.checkIn || '08:00') : '—') + '</td>' +
          '<td class="tnum">' + (st === 'present' ? (e.checkOut || '17:00') : '—') + '</td>' +
          '<td class="tnum">' + (st === 'present' && i === 0 ? e.lateMinutes : (i === 3 ? 12 : 0)) + ' د</td>' +
          '<td class="tnum">' + (st === 'present' && i === 0 ? e.overtimeHours : (i === 1 ? 2 : 0)) + ' س</td>' +
          '<td><span class="badge ' + ATT[st].c + '">' + ATT[st].t + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  } else {
    var annualLeft = 21 - e.annualUsed, casualLeft = 7 - e.casualUsed, sickLeft = 30 - e.sickUsed;
    body = '<div class="grid three-col">' +
      kpi('رصيد الإجازة الاعتيادية', nf(annualLeft), 'من 21 يومًا') +
      kpi('رصيد العارضة', nf(casualLeft), 'من 7 أيام') +
      kpi('رصيد المرضي', nf(sickLeft), 'من 30 يومًا') + '</div>' +
      '<div class="notice teal" style="margin-top:14px">الأرصدة محسوبة على قانون العمل المصري وقواعد الشركة، وتتحدث تلقائيًا مع كل طلب معتمد.</div>';
  }

  return '' +
    '<div class="card"><div class="card-b"><div class="emp-head">' +
      '<div class="emp-av">' + esc(initials(e.name)) + '</div>' +
      '<div style="flex:1;min-width:0"><h2>' + esc(e.name) + '</h2>' +
        '<div class="emp-meta"><span class="mono">' + esc(e.code) + '</span><span>·</span><span>' + esc(e.dept) + '</span><span>·</span><span>' + esc(e.title) + '</span>' +
        '<span class="badge ' + STATUS[e.status].c + '">' + STATUS[e.status].t + '</span></div></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<button class="btn ghost sm" data-act="edit-employee">تعديل البيانات</button>' +
        '<button class="btn ghost sm" data-nav="employees">رجوع للقائمة</button>' +
      '</div></div></div></div>' +
    '<div class="card" style="margin-top:14px"><div class="tabs">' +
      tabs.map(function (t) { return '<button class="tab' + (ST.tab === t[0] ? ' active' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
    '</div><div class="card-b">' + body + '</div></div>';
}
function item(k, v) { return '<div class="item"><dt>' + esc(k) + '</dt><dd>' + v + '</dd></div>'; }

/* ---------------- attendance ---------------- */
function viewAttendance() {
  var list = visible();
  var a = attCounts(list);
  var rows = list.map(function (e) {
    return '<tr data-emp="' + esc(e.code) + '"><td class="name">' + esc(e.name) + '</td><td>' + esc(e.dept) + '</td>' +
      '<td class="tnum">' + (e.checkIn || '—') + '</td><td class="tnum">' + (e.checkOut || '—') + '</td>' +
      '<td class="tnum">' + (e.lateMinutes ? e.lateMinutes + ' د' : '—') + '</td>' +
      '<td class="tnum">' + (e.overtimeHours ? e.overtimeHours + ' س' : '—') + '</td>' +
      '<td><span class="badge ' + ATT[e.attendance].c + '">' + ATT[e.attendance].t + '</span></td></tr>';
  }).join('');
  return '' +
    '<div class="section-head"><h2>حضور اليوم</h2><span class="sub">الأحد 21 ديسمبر 2026 · ' + nf(list.length) + ' موظفًا في النطاق</span></div>' +
    '<div class="grid kpis">' + kpi('حاضر', nf(a.present), 'منهم ' + nf(a.late) + ' متأخر', 'accent') +
      kpi('غائب', nf(a.absent), 'بدون إذن') + kpi('إجازة', nf(a.leave), 'معتمدة') + kpi('موقوف', nf(a.suspended), 'خارج الخدمة مؤقتًا') + '</div>' +
    '<div class="card" style="margin-top:14px"><div class="card-h"><h3>سجل الحضور</h3><span class="spacer"></span>' +
      '<button class="btn ghost sm" data-act="import-attendance">استيراد بصمة Excel</button></div>' +
      '<div class="card-b" style="padding-top:10px"><div class="table-wrap"><table><thead><tr><th>الموظف</th><th>الإدارة</th><th>حضور</th><th>انصراف</th><th>تأخير</th><th>إضافي</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></div>' +
    '<p class="foot-note">في النظام الكامل: استيراد ملف البصمة من أجهزة ZKTeco، ورديات متعددة، وربط مباشر بالمرتب.</p>';
}

/* ---------------- leaves ---------------- */
function pendingLeaves() {
  var base = visible().filter(function (e) { return e.attendance === 'leave'; }).map(function (e) {
    return { name: e.name, dept: e.dept, type: 'اعتيادية', days: 2, from: '2026-12-20', status: 'معتمدة' };
  });
  return ST.extraLeaves.concat(base);
}
function viewLeaves() {
  var list = pendingLeaves();
  var totalAnnual = visible().reduce(function (s, e) { return s + (21 - e.annualUsed); }, 0);
  var rows = list.map(function (l) {
    return '<tr><td class="name">' + esc(l.name) + '</td><td>' + esc(l.dept) + '</td><td>' + esc(l.type) + '</td>' +
      '<td class="tnum">' + nf(l.days) + '</td><td class="tnum">' + fmtDate(l.from) + '</td>' +
      '<td><span class="badge ' + (l.status === 'معتمدة' ? 'ok' : 'warn') + '">' + esc(l.status) + '</span></td></tr>';
  }).join('');
  return '' +
    '<div class="section-head"><h2>الإجازات والأرصدة</h2><span class="sub">' + nf(list.length) + ' طلب هذا الشهر</span></div>' +
    '<div class="grid kpis">' + kpi('أرصدة اعتيادية متاحة', nf(totalAnnual), 'يومًا على مستوى النطاق', 'accent') +
      kpi('طلبات معتمدة', nf(list.filter(function (l) { return l.status === 'معتمدة'; }).length), 'خلال ديسمبر') +
      kpi('طلبات تحتاج اعتماد', nf(list.filter(function (l) { return l.status !== 'معتمدة'; }).length), 'بانتظار المدير') +
      kpi('قواعد الحساب', 'قانون العمل', '21 يومًا اعتيادي · 7 عارضة') + '</div>' +
    '<div class="card" style="margin-top:14px"><div class="card-h"><h3>طلبات الإجازة</h3><span class="spacer"></span>' +
      '<button class="btn teal sm" data-act="new-leave">طلب إجازة جديد</button></div>' +
      '<div class="card-b" style="padding-top:10px">' +
      (list.length ? '<div class="table-wrap"><table><thead><tr><th>الموظف</th><th>الإدارة</th><th>النوع</th><th>الأيام</th><th>من</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">لا توجد طلبات إجازة حاليًا.</div>') +
      '</div></div>' +
      '<p class="foot-note">جرّب «طلب إجازة جديد»: الطلب يُضاف للعرض فقط ويختفي مع إعادة تحميل الصفحة.</p>';
}

/* ---------------- payroll ---------------- */
function viewPayroll() {
  var list = visible();
  var t = totals(list);
  var rows = list.map(function (e) {
    var p = payroll(e);
    return '<tr data-payslip="' + esc(e.code) + '"><td class="name">' + esc(e.name) + '</td><td>' + esc(e.dept) + '</td>' +
      '<td class="tnum">' + money(e.basic) + '</td><td class="tnum">' + money(e.transport + e.housing) + '</td>' +
      '<td class="tnum">' + money(p.ot) + '</td><td class="tnum">' + money(p.insurance) + '</td>' +
      '<td class="tnum">' + money(p.tax) + '</td><td class="tnum"><b>' + money(p.net) + '</b></td></tr>';
  }).join('');
  return '' +
    '<div class="section-head"><h2>مرتبات ' + esc(D.meta.month) + '</h2><span class="sub">' + nf(list.length) + ' موظفًا · صافي ' + money(t.net) + ' ج.م</span></div>' +
    '<div class="grid kpis">' + kpi('إجمالي الأساسي', money(t.basic), 'قبل البدلات', 'accent') +
      kpi('إجمالي المستحق', money(t.gross), 'أساسي وبدلات وإضافي') +
      kpi('تأمينات وضريبة', money(t.ins + t.tax), 'استقطاعات قانونية') +
      kpi('صافي المستحق', money(t.net), 'بعد السلف والاستقطاعات') + '</div>' +
    '<div class="card" style="margin-top:14px"><div class="card-h"><h3>مسير المرتبات</h3><span class="spacer"></span>' +
      '<button class="btn ghost sm" data-act="close-payroll">إقفال الشهر</button>' +
      '<button class="btn ghost sm" data-act="export-payroll">تصدير Excel</button></div>' +
      '<div class="card-b" style="padding-top:10px"><div class="table-wrap"><table><thead><tr><th>الموظف</th><th>الإدارة</th><th>أساسي</th><th>بدلات</th><th>إضافي</th><th>تأمينات</th><th>ضريبة</th><th>صافي</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></div>' +
    '<p class="foot-note">اضغط على أي موظف لعرض قسيمة الراتب سطرًا بسطر. الضريبة والتأمينات هنا محسوبة على قواعد مبسطة لأغراض العرض فقط، وفي النظام الفعلي تُضبط بجداول مؤرخة قابلة للتعديل.</p>';
}

/* ---------------- discipline ---------------- */
function viewDiscipline() {
  var rows = visible().filter(function (e) { return e.lateMinutes > 0 || e.attendance === 'absent'; }).slice(0, 14).map(function (e, i) {
    var kind = e.attendance === 'absent' ? 'غياب بدون إذن' : 'تأخير ' + e.lateMinutes + ' دقيقة';
    var fine = e.attendance === 'absent' ? Math.round((e.basic / 30) * 1) : Math.round((e.basic / 30 / 8) * (e.lateMinutes / 60) * 2);
    return '<tr><td class="name">' + esc(e.name) + '</td><td>' + esc(e.dept) + '</td><td>' + esc(kind) + '</td>' +
      '<td class="tnum">' + fmtDate('2026-12-' + String(21 - (i % 5)).padStart(2, '0')) + '</td>' +
      '<td class="tnum">' + money(fine) + '</td><td><span class="badge ' + (i % 3 === 0 ? 'ok' : 'warn') + '">' + (i % 3 === 0 ? 'تم الخصم' : 'بانتظار الاعتماد') + '</span></td></tr>';
  }).join('');
  return '' +
    '<div class="section-head"><h2>الجزاءات والخصومات</h2><span class="sub">مبنية على التأخير والغياب المسجل</span></div>' +
    '<div class="card"><div class="card-h"><h3>سجل الجزاءات</h3><span class="spacer"></span><button class="btn ghost sm" data-act="new-penalty">تسجيل جزاء</button></div>' +
    '<div class="card-b" style="padding-top:10px"><div class="table-wrap"><table><thead><tr><th>الموظف</th><th>الإدارة</th><th>السبب</th><th>التاريخ</th><th>الخصم</th><th>الحالة</th></tr></thead><tbody>' + rows + '</tbody></table></div></div></div>' +
    '<p class="foot-note">قواعد الخصم قابلة للتعديل من الإعدادات، وكل جزاء يظهر في قسيمة الراتب بنوده.</p>';
}

/* ---------------- settings ---------------- */
function viewSettings() {
  var groups = [
    ['بيانات الشركة', 'الاسم، اللوجو، ترويسة الطباعة، الفروع'],
    ['المستخدمون والصلاحيات', 'مالك، مدير إدارة، أخصائي موارد بشرية، بوابة موظف'],
    ['قواعد المرتبات', 'التأمينات، الضريبة، بدلات ثابتة، سلف'],
    ['قواعد الحضور والإجازات', 'مواعيد الورديات، سماح التأخير، أرصدة القانون'],
    ['الفترات المحاسبية', 'إقفال الشهر، ترحيل الأرصدة، النسخ الاحتياطي']
  ];
  return '' +
    '<div class="section-head"><h2>الإعدادات</h2><span class="sub">متاحة لمالك الشركة فقط</span></div>' +
    '<div class="notice warn">في النسخة التجريبية الإعدادات معطّلة عن التعديل حتى لا تتغير بيانات العرض. النظام الأصلي يسمح بتعديل كل بند مع تسجيل كامل في سجل التدقيق.</div>' +
    '<div class="grid two-col" style="margin-top:14px">' + groups.map(function (g) {
      return '<div class="card"><div class="card-b"><h3 style="font-size:15px">' + esc(g[0]) + '</h3>' +
        '<p class="muted small" style="margin-top:4px">' + esc(g[1]) + '</p>' +
        '<button class="btn ghost sm" style="margin-top:12px" data-act="settings-locked">فتح الإعدادات</button></div></div>';
    }).join('') + '</div>' +
    '<div class="card" style="margin-top:14px"><div class="card-h"><h3>سجل التدقيق</h3><span class="spacer"></span><span class="badge gray">للعرض</span></div>' +
      '<div class="card-b"><div class="table-wrap"><table><thead><tr><th>الوقت</th><th>المستخدم</th><th>الإجراء</th><th>التفصيل</th></tr></thead><tbody>' +
      [['09:12', 'أحمد المالكي', 'اعتماد مرتب', 'مسير ديسمبر 2026'], ['08:55', 'طارق الشامي', 'اعتماد إجازة', 'موظف بإدارة الإنتاج'], ['08:31', 'النظام', 'استيراد بصمة', 'ملف Excel · 58 صفًا']].map(function (r) {
        return '<tr><td class="tnum">' + r[0] + '</td><td class="name">' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td class="muted">' + esc(r[3]) + '</td></tr>';
      }).join('') + '</tbody></table></div></div></div>';
}

/* ---------------- events ---------------- */
document.addEventListener('click', function (ev) {
  var t = ev.target.closest ? ev.target.closest('[data-nav],[data-emp],[data-payslip],[data-tab],[data-act]') : null;
  if (!t) return;

  if (t.hasAttribute('data-nav')) {
    ST.view = t.getAttribute('data-nav'); ST.param = null;
    location.hash = '#/' + ST.view;
    render(); return;
  }
  if (t.hasAttribute('data-tab')) { ST.tab = t.getAttribute('data-tab'); render(); return; }
  if (t.hasAttribute('data-emp')) {
    ST.view = 'employee'; ST.param = t.getAttribute('data-emp'); ST.tab = 'info';
    location.hash = '#/employee/' + ST.param;
    render(); return;
  }
  if (t.hasAttribute('data-payslip')) {
    var e = empByCode(t.getAttribute('data-payslip'));
    var p = payroll(e);
    modal('قسيمة راتب · ' + e.name,
      '<div class="payslip-row"><span>الأساسي</span><b>' + money(e.basic) + '</b></div>' +
      '<div class="payslip-row"><span>بدل انتقال</span><b>' + money(e.transport) + '</b></div>' +
      '<div class="payslip-row"><span>بدل سكن</span><b>' + money(e.housing) + '</b></div>' +
      '<div class="payslip-row"><span>إضافي</span><b>' + money(p.ot) + '</b></div>' +
      '<div class="payslip-row"><span>تأمينات</span><b>-' + money(p.insurance) + '</b></div>' +
      '<div class="payslip-row"><span>ضريبة</span><b>-' + money(p.tax) + '</b></div>' +
      '<div class="payslip-row"><span>سلفة</span><b>-' + money(p.advance) + '</b></div>' +
      '<div class="payslip-total"><span>الصافي</span><span>' + money(p.net) + ' ج.م</span></div>',
      '<button class="btn ghost" data-close>إغلاق</button>');
    return;
  }

  var act = t.getAttribute('data-act');
  if (act === 'logout') { logout(); return; }
  if (act === 'reset') { ST.q = ''; ST.dept = 'all'; ST.status = 'all'; ST.extraLeaves = []; ST.tab = 'info'; render(); toast('تمت إعادة ضبط بيانات العرض'); return; }
  if (act === 'search-focus') { ST.view = 'employees'; location.hash = '#/employees'; render(); var q = $('#q'); if (q) q.focus(); return; }
  if (act === 'new-leave') { newLeaveModal(); return; }
  if (act === 'settings-locked') { demoBlock('تعديل الإعدادات'); return; }
  if (act === 'add-employee') { demoBlock('إضافة موظف'); return; }
  if (act === 'edit-employee') { demoBlock('تعديل البيانات'); return; }
  if (act === 'import-attendance') { demoBlock('استيراد ملف البصمة'); return; }
  if (act === 'export-payroll') { demoBlock('تصدير Excel'); return; }
  if (act === 'close-payroll') { demoBlock('إقفال الشهر'); return; }
  if (act === 'new-penalty') { demoBlock('تسجيل جزاء'); return; }
});

document.addEventListener('input', function (ev) {
  if (ev.target.id === 'q') { ST.q = ev.target.value; var pos = ev.target.selectionStart; render(); var q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }
});
document.addEventListener('change', function (ev) {
  if (ev.target.id === 'dept-filter') { ST.dept = ev.target.value; render(); }
  if (ev.target.id === 'status-filter') { ST.status = ev.target.value; render(); }
});

function newLeaveModal() {
  var first = visible()[0];
  var back = modal('طلب إجازة جديد',
    '<div class="field"><label>الموظف</label><select id="lv-emp">' + visible().slice(0, 40).map(function (e) {
      return '<option value="' + esc(e.code) + '">' + esc(e.name) + ' · ' + esc(e.dept) + '</option>';
    }).join('') + '</select></div>' +
    '<div class="field"><label>نوع الإجازة</label><select id="lv-type"><option>اعتيادية</option><option>عارضة</option><option>مرضية</option></select></div>' +
    '<div class="field"><label>عدد الأيام</label><input id="lv-days" type="number" value="1" min="1" max="30"></div>' +
    '<div class="notice teal" style="margin-top:14px">الطلب سيظهر في الجدول كطلب جديد بانتظار الاعتماد، ولن يُحفظ بعد إغلاق الصفحة.</div>',
    '<button class="btn teal" id="lv-save">إرسال الطلب</button><button class="btn ghost" data-close>إلغاء</button>');
  $('#lv-save', back).addEventListener('click', function () {
    var code = $('#lv-emp', back).value;
    var e = empByCode(code) || first;
    var type = $('#lv-type', back).value;
    var days = Math.max(1, parseInt($('#lv-days', back).value, 10) || 1);
    ST.extraLeaves.unshift({ name: e.name, dept: e.dept, type: type, days: days, from: '2026-12-21', status: 'بانتظار الاعتماد' });
    back.remove();
    render();
    toast('تم إضافة الطلب للعرض (بيانات مؤقتة)');
  });
}

/* ---------------- router + boot ---------------- */
function parseHash() {
  var h = (location.hash || '').replace(/^#\/?/, '');
  if (!h) return;
  var parts = h.split('/');
  var v = parts[0];
  if (['dashboard', 'employees', 'attendance', 'leaves', 'payroll', 'discipline', 'settings', 'employee'].indexOf(v) === -1) return;
  ST.view = v;
  ST.param = parts[1] || null;
  if (v === 'employee') ST.tab = 'info';
}
window.addEventListener('hashchange', function () { parseHash(); if (ST.user) render(); });

parseHash();
render();
