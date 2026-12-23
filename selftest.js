/* أصول — end-to-end self test.
   Drives the real UI (DOM clicks + typed values + real photo import) against the real data layer. */
const fs = require('fs');
const path = require('path');

const HELPERS = `
window.__t = {
  q: s => document.querySelector(s),
  click: s => { const el = document.querySelector(s); if (!el) throw new Error('missing ' + s); el.click(); return true; },
  set: (s, v) => {
    const el = document.querySelector(s);
    if (!el) throw new Error('missing ' + s);
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return el.value;
  },
  text: s => { const el = document.querySelector(s); return el ? el.textContent.trim() : null; },
  n: s => document.querySelectorAll(s).length,
  waitFor: async (s, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { if (document.querySelector(s)) return true; await new Promise(r => setTimeout(r, 40)); } throw new Error('timeout waiting ' + s); },
  waitGone: async (s, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 6000)) { if (!document.querySelector(s)) return true; await new Promise(r => setTimeout(r, 40)); } throw new Error('timeout waiting gone ' + s); },
  waitCount: async (s, k, ms) => { const t0 = Date.now(); while (Date.now() - t0 < (ms || 10000)) { if (document.querySelectorAll(s).length === k) return true; await new Promise(r => setTimeout(r, 60)); } throw new Error('timeout waiting count ' + s + '=' + k + ' (now ' + document.querySelectorAll(s).length + ')'); },
  files: (s, b64, mime) => {
    const dt = new DataTransfer();
    b64.forEach((b, i) => {
      const bin = atob(b); const arr = new Uint8Array(bin.length);
      for (let j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
      const mm = mime || 'image/jpeg';
      dt.items.add(new File([arr], 'file' + (i + 1) + (mm.indexOf('video') === 0 ? '.webm' : '.jpg'), { type: mm }));
    });
    const inp = document.querySelector(s);
    if (!inp) throw new Error('no file input ' + s);
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return dt.files.length;
  },
  state: () => window.__asoolTest.counts(),
  data: () => window.__asoolTest.state(),
  ids: () => {
    const d = window.__asoolTest.state();
    return {
      areas: d.areas.map(a => ({ id: a.id, name: a.name })),
      subs: d.subAreas.map(s => ({ id: s.id, name: s.name, areaId: s.areaId })),
      units: d.units.map(u => ({ id: u.id, code: u.code, title: u.title, photos: (u.photos || []).length, videos: (u.videos || []).length, price: u.price, ownerId: u.ownerId, status: u.status, stage: u.stage, soldAt: u.soldAt || null, commissionPct: u.commissionPct })),
      owners: d.owners.map(o => ({ id: o.id, name: o.name })),
      clients: d.clients.map(c => ({ id: c.id, name: c.name })),
      requests: d.requests.map(r => ({ id: r.id, name: r.name, budget: r.budget })),
      appts: d.appointments.map(a => ({ id: a.id, date: a.date, time: a.time, unitId: a.unitId, fee: a.fee, history: (a.history || []).length }))
    };
  }
};
`;

function iso(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + (offsetDays || 0));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function run(win, outDir, ctx) {
  const report = { startedAt: new Date().toISOString(), steps: [], screenshots: [], images: [], errors: [] };
  const imgDir = path.join(outDir, 'images');
  const js = code => win.webContents.executeJavaScript(code, true);
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  const shot = async name => {
    await sleep(400);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(outDir, name + '.png'), img.toPNG());
    report.screenshots.push(name + '.png');
  };
  const step = async (name, fn) => {
    const t = Date.now();
    try {
      const d = await fn();
      report.steps.push({ name, ok: true, detail: d === undefined ? null : d, ms: Date.now() - t });
    } catch (e) {
      report.steps.push({ name, ok: false, error: String((e && e.message) || e), ms: Date.now() - t });
    }
  };

  const finish = () => {
    try {
      const data = JSON.parse(fs.readFileSync(ctx.dataFile, 'utf8'));
      report.onDisk = {
        areas: (data.areas || []).length,
        subAreas: (data.subAreas || []).length,
        units: (data.units || []).length,
        owners: (data.owners || []).length,
        clients: (data.clients || []).length,
        requests: (data.requests || []).length,
        appointments: (data.appointments || []).length,
        photosOnDisk: fs.readdirSync(ctx.photosDir).length
      };
    } catch (e) {
      report.errors.push('read data.json: ' + e.message);
    }
    report.finishedAt = new Date().toISOString();
    report.failed = report.steps.filter(s => !s.ok).length;
    fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2));
    setTimeout(() => ctx.app.exit(report.failed ? 1 : 0), 300);
  };

  const guard = setTimeout(() => {
    report.errors.push('global timeout');
    report.steps.push({ name: 'GLOBAL TIMEOUT', ok: false, error: 'test exceeded 300s' });
    report.failed = report.steps.filter(s => !s.ok).length;
    try { fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2)); } catch (e) { /* ignore */ }
    ctx.app.exit(1);
  }, 300000);

  try {
    // test images
    const images = [];
    for (let i = 1; i <= 4; i++) {
      const p = path.join(imgDir, 'photo' + i + '.jpg');
      if (fs.existsSync(p)) { images.push(fs.readFileSync(p).toString('base64')); report.images.push('photo' + i + '.jpg'); }
    }
    if (images.length < 4) throw new Error('test images missing in ' + imgDir);
    const vids = [];
    for (let i = 1; i <= 2; i++) {
      const vp = path.join(imgDir, 'clip' + i + '.webm');
      if (fs.existsSync(vp)) { vids.push(fs.readFileSync(vp).toString('base64')); report.images.push('clip' + i + '.webm'); }
    }
    if (vids.length < 2) throw new Error('test videos missing in ' + imgDir);

    await js(HELPERS + '\n"ok"');

    /* ---- 1. first run ---- */
    await step('first run shows setup screen', async () => {
      await js(`__t.waitFor('#setup-form:not([hidden])', 15000)`);
      await shot('01-first-run');
      return 'setup form visible';
    });

    await step('create login credentials + recovery code', async () => {
      await js(`__t.set('#setup-user', 'وليد سالم')`);
      await js(`__t.set('#setup-pass', 'Asool@2026')`);
      await js(`__t.set('#setup-pass2', 'Asool@2026')`);
      await js(`__t.click('[data-testid="setup-submit"]')`);
      await js(`__t.waitFor('[data-testid="recovery-code"]', 10000)`);
      const code = await js(`__t.text('[data-testid="recovery-code"]')`);
      await shot('02-recovery-code');
      await js(`__t.click('[data-testid="after-setup"]')`);
      await js(`__t.waitFor('#shell:not([hidden])', 10000)`);
      if (!code || code.length < 8) throw new Error('no recovery code');
      return { recoveryCode: code };
    });

    await step('dashboard renders with zero data', async () => {
      await shot('03-dashboard-empty');
      return await js(`__t.text('#view h1')`);
    });

    /* ---- 2. areas + sub-areas ---- */
    await step('add area ميامي with notes', async () => {
      await js(`__t.click('[data-testid="nav-areas"]')`);
      await js(`__t.click('[data-testid="add-area"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="name"]', 'ميامي')`);
      await js(`__t.set('[data-field="notes"]', 'منطقة ميامي — على البحر، المتر أعلى في البحري')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const c = await js(`__t.state()`);
      if (c.areas !== 1) throw new Error('areas=' + c.areas);
      return c;
    });

    await step('add sub-areas قبلي and بحري under ميامي', async () => {
      for (const nm of ['قبلي', 'بحري']) {
        await js(`__t.click('[data-testid="add-subarea"]')`);
        await js(`__t.waitFor('[data-testid="modal"]')`);
        await js(`__t.set('[data-field="name"]', '${nm}')`);
        await js(`__t.click('[data-testid="modal-save"]')`);
        await js(`__t.waitGone('[data-testid="modal"]')`);
      }
      const c = await js(`__t.state()`);
      if (c.subAreas !== 2) throw new Error('subAreas=' + c.subAreas);
      return c;
    });

    await step('add second area المندرة + its sub-area', async () => {
      await js(`__t.click('[data-testid="add-area"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="name"]', 'المندرة')`);
      await js(`__t.set('[data-field="notes"]', 'المندرة — قريبة من الترام')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const addSub = `(function(){const b=document.querySelectorAll('[data-testid="add-subarea"]');b[b.length-1].click();return true})()`;
      await js(addSub);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="name"]', 'قبلي')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const c = await js(`__t.state()`);
      if (c.areas !== 2 || c.subAreas !== 3) throw new Error(JSON.stringify(c));
      await shot('04-areas');
      return c;
    });

    /* ---- 3. owners ---- */
    await step('add owner with phone and notes', async () => {
      await js(`__t.click('[data-testid="nav-owners"]')`);
      await js(`__t.click('[data-testid="add-owner"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="name"]', 'محمد عبد الرحمن')`);
      await js(`__t.set('[data-field="phone"]', '01001234567')`);
      await js(`__t.set('[data-field="notes"]', 'مالك برج اللؤلؤة — يفضل الاتصال بعد العصر')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const c = await js(`__t.state()`);
      if (c.owners !== 1) throw new Error('owners=' + c.owners);
      return c;
    });

    /* ---- 4. unit with photos ---- */
    await step('add unit with 3 photos and notes', async () => {
      await js(`__t.click('[data-testid="nav-units"]')`);
      await js(`__t.click('[data-testid="add-unit"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      const ids = await js(`__t.ids()`);
      const mayami = ids.areas.find(a => a.name === 'ميامي');
      const bahri = ids.subs.find(s => s.name === 'بحري' && s.areaId === mayami.id);
      await js(`__t.set('[data-field="areaId"]', '${mayami.id}')`);
      await js(`__t.set('[data-field="subAreaId"]', '${bahri.id}')`);
      await js(`__t.set('[data-field="title"]', 'شقة ٣ غرف فيو على البحر — برج اللؤلؤة')`);
      await js(`__t.set('[data-field="size"]', '40')`);
      await js(`__t.set('[data-field="rooms"]', '3')`);
      await js(`__t.set('[data-field="bathrooms"]', '2')`);
      await js(`__t.set('[data-field="kitchens"]', '1')`);
      await js(`__t.set('[data-field="finishing"]', 'ألترا لوكس')`);
      await js(`__t.set('[data-field="view"]', 'فيو بحر مباشر')`);
      await js(`__t.set('[data-field="floor"]', 'الرابع')`);
      await js(`__t.set('[data-field="price"]', '1450000')`);
      await js(`__t.set('[data-field="notes"]', 'فيو مباشر على البحر، جاهزة للسكن، عداد كهرباء جديد')`);
      await js(`__t.click('[data-add-photos]')`);
      await js(`__t.waitFor('#__photo_input', 5000)`);
      await js(`__t.files('#__photo_input', ${JSON.stringify(images.slice(0, 3))})`);
      await js(`__t.waitCount('[data-photos-mgr] .pm', 3, 20000)`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]', 15000)`);
      const ids2 = await js(`__t.ids()`);
      if (ids2.units.length !== 1) throw new Error('units=' + ids2.units.length);
      if (ids2.units[0].photos !== 3) throw new Error('photos=' + ids2.units[0].photos);
      if (!ids2.units[0].code) throw new Error('no unit code');
      return ids2.units[0];
    });

    await step('unit card shows code, price, notes', async () => {
      await js(`__t.waitFor('.ucard', 8000)`);
      const cardText = await js(`__t.text('.ucard')`);
      await shot('05-units-grid');
      const hasCode = /[A-Z]-\d+/.test(cardText);
      if (!hasCode) throw new Error('code not shown on card: ' + cardText.slice(0, 120));
      return { cardText: cardText.slice(0, 160) };
    });

    await step('assign owner to unit via edit form', async () => {
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="unit-card-${ids.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="unit-edit"]', 6000)`);
      await js(`__t.click('[data-testid="unit-edit"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="ownerId"]', '${ids.owners[0].id}')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const ids2 = await js(`__t.ids()`);
      if (ids2.units[0].ownerId !== ids.owners[0].id) throw new Error('owner not saved');
      return 'owner linked';
    });

    /* ---- 5. clients + appointment ---- */
    await step('add client', async () => {
      await js(`__t.click('[data-testid="nav-clients"]')`);
      await js(`__t.click('[data-testid="add-client"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="name"]', 'أ. سامي الجندي')`);
      await js(`__t.set('[data-field="phone"]', '01112223344')`);
      await js(`__t.set('[data-field="notes"]', 'يدور على ٣ غرف في ميامي بحري')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const c = await js(`__t.state()`);
      if (c.clients !== 1) throw new Error('clients=' + c.clients);
      return c;
    });

    await step('add viewing: unit picked from the scrollable list, no unit created', async () => {
      await js(`__t.click('[data-testid="nav-appointments"]')`);
      await js(`__t.click('[data-testid="add-appointment"]')`);
      await js(`__t.waitFor('[data-testid="unit-pick"]', 6000)`);
      const ids = await js(`__t.ids()`);
      const rows = await js(`__t.n('.urow')`);
      if (rows !== ids.units.length) throw new Error('unit list shows ' + rows + ' of ' + ids.units.length + ' units');
      await js(`__t.click('[data-unit-opt="${ids.units[0].id}"] input')`);
      await sleep(200);
      const sum = await js(`__t.text('[data-testid="unit-summary"]')`);
      if (!sum || sum.indexOf(ids.units[0].code) === -1) throw new Error('unit data did not fill in: ' + sum);
      await js(`__t.set('[data-field="clientId"]', '${ids.clients[0].id}')`);
      await js(`__t.set('[data-field="clientPhone"]', '01112223344')`);
      await js(`__t.set('[data-field="date"]', '${iso(1)}')`);
      await js(`__t.set('[data-field="time"]', '18:00')`);
      await js(`__t.set('[data-field="fee"]', '250')`);
      await js(`__t.set('[data-field="notes"]', 'المعاينة مع المالك — يجهز مفاتيح الوحدة')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const ids2 = await js(`__t.ids()`);
      if (ids2.units.length !== 1) throw new Error('a viewing created a unit! units=' + ids2.units.length);
      if (ids2.appts.length !== 1) throw new Error('appts=' + ids2.appts.length);
      if (Number(ids2.appts[0].fee) !== 250) throw new Error('fee not saved');
      const shown = await js(`__t.text('[data-testid="appt-row-${ids2.appts[0].id}"]')`);
      if (!/ديسمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر|نوفمبر/.test(shown)) throw new Error('month not shown: ' + shown);
      if (!/م|ص/.test(shown)) throw new Error('hour not shown: ' + shown);
      await shot('06-appointments');
      return { shown: shown.slice(0, 120) };
    });

    await step('postpone viewing to a new date and hour', async () => {
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="appt-postpone-${ids.appts[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="date"]', '${iso(3)}')`);
      await js(`__t.set('[data-field="time"]', '20:00')`);
      await js(`__t.set('[data-field="note"]', 'العميل طلب التأجيل')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const ids2 = await js(`__t.ids()`);
      const a = ids2.appts[0];
      if (a.date !== iso(3) || a.time !== '20:00') throw new Error('not postponed: ' + JSON.stringify(a));
      if (a.history !== 1) throw new Error('history=' + a.history);
      await shot('07-appointments-postponed');
      return a;
    });

    /* ---- 6. client requests ---- */
    await step('add client request (طلبات العملاء) with budget and notes', async () => {
      await js(`__t.click('[data-testid="nav-requests"]')`);
      await js(`__t.click('[data-testid="add-request"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="name"]', 'شركة النيل للتجارة')`);
      await js(`__t.set('[data-field="phone"]', '01098765432')`);
      await js(`__t.set('[data-field="specs"]', '٣ غرف، ١٢٠ م²، دور عالي، تشطيب سوبر لوكس')`);
      await js(`__t.set('[data-field="areaName"]', 'ميامي')`);
      await js(`__t.set('[data-field="budget"]', '2000000')`);
      await js(`__t.set('[data-field="notes"]', 'مستعجل — محتاج معاينة الأسبوع الجاي')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      const c = await js(`__t.state()`);
      if (c.requests !== 1) throw new Error('requests=' + c.requests);
      await shot('08-client-requests');
      return c;
    });

    /* ---- 7. unit page ---- */
    await step('unit page shows gallery, data, owner, notes, viewings', async () => {
      await js(`__t.click('[data-testid="nav-units"]')`);
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="unit-card-${ids.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="gallery"]', 6000)`);
      const thumbs = await js(`__t.n('.gal-thumb:not(.add)')`);
      const body = await js(`__t.text('#view')`);
      await shot('09-unit-page');
      if (thumbs !== 3) throw new Error('thumbs=' + thumbs);
      if (body.indexOf('محمد عبد الرحمن') === -1) throw new Error('owner missing on page');
      if (body.indexOf('فيو مباشر على البحر') === -1) throw new Error('unit notes missing on page');
      if (body.indexOf('عداد كهرباء') === -1) throw new Error('unit notes truncated/missing');
      return { thumbs, hasOwner: true, hasNotes: true };
    });

    await step('unit page shows view + ألترا لوكس finishing', async () => {
      const txt = await js(`__t.text('#view')`);
      if (txt.indexOf('فيو بحر مباشر') === -1) throw new Error('view missing on unit page');
      if (txt.indexOf('ألترا لوكس') === -1) throw new Error('finishing ألترا لوكس missing');
      return 'view + finishing ok';
    });

    await step('add 2 videos to the unit', async () => {
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="video-add"]')`);
      await js(`__t.waitFor('#__video_input', 5000)`);
      await js(`__t.files('#__video_input', ${JSON.stringify(vids)}, 'video/webm')`);
      await js(`__t.waitCount('[data-testid^="video-item-"]', 2, 25000)`);
      let ready = 0;
      for (let i = 0; i < 40; i++) {
        ready = await js(`(function(){const v=document.querySelector('[data-testid="video-item-0"] video');if(!v)return -1;return v.readyState})()`);
        if (ready >= 1) break;
        await sleep(500);
      }
      await shot('16-unit-videos');
      const ids2 = await js(`__t.ids()`);
      if (ids2.units[0].videos !== 2) throw new Error('videos=' + ids2.units[0].videos);
      if (ready < 1) throw new Error('video did not load metadata, readyState=' + ready);
      const src = await js(`(function(){const v=document.querySelector('[data-testid="video-item-0"] video');return v?v.getAttribute('src'):null})()`);
      if (!src || src.indexOf('asool-media') !== 0) throw new Error('video src not served from disk: ' + src);
      return { videos: ids2.units[0].videos, readyState: ready };
    });

    await step('delete one video', async () => {
      await js(`__t.click('[data-testid="video-del-1"]')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(700);
      const ids = await js(`__t.ids()`);
      if (ids.units[0].videos !== 1) throw new Error('videos=' + ids.units[0].videos);
      return ids.units[0].videos;
    });

    await step('value search: price in digits', async () => {
      await js(`__t.set('#global-search', '1500000')`);
      await js(`__t.waitFor('[data-testid="search-criteria"]', 5000)`);
      const txt = await js(`__t.text('.search-results')`);
      if (txt.indexOf('برج اللؤلؤة') === -1) throw new Error('unit not found by price digits');
      await shot('17-search-price');
      return 'price digits ok';
    });

    await step('value search: price in Arabic words (مليون ونص)', async () => {
      await js(`__t.set('#global-search', 'مليون ونص')`);
      await sleep(400);
      const crit = await js(`__t.text('[data-testid="search-criteria"]')`);
      const txt = await js(`__t.text('.search-results')`);
      if (!crit || (crit.indexOf('١,٥٠٠,٠٠٠') === -1 && crit.indexOf('١٬٥٠٠٬٠٠٠') === -1)) throw new Error('criteria missing: ' + crit);
      if (txt.indexOf('برج اللؤلؤة') === -1) throw new Error('unit not found by مليون ونص');
      return { crit };
    });

    await step('value search: 3 غرف and 40 متر and area name', async () => {
      await js(`__t.set('#global-search', '3 غرف')`);
      await sleep(400);
      let txt = await js(`__t.text('.search-results')`);
      if (txt.indexOf('برج اللؤلؤة') === -1) throw new Error('rooms search failed');
      await js(`__t.set('#global-search', '40 متر')`);
      await sleep(400);
      txt = await js(`__t.text('.search-results')`);
      if (txt.indexOf('برج اللؤلؤة') === -1) throw new Error('size search failed');
      await js(`__t.set('#global-search', 'ميامي')`);
      await sleep(400);
      txt = await js(`__t.text('.search-results')`);
      if (txt.indexOf('برج اللؤلؤة') === -1) throw new Error('area search failed');
      await js(`__t.set('#global-search', '5 غرف')`);
      await sleep(400);
      txt = await js(`__t.text('#view')`);
      if (txt.indexOf('برج اللؤلؤة') !== -1) throw new Error('5 غرف wrongly matched a 3-room unit');
      await js(`__t.click('#search-clear')`);
      return 'rooms/size/area ok, negative ok';
    });

    await step('AI ad copy: no key shows a clear message and a settings link', async () => {
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="nav-units"]')`);
      await js(`__t.click('[data-testid="unit-card-${ids.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="unit-ai"]', 6000)`);
      await js(`__t.click('[data-testid="unit-ai"]')`);
      await js(`__t.waitFor('[data-testid="ai-goto-settings"]', 6000)`);
      await shot('18-ai-no-key');
      await js(`__t.click('[data-testid="ai-goto-settings"]')`);
      await js(`__t.waitFor('[data-testid="ai-key-input"]', 6000)`);
      return 'no-key path ok';
    });

    await step('AI ad copy: a wrong key gives a clear error, app keeps working', async () => {
      await js(`__t.set('[data-testid="ai-key-input"]', 'AIzaSyBOGUSKEY_for_test_only_123456789')`);
      await js(`__t.click('[data-testid="ai-key-save"]')`);
      await sleep(900);
      const st = await js(`__t.text('[data-testid="ai-key-status"]')`);
      if (!st || st.indexOf('مفتاح محفوظ') === -1) throw new Error('key not saved: ' + st);
      await js(`__t.click('[data-testid="nav-units"]')`);
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="unit-card-${ids.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="unit-ai"]', 6000)`);
      await js(`__t.click('[data-testid="unit-ai"]')`);
      await js(`__t.waitFor('[data-testid="ai-generate"]', 6000)`);
      await js(`__t.set('[data-testid="ai-extra"]', 'نص كتبه المستخدم لازم يفضل موجود')`);
      await js(`__t.click('[data-testid="ai-generate"]')`);
      await js(`__t.waitFor('[data-testid="ai-error"]', 8000)`);
      let err = '';
      for (let i = 0; i < 90; i++) {
        err = (await js(`__t.text('[data-testid="ai-error"]')`)) || '';
        if (err) break;
        await sleep(500);
      }
      const extra = await js(`document.querySelector('[data-testid="ai-extra"]').value`);
      await shot('19-ai-bad-key');
      await js(`__t.click('[data-testid="ai-close"]')`);
      await js(`__t.waitGone('[data-testid="modal"]', 5000)`);
      if (!err) throw new Error('no error message for a bad key');
      if (extra.indexOf('نص كتبه المستخدم') === -1) throw new Error('user text was lost');
      return { err: err.slice(0, 120) };
    });

    await step('commission: 2% default shown on the unit page', async () => {
      const txt = await js(`__t.text('#view')`);
      if (txt.indexOf('عمولة الشركة') === -1) throw new Error('commission row missing');
      if (txt.indexOf('٢٩,٠٠٠') === -1) throw new Error('2% of 1,450,000 not shown as 29,000');
      return 'commission ok';
    });

    await step('edit unit price + add a 4th photo', async () => {
      await js(`__t.click('[data-testid="unit-edit"]')`);
      await js(`__t.waitFor('[data-testid="modal"]')`);
      await js(`__t.set('[data-field="price"]', '1500000')`);
      await js(`__t.click('[data-add-photos]')`);
      await js(`__t.waitFor('#__photo_input', 5000)`);
      await js(`__t.files('#__photo_input', ${JSON.stringify(images.slice(3, 4))})`);
      await js(`__t.waitCount('[data-photos-mgr] .pm', 4, 20000)`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]', 15000)`);
      const ids = await js(`__t.ids()`);
      if (Number(ids.units[0].price) !== 1500000) throw new Error('price=' + ids.units[0].price);
      if (ids.units[0].photos !== 4) throw new Error('photos=' + ids.units[0].photos);
      return ids.units[0];
    });

    await step('delete one photo from the unit', async () => {
      await js(`__t.click('[data-testid="photo-del-0"]')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(600);
      const ids = await js(`__t.ids()`);
      if (ids.units[0].photos !== 3) throw new Error('photos=' + ids.units[0].photos);
      return ids.units[0];
    });

    /* ---- 8. search ---- */
    await step('global search finds unit by note word', async () => {
      await js(`__t.set('#global-search', 'عداد كهرباء')`);
      await js(`__t.waitFor('.search-results', 5000)`);
      const groups = await js(`__t.n('.search-results .group')`);
      const txt = await js(`__t.text('#view')`);
      await shot('10-search');
      if (!txt || txt.indexOf('برج اللؤلؤة') === -1) throw new Error('unit not in search results');
      return { groups };
    });

    await step('global search finds client request by note word', async () => {
      await js(`__t.set('#global-search', 'مستعجل')`);
      await js(`__t.waitFor('.search-results', 5000)`);
      const txt = await js(`__t.text('#view')`);
      if (!txt || txt.indexOf('شركة النيل للتجارة') === -1) throw new Error('request not found in search');
      await js(`__t.click('#search-clear')`);
      return 'request found';
    });

    /* ---- 9. delete rules ---- */
    await step('deleting an area that has units is refused', async () => {
      await js(`__t.click('[data-testid="nav-areas"]')`);
      const ids = await js(`__t.ids()`);
      const mayami = ids.areas.find(a => a.name === 'ميامي');
      await js(`__t.click('[data-testid="area-del"]')`);
      await sleep(500);
      const c = await js(`__t.state()`);
      const toastTxt = await js(`__t.text('.toast')`);
      if (c.areas !== 2) throw new Error('area was deleted anyway');
      if (!toastTxt) throw new Error('no warning toast');
      return { toast: toastTxt };
    });

    await step('add a second viewing then delete it', async () => {
      await js(`__t.click('[data-testid="nav-appointments"]')`);
      await js(`__t.click('[data-testid="add-appointment"]')`);
      await js(`__t.waitFor('[data-testid="unit-pick"]', 6000)`);
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-unit-opt="${ids.units[0].id}"] input')`);
      await js(`__t.set('[data-field="clientId"]', '${ids.clients[0].id}')`);
      await js(`__t.set('[data-field="date"]', '${iso(5)}')`);
      await js(`__t.set('[data-field="time"]', '11:30')`);
      await js(`__t.click('[data-testid="modal-save"]')`);
      await js(`__t.waitGone('[data-testid="modal"]')`);
      let ids2 = await js(`__t.ids()`);
      if (ids2.appts.length !== 2) throw new Error('appts=' + ids2.appts.length);
      const extra = ids2.appts.find(a => a.date === iso(5));
      await js(`__t.click('[data-testid="appt-del-${extra.id}"]')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(600);
      ids2 = await js(`__t.ids()`);
      if (ids2.appts.length !== 1) throw new Error('appts after delete=' + ids2.appts.length);
      return ids2.appts.length;
    });

    await step('export units CSV', async () => {
      await js(`__t.click('[data-testid="nav-units"]')`);
      await js(`__t.click('[data-testid="export-units"]')`);
      await sleep(900);
      const p = path.join(outDir, 'asool-units.csv');
      if (!fs.existsSync(p)) throw new Error('csv not written');
      const csv = fs.readFileSync(p, 'utf8');
      if (csv.indexOf('برج اللؤلؤة') === -1) throw new Error('unit missing from csv');
      return { bytes: csv.length };
    });

    /* ---- 10. restart + login ---- */
    await step('app restarts to the login screen and data persists', async () => {
      win.webContents.reload();
      await new Promise(r => setTimeout(r, 2500));
      await js(HELPERS + '\n"ok"');
      await js(`__t.waitFor('#login-form:not([hidden])', 15000)`);
      await shot('11-login-screen');
      await js(`__t.set('#login-user', 'وليد سالم')`);
      await js(`__t.set('#login-pass', 'wrong-password')`);
      await js(`__t.click('[data-testid="login-submit"]')`);
      await sleep(900);
      const err = await js(`__t.text('#login-err')`);
      if (!err) throw new Error('wrong password was accepted');
      await js(`__t.set('#login-pass', 'Asool@2026')`);
      await js(`__t.click('[data-testid="login-submit"]')`);
      await js(`__t.waitFor('#shell:not([hidden])', 15000)`);
      const c = await js(`__t.state()`);
      const ids = await js(`__t.ids()`);
      if (c.areas !== 2 || c.units !== 1 || c.requests !== 1 || c.appointments !== 1 || c.owners !== 1 || c.clients !== 1) {
        throw new Error('persisted counts ' + JSON.stringify(c));
      }
      if (ids.units[0].photos !== 3) throw new Error('photos after restart=' + ids.units[0].photos);
      await shot('12-after-login');
      return c;
    });

    await step('unit page after restart still shows photos and notes', async () => {
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="nav-units"]')`);
      await js(`__t.click('[data-testid="unit-card-${ids.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="gallery"]', 6000)`);
      const thumbs = await js(`__t.n('.gal-thumb:not(.add)')`);
      const imgOk = await js(`(function(){const el=document.querySelector('.gal-main');if(!el)return false;const bg=getComputedStyle(el).backgroundImage;return bg && bg.indexOf('asool-media') !== -1})()`);
      await shot('13-unit-after-restart');
      if (thumbs !== 3) throw new Error('thumbs=' + thumbs);
      if (!imgOk) throw new Error('gallery image not loaded from disk');
      return { thumbs, imgOk };
    });

    await step('mark unit sold from the units list and see it in archive «تم البيع»', async () => {
      await js(`__t.click('[data-testid="nav-units"]')`);
      const ids = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="card-sold-${ids.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(900);
      const d = await js(`__t.data()`);
      const u = d.units[0];
      if (u.status !== 'sold' || u.stage !== 'sold' || !u.soldAt) throw new Error('not marked sold: ' + JSON.stringify({ s: u.status, st: u.stage }));
      await js(`__t.click('[data-testid="nav-archive"]')`);
      await js(`__t.click('[data-testid="archive-tab-sold"]')`);
      await sleep(500);
      const txt = await js(`__t.text('#archive-list')`);
      await shot('21-archive-sold');
      if (!txt || txt.indexOf('برج اللؤلؤة') === -1) throw new Error('sold unit not in archive تم البيع');
      return 'sold + archived';
    });

    await step('delete the unit (cascades to its viewings)', async () => {
      await js(`__t.click('[data-testid="nav-units"]')`);
      const idsU = await js(`__t.ids()`);
      await js(`__t.click('[data-testid="unit-card-${idsU.units[0].id}"]')`);
      await js(`__t.waitFor('[data-testid="unit-delete"]', 6000)`);
      await js(`__t.click('[data-testid="unit-delete"]')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(900);
      const c = await js(`__t.state()`);
      if (c.units !== 0) throw new Error('units=' + c.units);
      if (c.appointments !== 0) throw new Error('appointments=' + c.appointments);
      await shot('14-units-empty');
      await js(`__t.click('[data-testid="nav-archive"]')`);
      await js(`__t.waitFor('[data-testid="archive-search"]', 6000)`);
      await js(`__t.click('[data-testid="archive-tab-sold"]')`);
      await sleep(400);
      const arch = await js(`__t.text('#archive-list')`);
      await shot('20-archive');
      if (!arch || arch.indexOf('برج اللؤلؤة') === -1) throw new Error('deleted unit missing from archive');
      if (arch.indexOf('محذوفة') === -1) throw new Error('archive row not marked محذوفة');
      await js(`__t.set('[data-testid="archive-search"]', 'برج اللؤلؤة')`);
      await sleep(400);
      const filtered = await js(`__t.text('#archive-list')`);
      if (!filtered || filtered.indexOf('برج اللؤلؤة') === -1) throw new Error('archive search failed');
      return { c, archived: true };
    });

    await step('delete a sub-area and an area after their units are gone', async () => {
      await js(`__t.click('[data-testid="nav-areas"]')`);
      const ids = await js(`__t.ids()`);
      const mayami = ids.areas.find(a => a.name === 'ميامي');
      const bahri = ids.subs.find(s => s.name === 'بحري' && s.areaId === mayami.id);
      const rowSel = `[data-testid="subarea-row-${bahri.id}"] [data-testid="subarea-del"]`;
      await js(`__t.click('${rowSel}')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(700);
      let c = await js(`__t.state()`);
      if (c.subAreas !== 2) throw new Error('subAreas=' + c.subAreas);
      const mandara = ids.areas.find(a => a.name === 'المندرة');
      const cardSel = `[data-testid="area-card-${mandara.id}"] [data-testid="area-del"]`;
      await js(`__t.click('${cardSel}')`);
      await js(`__t.waitFor('[data-testid="confirm-ok"]')`);
      await js(`__t.click('[data-testid="confirm-ok"]')`);
      await sleep(700);
      c = await js(`__t.state()`);
      if (c.areas !== 1) throw new Error('areas=' + c.areas);
      await shot('15-areas-after-delete');
      return c;
    });

    await step('lock button returns to login screen', async () => {
      await js(`__t.click('[data-testid="btn-lock"]')`);
      await js(`__t.waitFor('#login-form:not([hidden])', 8000)`);
      return 'locked';
    });

  } catch (e) {
    report.errors.push('driver: ' + String((e && e.stack) || e));
  }

  clearTimeout(guard);
  finish();
}

module.exports = { run };
