/* ===== أصول — core: state, data helpers, formatting, photos ===== */
const api = window.asool || {};

const S = {
  data: null,
  user: null,
  screen: 'dashboard',
  areaTab: 'all',
  subTab: 'all',
  typeFilter: 'all',
  statusFilter: 'all',
  sortBy: 'newest',
  q: '',
  page: 1,
  unitId: null,
  reqFilter: 'all',
  apptScope: 'upcoming'
};

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());

function blankData() {
  return {
    version: 1,
    areas: [], subAreas: [], owners: [], clients: [], requests: [], units: [], appointments: [], archive: [],
    meta: { createdAt: Date.now() }
  };
}

function normalize(d) {
  const b = blankData();
  const out = Object.assign(b, d || {});
  ['areas','subAreas','owners','clients','requests','units','appointments','archive'].forEach(k => {
    if (!Array.isArray(out[k])) out[k] = [];
  });
  out.units.forEach(u => {
    if (!Array.isArray(u.photos)) u.photos = [];
    if (!Array.isArray(u.videos)) u.videos = [];
    if (typeof u.view !== 'string') u.view = '';
    if (typeof u.stage !== 'string' || !u.stage) u.stage = (u.status === 'sold' ? 'sold' : 'unsold');
    if (u.commissionPct == null || u.commissionPct === '' || isNaN(Number(u.commissionPct))) u.commissionPct = 2;
    if (typeof u.notes !== 'string') u.notes = '';
  });
  out.areas.forEach(a => { if (typeof a.notes !== 'string') a.notes = ''; });
  out.subAreas.forEach(a => { if (typeof a.notes !== 'string') a.notes = ''; });
  out.owners.forEach(a => { if (typeof a.notes !== 'string') a.notes = ''; });
  out.clients.forEach(a => { if (typeof a.notes !== 'string') a.notes = ''; });
  out.requests.forEach(a => { if (typeof a.notes !== 'string') a.notes = ''; });
  out.appointments.forEach(a => { if (typeof a.notes !== 'string') a.notes = ''; if (!Array.isArray(a.history)) a.history = []; });
  return out;
}

/* ---------- formatting ---------- */
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const AR_DAYS = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

function arDigits(s) { return String(s).replace(/\d/g, d => AR_DIGITS[+d]); }
function arNum(n) {
  if (n === null || n === undefined || n === '' || isNaN(n)) return '—';
  return arDigits(new Intl.NumberFormat('en-US').format(Number(n)));
}
function money(n) { return n === null || n === undefined || n === '' ? '—' : arNum(n) + ' ج.م'; }
function moneyShort(n) {
  const v = Number(n) || 0;
  if (v >= 1000000) return arDigits((v / 1000000).toFixed(v >= 10000000 ? 0 : 1)) + ' مليون';
  if (v >= 1000) return arNum(Math.round(v / 1000)) + ' ألف';
  return arNum(v);
}
function fmtDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  return arNum(d) + ' ' + AR_MONTHS[m - 1] + ' ' + arNum(y);
}
function fmtDayMonth(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return '—';
  return arNum(d) + ' ' + AR_MONTHS[m - 1];
}
function weekday(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  return AR_DAYS[new Date(y, m - 1, d).getDay()];
}
function fmtTime(t) {
  if (!t) return '—';
  const [h, mi] = String(t).split(':').map(Number);
  if (isNaN(h)) return String(t);
  const ap = h >= 12 ? 'م' : 'ص';
  let hh = h % 12; if (hh === 0) hh = 12;
  return arDigits(hh) + ':' + arDigits(String(mi || 0).padStart(2, '0')) + ' ' + ap;
}
/* "٢٣ ديسمبر · ٦:٠٠ م" — month, day, hour */
function fmtAppt(date, time) { return fmtDayMonth(date) + ' · ' + fmtTime(time); }
function todayISO() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function nowHHMM() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

/* ---------- lookups ---------- */
const byId = (arr, id) => (arr || []).find(x => x.id === id) || null;
const areaOf = id => byId(S.data.areas, id);
const subOf = id => byId(S.data.subAreas, id);
const ownerOf = id => byId(S.data.owners, id);
const clientOf = id => byId(S.data.clients, id);
const unitOf = id => byId(S.data.units, id);
function subAreasOf(areaId) { return S.data.subAreas.filter(s => s.areaId === areaId); }
function unitsOfArea(areaId) { return S.data.units.filter(u => u.areaId === areaId); }
function apptsOfUnit(unitId) { return S.data.appointments.filter(a => a.unitId === unitId); }
function clientsOfUnit(unitId) {
  const ids = new Set(apptsOfUnit(unitId).map(a => a.clientId).filter(Boolean));
  return S.data.clients.filter(c => ids.has(c.id));
}
function areaName(id) { const a = areaOf(id); return a ? a.name : '—'; }
function subName(id) { const s = subOf(id); return s ? s.name : ''; }
function unitLabel(u) { return u ? (u.code ? u.code + ' — ' + u.title : u.title) : '—'; }

const STATUS_LABEL = { available: 'متاحة', reserved: 'محجوزة', sold: 'مباعة' };
const STAGE_LABEL = { sold: 'تم البيع', unsold: 'لم يتم البيع', ignored: 'مهملة' };
function commissionOf(u) {
  const pct = Number(u && u.commissionPct != null ? u.commissionPct : 2);
  const price = Number(u && u.price ? u.price : 0);
  return Math.round(price * pct) / 100;
}
const STATUS_CLASS = { available: 'available', reserved: 'reserved', sold: 'sold' };
const TYPES = ['شقة','فيلا','مكتب','دوبلكس','محل','أرض','استوديو'];
const FINISHING = ['ألترا لوكس','سوبر لوكس','لوكس','نصف تشطيب','تشطيب عادي','طوب أحمر'];
const CLIENT_STATUS = ['جديد','مهتم','معاينة','تم التعاقد'];
const REQ_STATUS = ['جديد','قيد البحث','تم','مغلق'];
const APPT_STATUS = ['مؤكد','مبدئي','تمت','ملغي'];

/* ---------- unit codes ---------- */
function areaLetter(areaId) {
  const i = S.data.areas.findIndex(a => a.id === areaId);
  return i >= 0 && i < 26 ? String.fromCharCode(65 + i) : 'U';
}
function nextUnitCode(areaId) {
  const letter = areaLetter(areaId);
  const nums = S.data.units
    .map(u => u.code || '')
    .filter(c => c.toUpperCase().startsWith(letter + '-'))
    .map(c => parseInt(c.split('-')[1], 10))
    .filter(n => !isNaN(n));
  const max = nums.length ? Math.max.apply(null, nums) : 100;
  return letter + '-' + (max + 1);
}
function codeTaken(code, exceptId) {
  const c = String(code || '').trim().toLowerCase();
  if (!c) return false;
  return S.data.units.some(u => (u.code || '').toLowerCase() === c && u.id !== exceptId);
}

/* ---------- persistence ---------- */
async function commit() {
  S.data.meta.updatedAt = Date.now();
  await api.saveData(S.data);
}

/* ---------- photos ---------- */
function photoUrl(name) { return 'asool-media://photos/' + encodeURIComponent(name); }

function downscale(file, maxSide, quality) {
  maxSide = maxSide || 1600; quality = quality || 0.85;
  return createImageBitmap(file).then(bmp => {
    const w = bmp.width, h = bmp.height;
    const scale = Math.min(1, maxSide / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bmp, 0, 0, cw, ch);
    return new Promise(res => canvas.toBlob(b => res(b), 'image/jpeg', quality));
  });
}

async function addPhotoFiles(files, currentPhotos, max) {
  const list = Array.from(files || []);
  const added = [];
  for (const f of list) {
    if ((currentPhotos.length + added.length) >= max) {
      toast('الحد الأقصى ' + arNum(max) + ' صورة للوحدة', 'err');
      break;
    }
    if (f.type && !/^image\//.test(f.type)) continue;
    try {
      const blob = await downscale(f);
      const buf = await blob.arrayBuffer();
      const name = await api.addPhoto(buf);
      if (name) added.push(name);
    } catch (e) {
      console.error('photo add failed', e);
      toast('تعذر إضافة الصورة: ' + (f.name || ''), 'err');
    }
  }
  return added;
}

/* ---------- icons ---------- */
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  units: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/>',
  areas: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
  requests: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 8h9M8 12h6"/>',
  clients: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M17 11a3 3 0 1 0-1.5-5.6"/><path d="M18 20c0-2.4-1-4.2-2.6-5.1"/>',
  owners: '<circle cx="12" cy="8" r="3.4"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
  appts: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M9 15h2M13 15h2"/>',
  reports: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  download: '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 21h16"/>',
  edit: '<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16z"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 14h10l1-14"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>',
  camera: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13.5" r="3.4"/>',
  phone: '<path d="M6 3h3l2 5-2.2 1.4a12 12 0 0 0 5.8 5.8L16 13l5 2v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.2 2 2 0 0 1 6 3z"/>',
  note: '<path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  postpone: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 8v4l3 2"/>',
  check: '<path d="m4 12 5 5L20 6"/>'
};
function icon(name, size) {
  const s = size || 17;
  return '<svg class="ico" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || '') + '</svg>';
}

/* ---------- search ---------- */
function norm(s) { return String(s == null ? '' : s).toLowerCase().trim(); }
function has(hay, q) { return norm(hay).indexOf(q) !== -1; }

function globalSearch(q) {
  const query = norm(q);
  if (!query) return null;
  const res = { units: [], areas: [], subAreas: [], owners: [], clients: [], requests: [], appointments: [] };
  S.data.units.forEach(u => {
    const o = ownerOf(u.ownerId);
    const hay = [u.code, u.title, u.notes, areaName(u.areaId), subName(u.subAreaId), u.type, u.finishing, u.price, o && o.name, o && o.phone].join(' ');
    if (has(hay, query)) res.units.push(u);
  });
  S.data.areas.forEach(a => { if (has([a.name, a.notes].join(' '), query)) res.areas.push(a); });
  S.data.subAreas.forEach(a => { if (has([a.name, a.notes, areaName(a.areaId)].join(' '), query)) res.subAreas.push(a); });
  S.data.owners.forEach(o => { if (has([o.name, o.phone, o.whatsapp, o.notes].join(' '), query)) res.owners.push(o); });
  S.data.clients.forEach(c => { if (has([c.name, c.phone, c.notes, c.status].join(' '), query)) res.clients.push(c); });
  S.data.requests.forEach(r => { if (has([r.name, r.phone, r.specs, r.areaName, r.budget, r.notes, r.status].join(' '), query)) res.requests.push(r); });
  S.data.appointments.forEach(a => {
    const u = unitOf(a.unitId), c = clientOf(a.clientId);
    if (has([a.clientName, a.notes, u && u.code, u && u.title, c && c.name, a.date, a.time].join(' '), query)) res.appointments.push(a);
  });
  return res;
}


/* ===== v1.1 — value search (price / rooms / size / area) ===== */
const AR_DIGITS_STR = '٠١٢٣٤٥٦٧٨٩';
function toLatinDigits(x) {
  return String(x == null ? '' : x).replace(/[٠-٩]/g, d => String(AR_DIGITS_STR.indexOf(d)));
}
function normalizeArabic(x) {
  return toLatinDigits(x)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[،,٫]/g, ' ').replace(/[٠-٩]/g, d => d)
    .replace(/\s+/g, ' ')
    .trim().toLowerCase();
}

function parseValueQuery(raw) {
  const q = normalizeArabic(raw);
  const out = { price: null, near: false, rooms: null, size: null, areaId: null, areaName: '', text: '', raw: String(raw || '') };
  let rest = ' ' + q + ' ';

  // area / sub-area names
  for (const a of S.data.areas) {
    const nm = normalizeArabic(a.name);
    if (nm && rest.indexOf(nm) !== -1) { out.areaId = a.id; out.areaName = a.name; rest = rest.split(nm).join(' '); break; }
  }

  let m;
  if ((m = rest.match(/(\d+)\s*(?:غرفه|غرف|اوضه|اوض|غرفه نوم)/))) { out.rooms = Number(m[1]); rest = rest.replace(m[0], ' '); }
  if ((m = rest.match(/(\d+)\s*(?:متر مربع|متر|م2|م)(?=\s|$)/))) { out.size = Number(m[1]); rest = rest.replace(m[0], ' '); }

  const half = /(ونص|ونصف|نصف)/;
  if ((m = rest.match(/(\d+(?:[.,]\d+)?)\s*(?:مليون|مليونين)/))) {
    out.price = Math.round(parseFloat(m[1].replace(',', '.')) * 1000000);
    if (half.test(rest)) out.price += 500000;
    rest = rest.replace(m[0], ' ').replace(/ونص|ونصف/g, ' ');
  } else if (/(^|\s)(مليونين|مليونان)(\s|$)/.test(rest)) {
    out.price = 2000000 + (half.test(rest) ? 500000 : 0);
    rest = rest.replace(/مليونين|مليونان/g, ' ').replace(/ونص|ونصف/g, ' ');
  } else if (/(^|\s)(نص|نصف)\s*مليون(\s|$)/.test(rest)) {
    out.price = 500000; rest = rest.replace(/(نص|نصف)\s*مليون/g, ' ');
  } else if (/(^|\s)مليون(\s|$)/.test(rest)) {
    out.price = 1000000 + (half.test(rest) ? 500000 : 0);
    rest = rest.replace(/(^|\s)مليون(\s|$)/g, ' ').replace(/ونص|ونصف/g, ' ');
  } else if ((m = rest.match(/(\d+(?:[.,]\d+)?)\s*(?:الف|ألف)/))) {
    out.price = Math.round(parseFloat(m[1].replace(',', '.')) * 1000);
    rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(?:^|\s)(\d{5,})(?=\s|$)/))) {
    out.price = Number(m[1]); rest = rest.replace(m[0], ' ');
  } else if ((m = rest.match(/(?:^|\s)(\d{2,4})\s*$/))) {
    if (out.rooms == null && out.size == null) { out.price = Number(m[1]); rest = rest.replace(m[0], ' '); }
  }

  out.text = rest.replace(/\s+/g, ' ').trim();
  return out;
}

function unitsByValue(v) {
  const match = (u, priceLo, priceHi) => {
    if (v.areaId && u.areaId !== v.areaId) return false;
    if (v.rooms != null && Number(u.rooms) !== v.rooms) return false;
    if (v.size != null && Number(u.size) !== v.size) return false;
    if (v.price != null) {
      const p = Number(u.price) || 0;
      if (p < priceLo || p > priceHi) return false;
    }
    if (v.text) {
      const o = ownerOf(u.ownerId);
      const hay = normalizeArabic([u.code, u.title, u.notes, u.view, areaName(u.areaId), subName(u.subAreaId), u.type, u.finishing, o && o.name].join(' '));
      if (hay.indexOf(v.text) === -1) return false;
    }
    return true;
  };
  let list = S.data.units.filter(u => match(u, v.price, v.price));
  if (!list.length && v.price != null) {
    const lo = v.price * 0.95, hi = v.price * 1.05;
    list = S.data.units.filter(u => match(u, lo, hi));
    v.near = list.length > 0;
  }
  return list;
}

function hasValueCriteria(v) {
  return v.price != null || v.rooms != null || v.size != null || (v.areaId != null && !v.text);
}

/* overrides the text-only search above (function declarations: last one wins) */
function globalSearch(raw) {
  const q = normalizeArabic(raw);
  if (!q) return null;
  const v = parseValueQuery(raw);
  const byValue = hasValueCriteria(v);
  const res = { units: [], areas: [], subAreas: [], owners: [], clients: [], requests: [], appointments: [], value: v, byValue: byValue };
  if (byValue) res.units = unitsByValue(v);
  else res.units = S.data.units.filter(u => {
    const o = ownerOf(u.ownerId);
    const hay = normalizeArabic([u.code, u.title, u.notes, u.view, areaName(u.areaId), subName(u.subAreaId), u.type, u.finishing, u.price, o && o.name, o && o.phone].join(' '));
    return hay.indexOf(q) !== -1;
  });
  S.data.areas.forEach(a => { if (normalizeArabic([a.name, a.notes].join(' ')).indexOf(q) !== -1) res.areas.push(a); });
  S.data.subAreas.forEach(a => { if (normalizeArabic([a.name, a.notes, areaName(a.areaId)].join(' ')).indexOf(q) !== -1) res.subAreas.push(a); });
  S.data.owners.forEach(o => { if (normalizeArabic([o.name, o.phone, o.whatsapp, o.notes].join(' ')).indexOf(q) !== -1) res.owners.push(o); });
  S.data.clients.forEach(c => { if (normalizeArabic([c.name, c.phone, c.notes, c.status].join(' ')).indexOf(q) !== -1) res.clients.push(c); });
  S.data.requests.forEach(r => { if (normalizeArabic([r.name, r.phone, r.specs, r.areaName, r.budget, r.notes, r.status].join(' ')).indexOf(q) !== -1) res.requests.push(r); });
  S.data.appointments.forEach(a => {
    const u = unitOf(a.unitId), c = clientOf(a.clientId);
    if (normalizeArabic([a.clientName, a.notes, u && u.code, u && u.title, c && c.name, a.date, a.time].join(' ')).indexOf(q) !== -1) res.appointments.push(a);
  });
  return res;
}


/* ===== v1.1 — videos ===== */
async function addVideoFiles(files, currentVideos, max) {
  const list = Array.from(files || []);
  const added = [];
  for (const f of list) {
    if ((currentVideos.length + added.length) >= max) {
      toast('الحد الأقصى ' + arNum(max) + ' فيديو للوحدة', 'err');
      break;
    }
    if (f.type && !/^video\//.test(f.type)) { toast('الملف مش فيديو: ' + f.name, 'err'); continue; }
    if (f.size > 300 * 1024 * 1024) { toast('الفيديو أكبر من ٣٠٠ ميجا: ' + f.name, 'err'); continue; }
    try {
      const buf = await f.arrayBuffer();
      const name = await api.addVideo({ name: f.name, data: buf });
      if (name) added.push(name);
    } catch (e) {
      console.error('video add failed', e);
      toast('تعذر إضافة الفيديو: ' + (f.name || ''), 'err');
    }
  }
  return added;
}
