const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('file://' + __dirname + '/assets.html', { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  for (const n of ['line', 'target', 'ladder', 'layers', 'baseline', 'banner']) for (const c of ['light', 'dark']) {
    await p.locator('#' + n + '-' + c).screenshot({ path: `${process.argv[2] || __dirname + '/out'}/${n}-${c}.png`, animations: 'disabled' });
  }
  await b.close();
})();
