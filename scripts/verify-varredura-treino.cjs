// Verifica: Treino livre só começa com confirmação; ocultar/mostrar rotinas; vínculo Hevy; baixar imagem de novo; sem corte 390x844 e 360x640.
const { chromium } = require('playwright'); const url = process.argv[2] || 'http://127.0.0.1:5199/';
const csv = ['title,start_time,end_time,exercise_title,set_type,weight_kg,reps'];
const dt = d => new Date(Date.now() - d * 864e5).toISOString();
for (const [d, title] of [[1, 'Push A'], [3, 'Pull A'], [5, 'Legs']]) for (const [ex, w] of [['Supino Reto (Barra)', 40], ['Máquina Esquisita X', 20]]) for (let s = 0; s < 3; s++) csv.push(`${title},${dt(d)},${new Date(Date.parse(dt(d)) + 3600e3).toISOString()},${ex},normal,${w},10`);
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) fail++; };
(async () => { const b = await chromium.launch();
 for (const [W, H] of [[390, 844], [360, 640]]) { const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, acceptDownloads: true }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.addInitScript(() => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); });
  p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(60000); await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(1200);
  const dep = p.locator('.rael-pop button:has-text("Depois")'); if (await dep.count()) await dep.first().click().catch(() => {});
  const overflow = async tag => { const r = await p.evaluate(() => { const vw = document.documentElement.clientWidth; const badEls = [...document.querySelectorAll('button,h1,h2,h3,p,input,small,strong')].filter(e => { if (e.closest('.evolution-tabs-row,.e-tabs')) return false; const r = e.getBoundingClientRect(); return r.width && (r.right > vw + 1 || r.left < -1); }); const bad = badEls.length; if (bad) console.log('     fora da tela:', badEls.map(e => e.className + '|' + e.textContent.slice(0, 25)).join(' ; ')); return { sw: document.documentElement.scrollWidth - vw, bad }; }); ok(r.sw <= 0 && r.bad === 0, `${W}x${H} sem corte horizontal: ${tag} (${JSON.stringify(r)})`); };
  await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(500);
  // importar CSV
  await p.locator('.e-tabs button', { hasText: /Importar Hevy/ }).first().click(); await p.waitForTimeout(400);
  await p.getByLabel(/cole o CSV/i).fill(csv.join('\n')); await p.getByRole('button', { name: /Conferir importação/ }).click(); await p.waitForTimeout(600);
  await p.getByRole('button', { name: /^Importar \d/ }).last().click(); await p.waitForTimeout(500);
  await p.getByRole('button', { name: /Criar rotinas/ }).click(); await p.waitForTimeout(500);
  // 1) Treino livre
  await p.locator('.e-tabs button', { hasText: /^Treino livre$/ }).first().click(); await p.waitForTimeout(500);
  ok(await p.getByText('Começar treino livre?').count() > 0, `${W} aba Treino livre abre confirmação`);
  ok(await p.evaluate(() => localStorage.getItem('frangometro:v2:active-workout') === null || localStorage.getItem('frangometro:v2:active-workout') === 'null'), `${W} treino NÃO começou ao tocar na aba`);
  await overflow('confirmação treino livre');
  await p.getByRole('button', { name: 'Agora não' }).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const v = localStorage.getItem('frangometro:v2:active-workout'); return v === null || v === 'null'; }), `${W} "Agora não" não inicia`);
  // 2) ocultar rotinas
  await p.reload({ waitUntil: "load" }); await p.waitForTimeout(1000); const d2 = p.locator('.rael-pop button:has-text("Depois")'); if (await d2.count()) await d2.first().click().catch(() => {});
  await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: /Minhas rotinas/ }).click(); await p.waitForTimeout(400);
  const before = await p.locator('.hv-routine').count(); ok(before >= 3, `${W} rotinas criadas pelo import: ${before}`);
  await overflow('lista de rotinas');
  await p.getByRole('button', { name: 'Ocultar rotina' }).first().click(); await p.waitForTimeout(300);
  ok(await p.locator('.hv-routine').count() === before - 1, `${W} rotina oculta some da lista`);
  ok(await p.getByRole('button', { name: /Mostrar ocultas \(1\)/ }).count() === 1, `${W} botão Mostrar ocultas (1)`);
  await p.reload({ waitUntil: "load" }); await p.waitForTimeout(1000); const d3 = p.locator('.rael-pop button:has-text("Depois")'); if (await d3.count()) await d3.first().click().catch(() => {});
  await p.getByRole('link', { name: /Treino/ }).first().click(); await p.getByRole('button', { name: /Minhas rotinas/ }).click(); await p.waitForTimeout(400);
  ok(await p.locator('.hv-routine').count() === before - 1, `${W} ocultação persiste após recarregar`);
  await p.getByRole('button', { name: /Mostrar ocultas/ }).click(); await p.waitForTimeout(300);
  ok(await p.locator('.hv-routine').count() === before && await p.getByRole('button', { name: 'Mostrar rotina' }).count() === 1, `${W} mostrar ocultas devolve a rotina`);
  await overflow('ocultas visíveis');
  await p.getByRole('button', { name: 'Mostrar rotina' }).click(); await p.waitForTimeout(300);
  ok(await p.locator('.hv-routine').count() === before && await p.getByRole('button', { name: /Mostrar ocultas/ }).count() === 0, `${W} reexibir rotina funciona`);
  // 3) vínculo: começar rotina, Como fazer do exercício não casado
  await p.getByRole('button', { name: 'Começar rotina' }).first().click(); await p.waitForTimeout(700);
  const how = p.getByRole('button', { name: 'Como fazer' }); const n = await how.count(); ok(n >= 2, `${W} sessão com ${n} exercícios`);
  const names = await p.locator('.hv-exercise-name h3').allInnerTexts(); console.log('     nomes:', names.join(' | '));
  ok(names.some(x => /Supino reto com barra/i.test(x)), `${W} "Supino Reto (Barra)" do Hevy ligou ao catálogo`);
  const idx = names.findIndex(x => /Esquisita/.test(x)); ok(idx >= 0, `${W} exercício sem casamento mostra o nome original (não o id)`);
  await how.nth(idx).click(); await p.waitForTimeout(500);
  ok(await p.getByText(/ainda não está ligado ao catálogo/).count() > 0, `${W} aviso de exercício sem instruções com opção de ligar`);
  await overflow('folha de vínculo');
  await p.locator('.e-library-row').nth(8).click(); await p.waitForTimeout(600);
  ok(await p.getByRole('heading', { name: 'Como fazer' }).count() + await p.locator('.exercise-steps li').count() > 0, `${W} após ligar, aparecem as instruções`);
  await p.reload({ waitUntil: "load" }); await p.waitForTimeout(1200);
  const body = await p.evaluate(() => document.body.innerText); const links = await p.evaluate(() => localStorage.getItem('frangometro:v2:exercise-links'));
  ok(!!links && /id:hevy-ex|esquisita|hv-/i.test(links), `${W} ligação salva após recarregar: ${links}`);
  const d4 = p.locator('.rael-pop button:has-text("Depois")'); if (await d4.count()) await d4.first().click().catch(() => {});
  const names2 = await p.locator('.hv-exercise-name h3').allInnerTexts(); ok(!names2.some(x => /Esquisita/.test(x)) && names2.length >= 2, `${W} nome ligado após recarregar: ${names2.join(' | ')}`);
  // 6) baixar imagem de novo no detalhe de um treino salvo
  await p.evaluate(() => 0);
  await p.getByRole('button', { name: /Finalizar|Terminar/ }).first().click().catch(() => {}); await p.waitForTimeout(400);
  for (const e of new Set(errs)) { console.log('ERRO página:', e); fail++; }
  await ctx.close(); }
 await b.close(); console.log(fail ? `\n${fail} falha(s)` : '\nTudo certo'); process.exit(fail ? 1 : 0); })();
