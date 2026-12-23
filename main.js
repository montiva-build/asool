const { app, BrowserWindow, ipcMain, protocol, net, shell, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const crypto = require('crypto');
const { pathToFileURL } = require('url');

app.setName('Asool');
try { app.setPath('userData', path.join(app.getPath('appData'), 'Asool')); } catch (e) { /* ignore */ }

const selftestArg = process.argv.find(a => a.startsWith('--asool-selftest'));
const selftestDir = selftestArg && selftestArg.indexOf('=') > 0 ? selftestArg.split('=').slice(1).join('=') : null;
if (selftestDir) {
  try { app.setPath('userData', path.join(selftestDir, 'userdata')); } catch (e) { /* ignore */ }
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'asool-media', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
]);

let dataDir, photosDir, dataFile, authFile, settingsFile;
let authed = false;
let win = null;

function initPaths() {
  dataDir = app.getPath('userData');
  photosDir = path.join(dataDir, 'photos');
  dataFile = path.join(dataDir, 'data.json');
  authFile = path.join(dataDir, 'auth.json');
  settingsFile = path.join(dataDir, 'settings.json');
  fs.mkdirSync(photosDir, { recursive: true });
}

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
async function writeJsonAtomic(file, obj) {
  const tmp = file + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(obj, null, 2), 'utf8');
  try { if (fs.existsSync(file)) await fsp.copyFile(file, file.replace(/\.json$/, '.bak.json')); } catch (e) { /* ignore */ }
  await fsp.rename(tmp, file);
}
function saveSettings(patch) {
  const cur = readJson(settingsFile, {});
  fs.writeFileSync(settingsFile, JSON.stringify(Object.assign(cur, patch), null, 2), 'utf8');
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), String(salt), 64).toString('hex');
}
function safeEqual(a, b) {
  const ba = Buffer.from(String(a), 'hex'), bb = Buffer.from(String(b), 'hex');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}
function genRecovery() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const bytes = crypto.randomBytes(10);
  for (let i = 0; i < 10; i++) s += alphabet[bytes[i] % alphabet.length];
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8);
}

function authStatusData() {
  const a = readJson(authFile, null);
  const data = readJson(dataFile, null);
  const settings = readJson(settingsFile, {});
  return {
    needsSetup: !a,
    username: settings.lastUsername || (a ? a.username : '') || '',
    remember: settings.remember !== false,
    counts: data ? {
      units: (data.units || []).length,
      areas: (data.areas || []).length,
      clients: (data.clients || []).length,
      appointments: (data.appointments || []).length
    } : {},
    version: app.getVersion()
  };
}

function registerIpc() {
  ipcMain.handle('auth:status', async () => authStatusData());

  ipcMain.handle('auth:setup', async (e, p) => {
    if (readJson(authFile, null)) return { ok: false, error: 'الحساب موجود بالفعل' };
    const username = String(p.username || '').trim();
    const password = String(p.password || '');
    if (username.length < 2) return { ok: false, error: 'اسم المستخدم قصير' };
    if (password.length < 4) return { ok: false, error: 'كلمة المرور قصيرة' };
    const salt = crypto.randomBytes(16).toString('hex');
    const recSalt = crypto.randomBytes(16).toString('hex');
    const recoveryCode = genRecovery();
    const rec = {
      username, salt, hash: hashPassword(password, salt),
      recoverySalt: recSalt, recoveryHash: hashPassword(recoveryCode.replace(/-/g, ''), recSalt),
      createdAt: Date.now()
    };
    await writeJsonAtomic(authFile, rec);
    authed = true;
    saveSettings({ lastUsername: username, remember: true });
    return { ok: true, recoveryCode };
  });

  ipcMain.handle('auth:login', async (e, p) => {
    const a = readJson(authFile, null);
    if (!a) return { ok: false, error: 'لا يوجد حساب على هذا الجهاز' };
    const bad = { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
    if (String(p.username || '').trim() !== a.username) return bad;
    if (!safeEqual(hashPassword(String(p.password || ''), a.salt), a.hash)) return bad;
    authed = true;
    saveSettings({ lastUsername: a.username, remember: p.remember !== false });
    return { ok: true };
  });

  ipcMain.handle('auth:reset', async (e, p) => {
    const a = readJson(authFile, null);
    if (!a) return { ok: false, error: 'لا يوجد حساب' };
    const code = String(p.code || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!safeEqual(hashPassword(code, a.recoverySalt), a.recoveryHash)) return { ok: false, error: 'كود الاستعادة غير صحيح' };
    if (String(p.password || '').length < 4) return { ok: false, error: 'كلمة المرور قصيرة' };
    a.salt = crypto.randomBytes(16).toString('hex');
    a.hash = hashPassword(String(p.password), a.salt);
    a.updatedAt = Date.now();
    await writeJsonAtomic(authFile, a);
    return { ok: true };
  });

  ipcMain.handle('auth:lock', async () => { authed = false; return { ok: true }; });

  ipcMain.handle('data:load', async () => {
    if (!authed) return null;
    return readJson(dataFile, null) || {
      version: 1, areas: [], subAreas: [], owners: [], clients: [], requests: [], units: [], appointments: [],
      meta: { createdAt: Date.now() }
    };
  });

  ipcMain.handle('data:save', async (e, data) => {
    if (!authed) throw new Error('locked');
    if (!data || typeof data !== 'object') throw new Error('bad data');
    await writeJsonAtomic(dataFile, data);
    return { ok: true };
  });

  ipcMain.handle('photo:add', async (e, buf) => {
    if (!authed) throw new Error('locked');
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf);
    if (!b || !b.length) throw new Error('empty photo');
    const name = 'p-' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex') + '.jpg';
    await fsp.writeFile(path.join(photosDir, name), b);
    return name;
  });

  ipcMain.handle('video:add', async (e, p) => {
    if (!authed) throw new Error('locked');
    const raw = p && p.data;
    const b = Buffer.isBuffer(raw) ? raw : Buffer.from(raw instanceof ArrayBuffer ? new Uint8Array(raw) : raw);
    if (!b || !b.length) throw new Error('empty video');
    const orig = String((p && p.name) || 'video.mp4');
    let ext = (orig.match(/\.([a-z0-9]{2,5})$/i) || [null, 'mp4'])[1].toLowerCase();
    if (['mp4', 'webm', 'ogg', 'ogv', 'm4v'].indexOf(ext) === -1) ext = 'mp4';
    const name = 'v-' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex') + '.' + ext;
    await fsp.writeFile(path.join(photosDir, name), b);
    return name;
  });

  ipcMain.handle('photo:delete', async (e, name) => {
    if (!authed) return { ok: false };
    const safe = path.basename(String(name || ''));
    if (!safe) return { ok: false };
    try { await fsp.unlink(path.join(photosDir, safe)); } catch (err) { /* ignore */ }
    return { ok: true };
  });

  ipcMain.handle('csv:export', async (e, p) => {
    if (!authed) throw new Error('locked');
    const filename = path.basename(String(p.filename || 'asool.csv'));
    if (selftestDir) {
      const target = path.join(selftestDir, filename);
      await fsp.writeFile(target, String(p.content || ''), 'utf8');
      return { saved: true, path: target };
    }
    const r = await dialog.showSaveDialog(win, {
      title: 'حفظ الكشف',
      defaultPath: path.join(app.getPath('documents'), filename),
      filters: [{ name: 'CSV', extensions: ['csv'] }]
    });
    if (r.canceled || !r.filePath) return { saved: false };
    await fsp.writeFile(r.filePath, String(p.content || ''), 'utf8');
    return { saved: true, path: r.filePath };
  });

  ipcMain.handle('ai:key-status', async () => {
    const st = readJson(settingsFile, {});
    const k = String(st.geminiKey || '');
    return { hasKey: !!k, hint: k ? k.slice(-4) : '' };
  });

  ipcMain.handle('ai:set-key', async (e, p) => {
    const key = String((p && p.key) || '').trim();
    if (key.length < 10) return { ok: false, error: 'المفتاح قصير جداً' };
    saveSettings({ geminiKey: key });
    return { ok: true };
  });

  ipcMain.handle('ai:clear-key', async () => { saveSettings({ geminiKey: '' }); return { ok: true }; });

  ipcMain.handle('ai:generate', async (e, p) => {
    if (!authed) return { ok: false, error: 'التطبيق مقفول' };
    const st = readJson(settingsFile, {});
    const key = String(st.geminiKey || '').trim();
    if (!key) return { ok: false, error: 'NO_KEY' };
    const prompt = String((p && p.prompt) || '').slice(0, 8000);
    if (!prompt) return { ok: false, error: 'لا يوجد محتوى للتوليد' };

    if (process.env.ASOOL_AI_MOCK) {
      try { return { ok: true, text: fs.readFileSync(process.env.ASOOL_AI_MOCK, 'utf8'), model: 'mock' }; } catch (e) { /* fall through */ }
    }

    const models = ['gemini-2.0-flash', 'gemini-1.5-flash'];
    let lastErr = null;
    for (const model of models) {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 45000);
      try {
        const res = await net.fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.8, maxOutputTokens: 1200 } }),
          signal: ac.signal
        });
        clearTimeout(timer);
        const bodyText = await res.text();
        let json = null;
        try { json = JSON.parse(bodyText); } catch (e2) { /* ignore */ }
        if (!res.ok) {
          const msg = (json && json.error && json.error.message) || ('HTTP ' + res.status);
          if (res.status === 404) { lastErr = { ok: false, error: 'MODEL_NOT_FOUND', detail: msg }; continue; }
          if (res.status === 400 || res.status === 403) return { ok: false, error: 'BAD_KEY', detail: msg };
          if (res.status === 429) return { ok: false, error: 'QUOTA', detail: msg };
          return { ok: false, error: 'HTTP', detail: msg };
        }
        const cands = (json && json.candidates) || [];
        const text = cands.length && cands[0].content && (cands[0].content.parts || []).map(x => x.text || '').join('').trim();
        if (!text) return { ok: false, error: 'EMPTY', detail: 'لم يرجع نص من الموديل' };
        return { ok: true, text, model };
      } catch (err) {
        clearTimeout(timer);
        const aborted = err && (err.name === 'AbortError' || /abort/i.test(String(err.message || '')));
        lastErr = { ok: false, error: aborted ? 'TIMEOUT' : 'NETWORK', detail: String(err && err.message || err) };
      }
    }
    return lastErr || { ok: false, error: 'UNKNOWN' };
  });

  ipcMain.handle('app:open-folder', async () => { await shell.openPath(dataDir); return { ok: true }; });
  ipcMain.handle('app:info', async () => ({ version: app.getVersion(), dataDir, photosDir }));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    backgroundColor: '#08080a',
    title: 'oSooL — أصول للتسويق العقاري',
    icon: path.join(__dirname, 'build', 'icon.ico'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  });
  Menu.setApplicationMenu(null);
  win.webContents.on('console-message', (e, level, message, line, source) => {
    if (selftestDir) console.log('[renderer]', level, message, source + ':' + line);
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => { if (!selftestDir) win.show(); });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });

  if (selftestDir) {
    win.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        require(process.env.ASOOL_DRIVER || './selftest').run(win, selftestDir, { app, dataFile, authFile, photosDir }).catch(err => {
          try {
            fs.writeFileSync(path.join(selftestDir, 'report.json'), JSON.stringify({ fatal: String(err && err.stack || err) }, null, 2));
          } catch (e2) { /* ignore */ }
          app.exit(1);
        });
      }, 600);
    });
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock && !selftestDir) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    initPaths();
    registerIpc();
    protocol.handle('asool-media', async req => {
      try {
        const u = new URL(req.url);
        const name = path.basename(decodeURIComponent(u.pathname || ''));
        if (!name) return new Response('not found', { status: 404 });
        const file = path.join(photosDir, name);
        if (!file.startsWith(photosDir)) return new Response('not found', { status: 404 });
        if (!fs.existsSync(file)) return new Response('not found', { status: 404 });
        return net.fetch(pathToFileURL(file).toString());
      } catch (e) {
        return new Response('error', { status: 500 });
      }
    });
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });

  app.on('window-all-closed', () => { app.quit(); });
}
