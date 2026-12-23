/* ===== أصول — app shell, routing, login ===== */
const NAV = [
  { id: 'dashboard', label: 'النظرة العامة', icon: 'dashboard' },
  { id: 'units', label: 'الوحدات', icon: 'units', count: () => S.data.units.length },
  { id: 'areas', label: 'المناطق', icon: 'areas', count: () => S.data.areas.length },
  { id: 'requests', label: 'طلبات العملاء', icon: 'requests', count: () => S.data.requests.length },
  { id: 'clients', label: 'العملاء', icon: 'clients', count: () => S.data.clients.length },
  { id: 'owners', label: 'الملاك', icon: 'owners', count: () => S.data.owners.length },
  { id: 'appointments', label: 'إدارة المعاينات', icon: 'appts', count: () => S.data.appointments.filter(a => a.date >= todayISO()).length },
  { id: 'archive', label: 'الأرشيف', icon: 'folder', count: () => (S.data.archive || []).length },
  { id: 'reports', label: 'التقارير', icon: 'reports' },
  { id: 'settings', label: 'الإعدادات', icon: 'lock' }
];

function renderNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = NAV.map(n => {
    const active = S.screen === n.id || (n.id === 'units' && S.screen === 'unit');
    const c = n.count ? n.count() : null;
    return '<button class="nav-item' + (active ? ' active' : '') + '" data-testid="nav-' + n.id + '" onclick="go(\'' + n.id + '\')">' +
      icon(n.icon) + '<span>' + n.label + '</span>' + (c !== null ? '<span class="count">' + arNum(c) + '</span>' : '') + '</button>';
  }).join('');
}

function go(screen, arg) {
  S.screen = screen;
  if (screen === 'unit') { S.unitId = arg; galIndex = 0; }
  if (screen !== 'search') { S.q = ''; const inp = document.getElementById('global-search'); if (inp) inp.value = ''; }
  render();
}

function render() {
  if (!S.data) return;
  renderNav();
  let html = '';
  switch (S.screen) {
    case 'units': html = renderUnits(); break;
    case 'unit': html = renderUnit(); break;
    case 'areas': html = renderAreas(); break;
    case 'requests': html = renderRequests(); break;
    case 'clients': html = renderClients(); break;
    case 'owners': html = renderOwners(); break;
    case 'appointments': html = renderAppointments(); break;
    case 'archive': html = renderArchive(); break;
    case 'reports': html = renderReports(); break;
    case 'settings': html = renderSettings(); break;
    case 'search': html = renderSearch(); break;
    default: html = renderDashboard();
  }
  document.getElementById('view').innerHTML = html;
  if (S.screen === 'settings') refreshAiKeyStatus();
  const box = document.querySelector('.search-box');
  if (box) box.classList.toggle('filled', !!document.getElementById('global-search').value);
}

/* ---------- login / setup ---------- */
function showLoginView() {
  document.getElementById('login').classList.remove('hidden');
  document.getElementById('shell').hidden = true;
}
function showAppView() {
  document.getElementById('login').classList.add('hidden');
  document.getElementById('shell').hidden = false;
}

function heroStats(counts) {
  const el = document.getElementById('hero-stats');
  if (!el) return;
  el.innerHTML = [
    [arNum(counts.units || 0), 'وحدة مسجلة'],
    [arNum(counts.areas || 0), 'منطقة'],
    [arNum(counts.clients || 0), 'عميل'],
    [arNum(counts.appointments || 0), 'معاينة']
  ].map(x => '<div class="hero-stat"><div class="n">' + x[0] + '</div><div class="l">' + x[1] + '</div></div>').join('');
}

async function boot() {
  const st = await api.authStatus();
  const ver = document.getElementById('ver');
  if (ver) ver.textContent = arDigits(st.version || '1.0');
  heroStats(st.counts || {});
  const loginForm = document.getElementById('login-form');
  const setupForm = document.getElementById('setup-form');
  if (st.needsSetup) {
    loginForm.hidden = true; setupForm.hidden = false;
    document.getElementById('setup-user').focus();
  } else {
    loginForm.hidden = false; setupForm.hidden = true;
    if (st.remember && st.username) document.getElementById('login-user').value = st.username;
    document.getElementById('login-pass').focus();
  }
  document.getElementById('user-name').textContent = st.remember && st.username ? st.username : 'المدير';
  document.getElementById('avatar').textContent = ((st.remember && st.username) || 'م').slice(0, 1);
}

document.getElementById('login-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = document.getElementById('login-err');
  err.textContent = '';
  const username = document.getElementById('login-user').value.trim();
  const password = document.getElementById('login-pass').value;
  if (!username || !password) { err.textContent = 'اكتب اسم المستخدم وكلمة المرور'; return; }
  const r = await api.login({ username, password, remember: document.getElementById('login-remember').checked });
  if (!r.ok) { err.textContent = r.error || 'بيانات الدخول غير صحيحة'; return; }
  await enterApp(username);
});

document.getElementById('setup-form').addEventListener('submit', async ev => {
  ev.preventDefault();
  const err = document.getElementById('setup-err');
  err.textContent = '';
  const username = document.getElementById('setup-user').value.trim();
  const p1 = document.getElementById('setup-pass').value;
  const p2 = document.getElementById('setup-pass2').value;
  if (username.length < 2) { err.textContent = 'اسم المستخدم قصير'; return; }
  if (p1.length < 4) { err.textContent = 'كلمة المرور لازم ٤ حروف على الأقل'; return; }
  if (p1 !== p2) { err.textContent = 'كلمتا المرور غير متطابقتين'; return; }
  const r = await api.setup({ username, password: p1 });
  if (!r.ok) { err.textContent = r.error || 'تعذر إنشاء الحساب'; return; }
  document.getElementById('user-name').textContent = username;
  document.getElementById('avatar').textContent = username.slice(0, 1);
  openModal({
    title: 'كود الاستعادة',
    sub: 'احفظ الكود ده — هو الطريقة الوحيدة لاستعادة الدخول لو نسيت كلمة المرور',
    backdropClose: false,
    body: '<div class="recovery" data-testid="recovery-code">' + esc(r.recoveryCode) + '</div>' +
      '<div class="hint" style="margin-top:10px;text-align:center">مكتوب كمان في ملف <b>auth.json</b> داخل مجلد البيانات.</div>',
    actions: [
      { label: 'نسخ الكود', cls: 'ghost', testid: 'copy-recovery', onClick: () => { navigator.clipboard.writeText(r.recoveryCode); toast('تم نسخ الكود'); } },
      { label: 'دخل التطبيق', cls: 'gold', testid: 'after-setup', primary: true, onClick: async c => { c(); await enterApp(username); } }
    ]
  });
});

document.getElementById('forgot-btn').addEventListener('click', () => {
  formModal({
    title: 'استعادة كلمة المرور',
    sub: 'اكتب كود الاستعادة اللي ظهر أول مرة، وحدد كلمة مرور جديدة',
    values: { code: '', password: '', password2: '' },
    fields: [
      { key: 'code', label: 'كود الاستعادة', required: true, span: 2, placeholder: 'XXXX-XXXX-XX' },
      { key: 'password', label: 'كلمة المرور الجديدة', required: true },
      { key: 'password2', label: 'تأكيد كلمة المرور', required: true }
    ],
    saveLabel: 'تغيير كلمة المرور',
    onSave: async v => {
      if (v.password.length < 4) throw new Error('كلمة المرور لازم ٤ حروف على الأقل');
      if (v.password !== v.password2) throw new Error('كلمتا المرور غير متطابقتين');
      const r = await api.reset({ code: v.code, password: v.password });
      if (!r.ok) throw new Error(r.error || 'الكود غير صحيح');
      toast('تم تغيير كلمة المرور — سجّل الدخول');
      document.getElementById('login-pass').value = '';
      document.getElementById('login-pass').focus();
    }
  });
});

async function enterApp(username) {
  const data = await api.loadData();
  if (!data) { toast('تعذر تحميل البيانات', 'err'); return; }
  S.data = normalize(data);
  S.user = username;
  S.screen = 'dashboard';
  S.areaTab = 'all'; S.subTab = 'all'; S.typeFilter = 'all'; S.statusFilter = 'all'; S.q = '';
  document.getElementById('user-name').textContent = username;
  document.getElementById('avatar').textContent = (username || 'م').slice(0, 1);
  showAppView();
  render();
}

document.getElementById('btn-lock').addEventListener('click', async () => {
  await api.lock();
  S.data = null; S.user = null;
  document.getElementById('login-pass').value = '';
  showLoginView();
  const st = await api.authStatus();
  if (st.username) document.getElementById('login-user').value = st.username;
  document.getElementById('login-pass').focus();
});

document.getElementById('btn-folder').addEventListener('click', () => api.openDataFolder());
document.getElementById('btn-add-quick').addEventListener('click', () => openUnitForm());

const searchInput = document.getElementById('global-search');
searchInput.addEventListener('input', () => {
  const v = searchInput.value.trim();
  document.querySelector('.search-box').classList.toggle('filled', !!searchInput.value);
  if (!v) { if (S.screen === 'search') { S.q = ''; go('units'); } return; }
  S.q = v; S.screen = 'search'; render();
});
document.getElementById('search-clear').addEventListener('click', () => {
  searchInput.value = ''; S.q = ''; document.querySelector('.search-box').classList.remove('filled');
  go('units');
});
function clearSearch() { searchInput.value = ''; S.q = ''; go('units'); }

/* keyboard: Esc closes top modal */
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape') {
    const layers = document.querySelectorAll('.modal-layer');
    if (layers.length) layers[layers.length - 1].remove();
    if (!document.querySelector('.modal-layer')) document.getElementById('modal-root').classList.remove('open');
  }
});

/* test hook for the automated end-to-end run */
window.__asoolTest = {
  state: () => S.data,
  screen: () => S.screen,
  counts: () => ({
    areas: S.data.areas.length, subAreas: S.data.subAreas.length, units: S.data.units.length,
    owners: S.data.owners.length, clients: S.data.clients.length, requests: S.data.requests.length,
    appointments: S.data.appointments.length
  }),
  addPhotos: (files, unitId) => addPhotosToUnit(unitId),
  go, render
};

boot();
