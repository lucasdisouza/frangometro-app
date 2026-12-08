// Semeia treinos (import Hevy real) e peso pela interface e audita cada aba e cada folha com dados. Uso: node scripts/sweep-seeded.cjs [url]
const { chromium } = require('playwright'); const url = process.argv[2] || 'http://127.0.0.1:5199/';
const csv = ['title,start_time,end_time,exercise_title,set_type,weight_kg,reps'];
for (let d = 1; d <= 12; d += 2) { const dt = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); for (const [ex, w] of [['Bench Press (Barbell)', 40 + d], ['Squat (Barbell)', 60 + d], ['Lat Pulldown (Cable)', 45]]) for (let s = 0; s < 3; s++) csv.push(`Treino ${d % 4 ? 'A' : 'B'},${dt} 07:00,${dt} 08:00,${ex},normal,${w},${8 + s}`); }
const bad = []; const log = (k, m) => { if (!bad.includes(k + m)) { bad.push(k + m); console.log(`[${k}] ${m}`); } };
(async () => { const b = await chromium.launch();
 for (const [W, H] of [[390, 844], [360, 640]]) { const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text().split('\n')[0].slice(0, 140)); }); p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  await p.addInitScript(() => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); });
  p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(45000); await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const dep = p.locator('.rael-pop button:has-text("Depois")'); if (await dep.count()) await dep.first().click().catch(() => {});
  await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(500); await p.locator('.e-tabs button', { hasText: /Importar Hevy/ }).first().click().catch(async () => { await p.getByRole('button', { name: /Histórico/ }).first().click(); await p.getByRole('button', { name: /Importar Hevy/ }).first().click(); });
  await p.waitForTimeout(500); await p.getByLabel(/cole o CSV/i).fill(csv.join('\n')); await p.getByRole('button', { name: /Conferir importação/ }).click(); await p.waitForTimeout(800);
  console.log(W + ' import:', (await p.evaluate(() => document.body.innerText.match(/.{0,60}(treino|Treino)s? .{0,60}importa.{0,60}/i)?.[0] || document.body.innerText.slice(-200))).replace(/\s+/g, ' ').slice(0, 220));
  const conf = p.getByRole('button', { name: /^Importar \d/ }).last(); await conf.click().catch(() => {}); await p.waitForTimeout(800);
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1500); const d2 = p.locator('.rael-pop button:has-text("Depois")'); if (await d2.count()) await d2.first().click().catch(() => {});
  const n = await p.evaluate(() => Object.keys(localStorage).filter(k => /workout|session|treino/i.test(k)).map(k => k + ':' + localStorage[k].length));
  console.log(W + ' persistiu após recarregar:', JSON.stringify(n));
  for (const tab of ['Treino', 'Evolução', 'Hoje', 'Perfil']) { await p.getByRole('link', { name: new RegExp(tab) }).first().click(); await p.waitForTimeout(700);
   const names = await p.evaluate(() => [...document.querySelectorAll('button:not(:disabled):not(nav button)')].filter(x => x.getBoundingClientRect().width && !x.closest('nav')).length);
   for (let i = 0; i < names; i++) { await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); const d3 = p.locator('.rael-pop button:has-text("Depois")'); if (await d3.count()) await d3.first().click().catch(() => {}); await p.getByRole('link', { name: new RegExp(tab) }).first().click().catch(() => {}); await p.waitForTimeout(400);
    const el = (await p.evaluateHandle(i => [...document.querySelectorAll('button:not(:disabled)')].filter(x => x.getBoundingClientRect().width && !x.closest('nav'))[i], i)).asElement(); if (!el) continue;
    const lab = ((await el.innerText().catch(() => '')) || (await el.getAttribute('aria-label')) || '#' + i).trim().replace(/\s+/g, ' ').slice(0, 30); if (/Sair|Excluir|Apagar|Limpar|Remover/i.test(lab)) continue;
    await el.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(500);
    const r = await p.evaluate(() => { const vw = document.documentElement.clientWidth; const o = []; if (document.documentElement.scrollWidth > vw) o.push('rolagem horizontal +' + (document.documentElement.scrollWidth - vw)); const sh = document.querySelector('.topic-screen,[role=dialog]'); for (const e of (sh || document.body).querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (q.width && q.right > vw + 1 && !e.closest('svg') && !e.closest('[class*=tabs]') && getComputedStyle(e.parentElement).overflowX === 'visible') { o.push('estoura: ' + e.tagName + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(q.right) + '>' + vw); break; } } const t = document.body.innerText.match(/.{0,25}(undefined|NaN|\[object|Infinity|null\b).{0,12}/); if (t) o.push('texto ruim: ' + t[0]); return o; });
    for (const m of r) log('M', `${W}x${H} ${tab} > ${lab}: ${m}`); }
  }
  for (const e of new Set(errs)) log('ALTA', `${W} console: ${e}`); await ctx.close(); }
 await b.close(); })();
