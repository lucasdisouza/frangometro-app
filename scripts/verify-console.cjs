// Falha se o app emitir erro de console (hidratação, exceções) ao abrir cada aba. 404 de imagens do CDN do Lovable são ignorados. Uso: node scripts/verify-console.cjs [url]
const { chromium } = require('playwright'); const url = process.argv[2] || 'http://127.0.0.1:5199/';
(async () => { const b = await chromium.launch(); let bad = 0;
 for (const [w, h] of [[390, 844], [360, 640]]) { const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/status of 404/.test(m.text())) errs.push(m.text().split('\n')[0].slice(0, 140)); }); p.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 140)));
  await p.addInitScript(() => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); });
  p.setDefaultNavigationTimeout(45000); await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  for (const t of ['Comer', 'Treino', 'Evolução', 'Perfil', 'Hoje']) { await p.getByRole('link', { name: new RegExp(t) }).first().click(); await p.waitForTimeout(900); }
  console.log(`${errs.length ? 'FALHA' : 'ok   '} ${w}x${h}: ${errs.length} erros ${JSON.stringify([...new Set(errs)])}`); bad += errs.length; await ctx.close(); }
 await b.close(); process.exit(bad ? 1 : 0); })();
