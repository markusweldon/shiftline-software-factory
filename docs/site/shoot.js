// Renders every README image from assets.html: node shoot.js <out-dir>
const { chromium } = require('playwright');
(async () => {
  const out = process.argv[2] || __dirname + '/out';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  await p.goto('file://' + __dirname + '/assets.html', { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  for (const n of ['banner', 'factory', 'line', 'layers', 'ladder', 'baseline']) await p.locator('#' + n).screenshot({ path: `${out}/${n}.png`, animations: 'disabled', omitBackground: true });
  await p.locator('#social').screenshot({ path: `${out}/social-preview.png`, animations: 'disabled', omitBackground: true, scale: 'css' });
  await b.close();
})();
