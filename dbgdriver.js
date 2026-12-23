const fs = require('fs');
async function run(win, outDir, ctx) {
  const js = c => win.webContents.executeJavaScript(c, true);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const out = {};
  try {
    await sleep(1200);
    await js(`document.querySelector('#login-user').value='وليد سالم';document.querySelector('#login-pass').value='Asool@2026';document.querySelector('[data-testid="login-submit"]').click();'ok'`);
    await sleep(1800);
    out.counts = await js(`window.__asoolTest.counts()`);
    out.unit = await js(`(function(){const d=window.__asoolTest.state();const u=d.units[0];return u?{code:u.code,photos:(u.photos||[]).length,videos:Array.isArray(u.videos)?u.videos.length:'MISSING',view:u.view,stage:u.stage,pct:u.commissionPct}:null})()`);
    out.openUnit = await js(`(function(){const d=window.__asoolTest.state();window.__asoolTest.go('unit', d.units[0].id);return document.querySelectorAll('.gal-thumb').length})()`);
    await sleep(600);
    out.saveEdit = await js(`(async function(){const d=window.__asoolTest.state();const u=d.units[0];u.notes=(u.notes||'')+' | تعديل بعد التحديث';await window.asool.saveData(d);return 'saved'})()`);
    out.archive = await js(`(function(){window.__asoolTest.go('archive');return document.querySelectorAll('[data-testid="archive-tab-sold"]').length})()`);
    out.ai = await js(`(function(){window.__asoolTest.go('settings');return !!document.querySelector('[data-testid="ai-key-input"]')})()`);
  } catch (e) { out.fatal = String(e && e.stack || e); }
  fs.writeFileSync(outDir + '/dbg.json', JSON.stringify(out, null, 2));
  setTimeout(() => ctx.app.exit(0), 200);
}
module.exports = { run };
