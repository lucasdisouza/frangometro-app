// Verifica que todo <select> visível tem seta (parece seleção, não texto livre). Uso: node scripts/verify-selects.cjs [url] [pastaPrints]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/'; const shots = process.argv[3] || '';
const STEPS = [['Metas diárias', async p => { await p.getByRole('link', { name: /Perfil/ }).first().click(); await p.waitForTimeout(700); await p.getByRole('button', { name: /Conta e preferências/ }).first().click(); await p.waitForTimeout(500); await p.getByRole('button', { name: /Metas diárias/ }).first().click(); }],
  ['Dados base', async p => { await p.getByRole('link', { name: /Perfil/ }).first().click(); await p.waitForTimeout(700); await p.getByRole('button', { name: /Metas corporais/ }).first().click(); await p.waitForTimeout(500); await p.getByRole('button', { name: /^Definir/ }).first().click(); await p.waitForTimeout(500); }],
  ['Treino > Exercícios', async p => { await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(600); await p.locator('.e-tabs button:visible', { hasText: 'Exercícios' }).first().click(); }]];
(async () => { const b = await chromium.launch(); let bad = 0, total = 0;
 for (const [w, h] of [[390, 844], [360, 640]]) for (const [name, go] of STEPS) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); p.setDefaultTimeout(5000); p.setDefaultNavigationTimeout(45000);
  await p.addInitScript(() => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); });
  await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500); const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) await r.first().click().catch(() => {});
  await go(p).catch(e => console.log('não abriu', name, String(e).slice(0, 80))); await p.waitForTimeout(600);
  const res = await p.evaluate(() => [...document.querySelectorAll('select')].filter(s => s.getBoundingClientRect().width > 0).map(s => ({ l: s.getAttribute('aria-label') || s.closest('label')?.textContent?.slice(0, 20) || '?', arrow: getComputedStyle(s).backgroundImage !== 'none' || getComputedStyle(s).appearance !== 'none' })));
  const miss = res.filter(x => !x.arrow); total += res.length; bad += miss.length;
  console.log(`${miss.length ? 'FALHA' : 'ok   '} ${w}x${h} ${name}: ${res.length} selects, sem seta: ${JSON.stringify(miss)}`);
  if (shots) await p.screenshot({ path: `${shots}/selects-${name.replace(/\W+/g, '-')}-${w}.png` });
  await ctx.close(); }
 await b.close(); process.exit(bad || !total ? 1 : 0); })();
