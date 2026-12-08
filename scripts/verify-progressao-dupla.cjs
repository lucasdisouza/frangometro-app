// Verifica a sugestão de carga por padrão: card de topo da faixa (com 1 treino ruim isolado depois), card de "travou",
// sem aviso quando só um treino bateu o topo, e sem corte em 390x844 e 360x640.
const { chromium } = require('playwright'); const url = process.argv[2] || 'http://127.0.0.1:5199/'; const out = process.argv[3] || 'docs/progressao-carga-antes-depois';
const DAY = 864e5; const st = (id, d, ex) => ({ id, name: 'Push', start: Date.now() - d * DAY, end: Date.now() - d * DAY + 36e5, origin: 'App', note: '', exercises: ex });
const sets = (kg, reps, n = 3, done = true) => Array.from({ length: n }, () => ({ kg, reps, done, type: '', rpe: 8 }));
const exr = (id, kg, reps, done = true) => ({ id, sets: sets(kg, reps, 3, done), rest: 90, min: 8, max: 12, note: '' });
// Cada cenário: histórico + treino aberto (as séries do treino aberto já feitas no topo, como no caso antigo de "um treino máximo").
const cenarios = {
  padrao: { hist: [st('a1', 7, [exr('supino-reto-barra', 40, 12), exr('remada-curvada', 40, 10)]), st('a2', 5, [exr('supino-reto-barra', 40, 12)]), st('a3', 3, [exr('remada-curvada', 40, 10)]), st('a4', 2, [exr('supino-reto-barra', 40, 9)])], open: [exr('supino-reto-barra', 40, 0, false), exr('remada-curvada', 40, 0, false)] },
  umsotreino: { hist: [st('b1', 5, [exr('supino-reto-barra', 40, 9)])], open: [exr('supino-reto-barra', 40, 12, true)] }
};
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALHA ') + m); if (!c) fail++; };
(async () => { const b = await chromium.launch();
 for (const [nome, cen] of Object.entries(cenarios)) for (const [W, H] of [[390, 844], [360, 640]]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.addInitScript(() => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); });
  p.setDefaultTimeout(15000); await p.addInitScript(([h, o]) => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1'); localStorage.setItem('frangometro:v2:history', JSON.stringify(h)); localStorage.setItem('frangometro:v2:active-workout', JSON.stringify({ id: 'open', name: 'Push', start: Date.now() - 6e5, origin: 'App', note: '', exercises: o })); }, [cen.hist, cen.open]); await p.goto(url, { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(3000); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(1200);
  const cards = await p.locator('.hv-progression').allInnerTexts();
  if (nome === 'padrao') { ok(cards.some(t => /40 kg/.test(t) && /42,5|42\.5/.test(t)), `${W} padrão: sugere 42,5 kg com treino ruim isolado depois (${JSON.stringify(cards).slice(0, 160)})`); ok(cards.some(t => /mesmas repetições/.test(t)), `${W} padrão: avisa que travou (+1 rep)`); }
  else ok(cards.length === 0, `${W} 1 treino só no topo: nenhum aviso (${cards.length})`);
  ok(await p.getByText(/Subiu de nível/).count() === 0, `${W} sem "Subiu de nível" por treino único`);
  const r = await p.evaluate(() => { const vw = document.documentElement.clientWidth; return { over: document.documentElement.scrollWidth > vw + 1, cut: [...document.querySelectorAll('.hv-progression, .hv-progression *')].filter(e => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > vw + 1 || b.left < -1); }).length }; });
  ok(!r.over && r.cut === 0, `${W} ${nome}: sem rolagem lateral nem corte (${JSON.stringify(r)})`);
  ok(errs.length === 0, `${W} sem erros de página ${errs.join('|')}`);
  const el = p.locator('.hv-progression').first(); if (await el.count()) await el.scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${out}/${process.argv[4] || 'depois'}-${nome}-${W}.png` }); await ctx.close(); }
 await b.close(); console.log(fail ? `${fail} FALHA(S)` : 'TUDO OK'); process.exit(fail ? 1 : 0); })();
