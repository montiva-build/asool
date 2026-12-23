/* ===== أصول — screens: dashboard, units, unit page ===== */
function statusBadge(st) {
  const k = STATUS_CLASS[st] || 'neutral';
  return '<span class="badge ' + k + '">' + esc(STATUS_LABEL[st] || '—') + '</span>';
}
function notesBlock(text, emptyText) {
  const t = String(text || '').trim();
  if (!t) return '<div class="notes-block empty-note">' + esc(emptyText || 'لا توجد ملاحظات') + '</div>';
  return '<div class="notes-block">' + esc(t) + '</div>';
}
function nextApptOf(unitId) {
  const list = apptsOfUnit(unitId).filter(a => a.date >= todayISO()).sort(byAppt);
  return list[0] || null;
}
function byAppt(a, b) { return (a.date + ' ' + (a.time || '')).localeCompare(b.date + ' ' + (b.time || '')); }

/* ---------------- dashboard ---------------- */
function renderDashboard() {
  const d = S.data;
  const units = d.units;
  const avail = units.filter(u => u.status === 'available').length;
  const reserved = units.filter(u => u.status === 'reserved').length;
  const sold = units.filter(u => u.status === 'sold').length;
  const invValue = units.filter(u => u.status !== 'sold').reduce((s, u) => s + (Number(u.price) || 0), 0);
  const week = new Date(); week.setDate(week.getDate() + 7);
  const weekISO = week.toISOString().slice(0, 10);
  const apptsWeek = d.appointments.filter(a => a.date >= todayISO() && a.date <= weekISO).length;
  const openRequests = d.requests.filter(r => r.status === 'جديد' || r.status === 'قيد البحث').length;

  const areaBars = d.areas.map(a => ({ name: a.name, n: unitsOfArea(a.id).length })).sort((x, y) => y.n - x.n);
  const maxN = Math.max(1, ...areaBars.map(a => a.n));

  const upcoming = d.appointments.filter(a => a.date >= todayISO()).sort(byAppt).slice(0, 7);
  const recent = units.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6);

  let html = '<div class="page-head"><div><h1>النظرة العامة</h1>' +
    '<div class="sub">' + arNum(units.length) + ' وحدة في ' + arNum(d.areas.length) + ' مناطق · ' + arNum(avail) + ' متاحة</div></div>' +
    '<div class="head-actions"><button class="btn gold" data-testid="dash-add-unit" onclick="openUnitForm()">' + icon('plus') + ' إضافة وحدة</button>' +
    '<button class="btn ghost" onclick="go(\'units\')">كل الوحدات</button></div></div>';

  html += '<div class="stats">' +
    stat('الوحدات', arNum(units.length), arNum(avail) + ' متاحة · ' + arNum(reserved) + ' محجوزة · ' + arNum(sold) + ' مباعة') +
    stat('قيمة المخزون', moneyShort(invValue), 'إجمالي أسعار الوحدات غير المباعة', true) +
    stat('معاينات هذا الأسبوع', arNum(apptsWeek), 'إجمالي ' + arNum(d.appointments.length) + ' معاينة مسجلة') +
    stat('طلبات العملاء', arNum(d.requests.length), arNum(openRequests) + ' مفتوحة') +
    stat('العملاء', arNum(d.clients.length), arNum(d.owners.length) + ' مالك مسجل') +
    '</div>';

  html += '<div class="two-col">';
  html += '<div class="card"><div class="card-title">' + icon('units') + ' أحدث الوحدات<span class="right">اضغط أي وحدة لفتحها</span></div>';
  if (!recent.length) html += '<div class="empty"><h3>لا توجد وحدات بعد</h3><div>ابدأ بإضافة منطقة ثم وحدة.</div></div>';
  else {
    html += '<div class="mini-list">' + recent.map(u =>
      '<div class="mini-row" data-testid="dash-unit-' + u.id + '" onclick="go(\'unit\',\'' + u.id + '\')">' +
      '<span class="code-cell">' + esc(u.code || '—') + '</span>' +
      '<span class="t">' + esc(u.title) + '</span>' +
      '<span class="m">' + esc(areaName(u.areaId)) + (u.subAreaId ? ' · ' + esc(subName(u.subAreaId)) : '') + '</span>' +
      '<span class="m">' + money(u.price) + '</span>' +
      statusBadge(u.status) + '</div>').join('') + '</div>';
  }
  html += '</div>';

  html += '<div class="card"><div class="card-title">' + icon('areas') + ' الوحدات حسب المنطقة</div>';
  if (!areaBars.length) html += '<div class="muted small">لا توجد مناطق بعد.</div>';
  else html += areaBars.map(a =>
    '<div class="bar-row"><span class="nm">' + esc(a.name) + '</span><span class="bar"><i style="width:' +
    Math.round((a.n / maxN) * 100) + '%"></i></span><span class="v">' + arNum(a.n) + '</span></div>').join('');
  html += '<div style="height:14px"></div><div class="card-title">' + icon('appts') + ' أقرب المعاينات</div>';
  if (!upcoming.length) html += '<div class="muted small">لا توجد معاينات قادمة.</div>';
  else html += upcoming.map(a => {
    const u = unitOf(a.unitId);
    return '<div class="mini-row" onclick="go(\'appointments\')"><span class="m" style="color:var(--gold2)">' + esc(fmtAppt(a.date, a.time)) + '</span>' +
      '<span class="t">' + esc(a.clientName || (clientOf(a.clientId) || {}).name || '—') + '</span>' +
      '<span class="m">' + esc(u ? (u.code || u.title) : '—') + '</span></div>';
  }).join('');
  html += '</div></div>';

  return html;
}
function stat(label, n, sub, gold) {
  return '<div class="stat' + (gold ? ' gold' : '') + '"><div class="l">' + esc(label) + '</div><div class="n">' + esc(n) + '</div><div class="s">' + esc(sub) + '</div></div>';
}

/* ---------------- units list ---------------- */
function filteredUnits() {
  let list = S.data.units.slice();
  if (S.areaTab !== 'all') list = list.filter(u => u.areaId === S.areaTab);
  if (S.subTab !== 'all') list = list.filter(u => u.subAreaId === S.subTab);
  if (S.typeFilter !== 'all') list = list.filter(u => u.type === S.typeFilter);
  if (S.statusFilter !== 'all') list = list.filter(u => u.status === S.statusFilter);
  if (S.q) list = list.filter(u => {
    const o = ownerOf(u.ownerId);
    return has([u.code, u.title, u.notes, areaName(u.areaId), subName(u.subAreaId), u.type, o && o.name].join(' '), norm(S.q));
  });
  if (S.sortBy === 'newest') list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  else if (S.sortBy === 'price-desc') list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
  else if (S.sortBy === 'price-asc') list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
  else if (S.sortBy === 'code') list.sort((a, b) => String(a.code).localeCompare(String(b.code)));
  return list;
}

function renderUnits() {
  const d = S.data;
  const all = d.units;
  const list = filteredUnits();
  const avail = all.filter(u => u.status === 'available').length;

  let html = '<div class="page-head"><div><h1>الوحدات</h1><div class="sub">' +
    arNum(all.length) + ' وحدة في ' + arNum(d.areas.length) + ' مناطق · ' + arNum(avail) + ' متاحة</div></div>' +
    '<div class="head-actions">' +
    '<button class="btn gold" data-testid="add-unit" onclick="openUnitForm()">' + icon('plus') + ' إضافة وحدة</button>' +
    '<button class="btn ghost" data-testid="export-units" onclick="exportUnitsCsv()">' + icon('download') + ' تصدير كشف</button>' +
    '</div></div>';

  html += '<div class="tabs" data-testid="area-tabs">';
  html += '<button class="tab' + (S.areaTab === 'all' ? ' active' : '') + '" data-testid="tab-area-all" onclick="setAreaTab(\'all\')">كل المناطق <span class="n">' + arNum(all.length) + '</span></button>';
  d.areas.forEach(a => {
    const n = unitsOfArea(a.id).length;
    html += '<button class="tab' + (S.areaTab === a.id ? ' active' : '') + '" data-testid="tab-area-' + a.id + '" onclick="setAreaTab(\'' + a.id + '\')">' +
      esc(a.name) + ' <span class="n">' + arNum(n) + '</span></button>';
  });
  if (!d.areas.length) html += '<span class="muted small" style="align-self:center">أضف منطقة من تبويب المناطق</span>';
  html += '</div>';

  const subs = S.areaTab === 'all' ? [] : subAreasOf(S.areaTab);
  if (subs.length) {
    html += '<div class="chips" style="margin-bottom:14px">' +
      '<button class="chip sm' + (S.subTab === 'all' ? ' active' : '') + '" onclick="setSubTab(\'all\')">كل الوحدات</button>' +
      subs.map(s => '<button class="chip sm' + (S.subTab === s.id ? ' active' : '') + '" data-testid="chip-sub-' + s.id + '" onclick="setSubTab(\'' + s.id + '\')">' + esc(s.name) + ' <span class="muted tiny">' + arNum(unitsOfArea(s.areaId).filter(u => u.subAreaId === s.id).length) + '</span></button>').join('') +
      '</div>';
  }

  html += '<div class="filters">' +
    '<select class="mini" data-testid="filter-type" onchange="S.typeFilter=this.value;render()">' +
    '<option value="all"' + (S.typeFilter === 'all' ? ' selected' : '') + '>كل الأنواع</option>' +
    TYPES.map(t => '<option value="' + esc(t) + '"' + (S.typeFilter === t ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select>' +
    '<select class="mini" data-testid="filter-status" onchange="S.statusFilter=this.value;render()">' +
    '<option value="all"' + (S.statusFilter === 'all' ? ' selected' : '') + '>كل الحالات</option>' +
    ['available', 'reserved', 'sold'].map(k => '<option value="' + k + '"' + (S.statusFilter === k ? ' selected' : '') + '>' + STATUS_LABEL[k] + '</option>').join('') + '</select>' +
    '<span class="spacer"></span>' +
    '<select class="mini" data-testid="sort-by" onchange="S.sortBy=this.value;render()">' +
    [['newest', 'الأحدث إضافة'], ['price-desc', 'السعر: الأعلى'], ['price-asc', 'السعر: الأقل'], ['code', 'الكود']]
      .map(o => '<option value="' + o[0] + '"' + (S.sortBy === o[0] ? ' selected' : '') + '>ترتيب: ' + o[1] + '</option>').join('') + '</select>' +
    '</div>';

  if (!list.length) {
    html += '<div class="empty"><h3>' + (all.length ? 'لا توجد وحدات مطابقة للفلتر' : 'لا توجد وحدات بعد') + '</h3>' +
      '<div>اضغط «إضافة وحدة» لتسجيل أول وحدة.</div></div>';
  } else {
    html += '<div class="grid" data-testid="units-grid">' + list.map(unitCard).join('') + '</div>';
    html += '<div class="list-foot"><span>' + arNum(list.length) + ' وحدة معروضة</span>' +
      '<span>إجمالي قيمة المعروض: <b class="gold">' + money(list.reduce((s, u) => s + (Number(u.price) || 0), 0)) + '</b></span></div>';
  }
  return html;
}

function unitCard(u) {
  const photo = u.photos && u.photos[0] ? 'background-image:url(\'' + photoUrl(u.photos[0]) + '\')' : '';
  const o = ownerOf(u.ownerId);
  const ap = nextApptOf(u.id);
  const specs = [
    u.size ? arNum(u.size) + ' م²' : '',
    u.rooms ? arNum(u.rooms) + ' غرف' : '',
    u.bathrooms ? arNum(u.bathrooms) + ' حمام' : '',
    u.view || '',
    u.finishing || ''
  ].filter(Boolean);
  return '<article class="ucard" data-testid="unit-card-' + u.id + '" onclick="go(\'unit\',\'' + u.id + '\')">' +
    '<div class="ucard-photo" style="' + photo + '">' +
      (u.photos && u.photos.length ? '' : '<div class="ph-empty">' + icon('camera', 22) + ' لا توجد صور</div>') +
      '<span>' + statusBadge(u.status) + '</span>' +
      (u.photos && u.photos.length ? '<span class="photo-count">' + arNum(u.photos.length) + ' صورة' + (u.videos && u.videos.length ? ' · ' + arNum(u.videos.length) + ' فيديو' : '') + '</span>' : (u.videos && u.videos.length ? '<span class="photo-count">' + arNum(u.videos.length) + ' فيديو</span>' : '')) +
    '</div>' +
    '<div class="ucard-body">' +
      '<div class="ucard-top"><span class="code">' + esc(u.code || '—') + '</span><h3>' + esc(u.title) + '</h3></div>' +
      '<div class="price">' + money(u.price) + '</div>' +
      (specs.length ? '<div class="specs">' + specs.map(s => '<span>' + esc(s) + '</span>').join('') + '</div>' : '') +
      (u.notes ? '<div class="ucard-note">' + esc(u.notes) + '</div>' : '') +
      '<div class="ucard-foot"><span>' + esc(o ? o.name : 'بدون مالك') + '</span>' +
        '<span>' + (ap ? 'معاينة ' + esc(fmtAppt(ap.date, ap.time)) : 'لا معاينات قادمة') + '</span></div>' +
      (u.status !== 'sold' ? '<div class="ucard-sold"><button class="btn small ghost" data-testid="card-sold-' + u.id + '" onclick="event.stopPropagation();markUnitSold(\'' + u.id + '\')">' + icon('check', 12) + ' تم البيع</button></div>' : '') +
    '</div></article>';
}

function setAreaTab(id) { S.areaTab = id; S.subTab = 'all'; render(); }
function setSubTab(id) { S.subTab = id; render(); }

/* ---------------- unit page ---------------- */
let galIndex = 0;
function renderUnit() {
  const u = unitOf(S.unitId);
  if (!u) return '<div class="empty"><h3>الوحدة غير موجودة</h3><button class="btn ghost" onclick="go(\'units\')">رجوع للوحدات</button></div>';
  if (galIndex >= (u.photos || []).length) galIndex = 0;
  const o = ownerOf(u.ownerId);
  const appts = apptsOfUnit(u.id).sort(byAppt);
  const clients = clientsOfUnit(u.id);
  const area = areaOf(u.areaId);

  let html = '<div class="crumbs"><button onclick="go(\'units\')">الوحدات</button><span>·</span>' +
    '<button onclick="setAreaTab(\'' + u.areaId + '\');go(\'units\')">' + esc(areaName(u.areaId)) + '</button>' +
    (u.subAreaId ? '<span>·</span><button onclick="setAreaTab(\'' + u.areaId + '\');setSubTab(\'' + u.subAreaId + '\');go(\'units\')">' + esc(subName(u.subAreaId)) + '</button>' : '') +
    '<span>·</span><span class="gold">' + esc(u.code || '') + '</span></div>';

  html += '<div class="unit-head"><div><h1>' + esc(u.title) + '</h1>' +
    '<div class="meta">' + esc(areaName(u.areaId)) + (u.subAreaId ? ' · ' + esc(subName(u.subAreaId)) : '') +
    (u.floor ? ' · الدور ' + esc(u.floor) : '') + (u.view ? ' · ' + esc(u.view) : '') + (u.finishing ? ' · ' + esc(u.finishing) : '') + ' ' + statusBadge(u.status) + '</div>' +
    '<div class="price">' + money(u.price) + (u.size ? '<span class="cur"> · ' + arNum(Math.round((Number(u.price) || 0) / (Number(u.size) || 1))) + ' ج.م للمتر</span>' : '') + '</div></div>' +
    '<div class="unit-actions">' +
    '<button class="btn gold" data-testid="unit-ai" onclick="openAdCopy(\'' + u.id + '\')">' + icon('note') + ' إعلان بالذكاء الاصطناعي</button>' +
    '<button class="btn ghost" data-testid="unit-book" onclick="openApptForm(null,\'' + u.id + '\')">' + icon('calendar') + ' حجز معاينة</button>' +
    '<button class="btn ghost" data-testid="unit-edit" onclick="openUnitForm(\'' + u.id + '\')">' + icon('edit') + ' تعديل</button>' +
    (u.status !== 'sold' ? '<button class="btn ghost" data-testid="unit-sold" onclick="markUnitSold(\'' + u.id + '\')">' + icon('check') + ' تم البيع</button>' : '') +
    '<select class="mini" data-testid="unit-stage" onchange="setUnitStage(\'' + u.id + '\', this.value)">' +
    ['sold', 'unsold', 'ignored'].map(k => '<option value="' + k + '"' + ((u.stage || (u.status === 'sold' ? 'sold' : 'unsold')) === k ? ' selected' : '') + '>' + STAGE_LABEL[k] + '</option>').join('') + '</select>' +
    '<button class="btn danger" data-testid="unit-delete" onclick="deleteUnit(\'' + u.id + '\')">' + icon('trash') + ' حذف</button>' +
    '</div></div>';

  html += '<div class="unit-layout"><div>';
  /* gallery */
  html += '<div class="gallery" data-testid="gallery">';
  const photos = u.photos || [];
  if (photos.length) {
    html += '<div class="gal-main" style="background-image:url(\'' + photoUrl(photos[galIndex]) + '\')">' +
      (photos.length > 1 ? '<button class="nav-btn next" onclick="galMove(1)" title="التالي">‹</button><button class="nav-btn prev" onclick="galMove(-1)" title="السابق">›</button>' : '') +
      '<span class="gal-count">' + arNum(galIndex + 1) + ' / ' + arNum(photos.length) + '</span></div>';
    html += '<div class="gal-strip">' + photos.map((p, i) =>
      '<div class="gal-thumb' + (i === galIndex ? ' active' : '') + '" style="background-image:url(\'' + photoUrl(p) + '\')" onclick="galSet(' + i + ')">' +
      '<button class="x" data-testid="photo-del-' + i + '" title="حذف الصورة" onclick="event.stopPropagation();removeUnitPhoto(\'' + u.id + '\',' + i + ')">×</button></div>').join('') +
      (photos.length < 20 ? '<button class="gal-thumb add" data-testid="photo-add" title="إضافة صور" onclick="addPhotosToUnit(\'' + u.id + '\')">+</button>' : '') +
      '</div>';
  } else {
    html += '<div class="gal-main" style="flex-direction:column;gap:10px;color:#5a5a64">' + icon('camera', 30) + '<div>لا توجد صور لهذه الوحدة</div>' +
      '<button class="btn ghost" data-testid="photo-add" onclick="addPhotosToUnit(\'' + u.id + '\')">' + icon('plus') + ' إضافة صور</button></div>';
  }
  html += '</div>';

  /* videos */
  const vids = u.videos || [];
  html += '<div class="card" style="margin-bottom:16px" data-testid="unit-videos"><div class="card-title">' + icon('camera') + ' فيديوهات الوحدة' +
    '<span class="right muted tiny">' + arNum(vids.length) + ' / ' + arNum(20) + ' فيديو</span></div>';
  if (!vids.length) html += '<div class="muted small" style="margin-bottom:10px">لا توجد فيديوهات لهذه الوحدة.</div>';
  else html += '<div class="vgrid">' + vids.map((v, i) =>
    '<div class="vitem" data-testid="video-item-' + i + '">' +
    '<video src="' + photoUrl(v) + '" controls preload="metadata" playsinline></video>' +
    '<div class="vbar"><span class="tiny muted">فيديو ' + arNum(i + 1) + '</span>' +
    '<button class="btn small danger" data-testid="video-del-' + i + '" onclick="removeUnitVideo(\'' + u.id + '\',' + i + ')">' + icon('trash', 12) + '</button></div></div>').join('') + '</div>';
  if (vids.length < 20) html += '<button class="btn ghost" style="margin-top:10px" data-testid="video-add" onclick="addVideosToUnit(\'' + u.id + '\')">' + icon('plus') + ' إضافة فيديو</button>';
  html += '</div>';

  /* data card */
  html += '<div class="card" style="margin-bottom:16px"><div class="card-title">' + icon('units') + ' بيانات الوحدة' +
    '<span class="right"><button class="btn small ghost" onclick="openUnitForm(\'' + u.id + '\')">' + icon('edit', 13) + ' تعديل</button></span></div>' +
    '<div class="kv">' +
    kv('الكود', '<span class="code-cell">' + esc(u.code || '—') + '</span>') +
    kv('النوع', esc(u.type || '—')) +
    kv('المساحة', u.size ? arNum(u.size) + ' م²' : '—') +
    kv('عدد الغرف', u.rooms ? arNum(u.rooms) : '—') +
    kv('الحمامات', u.bathrooms ? arNum(u.bathrooms) : '—') +
    kv('المطابخ', u.kitchens ? arNum(u.kitchens) : '—') +
    kv('الفيو', esc(u.view || '—')) +
    kv('نسبة الشركة', arNum(u.commissionPct != null ? u.commissionPct : 2) + '٪') +
    kv('عمولة الشركة', '<b class="gold">' + money(commissionOf(u)) + '</b>') +
    kv('القسم في الأرشيف', esc(STAGE_LABEL[u.stage || (u.status === 'sold' ? 'sold' : 'unsold')] || '—')) +
    kv('التشطيب', esc(u.finishing || '—')) +
    kv('الدور', esc(u.floor || '—')) +
    kv('المنطقة', esc(areaName(u.areaId))) +
    kv('الحي', esc(subName(u.subAreaId) || '—')) +
    '<div class="full"><div class="k">ملاحظات</div>' + notesBlock(u.notes) + '</div>' +
    '</div></div>';

  /* notes visible everywhere */
  html += '</div><div>';

  /* owner */
  html += '<div class="card" style="margin-bottom:16px"><div class="card-title">' + icon('owners') + ' بيانات المالك' +
    '<span class="right"><button class="btn small ghost" data-testid="owner-edit" onclick="openOwnerForm(' + (o ? "'" + o.id + "'" : 'null') + ')">' + icon('edit', 13) + ' تعديل</button></span></div>';
  if (!o) html += '<div class="muted small">لا يوجد مالك مسجل لهذه الوحدة. <button class="link" onclick="openOwnerForm(null,\'' + u.id + '\')">أضف مالك</button></div>';
  else {
    html += '<div class="person"><div class="pa">' + esc((o.name || '؟').slice(0, 1)) + '</div><div>' +
      '<div class="pn">' + esc(o.name) + '</div><div class="ps">مالك · ' + arNum(S.data.units.filter(x => x.ownerId === o.id).length) + ' وحدة</div></div>' +
      '<div class="pr"><div class="ps" style="direction:ltr">' + esc(o.phone || '—') + '</div>' +
      (o.whatsapp ? '<div class="ps" style="direction:ltr">واتساب: ' + esc(o.whatsapp) + '</div>' : '') + '</div></div>' +
      '<div style="margin-top:8px"><div class="k muted tiny">ملاحظات المالك</div>' + notesBlock(o.notes) + '</div>';
  }
  html += '</div>';

  /* clients */
  html += '<div class="card" style="margin-bottom:16px"><div class="card-title">' + icon('clients') + ' العملاء المهتمون' +
    '<span class="right muted tiny">' + arNum(clients.length) + ' عميل</span></div>';
  if (!clients.length) html += '<div class="muted small">لا يوجد عملاء مرتبطون بمعاينات هذه الوحدة بعد.</div>';
  else html += clients.map(c => '<div class="person"><div class="pa">' + esc((c.name || '؟').slice(0, 1)) + '</div><div>' +
    '<div class="pn">' + esc(c.name) + '</div><div class="ps" style="direction:ltr">' + esc(c.phone || '—') + '</div></div>' +
    '<div class="pr"><span class="badge neutral">' + esc(c.status || 'جديد') + '</span>' +
    (c.notes ? '<div class="tiny muted" style="margin-top:4px;max-width:190px">' + esc(c.notes) + '</div>' : '') + '</div></div>').join('');
  html += '</div>';

  /* appointments */
  html += '<div class="card"><div class="card-title">' + icon('appts') + ' مواعيد المعاينات' +
    '<span class="right"><button class="btn small gold" data-testid="unit-add-appt" onclick="openApptForm(null,\'' + u.id + '\')">+ موعد</button></span></div>';
  if (!appts.length) html += '<div class="muted small">لا توجد معاينات مسجلة لهذه الوحدة.</div>';
  else html += appts.map(a => apptRow(a, true)).join('');
  html += '</div>';

  html += '</div></div>';
  return html;
}
function kv(k, vHtml) { return '<div><div class="k">' + esc(k) + '</div><div class="v">' + vHtml + '</div></div>'; }
function galMove(d) {
  const u = unitOf(S.unitId); if (!u || !u.photos.length) return;
  galIndex = (galIndex + d + u.photos.length) % u.photos.length; render();
}
function galSet(i) { galIndex = i; render(); }

function apptRow(a, compact) {
  const u = unitOf(a.unitId);
  const c = clientOf(a.clientId);
  const postponed = a.history && a.history.length;
  return '<div class="appt" data-testid="appt-row-' + a.id + '">' +
    '<div class="when">' + esc(fmtAppt(a.date, a.time)) +
      '<span class="h">' + esc(weekday(a.date)) + '</span>' +
      (postponed ? '<span class="h" style="color:#d8a24a">مؤجل</span>' : '') + '</div>' +
    '<div class="what"><div class="n">' + esc(a.clientName || (c && c.name) || '—') + '</div>' +
      '<div class="s">' + (u ? '<span class="code-cell">' + esc(u.code || '') + '</span> ' + esc(u.title) : '—') +
      (a.clientPhone ? ' · <span dir="ltr">' + esc(a.clientPhone) + '</span>' : '') +
      (Number(a.fee) ? ' · سعر المعاينة: <b class="gold">' + money(a.fee) + '</b>' : '') +
      (a.notes ? ' · <span class="muted">' + esc(a.notes) + '</span>' : '') + '</div></div>' +
    '<div class="acts">' +
      '<span class="badge neutral">' + esc(a.status || 'مؤكد') + '</span>' +
      '<button class="btn small ghost" data-testid="appt-postpone-' + a.id + '" title="تأجيل" onclick="postponeAppt(\'' + a.id + '\')">' + icon('postpone', 13) + '</button>' +
      (compact ? '' : '<button class="btn small ghost" data-testid="appt-edit-' + a.id + '" onclick="openApptForm(\'' + a.id + '\')">' + icon('edit', 13) + '</button>') +
      '<button class="btn small danger" data-testid="appt-del-' + a.id + '" onclick="deleteAppt(\'' + a.id + '\')">' + icon('trash', 13) + '</button>' +
    '</div></div>';
}
