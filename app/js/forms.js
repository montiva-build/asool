/* ===== أصول — forms & mutations ===== */

/* ---------- units ---------- */
function openUnitForm(id, presetAreaId) {
  const u = id ? unitOf(id) : null;
  if (!id && !S.data.areas.length) {
    toast('أضف منطقة أولاً', 'err');
    return openAreaForm();
  }
  const areaDefault = u ? u.areaId : (presetAreaId || (S.areaTab !== 'all' ? S.areaTab : S.data.areas[0].id));
  const values = u ? Object.assign({}, u) : {
    code: nextUnitCode(areaDefault), title: '', areaId: areaDefault, subAreaId: '', type: 'شقة',
    size: '', rooms: '', bathrooms: '', kitchens: '', finishing: 'سوبر لوكس', view: '', floor: '', price: '',
    status: 'available', stage: 'unsold', commissionPct: 2, ownerId: '', notes: ''
  };
  const m = formModal({
    title: u ? 'تعديل وحدة' : 'إضافة وحدة',
    sub: u ? 'الكود ' + (u.code || '') : 'الكود بيتولد تلقائياً وممكن تغيّره',
    wide: true,
    values,
    photos: u ? u.photos : [],
    maxPhotos: 20,
    videos: u ? (u.videos || []) : [],
    maxVideos: 20,
    fields: [
      { key: 'code', label: 'كود الوحدة', required: true, placeholder: 'A-104', span: 1 },
      { key: 'title', label: 'اسم / وصف الوحدة', required: true, placeholder: 'شقة ٣ غرف فيو على البحر — برج اللؤلؤة' },
      { key: 'areaId', label: 'المنطقة', type: 'select', required: true, options: S.data.areas.map(a => ({ value: a.id, label: a.name })) },
      { key: 'subAreaId', label: 'الحي / القسم', type: 'select', options: [{ value: '', label: '— بدون —' }].concat(subAreasOf(values.areaId).map(s => ({ value: s.id, label: s.name }))) },
      { key: 'type', label: 'النوع', type: 'select', options: TYPES.map(t => ({ value: t, label: t })) },
      { key: 'status', label: 'الحالة', type: 'select', options: ['available', 'reserved', 'sold'].map(k => ({ value: k, label: STATUS_LABEL[k] })) },
      { key: 'size', label: 'المساحة (م²)', type: 'number', min: 0 },
      { key: 'rooms', label: 'عدد الغرف', type: 'number', min: 0 },
      { key: 'bathrooms', label: 'الحمامات', type: 'number', min: 0 },
      { key: 'kitchens', label: 'المطابخ', type: 'number', min: 0 },
      { key: 'finishing', label: 'التشطيب', type: 'select', options: FINISHING.map(f => ({ value: f, label: f })) },
      { key: 'view', label: 'الفيو', placeholder: 'فيو بحر / فيو حديقة / شارع رئيسي' },
      { key: 'floor', label: 'الدور', placeholder: 'الرابع' },
      { key: 'price', label: 'السعر (ج.م)', type: 'number', min: 0 },
      { key: 'commissionPct', label: 'نسبة الشركة %', type: 'number', min: 0, hint: 'الافتراضي ٢٪ — عمولة الشركة بتتحسب تلقائياً من السعر' },
      { key: 'ownerId', label: 'المالك', type: 'select', options: [{ value: '', label: '— بدون مالك —' }].concat(S.data.owners.map(o => ({ value: o.id, label: o.name + (o.phone ? ' · ' + o.phone : '') }))) },
      { key: 'notes', label: 'ملاحظات الوحدة', type: 'textarea', span: 2, placeholder: 'أي ملاحظة عن الوحدة تظهر في كارت الوحدة وصفحتها والبحث' },
      { key: 'photos', label: 'الصور (حتى ٢٠ صورة)', type: 'photos', span: 2 },
      { key: 'videos', label: 'الفيديوهات (حتى ٢٠ فيديو)', type: 'videos', span: 2, hint: 'mp4 أو webm — بيشتغل جوه البرنامج' }
    ],
    saveLabel: u ? 'حفظ التعديلات' : 'إضافة الوحدة',
    onSave: async v => {
      if (!v.code) throw new Error('كود الوحدة مطلوب');
      if (codeTaken(v.code, u ? u.id : null)) throw new Error('الكود «' + v.code + '» مستخدم لوحدة أخرى');
      if (!v.areaId) throw new Error('اختر المنطقة');
      if (u) {
        const wasSold = u.status === 'sold';
        Object.assign(u, v, { updatedAt: Date.now() });
        if (u.status === 'sold' && !wasSold) u.soldAt = Date.now();
        if (u.status !== 'sold') u.soldAt = null;
      } else {
        const nw = Object.assign({ id: uid(), createdAt: Date.now(), updatedAt: Date.now() }, v);
        if (nw.status === 'sold') nw.soldAt = Date.now();
        S.data.units.push(nw);
      }
      await commit();
      toast(u ? 'تم حفظ التعديلات' : 'تمت إضافة الوحدة');
      if (!u && S.screen === 'units') S.areaTab = v.areaId;
      render();
    }
  });
  const priceIn = m.bodyEl.querySelector('[data-field="price"]');
  const pctIn = m.bodyEl.querySelector('[data-field="commissionPct"]');
  const commHint = document.createElement('div');
  commHint.className = 'hint';
  commHint.setAttribute('data-testid', 'commission-hint');
  if (pctIn && pctIn.parentElement) pctIn.parentElement.appendChild(commHint);
  function updComm() {
    const p = Number(priceIn && priceIn.value || 0), pc = Number(pctIn && pctIn.value || 0);
    const v = Math.round(p * pc) / 100;
    commHint.textContent = 'عمولة الشركة: ' + money(v) + ' (' + arNum(pc) + '٪ من ' + money(p) + ')';
  }
  if (priceIn) priceIn.addEventListener('input', updComm);
  if (pctIn) pctIn.addEventListener('input', updComm);
  updComm();
  const areaSel = m.bodyEl.querySelector('[data-field="areaId"]');
  const subSel = m.bodyEl.querySelector('[data-field="subAreaId"]');
  const codeInput = m.bodyEl.querySelector('[data-field="code"]');
  areaSel.addEventListener('change', () => {
    const subs = subAreasOf(areaSel.value);
    subSel.innerHTML = '<option value="">— بدون —</option>' + subs.map(s => '<option value="' + s.id + '">' + esc(s.name) + '</option>').join('');
    if (!u && codeInput) codeInput.value = nextUnitCode(areaSel.value);
  });
}

async function deleteUnit(id) {
  const u = unitOf(id);
  if (!u) return;
  const appts = apptsOfUnit(id);
  const ok = await confirmDialog({
    title: 'حذف وحدة',
    message: 'هتحذف الوحدة «' + u.code + ' — ' + u.title + '»' + (appts.length ? ' و' + arNum(appts.length) + ' معاينة مرتبطة بها' : '') + '. الحذف نهائي.',
    confirmLabel: 'حذف', danger: true
  });
  if (!ok) return;
  (u.photos || []).concat(u.videos || []).forEach(p => api.deletePhoto(p).catch(() => {}));
  S.data.archive = S.data.archive || [];
  S.data.archive.push({
    id: uid(), unitId: id, code: u.code, title: u.title, type: u.type, size: u.size, rooms: u.rooms,
    bathrooms: u.bathrooms, kitchens: u.kitchens, finishing: u.finishing, view: u.view, floor: u.floor,
    price: u.price, status: u.status, notes: u.notes, stage: u.stage || 'unsold', commissionPct: u.commissionPct, commission: commissionOf(u),
    area: areaName(u.areaId), sub: subName(u.subAreaId),
    owner: (ownerOf(u.ownerId) || {}).name || '',
    photos: (u.photos || []).length, videos: (u.videos || []).length,
    deletedAt: Date.now()
  });
  S.data.units = S.data.units.filter(x => x.id !== id);
  S.data.appointments = S.data.appointments.filter(a => a.unitId !== id);
  await commit();
  toast('تم حذف الوحدة');
  go('units');
}

function addPhotosToUnit(unitId) {
  const u = unitOf(unitId);
  if (!u) return;
  openPhotoPicker(async files => {
    const added = await addPhotoFiles(files, u.photos || [], 20);
    if (added.length) {
      u.photos = (u.photos || []).concat(added);
      u.updatedAt = Date.now();
      await commit();
      toast('تمت إضافة ' + arNum(added.length) + ' صورة');
      render();
    }
  });
}
async function removeUnitPhoto(unitId, index) {
  const u = unitOf(unitId);
  if (!u) return;
  const ok = await confirmDialog({ title: 'حذف صورة', message: 'هتحذف الصورة رقم ' + arNum(index + 1) + ' من الوحدة.', confirmLabel: 'حذف', danger: true });
  if (!ok) return;
  const [removed] = u.photos.splice(index, 1);
  if (removed) api.deletePhoto(removed).catch(() => {});
  await commit();
  galIndex = 0;
  render();
}

function addVideosToUnit(unitId) {
  const u = unitOf(unitId);
  if (!u) return;
  openVideoPicker(async files => {
    const added = await addVideoFiles(files, u.videos || [], 20);
    if (added.length) {
      u.videos = (u.videos || []).concat(added);
      u.updatedAt = Date.now();
      await commit();
      toast('تمت إضافة ' + arNum(added.length) + ' فيديو');
      render();
    }
  });
}
async function removeUnitVideo(unitId, index) {
  const u = unitOf(unitId);
  if (!u || !u.videos) return;
  const ok = await confirmDialog({ title: 'حذف فيديو', message: 'هتحذف الفيديو رقم ' + arNum(index + 1) + ' من الوحدة.', confirmLabel: 'حذف', danger: true });
  if (!ok) return;
  const [removed] = u.videos.splice(index, 1);
  if (removed) api.deletePhoto(removed).catch(() => {});
  await commit();
  render();
}

async function markUnitSold(unitId) {
  const u = unitOf(unitId);
  if (!u) return;
  const ok = await confirmDialog({
    title: 'تم البيع',
    message: 'هتتحول الوحدة «' + (u.code || '') + ' — ' + u.title + '» لمباعة، وتتنقل لأرشيف «تم البيع» بتاريخ النهاردة.',
    confirmLabel: 'تم البيع'
  });
  if (!ok) return;
  u.status = 'sold';
  u.stage = 'sold';
  u.soldAt = Date.now();
  u.updatedAt = Date.now();
  await commit();
  toast('تم تسجيل البيع — الوحدة في أرشيف «تم البيع»');
  render();
}

async function setUnitStage(unitId, stage) {
  const u = unitOf(unitId);
  if (!u) return;
  u.stage = stage;
  if (stage === 'sold') {
    u.status = 'sold';
    u.soldAt = u.soldAt || Date.now();
  } else if (u.status === 'sold') {
    u.status = 'available';
    u.soldAt = null;
  }
  u.updatedAt = Date.now();
  await commit();
  toast('اتنقلت إلى «' + (STAGE_LABEL[stage] || stage) + '»');
  render();
}

async function setArchivedStage(archiveId, stage) {
  const a = (S.data.archive || []).find(x => x.id === archiveId);
  if (!a) return;
  a.stage = stage;
  await commit();
  toast('اتنقلت إلى «' + (STAGE_LABEL[stage] || stage) + '»');
  render();
}

/* ---------- AI ad copy ---------- */
function adPrompt(u, kind, extra) {
  const o = ownerOf(u.ownerId);
  const NL = String.fromCharCode(10);
  const bits = [
    'المنطقة: ' + areaName(u.areaId) + (u.subAreaId ? ' — ' + subName(u.subAreaId) : ''),
    u.code ? 'كود الوحدة: ' + u.code : '',
    'النوع: ' + (u.type || ''),
    u.size ? 'المساحة: ' + u.size + ' م²' : '',
    u.rooms ? 'غرف: ' + u.rooms : '',
    u.bathrooms ? 'حمامات: ' + u.bathrooms : '',
    u.kitchens ? 'مطابخ: ' + u.kitchens : '',
    u.finishing ? 'التشطيب: ' + u.finishing : '',
    u.view ? 'الفيو: ' + u.view : '',
    u.floor ? 'الدور: ' + u.floor : '',
    u.price ? 'السعر: ' + u.price + ' جنيه مصري' : '',
    u.notes ? 'ملاحظات: ' + u.notes : '',
    o ? 'المالك: ' + o.name : ''
  ].filter(Boolean);
  const styles = {
    facebook: 'منشور فيسبوك تسويقي قصير (٤ إلى ٦ سطور) بإيموجي مناسبة في أول كل سطر، وفي الآخر سطر تواصل واضح.',
    whatsapp: 'رسالة واتساب قصيرة ومباشرة (٣ إلى ٥ سطور) تنفع تتبعت لعملاء، بدون إيموجي كتير.',
    formal: 'إعلان عقاري احترافي رسمي (فقرة واحدة من ٥ إلى ٧ سطور) بأسلوب راقٍ يصلح لموقع الشركة.'
  };
  const lines = [
    'أنت كاتب إعلانات عقارية محترف في السوق المصري، بتكتب لشركة «أصول للتسويق العقاري» في الإسكندرية.',
    'اكتب ' + (styles[kind] || styles.facebook),
    'اكتب بالعامية المصرية زي ما الناس بتتكلم في الإسكندرية، بسيطة وطبيعية، بدون مبالغات كاذبة، وبدون ذكر أي بيانات تواصل غير موجودة.',
    'استخدم بيانات الوحدة دي بالظبط وما تخترعش تفاصيل مش موجودة:',
    bits.join(NL)
  ];
  if (extra) lines.push('تفاصيل إضافية من صاحب الوحدة: ' + extra);
  lines.push('اكتب النص النهائي فقط بدون أي شرح أو مقدمات.');
  return lines.join(NL);
}

async function openAdCopy(unitId) {
  const u = unitOf(unitId);
  if (!u) return;
  const st = await api.aiKeyStatus();
  if (!st.hasKey) {
    openModal({
      title: 'إعلان بالذكاء الاصطناعي',
      sub: 'محتاج مفتاح Gemini الأول',
      body: '<div class="small" style="line-height:1.9">عشان تولّد إعلان، لازم تحفظ مفتاح Gemini API بتاعك مرة واحدة. المفتاح بيتحفظ على الجهاز ده فقط ومش بيتبعت لأي مكان غير Google، وتقدر تغيّره أو تمسحه من الإعدادات.</div>',
      actions: [
        { label: 'إلغاء', cls: 'ghost', testid: 'ai-cancel', onClick: c => c() },
        { label: 'فتح الإعدادات', cls: 'gold', testid: 'ai-goto-settings', primary: true, onClick: c => { c(); go('settings'); } }
      ]
    });
    return;
  }
  const body = document.createElement('div');
  body.innerHTML =
    '<div class="small muted" style="margin-bottom:10px">' + esc(unitLabel(u)) + ' — ' + esc(areaName(u.areaId)) + '</div>' +
    '<label class="fl"><span>نوع الإعلان</span><select data-field="kind" data-testid="ai-kind">' +
    '<option value="facebook">منشور فيسبوك</option><option value="whatsapp">رسالة واتساب</option><option value="formal">إعلان رسمي</option></select></label>' +
    '<label class="fl"><span>تفاصيل إضافية (اختياري)</span><textarea data-field="extra" data-testid="ai-extra" rows="3" placeholder="مثال: قريبة من محطة الترام، جاهزة للتسليم فوراً"></textarea></label>' +
    '<div class="err-text" data-testid="ai-error"></div>' +
    '<div data-testid="ai-result-wrap" hidden><label class="fl"><span>الإعلان (تقدر تعدله قبل النسخ)</span>' +
    '<textarea data-field="result" data-testid="ai-result" rows="9"></textarea></label>' +
    '<div class="row"><button class="btn ghost" data-testid="ai-copy">نسخ الإعلان</button>' +
    '<button class="btn ghost" data-testid="ai-save-notes">حفظ في ملاحظات الوحدة</button></div></div>';
  const m = openModal({
    title: 'إعلان بالذكاء الاصطناعي',
    sub: 'بيتكتب من بيانات الوحدة',
    wide: true,
    body,
    backdropClose: false,
    actions: [
      { label: 'إغلاق', cls: 'ghost', testid: 'ai-close', onClick: c => c() },
      { label: 'توليد الإعلان', cls: 'gold', testid: 'ai-generate', primary: true, onClick: async (c, bodyEl) => {
          const kind = bodyEl.querySelector('[data-testid="ai-kind"]').value;
          const extra = bodyEl.querySelector('[data-testid="ai-extra"]').value.trim();
          const err = bodyEl.querySelector('[data-testid="ai-error"]');
          const wrap = bodyEl.querySelector('[data-testid="ai-result-wrap"]');
          const out = bodyEl.querySelector('[data-testid="ai-result"]');
          const btn = m.modalEl.querySelector('[data-testid="ai-generate"]');
          err.textContent = '';
          btn.disabled = true; btn.textContent = 'بيتولّد…';
          const r = await api.aiGenerate({ prompt: adPrompt(u, kind, extra) });
          btn.disabled = false; btn.textContent = 'توليد الإعلان';
          if (!r.ok) {
            const msgs = {
              NO_KEY: 'مفيش مفتاح محفوظ — افتح الإعدادات وحفظ مفتاح Gemini.',
              BAD_KEY: 'المفتاح غير صحيح أو مش مفعّل. راجع المفتاح في الإعدادات.',
              QUOTA: 'خلص الحد المسموح للمفتاح دلوقتي — جرّب بعد شوية أو استخدم مفتاح تاني.',
              NETWORK: 'مفيش اتصال بالإنترنت. البرنامج شغال عادي، جرّب التوليد لما النت يرجع.',
              TIMEOUT: 'الطلب خد وقت أطول من المسموح — جرّب تاني.',
              EMPTY: 'الموديل رجع رد فاضي — جرّب توليد تاني.'
            };
            err.textContent = msgs[r.error] || ('تعذر التوليد: ' + (r.detail || r.error || 'خطأ غير معروف'));
            return true;
          }
          out.value = r.text;
          wrap.hidden = false;
          toast('تم توليد الإعلان');
          return true;
        } }
    ]
  });
  const bodyEl = m.bodyEl;
  bodyEl.querySelector('[data-testid="ai-copy"]').addEventListener('click', async () => {
    const txt = bodyEl.querySelector('[data-testid="ai-result"]').value;
    try { await navigator.clipboard.writeText(txt); toast('تم نسخ الإعلان'); }
    catch (e) { bodyEl.querySelector('[data-testid="ai-result"]').select(); document.execCommand('copy'); toast('تم نسخ الإعلان'); }
  });
  bodyEl.querySelector('[data-testid="ai-save-notes"]').addEventListener('click', async () => {
    const txt = bodyEl.querySelector('[data-testid="ai-result"]').value.trim();
    if (!txt) return;
    u.notes = (u.notes ? u.notes + '\n' : '') + '— إعلان: ' + txt;
    u.updatedAt = Date.now();
    await commit();
    toast('تم حفظ الإعلان في ملاحظات الوحدة');
    render();
  });
}

/* ---------- areas ---------- */
function openAreaForm(id) {
  const a = id ? areaOf(id) : null;
  formModal({
    title: a ? 'تعديل منطقة' : 'إضافة منطقة',
    sub: 'مثال: ميامي، المندرة، سموحة',
    values: a || { name: '', notes: '' },
    fields: [
      { key: 'name', label: 'اسم المنطقة', required: true, span: 2 },
      { key: 'notes', label: 'ملاحظات المنطقة', type: 'textarea', span: 2 }
    ],
    saveLabel: a ? 'حفظ' : 'إضافة',
    onSave: async v => {
      if (S.data.areas.some(x => x.name.trim() === v.name.trim() && (!a || x.id !== a.id))) throw new Error('فيه منطقة بنفس الاسم');
      if (a) Object.assign(a, v);
      else S.data.areas.push({ id: uid(), name: v.name, notes: v.notes, createdAt: Date.now() });
      await commit();
      toast(a ? 'تم حفظ المنطقة' : 'تمت إضافة المنطقة');
      render();
    }
  });
}

async function deleteArea(id) {
  const a = areaOf(id);
  if (!a) return;
  const units = unitsOfArea(id);
  const subs = subAreasOf(id);
  if (units.length) {
    toast('لا يمكن حذف «' + a.name + '» — فيها ' + arNum(units.length) + ' وحدة. احذف أو انقل الوحدات الأول.', 'err');
    return;
  }
  const ok = await confirmDialog({
    title: 'حذف منطقة',
    message: 'هتحذف منطقة «' + a.name + '»' + (subs.length ? ' و' + arNum(subs.length) + ' حي/قسم داخلها' : '') + '.',
    confirmLabel: 'حذف', danger: true
  });
  if (!ok) return;
  S.data.areas = S.data.areas.filter(x => x.id !== id);
  S.data.subAreas = S.data.subAreas.filter(x => x.areaId !== id);
  if (S.areaTab === id) S.areaTab = 'all';
  await commit();
  toast('تم حذف المنطقة');
  render();
}

function openSubAreaForm(id, areaId) {
  const s = id ? subOf(id) : null;
  formModal({
    title: s ? 'تعديل حي/قسم' : 'إضافة حي/قسم',
    sub: 'مثال: قبلي، بحري',
    values: s || { name: '', areaId: areaId, notes: '' },
    fields: [
      { key: 'name', label: 'الاسم', required: true },
      { key: 'areaId', label: 'المنطقة', type: 'select', required: true, options: S.data.areas.map(a => ({ value: a.id, label: a.name })) },
      { key: 'notes', label: 'ملاحظات', type: 'textarea', span: 2 }
    ],
    saveLabel: s ? 'حفظ' : 'إضافة',
    onSave: async v => {
      if (s) Object.assign(s, v);
      else S.data.subAreas.push({ id: uid(), name: v.name, areaId: v.areaId, notes: v.notes, createdAt: Date.now() });
      await commit();
      toast(s ? 'تم حفظ القسم' : 'تمت الإضافة');
      render();
    }
  });
}

async function deleteSubArea(id) {
  const s = subOf(id);
  if (!s) return;
  const n = S.data.units.filter(u => u.subAreaId === id).length;
  if (n) { toast('لا يمكن حذف «' + s.name + '» — فيها ' + arNum(n) + ' وحدة.', 'err'); return; }
  const ok = await confirmDialog({ title: 'حذف حي/قسم', message: 'هتحذف «' + s.name + '» من ' + areaName(s.areaId) + '.', confirmLabel: 'حذف', danger: true });
  if (!ok) return;
  S.data.subAreas = S.data.subAreas.filter(x => x.id !== id);
  await commit();
  toast('تم الحذف');
  render();
}

/* ---------- owners ---------- */
function openOwnerForm(id, assignToUnitId) {
  const o = id ? ownerOf(id) : null;
  formModal({
    title: o ? 'تعديل مالك' : 'إضافة مالك',
    values: o || { name: '', phone: '', whatsapp: '', notes: '' },
    fields: [
      { key: 'name', label: 'اسم المالك', required: true },
      { key: 'phone', label: 'الهاتف', type: 'tel', placeholder: '01000000000' },
      { key: 'whatsapp', label: 'واتساب', type: 'tel', placeholder: 'لو مختلف' },
      { key: 'notes', label: 'ملاحظات المالك', type: 'textarea', span: 2 }
    ],
    saveLabel: o ? 'حفظ' : 'إضافة',
    onSave: async v => {
      if (o) Object.assign(o, v);
      else {
        const nw = { id: uid(), name: v.name, phone: v.phone, whatsapp: v.whatsapp, notes: v.notes, createdAt: Date.now() };
        S.data.owners.push(nw);
        if (assignToUnitId) { const u = unitOf(assignToUnitId); if (u) u.ownerId = nw.id; }
      }
      await commit();
      toast(o ? 'تم حفظ بيانات المالك' : 'تمت إضافة المالك');
      render();
    }
  });
}

async function deleteOwner(id) {
  const o = ownerOf(id);
  if (!o) return;
  const n = S.data.units.filter(u => u.ownerId === id).length;
  const ok = await confirmDialog({
    title: 'حذف مالك',
    message: 'هتحذف «' + o.name + '»' + (n ? ' و' + arNum(n) + ' وحدة هتفضل بدون مالك' : '') + '.',
    confirmLabel: 'حذف', danger: true
  });
  if (!ok) return;
  S.data.units.forEach(u => { if (u.ownerId === id) u.ownerId = ''; });
  S.data.owners = S.data.owners.filter(x => x.id !== id);
  await commit();
  toast('تم حذف المالك');
  render();
}

/* ---------- clients ---------- */
function openClientForm(id) {
  const c = id ? clientOf(id) : null;
  formModal({
    title: c ? 'تعديل عميل' : 'إضافة عميل',
    values: c || { name: '', phone: '', status: 'جديد', notes: '' },
    fields: [
      { key: 'name', label: 'اسم العميل', required: true },
      { key: 'phone', label: 'الهاتف', type: 'tel' },
      { key: 'status', label: 'الحالة', type: 'select', options: CLIENT_STATUS.map(s => ({ value: s, label: s })) },
      { key: 'notes', label: 'ملاحظات العميل', type: 'textarea', span: 2 }
    ],
    saveLabel: c ? 'حفظ' : 'إضافة',
    onSave: async v => {
      if (c) Object.assign(c, v);
      else S.data.clients.push({ id: uid(), name: v.name, phone: v.phone, status: v.status, notes: v.notes, createdAt: Date.now() });
      await commit();
      toast(c ? 'تم حفظ بيانات العميل' : 'تمت إضافة العميل');
      render();
    }
  });
}

async function deleteClient(id) {
  const c = clientOf(id);
  if (!c) return;
  const n = S.data.appointments.filter(a => a.clientId === id).length;
  const ok = await confirmDialog({
    title: 'حذف عميل',
    message: 'هتحذف «' + c.name + '»' + (n ? ' و' + arNum(n) + ' معاينة مرتبطة به' : '') + '.',
    confirmLabel: 'حذف', danger: true
  });
  if (!ok) return;
  S.data.appointments = S.data.appointments.filter(a => a.clientId !== id);
  S.data.clients = S.data.clients.filter(x => x.id !== id);
  await commit();
  toast('تم حذف العميل');
  render();
}

/* ---------- client requests ---------- */
function openRequestForm(id) {
  const r = id ? byId(S.data.requests, id) : null;
  formModal({
    title: r ? 'تعديل طلب عميل' : 'إضافة طلب عميل',
    sub: 'بيانات عميل بيسأل على وحدة — منفصلة عن الوحدات والملاك',
    wide: true,
    values: r || { name: '', phone: '', specs: '', areaName: '', budget: '', status: 'جديد', notes: '' },
    fields: [
      { key: 'name', label: 'اسم العميل', required: true },
      { key: 'phone', label: 'رقم الهاتف', type: 'tel' },
      { key: 'specs', label: 'مواصفات الوحدة المطلوبة', type: 'textarea', span: 2, placeholder: 'مثال: ٣ غرف، ١٢٠ م²، دور عالي، تشطيب سوبر لوكس' },
      { key: 'areaName', label: 'المنطقة المطلوبة', datalist: S.data.areas.map(a => a.name), placeholder: 'ميامي' },
      { key: 'budget', label: 'الميزانية المقترحة (ج.م)', type: 'number', min: 0 },
      { key: 'status', label: 'حالة الطلب', type: 'select', options: REQ_STATUS.map(s => ({ value: s, label: s })) },
      { key: 'notes', label: 'ملاحظات', type: 'textarea', span: 2 }
    ],
    saveLabel: r ? 'حفظ' : 'إضافة الطلب',
    onSave: async v => {
      if (r) Object.assign(r, v);
      else S.data.requests.push(Object.assign({ id: uid(), createdAt: Date.now() }, v));
      await commit();
      toast(r ? 'تم حفظ الطلب' : 'تمت إضافة الطلب');
      render();
    }
  });
}

async function deleteRequest(id) {
  const r = byId(S.data.requests, id);
  if (!r) return;
  const ok = await confirmDialog({ title: 'حذف طلب', message: 'هتحذف طلب «' + r.name + '».', confirmLabel: 'حذف', danger: true });
  if (!ok) return;
  S.data.requests = S.data.requests.filter(x => x.id !== id);
  await commit();
  toast('تم حذف الطلب');
  render();
}

/* ---------- appointments ---------- */
function openApptForm(id, presetUnitId) {
  const a = id ? byId(S.data.appointments, id) : null;
  const units = S.data.units.slice().sort((x, y) => String(x.code).localeCompare(String(y.code)));
  let selectedUnitId = a ? a.unitId : (presetUnitId || (units[0] && units[0].id) || '');
  const v = a ? Object.assign({}, a) : {
    clientId: '', clientName: '', clientPhone: '', unitId: selectedUnitId,
    date: todayISO(), time: nowHHMM(), fee: '', status: 'مؤكد', notes: ''
  };

  const unitRows = units.length ? units.map(u =>
    '<label class="urow' + (u.id === selectedUnitId ? ' sel' : '') + '" data-unit-opt="' + u.id + '">' +
      '<input type="radio" name="unitpick" value="' + u.id + '"' + (u.id === selectedUnitId ? ' checked' : '') + '>' +
      '<span class="code-cell">' + esc(u.code || '—') + '</span>' +
      '<span class="t">' + esc(u.title) + '</span>' +
      '<span class="m">' + esc(areaName(u.areaId)) + ' · ' + money(u.price) + '</span></label>').join('')
    : '<div class="muted small" style="padding:12px">مفيش وحدات مسجلة. أضف وحدة من تبويب «الوحدات» الأول — المعاينة بتحتاج وحدة.</div>';

  const body = document.createElement('div');
  body.innerHTML =
    '<label class="fl"><span>الوحدة (' + arNum(units.length) + ' وحدة — اختار من القائمة)</span>' +
      '<div class="upick" data-testid="unit-pick">' + unitRows + '</div></label>' +
    '<div class="unit-summary" data-testid="unit-summary"></div>' +
    '<div class="form-grid">' +
      '<label class="fl"><span>العميل المسجل</span><select data-field="clientId">' +
        '<option value="">— اكتب الاسم تحت —</option>' +
        S.data.clients.map(c => '<option value="' + c.id + '"' + (v.clientId === c.id ? ' selected' : '') + '>' + esc(c.name) + (c.phone ? ' · ' + esc(c.phone) : '') + '</option>').join('') +
      '</select></label>' +
      '<label class="fl"><span>اسم العميل *</span><input data-field="clientName" data-testid="appt-client-name" value="' + esc(v.clientName || '') + '"></label>' +
      '<label class="fl"><span>رقم هاتف العميل</span><input type="tel" data-field="clientPhone" data-testid="appt-client-phone" value="' + esc(v.clientPhone || '') + '"></label>' +
      '<label class="fl"><span>سعر المعاينة (ج.م)</span><input type="number" min="0" data-field="fee" data-testid="appt-fee" value="' + esc(v.fee == null ? '' : v.fee) + '"></label>' +
      '<label class="fl"><span>تاريخ المعاينة * (يوم/شهر/سنة)</span><input type="date" data-field="date" data-testid="appt-date" value="' + esc(v.date || '') + '"></label>' +
      '<label class="fl"><span>الساعة *</span><input type="time" data-field="time" data-testid="appt-time" value="' + esc(v.time || '') + '"></label>' +
      '<label class="fl"><span>حالة المعاينة</span><select data-field="status">' +
        APPT_STATUS.map(x => '<option value="' + x + '"' + ((v.status || 'مؤكد') === x ? ' selected' : '') + '>' + x + '</option>').join('') +
      '</select></label>' +
      '<label class="fl span2"><span>ملاحظات</span><textarea data-field="notes" rows="2" data-testid="appt-notes">' + esc(v.notes || '') + '</textarea></label>' +
    '</div>' +
    '<div class="hint" data-testid="appt-date-hint"></div>' +
    '<div class="err-text" data-testid="appt-err"></div>';

  const m = openModal({
    title: a ? 'تعديل معاينة' : 'إضافة معاينة',
    sub: 'اختار الوحدة · العميل · التاريخ والساعة',
    wide: true,
    body,
    backdropClose: false,
    actions: [
      { label: 'إلغاء', cls: 'ghost', testid: 'modal-cancel', onClick: c => c() },
      { label: a ? 'حفظ' : 'إضافة المعاينة', cls: 'gold', testid: 'modal-save', primary: true, onClick: () => save() }
    ]
  });
  const bodyEl = m.bodyEl;

  function unitSummary() {
    const u = unitOf(selectedUnitId);
    const box = bodyEl.querySelector('[data-testid="unit-summary"]');
    if (!box) return;
    box.innerHTML = u
      ? '<b class="gold">' + esc(u.code || '') + '</b> · ' + esc(u.title) + ' — ' + esc(areaName(u.areaId)) +
        (u.subAreaId ? ' · ' + esc(subName(u.subAreaId)) : '') + ' · ' + money(u.price) +
        (u.size ? ' · ' + arNum(u.size) + ' م²' : '') + (u.rooms ? ' · ' + arNum(u.rooms) + ' غرف' : '') +
        (u.view ? ' · ' + esc(u.view) : '') + (u.finishing ? ' · ' + esc(u.finishing) : '')
      : 'اختار وحدة من القائمة.';
  }
  function dateHint() {
    const d = bodyEl.querySelector('[data-field="date"]').value;
    const t = bodyEl.querySelector('[data-field="time"]').value;
    const el = bodyEl.querySelector('[data-testid="appt-date-hint"]');
    if (el) el.textContent = (d && t) ? 'المعاينة: ' + fmtAppt(d, t) + ' (' + weekday(d) + ')' : '';
  }
  bodyEl.addEventListener('change', ev => {
    if (ev.target.name === 'unitpick') {
      selectedUnitId = ev.target.value;
      bodyEl.querySelectorAll('.urow').forEach(r => r.classList.toggle('sel', r.getAttribute('data-unit-opt') === selectedUnitId));
      unitSummary();
    }
    if (ev.target.getAttribute('data-field') === 'clientId') {
      const c = clientOf(ev.target.value);
      if (c) {
        bodyEl.querySelector('[data-field="clientName"]').value = c.name || '';
        if (!bodyEl.querySelector('[data-field="clientPhone"]').value) bodyEl.querySelector('[data-field="clientPhone"]').value = c.phone || '';
      }
    }
    dateHint();
  });
  bodyEl.addEventListener('input', dateHint);
  unitSummary();
  dateHint();

  async function save() {
    const err = bodyEl.querySelector('[data-testid="appt-err"]');
    err.textContent = '';
    const val = k => { const el = bodyEl.querySelector('[data-field="' + k + '"]'); return el ? String(el.value || '').trim() : ''; };
    const unitId = selectedUnitId;
    const clientName = val('clientName');
    const date = val('date');
    const time = val('time');
    if (!unitId) { err.textContent = 'اختار الوحدة الأول'; return; }
    if (!clientName) { err.textContent = 'اكتب اسم العميل'; return; }
    if (!date || !time) { err.textContent = 'التاريخ والساعة مطلوبين'; return; }
    const payload = {
      unitId, clientId: val('clientId'), clientName, clientPhone: val('clientPhone'),
      date, time, status: val('status') || 'مؤكد', notes: val('notes'),
      fee: val('fee') === '' ? 0 : Number(val('fee'))
    };
    try {
      if (a) Object.assign(a, payload);
      else S.data.appointments.push(Object.assign({ id: uid(), history: [], createdAt: Date.now() }, payload));
      await commit();
      toast(a ? 'تم حفظ المعاينة' : 'تمت إضافة المعاينة');
      m.close();
      render();
    } catch (e) {
      err.textContent = 'تعذر الحفظ: ' + (e && e.message || e);
    }
  }
}

function postponeAppt(id) {
  const a = byId(S.data.appointments, id);
  if (!a) return;
  const u = unitOf(a.unitId);
  formModal({
    title: 'تأجيل معاينة',
    sub: (a.clientName || '') + ' · ' + (u ? (u.code + ' — ' + u.title) : '') + ' · الموعد الحالي: ' + fmtAppt(a.date, a.time),
    values: { date: a.date, time: a.time, note: '' },
    fields: [
      { key: 'date', label: 'التاريخ الجديد', type: 'date', required: true },
      { key: 'time', label: 'الساعة الجديدة', type: 'time', required: true },
      { key: 'note', label: 'سبب التأجيل (اختياري)', type: 'textarea', span: 2 }
    ],
    saveLabel: 'تأجيل الموعد',
    onSave: async v => {
      if (v.date === a.date && v.time === a.time) throw new Error('اختار موعد مختلف عن الحالي');
      a.history = a.history || [];
      a.history.push({ fromDate: a.date, fromTime: a.time, at: Date.now(), note: v.note || '' });
      a.date = v.date;
      a.time = v.time;
      if (v.note) a.notes = (a.notes ? a.notes + ' | ' : '') + 'تأجيل: ' + v.note;
      await commit();
      toast('تم تأجيل المعاينة إلى ' + fmtAppt(a.date, a.time));
      render();
    }
  });
}

async function deleteAppt(id) {
  const a = byId(S.data.appointments, id);
  if (!a) return;
  const ok = await confirmDialog({ title: 'حذف معاينة', message: 'هتحذف معاينة «' + (a.clientName || '') + '» بتاريخ ' + fmtAppt(a.date, a.time) + '.', confirmLabel: 'حذف', danger: true });
  if (!ok) return;
  S.data.appointments = S.data.appointments.filter(x => x.id !== id);
  await commit();
  toast('تم حذف المعاينة');
  render();
}

/* ---------- export ---------- */
function csvEscape(v) { const s = String(v == null ? '' : v); return '"' + s.replace(/"/g, '""') + '"'; }
async function exportUnitsCsv() {
  const list = filteredUnits();
  const head = ['الكود', 'الاسم', 'المنطقة', 'الحي', 'النوع', 'المساحة', 'الغرف', 'الحمامات', 'المطابخ', 'التشطيب', 'الفيو', 'الدور', 'السعر', 'نسبة الشركة', 'عمولة الشركة', 'الحالة', 'المالك', 'هاتف المالك', 'عدد الصور', 'عدد الفيديوهات', 'ملاحظات'];
  const rows = list.map(u => {
    const o = ownerOf(u.ownerId);
    return [u.code, u.title, areaName(u.areaId), subName(u.subAreaId), u.type, u.size, u.rooms, u.bathrooms, u.kitchens,
      u.finishing, u.view, u.floor, u.price, u.commissionPct, commissionOf(u), STATUS_LABEL[u.status] || '', o ? o.name : '', o ? o.phone : '',
      (u.photos || []).length, (u.videos || []).length, u.notes].map(csvEscape).join(',');
  });
  const csv = '\uFEFF' + head.map(csvEscape).join(',') + '\r\n' + rows.join('\r\n');
  const res = await api.exportCsv({ filename: 'asool-units.csv', content: csv });
  if (res && res.saved) toast('تم حفظ الكشف: ' + res.path);
}
async function exportRequestsCsv() {
  const head = ['العميل', 'الهاتف', 'المواصفات', 'المنطقة', 'الميزانية', 'الحالة', 'ملاحظات'];
  const rows = S.data.requests.map(r => [r.name, r.phone, r.specs, r.areaName, r.budget, r.status, r.notes].map(csvEscape).join(','));
  const csv = '\uFEFF' + head.map(csvEscape).join(',') + '\r\n' + rows.join('\r\n');
  const res = await api.exportCsv({ filename: 'asool-requests.csv', content: csv });
  if (res && res.saved) toast('تم حفظ الكشف: ' + res.path);
}
