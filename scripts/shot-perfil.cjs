// Prints do Perfil. Uso: node scripts/shot-perfil.cjs <prefixo> [url]
const { chromium } = require('playwright');
const pre = process.argv[2] || 'x'; const url = process.argv[3] || 'http://127.0.0.1:5199/';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); await p.addInitScript(() => { try { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); } catch {} });
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) await r.first().click().catch(() => {});
  await p.getByRole('link', { name: /Perfil/ }).click(); await p.waitForTimeout(1200);
  const dir = 'docs/perfil-antes-depois/';
  await p.screenshot({ path: `${dir}${pre}-1-perfil.png` });
  await p.evaluate(() => { document.querySelector('.screen-content').scrollTop = 99999; }); await p.waitForTimeout(400);
  await p.screenshot({ path: `${dir}${pre}-2-perfil-fim.png` });
  await b.close();
})();
