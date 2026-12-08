// Prints das telas de dentro. Uso: node scripts/shot-perfil-telas.cjs <prefixo> <url> <rotulo-linha-1,...>
const { chromium } = require('playwright');
const [pre, url, labels] = [process.argv[2], process.argv[3], process.argv[4].split(',')];
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); await p.addInitScript(() => { try { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); } catch {} });
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
  const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) await r.first().click().catch(() => {});
  await p.getByRole('link', { name: /Perfil/ }).click(); await p.waitForTimeout(1000);
  let i = 1; for (const l of labels) { await p.getByRole('button', { name: new RegExp(l) }).first().click(); await p.waitForTimeout(800); await p.screenshot({ path: `docs/perfil-antes-depois/${pre}-tela-${i++}.png` }); await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await p.locator('.topic-close').count()) await p.locator('.topic-close').last().click().catch(() => {}); await p.waitForTimeout(300); }
  await b.close();
})();
