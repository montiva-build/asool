/* ===== أصول — screens: areas, owners, clients, requests, appointments, reports, search ===== */

/* ---------------- areas & sub-areas ---------------- */
function renderAreas() {
  const d = S.data;
  let html = '<div class="page-head"><div><h1>المناطق</h1><div class="sub">' + arNum(d.areas.length) + ' منطقة · ' +
    arNum(d.subAreas.length) + ' حي/قسم داخلها · ' + arNum(d.units.length) + ' وحدة</div></div>' +
    '<div class="head-actions"><button class="btn gold" data-testid="add-area" onclick="openAreaForm()">' + icon('plus') + ' إضافة منطقة</button></div></div>';

  if (!d.areas.length) {
    return html + '<div class="empty"><h3>لا توجد مناطق بعد</h3><div>أضف أول منطقة (مثال: ميامي) ثم أضف داخلها «قبلي» و«بحري».</div></div>';
  }

  html += '<div class="two-col" style="grid-template-columns:1fr 1fr">';
  d.areas.forEach(a => {
    const subs = subAreasOf(a.id);
    const units = unitsOfArea(a.id);
    html += '<div class="card" data-testid="area-card-' + a.id + '" data-area-id="' + a.id + '">' +
      '<div class="card-title">' + icon('areas') + esc(a.name) +
      '<span class="right muted tiny">' + arNum(units.length) + ' وحدة</span></div>' +
      '<div class="row" style="margin-bottom:10px">' +
      '<button class="btn small ghost" data-testid="add-subarea" data-area-id="' + a.id + '" onclick="openSubAreaForm(null,\'' + a.id + '\')">' + icon('plus', 13) + ' حي/قسم</button>' +
      '<button class="btn small ghost" data-testid="area-edit" onclick="openAreaForm(\'' + a.id + '\')">' + icon('edit', 13) + ' تعديل</button>' +
      '<button class="btn small danger" data-testid="area-del" onclick="deleteArea(\'' + a.id + '\')">' + icon('trash', 13) + ' حذف</button>' +
      '<button class="btn small ghost" style="margin-right:auto" onclick="setAreaTab(\'' + a.id + '\');go(\'units\')">عرض الوحدات</button>' +
      '</div>' +
      '<div class="tiny muted" style="margin-bottom:5px">ملاحظات المنطقة</div>' + notesBlock(a.notes) +
      '<div style="margin-top:12px"><div class="tiny muted" style="margin-bottom:6px">الأحياء / الأقسام</div>';
    if (!subs.length) html += '<div class="muted small">لا توجد أحياء بعد.</div>';
    else html += subs.map(s => {
      const n = d.units.filter(u => u.subAreaId === s.id).length;
      return '<div class="mini-row" style="margin-bottom:7px" data-testid="subarea-row-' + s.id + '">' +
        '<span class="t">' + esc(s.name) + (s.notes ? ' <span class="muted tiny">· ' + esc(s.notes) + '</span>' : '') + '</span>' +
        '<span class="m">' + arNum(n) + ' وحدة</span>' +
        '<button class="btn small ghost" data-testid="subarea-edit" onclick="openSubAreaForm(\'' + s.id + '\')">' + icon('edit', 12) + '</button>' +
        '<button class="btn small danger" data-testid="subarea-del" onclick="deleteSubArea(\'' + s.id + '\')">' + icon('trash', 12) + '</button>' +
        '</div>';
    }).join('');
    html += '</div></div>';
  });
  html += '</div>';
  return html;
}

/* ---------------- owners ---------------- */
function renderOwners() {
  const d = S.data;
  let html = '<div class="page-head"><div><h1>الملاك</h1><div class="sub">' + arNum(d.owners.length) + ' مالك مسجل</div></div>' +
    '<div class="head-actions"><button class="btn gold" data-testid="add-owner" onclick="openOwnerForm()">' + icon('plus') + ' إضافة مالك</button></div></div>';
  if (!d.owners.length) return html + '<div class="empty"><h3>لا يوجد ملاك بعد</h3><div>أضف مالك وأربطه بوحدة من صفحة الوحدة.</div></div>';
  html += '<div class="card" style="padding:6px 10px"><table class="table"><thead><tr>' +
    '<th>الاسم</th><th>الهاتف</th><th>واتساب</th><th>الوحدات</th><th>ملاحظات</th><th></th></tr></thead><tbody>';
  d.owners.forEach(o => {
    const units = d.units.filter(u => u.ownerId === o.id);
    html += '<tr data-testid="owner-row-' + o.id + '"><td><b>' + esc(o.name) + '</b></td>' +
      '<td style="direction:ltr">' + esc(o.phone || '—') + '</td>' +
      '<td style="direction:ltr">' + esc(o.whatsapp || '—') + '</td>' +
      '<td>' + arNum(units.length) + '</td>' +
      '<td class="note-cell">' + (o.notes ? esc(o.notes) : '<span class="muted">—</span>') + '</td>' +
      '<td><div class="actions">' +
      '<button class="btn small ghost" data-testid="owner-edit" onclick="openOwnerForm(\'' + o.id + '\')">' + icon('edit', 13) + '</button>' +
      '<button class="btn small danger" data-testid="owner-del" onclick="deleteOwner(\'' + o.id + '\')">' + icon('trash', 13) + '</button>' +
      '</div></td></tr>';
  });
  html += '</tbody></table></div>';
  return html;
}

/* ---------------- clients ---------------- */
function renderClients() {
  const d = S.data;
  let html = '<div class="page-head"><div><h1>العملاء</h1><div class="sub">' + arNum(d.clients.length) + ' عميل · ' +
    arNum(d.appointments.length) + ' معاينة مسجلة</div></div>' +
    '<div class="head-actions"><button class="btn gold" data-testid="add-client" onclick="openClientForm()">' + icon('plus') + ' إضافة عميل</button></div></div>';
  if (!d.clients.length) return html + '<div class="empty"><h3>لا يوجد عملاء بعد</h3><div>سجّل عميلاً ثم احجز له معاينة على وحدة.</div></div>';
  html += '<div class="card" style="padding:6px 10px"><table class="table"><thead><tr>' +
    '<th>الاسم</th><th>الهاتف</th><th>الحالة</th><th>المعاينات</th><th>ملاحظات</th><th></th></tr></thead><tbody>';
  d.clients.forEach(c => {
    const n = d.appointments.filter(a => a.clientId === c.id).length;
    html += '<tr data-testid="client-row-' + c.id + '"><td><b>' + esc(c.name) + '</b></td>' +
      '<td style="direction:ltr">' + esc(c.phone || '—') + '</td>' +
      '<td><span class="badge neutral">' + esc(c.status || 'جديد') + '</span></td>' +
      '<td>' + arNum(n) + '</td>' +
      '<td class="note-cell">' + (c.notes ? esc(c.notes) : '<span class="muted">—</span>') + '</td>' +
      '<td><div class="actions">' +
      '<button class="btn small ghost" data-testid="client-edit" onclick="openClientForm(\'' + c.id + '\')">' + icon('edit', 13) + '</button>' +
      '<button class="btn small danger" data-testid="client-del" onclick="deleteClient(\'' + c.id + '\')">' + icon('trash', 13) + '</button>' +
      '</div></td></tr>';
  });
  html += '</tbody></table></div>';
  return html;
}

/* ---------------- client requests (طلبات العملاء) ---------------- */
function renderRequests() {
  const d = S.data;
  const list = S.reqFilter === 'all' ? d.requests : d.requests.filter(r => r.status === S.reqFilter);
  let html = '<div class="page-head"><div><h1>طلبات العملاء</h1><div class="sub">' + arNum(d.requests.length) +
    ' طلب · بيانات العملاء اللي بيسألوا على شقة، منفصلة عن الوحدات والملاك</div></div>' +
    '<div class="head-actions"><button class="btn gold" data-testid="add-request" onclick="openRequestForm()">' + icon('plus') + ' إضافة طلب</button></div></div>';
  html += '<div class="chips" style="margin-bottom:16px">' +
    '<button class="chip sm' + (S.reqFilter === 'all' ? ' active' : '') + '" onclick="S.reqFilter=\'all\';render()">الكل ' + arNum(d.requests.length) + '</button>' +
    REQ_STATUS.map(s => '<button class="chip sm' + (S.reqFilter === s ? ' active' : '') + '" onclick="S.reqFilter=\'' + s + '\';render()">' + s + ' ' + arNum(d.requests.filter(r => r.status === s).length) + '</button>').join('') +
    '</div>';
  if (!list.length) return html + '<div class="empty"><h3>لا توجد طلبات</h3><div>اضغط «إضافة طلب» لتسجيل عميل بيسأل على وحدة.</div></div>';
  html += '<div class="card" style="padding:6px 10px"><table class="table"><thead><tr>' +
    '<th>العميل</th><th>الهاتف</th><th>المواصفات المطلوبة</th><th>المنطقة</th><th>الميزانية</th><th>الحالة</th><th>ملاحظات</th><th></th></tr></thead><tbody>';
  list.forEach(r => {
    html += '<tr data-testid="request-row-' + r.id + '"><td><b>' + esc(r.name) + '</b><div class="tiny muted">' + esc(fmtDate(r.createdAt ? new Date(r.createdAt).toISOString().slice(0, 10) : '')) + '</div></td>' +
      '<td style="direction:ltr">' + esc(r.phone || '—') + '</td>' +
      '<td class="note-cell">' + esc(r.specs || '—') + '</td>' +
      '<td>' + esc(r.areaName || '—') + '</td>' +
      '<td><b class="gold">' + (r.budget ? money(r.budget) : '—') + '</b></td>' +
      '<td><span class="badge neutral">' + esc(r.status || 'جديد') + '</span></td>' +
      '<td class="note-cell">' + (r.notes ? esc(r.notes) : '<span class="muted">—</span>') + '</td>' +
      '<td><div class="actions">' +
      '<button class="btn small ghost" data-testid="request-edit" onclick="openRequestForm(\'' + r.id + '\')">' + icon('edit', 13) + '</button>' +
      '<button class="btn small danger" data-testid="request-del" onclick="deleteRequest(\'' + r.id + '\')">' + icon('trash', 13) + '</button>' +
      '</div></td></tr>';
  });
  html += '</tbody></table></div>';
  return html;
}

/* ---------------- appointments (إدارة المعاينات) ---------------- */
function renderAppointments() {
  const d = S.data;
  const all = d.appointments.slice().sort(byAppt);
  const list = S.apptScope === 'upcoming' ? all.filter(a => a.date >= todayISO()) : all;
  let html = '<div class="page-head"><div><h1>إدارة المعاينات</h1><div class="sub">' + arNum(all.length) +
    ' معاينة · ' + arNum(all.filter(a => a.date >= todayISO()).length) + ' قادمة</div></div>' +
    '<div class="head-actions"><button class="btn gold" data-testid="add-appointment" onclick="openApptForm()">' + icon('plus') + ' إضافة معاينة</button></div></div>';
  html += '<div class="chips" style="margin-bottom:16px">' +
    '<button class="chip sm' + (S.apptScope === 'upcoming' ? ' active' : '') + '" onclick="S.apptScope=\'upcoming\';render()">القادمة</button>' +
    '<button class="chip sm' + (S.apptScope === 'all' ? ' active' : '') + '" onclick="S.apptScope=\'all\';render()">كل المعاينات</button></div>';

  if (!list.length) return html + '<div class="empty"><h3>لا توجد معاينات</h3><div>اضغط «إضافة معاينة» لتسجيل عميل ووحدة وموعد.</div></div>';

  const groups = {};
  list.forEach(a => { (groups[a.date] = groups[a.date] || []).push(a); });
  Object.keys(groups).sort().forEach(date => {
    const isPast = date < todayISO();
    html += '<div class="card" style="margin-bottom:14px" data-testid="appt-day-' + date + '">' +
      '<div class="card-title">' + icon('calendar') + esc(fmtDate(date)) + ' <span class="muted tiny">' + esc(weekday(date)) + '</span>' +
      '<span class="right muted tiny">' + arNum(groups[date].length) + ' معاينة' + (isPast ? ' · منتهية' : '') + '</span></div>';
    html += groups[date].map(a => {
      const u = unitOf(a.unitId);
      const c = clientOf(a.clientId);
      const postponed = a.history && a.history.length;
      return '<div class="appt" data-testid="appt-row-' + a.id + '">' +
        '<div class="when">' + esc(fmtTime(a.time)) + '<span class="h">' + esc(fmtDayMonth(a.date)) + '</span>' +
        (postponed ? '<span class="h" style="color:#d8a24a">مؤجل من ' + esc(fmtAppt(a.history[a.history.length - 1].fromDate, a.history[a.history.length - 1].fromTime)) + '</span>' : '') + '</div>' +
        '<div class="what"><div class="n">' + esc(a.clientName || (c && c.name) || '—') + '</div>' +
        '<div class="s">' + (u ? '<span class="code-cell">' + esc(u.code || '') + '</span> ' + esc(u.title) + ' · ' + esc(areaName(u.areaId)) : 'لا وحدة') +
        (a.clientPhone ? ' · <span dir="ltr">' + esc(a.clientPhone) + '</span>' : '') +
        (Number(a.fee) ? ' · سعر المعاينة: <b class="gold">' + money(a.fee) + '</b>' : '') +
        (a.notes ? ' · <span class="muted">' + esc(a.notes) + '</span>' : '') + '</div></div>' +
        '<div class="acts"><span class="badge neutral">' + esc(a.status || 'مؤكد') + '</span>' +
        '<button class="btn small ghost" data-testid="appt-postpone-' + a.id + '" onclick="postponeAppt(\'' + a.id + '\')">' + icon('postpone', 13) + ' تأجيل</button>' +
        '<button class="btn small ghost" data-testid="appt-edit-' + a.id + '" onclick="openApptForm(\'' + a.id + '\')">' + icon('edit', 13) + '</button>' +
        '<button class="btn small danger" data-testid="appt-del-' + a.id + '" onclick="deleteAppt(\'' + a.id + '\')">' + icon('trash', 13) + '</button>' +
        '</div></div>';
    }).join('');
    html += '</div>';
  });
  return html;
}

/* ---------------- reports ---------------- */
function renderReports() {
  const d = S.data;
  const units = d.units;
  const inv = units.reduce((s, u) => s + (Number(u.price) || 0), 0);
  const soldVal = units.filter(u => u.status === 'sold').reduce((s, u) => s + (Number(u.price) || 0), 0);
  let html = '<div class="page-head"><div><h1>التقارير</h1><div class="sub">ملخص المخزون والمعاينات والطلبات</div></div>' +
    '<div class="head-actions"><button class="btn ghost" onclick="exportUnitsCsv()">' + icon('download') + ' تصدير كشف الوحدات</button>' +
    '<button class="btn ghost" onclick="exportRequestsCsv()">' + icon('download') + ' تصدير طلبات العملاء</button></div></div>';
  html += '<div class="stats">' +
    stat('إجمالي الوحدات', arNum(units.length), '') +
    stat('قيمة المخزون', money(inv), 'كل الوحدات', true) +
    stat('قيمة المباع', money(soldVal), arNum(units.filter(u => u.status === 'sold').length) + ' وحدة') +
    stat('المعاينات', arNum(d.appointments.length), arNum(d.appointments.filter(a => a.date >= todayISO()).length) + ' قادمة') +
    stat('طلبات العملاء', arNum(d.requests.length), '') +
    stat('إجمالي سعر المعاينات', money(d.appointments.reduce((s2, x) => s2 + (Number(x.fee) || 0), 0)), arNum(d.appointments.length) + ' معاينة') +
    '</div>';
  html += '<div class="two-col"><div class="card"><div class="card-title">' + icon('areas') + ' تفصيل حسب المنطقة</div>' +
    '<table class="table"><thead><tr><th>المنطقة</th><th>وحدات</th><th>متاحة</th><th>محجوزة</th><th>مباعة</th><th>قيمة المخزون</th></tr></thead><tbody>' +
    d.areas.map(a => {
      const us = unitsOfArea(a.id);
      return '<tr><td><b>' + esc(a.name) + '</b></td><td>' + arNum(us.length) + '</td>' +
        '<td>' + arNum(us.filter(u => u.status === 'available').length) + '</td>' +
        '<td>' + arNum(us.filter(u => u.status === 'reserved').length) + '</td>' +
        '<td>' + arNum(us.filter(u => u.status === 'sold').length) + '</td>' +
        '<td>' + money(us.reduce((s, u) => s + (Number(u.price) || 0), 0)) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  html += '<div class="card"><div class="card-title">' + icon('requests') + ' طلبات حسب الحالة</div>' +
    REQ_STATUS.map(s => '<div class="bar-row"><span class="nm">' + s + '</span><span class="bar"><i style="width:' +
      Math.round((d.requests.filter(r => r.status === s).length / Math.max(1, d.requests.length)) * 100) + '%"></i></span>' +
      '<span class="v">' + arNum(d.requests.filter(r => r.status === s).length) + '</span></div>').join('') +
    '<div style="height:14px"></div><div class="card-title">' + icon('appts') + ' معاينات حسب الحالة</div>' +
    APPT_STATUS.map(s => '<div class="bar-row"><span class="nm">' + s + '</span><span class="bar"><i style="width:' +
      Math.round((d.appointments.filter(a => (a.status || 'مؤكد') === s).length / Math.max(1, d.appointments.length)) * 100) + '%"></i></span>' +
      '<span class="v">' + arNum(d.appointments.filter(a => (a.status || 'مؤكد') === s).length) + '</span></div>').join('') +
    '</div></div>';
  return html;
}

/* ---------------- global search results ---------------- */
function renderSearch() {
  const r = globalSearch(S.q);
  if (!r) return renderDashboard();
  const total = r.units.length + r.areas.length + r.subAreas.length + r.owners.length + r.clients.length + r.requests.length + r.appointments.length;
  let html = '<div class="page-head"><div><h1>نتائج البحث</h1><div class="sub">' + arNum(total) + ' نتيجة عن «' + esc(S.q) + '»</div></div>' +
    '<div class="head-actions"><button class="btn ghost" onclick="clearSearch()">مسح البحث</button></div></div>';
  if (!total) return html + '<div class="empty"><h3>لا توجد نتائج</h3><div>جرّب كود وحدة، اسم منطقة، اسم مالك، أو كلمة من الملاحظات.</div></div>';
  if (r.byValue) {
    const parts = [];
    if (r.value.price != null) parts.push('السعر: ' + money(r.value.price) + (r.value.near ? ' (أقرب مبلغ)' : ''));
    if (r.value.rooms != null) parts.push('غرف: ' + arNum(r.value.rooms));
    if (r.value.size != null) parts.push('مساحة: ' + arNum(r.value.size) + ' م²');
    if (r.value.areaName) parts.push('منطقة: ' + r.value.areaName);
    if (r.value.text) parts.push('نص: ' + r.value.text);
    html += '<div class="chips" style="margin-bottom:16px" data-testid="search-criteria">' + parts.map(p => '<span class="chip sm active">' + esc(p) + '</span>').join('') + '</div>';
  }
  html += '<div class="search-results">';
  if (r.units.length) {
    html += '<div class="group"><h3>وحدات (' + arNum(r.units.length) + ')</h3><div class="mini-list">' + r.units.map(u =>
      '<div class="mini-row" onclick="go(\'unit\',\'' + u.id + '\')"><span class="code-cell">' + esc(u.code || '') + '</span>' +
      '<span class="t">' + esc(u.title) + '</span><span class="m">' + esc(areaName(u.areaId)) + ' · ' + money(u.price) + '</span>' +
      statusBadge(u.status) + '</div>').join('') + '</div></div>';
  }
  if (r.requests.length) {
    html += '<div class="group"><h3>طلبات عملاء (' + arNum(r.requests.length) + ')</h3><div class="mini-list">' + r.requests.map(x =>
      '<div class="mini-row" onclick="go(\'requests\')"><span class="t">' + esc(x.name) + ' · ' + esc(x.specs || '') + '</span>' +
      '<span class="m">' + esc(x.areaName || '') + ' · ' + money(x.budget) + '</span></div>').join('') + '</div></div>';
  }
  if (r.clients.length) {
    html += '<div class="group"><h3>عملاء (' + arNum(r.clients.length) + ')</h3><div class="mini-list">' + r.clients.map(x =>
      '<div class="mini-row" onclick="go(\'clients\')"><span class="t">' + esc(x.name) + '</span><span class="m" style="direction:ltr">' + esc(x.phone || '') + '</span>' +
      (x.notes ? '<span class="m">' + esc(x.notes) + '</span>' : '') + '</div>').join('') + '</div></div>';
  }
  if (r.owners.length) {
    html += '<div class="group"><h3>ملاك (' + arNum(r.owners.length) + ')</h3><div class="mini-list">' + r.owners.map(x =>
      '<div class="mini-row" onclick="go(\'owners\')"><span class="t">' + esc(x.name) + '</span><span class="m" style="direction:ltr">' + esc(x.phone || '') + '</span>' +
      (x.notes ? '<span class="m">' + esc(x.notes) + '</span>' : '') + '</div>').join('') + '</div></div>';
  }
  if (r.areas.length) {
    html += '<div class="group"><h3>مناطق (' + arNum(r.areas.length) + ')</h3><div class="mini-list">' + r.areas.map(x =>
      '<div class="mini-row" onclick="go(\'areas\')"><span class="t">' + esc(x.name) + '</span>' +
      (x.notes ? '<span class="m">' + esc(x.notes) + '</span>' : '') + '</div>').join('') + '</div></div>';
  }
  if (r.subAreas.length) {
    html += '<div class="group"><h3>أحياء / أقسام (' + arNum(r.subAreas.length) + ')</h3><div class="mini-list">' + r.subAreas.map(x =>
      '<div class="mini-row" onclick="go(\'areas\')"><span class="t">' + esc(x.name) + ' · ' + esc(areaName(x.areaId)) + '</span>' +
      (x.notes ? '<span class="m">' + esc(x.notes) + '</span>' : '') + '</div>').join('') + '</div></div>';
  }
  if (r.appointments.length) {
    html += '<div class="group"><h3>معاينات (' + arNum(r.appointments.length) + ')</h3><div class="mini-list">' + r.appointments.map(x =>
      '<div class="mini-row" onclick="go(\'appointments\')"><span class="m gold">' + esc(fmtAppt(x.date, x.time)) + '</span>' +
      '<span class="t">' + esc(x.clientName || '') + '</span>' +
      (x.notes ? '<span class="m">' + esc(x.notes) + '</span>' : '') + '</div>').join('') + '</div></div>';
  }
  html += '</div>';
  return html;
}


/* ---------------- archive (الأرشيف) ---------------- */
function archiveEntries() {
  const rows = [];
  S.data.units.forEach(u => {
    const st = u.stage || (u.status === 'sold' ? 'sold' : 'unsold');
    rows.push({
      key: 'u-' + u.id, kind: 'live', stage: st, unit: u,
      code: u.code, title: u.title, area: areaName(u.areaId), sub: subName(u.subAreaId),
      status: STATUS_LABEL[u.status] || u.status, price: u.price, commission: commissionOf(u), pct: u.commissionPct,
      photos: (u.photos || []).length, videos: (u.videos || []).length,
      date: st === 'sold' ? (u.soldAt || u.updatedAt || u.createdAt) : (u.createdAt || 0),
      notes: u.notes, view: u.view, type: u.type, size: u.size, rooms: u.rooms,
      owner: (ownerOf(u.ownerId) || {}).name || '', deleted: false
    });
  });
  (S.data.archive || []).forEach(a => {
    rows.push({
      key: 'a-' + a.id, kind: 'deleted', stage: a.stage || 'unsold', unit: null, archiveId: a.id,
      code: a.code, title: a.title, area: a.area, sub: a.sub,
      status: 'محذوفة', price: a.price, commission: a.commission != null ? a.commission : Math.round((Number(a.price) || 0) * Number(a.commissionPct || 2)) / 100, pct: a.commissionPct,
      photos: a.photos || 0, videos: a.videos || 0,
      date: a.deletedAt, notes: a.notes, view: a.view, type: a.type, size: a.size, rooms: a.rooms,
      owner: a.owner || '', deleted: true
    });
  });
  return rows.sort((x, y) => (y.date || 0) - (x.date || 0));
}

function archiveListHtml(list) {
  if (!list.length) return '<div class="empty"><h3>لا توجد وحدات في هذا القسم</h3><div>كل وحدة بتتسجل هنا تلقائياً، وبتفضل بعد حذفها.</div></div>';
  return '<div class="card" style="padding:6px 10px"><table class="table"><thead><tr>' +
    '<th>الكود</th><th>الوحدة</th><th>المنطقة</th><th>المساحة</th><th>الغرف</th><th>الفيو</th><th>السعر</th>' +
    '<th>عمولة الشركة</th><th>صور</th><th>فيديو</th><th>الحالة</th><th>التاريخ</th><th>القسم</th><th>ملاحظات</th><th></th></tr></thead><tbody>' +
    list.map(r => '<tr data-testid="archive-row-' + esc(r.key) + '">' +
      '<td><span class="code-cell">' + esc(r.code || '—') + '</span></td>' +
      '<td><b>' + esc(r.title || '—') + '</b>' + (r.owner ? '<div class="tiny muted">' + esc(r.owner) + '</div>' : '') + '</td>' +
      '<td>' + esc(r.area || '—') + (r.sub ? ' · ' + esc(r.sub) : '') + '</td>' +
      '<td>' + (r.size ? arNum(r.size) + ' م²' : '—') + '</td>' +
      '<td>' + (r.rooms ? arNum(r.rooms) : '—') + '</td>' +
      '<td>' + esc(r.view || '—') + '</td>' +
      '<td>' + (r.price ? money(r.price) : '—') + '</td>' +
      '<td class="gold">' + (r.commission ? money(r.commission) : '—') + (r.pct ? '<div class="tiny muted">' + arNum(r.pct) + '٪</div>' : '') + '</td>' +
      '<td>' + arNum(r.photos) + '</td>' +
      '<td>' + arNum(r.videos) + '</td>' +
      '<td><span class="badge ' + (r.deleted ? 'sold' : r.stage === 'sold' ? 'reserved' : 'available') + '">' + esc(r.status) + '</span></td>' +
      '<td class="tiny">' + (r.date ? esc(fmtDate(new Date(r.date).toISOString().slice(0, 10))) : '—') + '</td>' +
      '<td><select class="mini" data-testid="stage-' + esc(r.key) + '" onchange="' + (r.unit ? "setUnitStage('" + r.unit.id + "', this.value)" : "setArchivedStage('" + r.archiveId + "', this.value)") + '">' +
      ['sold', 'unsold', 'ignored'].map(k => '<option value="' + k + '"' + (r.stage === k ? ' selected' : '') + '>' + STAGE_LABEL[k] + '</option>').join('') + '</select></td>' +
      '<td class="note-cell">' + (r.notes ? esc(r.notes) : '<span class="muted">—</span>') + '</td>' +
      '<td>' + (r.unit ? '<button class="btn small ghost" onclick="go(\'unit\',\'' + r.unit.id + '\')">فتح</button>' : '') + '</td></tr>').join('') +
    '</tbody></table></div>';
}

function archiveFiltered() {
  const all = archiveEntries();
  const q = norm(S.archiveQ || '');
  const byStage = all.filter(r => r.stage === (S.archiveTab || 'unsold'));
  return q ? byStage.filter(r => has([r.code, r.title, r.area, r.sub, r.status, r.notes, r.view, r.type, r.owner, r.price, r.size, r.rooms].join(' '), q)) : byStage;
}

function renderArchive() {
  const all = archiveEntries();
  const tab = S.archiveTab || 'unsold';
  const counts = { sold: 0, unsold: 0, ignored: 0 };
  all.forEach(r => { counts[r.stage] = (counts[r.stage] || 0) + 1; });
  let html = '<div class="page-head"><div><h1>الأرشيف</h1><div class="sub">' + arNum(all.length) + ' وحدة في السجل · ' +
    arNum(counts.sold) + ' تم البيع · ' + arNum(counts.unsold) + ' لم يتم البيع · ' + arNum(counts.ignored) + ' مهملة</div></div>' +
    '<div class="head-actions"><input class="mini" style="width:250px" placeholder="ابحث في الأرشيف بالكود أو الاسم أو الملاحظات…" data-testid="archive-search" value="' + esc(S.archiveQ || '') + '" oninput="S.archiveQ=this.value;renderArchiveList()"></div></div>';
  html += '<div class="tabs" data-testid="archive-tabs">' + ['sold', 'unsold', 'ignored'].map(k =>
    '<button class="tab' + (tab === k ? ' active' : '') + '" data-testid="archive-tab-' + k + '" onclick="S.archiveTab=\'' + k + '\';render()">' +
    STAGE_LABEL[k] + ' <span class="n">' + arNum(counts[k] || 0) + '</span></button>').join('') + '</div>';
  html += '<div id="archive-list">' + archiveListHtml(archiveFiltered()) + '</div>';
  return html;
}

function renderArchiveList() {
  const el = document.getElementById('archive-list');
  if (el) el.innerHTML = archiveListHtml(archiveFiltered());
}

/* ---------------- settings ---------------- */
function renderSettings() {
  let html = '<div class="page-head"><div><h1>الإعدادات</h1><div class="sub">مفتاح الذكاء الاصطناعي والبيانات</div></div></div>';
  html += '<div class="two-col"><div class="card"><div class="card-title">' + icon('note') + ' إعلان بالذكاء الاصطناعي — مفتاح Gemini</div>' +
    '<div class="small muted" style="margin-bottom:10px">المفتاح بيتحفظ على الجهاز ده فقط، ومش بيتبعت لأي مكان غير Google. تقدر تغيّره أو تمسحه في أي وقت.</div>' +
    '<div id="ai-key-status" data-testid="ai-key-status" class="small" style="margin-bottom:10px">…</div>' +
    '<label class="fl"><span>مفتاح Gemini API</span><input type="password" data-testid="ai-key-input" id="ai-key-input" placeholder="AIza…" autocomplete="off"></label>' +
    '<div class="row"><button class="btn gold" data-testid="ai-key-save" onclick="saveAiKey()">حفظ المفتاح</button>' +
    '<button class="btn danger" data-testid="ai-key-clear" onclick="clearAiKey()">مسح المفتاح</button></div>' +
    '<div class="hint" style="margin-top:8px">تجيب المفتاح من Google AI Studio (aistudio.google.com) — حساب Google بتاعك.</div></div>' +
    '<div class="card"><div class="card-title">' + icon('folder') + ' البيانات</div>' +
    '<div class="small muted" style="margin-bottom:10px">كل البيانات والصور والفيديوهات محفوظة على الجهاز في مجلد البرنامج.</div>' +
    '<div class="row"><button class="btn ghost" onclick="api.openDataFolder()">فتح مجلد البيانات</button>' +
    '<button class="btn ghost" onclick="exportUnitsCsv()">تصدير كشف الوحدات</button></div>' +
    '<div class="hint" style="margin-top:10px">oSooL — إصدار ' + esc(arDigits(String(S.version || '1.1.0'))) + '</div></div></div>';
  return html;
}
async function refreshAiKeyStatus() {
  const el = document.getElementById('ai-key-status');
  if (!el) return;
  const st = await api.aiKeyStatus();
  el.innerHTML = st.hasKey
    ? '<span class="badge available">مفتاح محفوظ</span> <span class="muted tiny">ينتهي بـ ' + esc(st.hint) + '</span>'
    : '<span class="badge sold">لا يوجد مفتاح</span> <span class="muted tiny">لازم تحفظ مفتاح قبل توليد الإعلان</span>';
}
async function saveAiKey() {
  const inp = document.getElementById('ai-key-input');
  const key = inp ? inp.value.trim() : '';
  if (!key) { toast('اكتب المفتاح الأول', 'err'); return; }
  const r = await api.aiSetKey({ key });
  if (!r.ok) { toast(r.error || 'تعذر حفظ المفتاح', 'err'); return; }
  if (inp) inp.value = '';
  toast('تم حفظ المفتاح على هذا الجهاز');
  refreshAiKeyStatus();
}
async function clearAiKey() {
  const ok = await confirmDialog({ title: 'مسح مفتاح Gemini', message: 'هيتشال المفتاح من الجهاز. تقدر تحفظه تاني في أي وقت.', confirmLabel: 'مسح', danger: true });
  if (!ok) return;
  await api.aiClearKey();
  toast('تم مسح المفتاح');
  refreshAiKeyStatus();
}
