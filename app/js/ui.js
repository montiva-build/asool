/* ===== أصول — UI kit: modal, forms, toast ===== */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toast(msg, kind) {
  const root = document.getElementById('toast-root');
  while (root.children.length >= 3) root.removeChild(root.firstChild);
  const t = document.createElement('div');
  t.className = 'toast' + (kind === 'err' ? ' err' : '');
  t.textContent = msg;
  root.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; }, 2200);
  setTimeout(() => t.remove(), 2600);
}

function openModal(opts) {
  const root = document.getElementById('modal-root');
  const layer = document.createElement('div');
  layer.className = 'modal-layer';
  layer.style.cssText = 'position:absolute;inset:0';
  layer.innerHTML =
    '<div class="modal-back"></div>' +
    '<div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" data-testid="modal">' +
      '<div class="modal-head"><div><h2>' + esc(opts.title || '') + '</h2>' +
        (opts.sub ? '<div class="sub">' + esc(opts.sub) + '</div>' : '') + '</div>' +
        '<button class="modal-x" data-testid="modal-x" title="إغلاق">×</button></div>' +
      '<div class="modal-body"></div>' +
      '<div class="modal-foot"></div>' +
    '</div>';
  root.appendChild(layer);
  root.classList.add('open');

  const modalEl = layer.querySelector('.modal');
  const bodyEl = layer.querySelector('.modal-body');
  const footEl = layer.querySelector('.modal-foot');

  function close() {
    layer.remove();
    if (!root.querySelector('.modal-layer')) root.classList.remove('open');
  }

  layer.querySelector('.modal-back').addEventListener('click', () => { if (opts.backdropClose !== false) close(); });
  layer.querySelector('.modal-x').addEventListener('click', close);

  if (typeof opts.body === 'string') bodyEl.innerHTML = opts.body;
  else if (opts.body) bodyEl.appendChild(opts.body);

  (opts.actions || []).forEach(a => {
    const b = document.createElement('button');
    b.className = 'btn ' + (a.cls || 'ghost');
    b.textContent = a.label;
    if (a.testid) b.setAttribute('data-testid', a.testid);
    else if (a.primary) b.setAttribute('data-testid', 'modal-save');
    b.addEventListener('click', () => a.onClick ? a.onClick(close, bodyEl) : close());
    if (a.spacer) { const sp = document.createElement('span'); sp.className = 'spacer'; footEl.appendChild(sp); }
    footEl.appendChild(b);
  });

  return { el: layer, modalEl, bodyEl, footEl, close };
}

function confirmDialog(opts) {
  return new Promise(resolve => {
    const m = openModal({
      title: opts.title || 'تأكيد',
      sub: opts.sub || '',
      body: '<div style="font-size:13.5px;color:#d6d2ca;line-height:1.7">' + esc(opts.message || '') + '</div>',
      actions: [
        { label: opts.cancelLabel || 'إلغاء', cls: 'ghost', testid: 'confirm-cancel', onClick: c => { c(); resolve(false); } },
        { label: opts.confirmLabel || 'تأكيد', cls: opts.danger ? 'danger' : 'gold', testid: 'confirm-ok', primary: true, onClick: c => { c(); resolve(true); } }
      ]
    });
    m.el.querySelector('[data-testid="confirm-ok"]').focus();
  });
}

/* photo picker: creates a real file input, so both the user and the test driver use it */
function openVideoPicker(onFiles) {
  const old = document.getElementById('__video_input');
  if (old) old.remove();
  const input = document.createElement('input');
  input.type = 'file';
  input.id = '__video_input';
  input.accept = 'video/*';
  input.multiple = true;
  input.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const files = input.files;
    if (files && files.length) onFiles(files);
    setTimeout(() => input.remove(), 100);
  });
  input.click();
  return input;
}

function openPhotoPicker(onFiles) {
  const old = document.getElementById('__photo_input');
  if (old) old.remove();
  const input = document.createElement('input');
  input.type = 'file';
  input.id = '__photo_input';
  input.accept = 'image/*';
  input.multiple = true;
  input.style.cssText = 'position:fixed;left:-1000px;top:0;width:1px;height:1px;opacity:0';
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const files = input.files;
    if (files && files.length) onFiles(files);
    setTimeout(() => input.remove(), 100);
  });
  input.click();
  return input;
}

/* ---------- form builder ----------
   fields: [{key,label,type,required,options,placeholder,hint,span,min,max,rows,datalist}]
   values: object (mutated copy passed to onSave)
   type: text | number | tel | textarea | select | date | time | photos | static | readonly
*/
function formModal(opts) {
  const values = Object.assign({}, opts.values || {});
  if (opts.photos) values.photos = (opts.photos || []).slice();
  if (opts.videos) values.videos = (opts.videos || []).slice();
  const fields = opts.fields;

  function renderFields() {
    return fields.map(f => {
      const v = values[f.key] == null ? '' : values[f.key];
      const span = f.span === 2 ? ' span2' : '';
      if (f.type === 'static') {
        return '<div class="fl' + span + '"><span>' + esc(f.label) + '</span><div class="v" style="font-size:13px;font-weight:600">' + (f.html || esc(v)) + '</div></div>';
      }
      if (f.type === 'textarea') {
        return '<label class="fl' + span + '"><span>' + esc(f.label) + (f.required ? ' *' : '') + '</span>' +
          '<textarea data-field="' + f.key + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(v) + '</textarea>' +
          (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</label>';
      }
      if (f.type === 'select') {
        return '<label class="fl' + span + '"><span>' + esc(f.label) + (f.required ? ' *' : '') + '</span>' +
          '<select data-field="' + f.key + '">' +
          (f.options || []).map(o => '<option value="' + esc(o.value) + '"' + (String(o.value) === String(v) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') +
          '</select>' + (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</label>';
      }
      if (f.type === 'videos') {
        return '<div class="fl span2"><span>' + esc(f.label) + '</span>' + videosManagerHtml() +
          (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</div>';
      }
      if (f.type === 'photos') {
        return '<div class="fl span2"><span>' + esc(f.label) + '</span>' + photosManagerHtml() +
          (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</div>';
      }
      const type = f.type === 'number' ? 'number' : f.type === 'tel' ? 'tel' : f.type === 'date' ? 'date' : f.type === 'time' ? 'time' : 'text';
      return '<label class="fl' + span + '"><span>' + esc(f.label) + (f.required ? ' *' : '') + '</span>' +
        '<input type="' + type + '" data-field="' + f.key + '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '"' +
        (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') +
        (f.datalist ? ' list="dl-' + f.key + '"' : '') + '>' +
        (f.datalist ? '<datalist id="dl-' + f.key + '">' + f.datalist.map(d => '<option value="' + esc(d) + '">').join('') + '</datalist>' : '') +
        (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</label>';
    }).join('');
  }

  function photosManagerHtml() {
    const max = opts.maxPhotos || 20;
    const list = values.photos || [];
    return '<div class="photos-mgr" data-photos-mgr>' +
      list.map((p, i) => '<div class="pm" style="background-image:url(\'' + photoUrl(p) + '\')">' +
        '<button type="button" class="x" data-photo-remove="' + i + '" title="حذف الصورة">×</button></div>').join('') +
      (list.length < max ? '<button type="button" class="addbtn" data-add-photos>' + icon('camera', 16) + '<span>إضافة صور</span></button>' : '') +
      '<div class="cnt">' + arNum(list.length) + ' / ' + arNum(max) + ' صورة</div>' +
      '</div>';
  }

  function videosManagerHtml() {
    const max = opts.maxVideos || 20;
    const list = values.videos || [];
    return '<div class="photos-mgr" data-videos-mgr>' +
      list.map((v, i) => '<div class="pm" style="width:120px;height:70px;background:#000;overflow:hidden">' +
        '<video src="' + photoUrl(v) + '" muted preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>' +
        '<button type="button" class="x" data-video-remove="' + i + '" title="حذف الفيديو">×</button></div>').join('') +
      (list.length < max ? '<button type="button" class="addbtn" data-add-videos style="width:120px;height:70px">' + icon('camera', 16) + '<span>إضافة فيديو</span></button>' : '') +
      '<div class="cnt">' + arNum(list.length) + ' / ' + arNum(max) + ' فيديو</div>' +
      '</div>';
  }

  function wireVideos() {
    const mgr = body.querySelector('[data-videos-mgr]');
    if (!mgr) return;
    mgr.addEventListener('click', async ev => {
      const rm = ev.target.closest('[data-video-remove]');
      if (rm) {
        const i = Number(rm.getAttribute('data-video-remove'));
        const removed = values.videos[i];
        values.videos.splice(i, 1);
        if (removed) api.deletePhoto(removed).catch(() => {});
        refreshVideos();
        return;
      }
      if (ev.target.closest('[data-add-videos]')) {
        openVideoPicker(async files => {
          const added = await addVideoFiles(files, values.videos, opts.maxVideos || 20);
          values.videos.push.apply(values.videos, added);
          refreshVideos();
          if (added.length) toast('تمت إضافة ' + arNum(added.length) + ' فيديو');
        });
      }
    });
  }
  function refreshVideos() {
    const mgr = body.querySelector('[data-videos-mgr]');
    if (!mgr) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = videosManagerHtml();
    mgr.replaceWith(tmp.firstChild);
    wireVideos();
  }

  const body = document.createElement('div');
  body.innerHTML = '<div class="form-grid">' + renderFields() + '</div><div class="err-text" data-form-err></div>';

  const m = openModal({
    title: opts.title,
    sub: opts.sub,
    wide: opts.wide,
    body,
    backdropClose: false,
    actions: [
      { label: opts.cancelLabel || 'إلغاء', cls: 'ghost', testid: 'modal-cancel', onClick: c => c() },
      { label: opts.saveLabel || 'حفظ', cls: 'gold', testid: 'modal-save', primary: true, onClick: () => submit() }
    ]
  });

  function wirePhotos() {
    const mgr = body.querySelector('[data-photos-mgr]');
    if (!mgr) return;
    mgr.addEventListener('click', async ev => {
      const rm = ev.target.closest('[data-photo-remove]');
      if (rm) {
        const i = Number(rm.getAttribute('data-photo-remove'));
        const removed = values.photos[i];
        values.photos.splice(i, 1);
        if (removed) api.deletePhoto(removed).catch(() => {});
        refreshPhotos();
        return;
      }
      if (ev.target.closest('[data-add-photos]')) {
        openPhotoPicker(async files => {
          const added = await addPhotoFiles(files, values.photos, opts.maxPhotos || 20);
          values.photos.push.apply(values.photos, added);
          refreshPhotos();
          if (added.length) toast('تمت إضافة ' + arNum(added.length) + ' صورة');
        });
      }
    });
  }
  function refreshPhotos() {
    const mgr = body.querySelector('[data-photos-mgr]');
    if (!mgr) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = photosManagerHtml();
    mgr.replaceWith(tmp.firstChild);
    wirePhotos();
  wireVideos();
  }
  wirePhotos();
  wireVideos();

  function readValues() {
    fields.forEach(f => {
      if (f.type === 'photos' || f.type === 'videos' || f.type === 'static') return;
      const el = body.querySelector('[data-field="' + f.key + '"]');
      if (!el) return;
      let v = el.value;
      if (f.type === 'number') v = v === '' ? '' : Number(v);
      values[f.key] = typeof v === 'string' ? v.trim() : v;
    });
    return values;
  }

  function showError(msg) {
    const e = body.querySelector('[data-form-err]');
    if (e) e.textContent = msg;
  }

  async function submit() {
    readValues();
    const missing = fields.filter(f => f.required && (values[f.key] === '' || values[f.key] == null));
    if (missing.length) {
      showError('لازم تكمل: ' + missing.map(f => f.label).join('، '));
      return;
    }
    const neg = fields.filter(f => f.type === 'number' && values[f.key] !== '' && Number(values[f.key]) < 0);
    if (neg.length) { showError('القيم الرقمية لا تكون سالبة'); return; }
    showError('');
    try {
      const keepOpen = await opts.onSave(values, m);
      if (keepOpen !== true) m.close();
    } catch (e) {
      console.error(e);
      showError(e && e.message ? e.message : 'تعذر الحفظ');
    }
  }

  const first = body.querySelector('input,select,textarea');
  if (first) first.focus();
  return m;
}
