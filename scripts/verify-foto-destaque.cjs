// Verifica foto de destaque do treino: card, detalhe, fundo ao rolar, persistência, overflow. Uso: node scripts/verify-foto-destaque.cjs [url] [pasta-saida]
const { chromium } = require('playwright'); const fs = require('fs');
const url = process.argv[2] || 'http://127.0.0.1:5199/'; const out = process.argv[3] || '/tmp/foto-destaque'; fs.mkdirSync(out, { recursive: true });
const exId = JSON.parse(fs.readFileSync(__dirname + '/../src/data/exercicios.json', 'utf8')); const list = Array.isArray(exId) ? exId : (exId.exercicios || Object.values(exId)[0]); const ids = list.slice(0, 7).map(e => e.id);
const mk = (n, ago) => ({ id: 'w' + n, name: 'Treino de peito e tríceps ' + n, start: Date.now() - ago * 864e5 - 3600e3, end: Date.now() - ago * 864e5, origin: 'App', note: '', exercises: ids.map(id => ({ id, rest: 90, min: 8, max: 12, note: '', sets: [1, 2, 3].map(() => ({ kg: 40, reps: 10, done: true, type: '', rpe: 8 })) })) });
let fail = 0; const ck = (ok, m) => { console.log((ok ? 'OK   ' : 'FALHA ') + m); if (!ok) fail++; };
(async () => { const b = await chromium.launch();
 for (const [W, H] of [[390, 844], [360, 640]]) for (const withPhoto of [false, true]) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 140)));
  await p.addInitScript(([hist, photo]) => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1');
   if (!localStorage.getItem('frangometro:v2:history')) { localStorage.setItem('frangometro:v2:history', hist);
    if (photo) { const c = document.createElement('canvas'); c.width = 800; c.height = 1000; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 800, 1000); gr.addColorStop(0, '#2b6cb0'); gr.addColorStop(.5, '#d6a01d'); gr.addColorStop(1, '#8b2a4a'); g.fillStyle = gr; g.fillRect(0, 0, 800, 1000); g.fillStyle = '#fff'; g.beginPath(); g.arc(400, 420, 150, 0, 7); g.fill(); g.fillRect(250, 600, 300, 300);
     localStorage.setItem('frangometro:v2:workout-covers', JSON.stringify({ w1: c.toDataURL('image/jpeg', .8) })); } } }, [JSON.stringify([mk(1, 1), mk(2, 3)]), withPhoto]);
  p.setDefaultTimeout(5000); p.setDefaultNavigationTimeout(60000); await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
  const dep = p.locator('.rael-pop button:has-text("Depois")'); if (await dep.count()) await dep.first().click().catch(() => {});
  await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(600);
  const tag = `${W}x${H} ${withPhoto ? 'depois' : 'antes'}`;
  await p.locator('.training-latest').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/${W}-${withPhoto ? 'depois' : 'antes'}-1-card.png` });
  ck((await p.locator('.wc-card').count()) === (withPhoto ? 1 : 0), `${tag}: card ${withPhoto ? 'mostra' : 'não mostra'} foto`);
  await p.locator('.training-last-name').click(); await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/${W}-${withPhoto ? 'depois' : 'antes'}-2-detalhe.png` });
  const state = await p.evaluate(() => ({ hero: !!document.querySelector('.wc-hero'), add: !!document.querySelector('.wc-add'), vw: document.documentElement.scrollWidth <= document.documentElement.clientWidth, close: !!document.querySelector('.topic-close') && document.querySelector('.topic-close').getBoundingClientRect().bottom <= innerHeight }));
  ck(state.hero === withPhoto && state.add === !withPhoto, `${tag}: detalhe ${withPhoto ? 'com foto no topo' : 'com convite "Adicionar foto"'}`); ck(state.vw && state.close, `${tag}: sem rolagem horizontal, fechar visível`);
  if (withPhoto) {
   const p0 = await p.evaluate(() => +getComputedStyle(document.querySelector('.e-sheet')).getPropertyValue('--wc-p') || 0);
   await p.evaluate(() => { const b = document.querySelector('.topic-screen-body'); b.scrollTop = 99999; }); await p.waitForTimeout(400);
   const p1 = await p.evaluate(() => ({ p: +getComputedStyle(document.querySelector('.e-sheet')).getPropertyValue('--wc-p'), on: document.querySelector('.e-sheet').dataset.wcOn, sw: document.documentElement.scrollWidth <= document.documentElement.clientWidth }));
   ck(p0 < .1 && p1.p > .9 && p1.on === '1' && p1.sw, `${tag}: fundo desfocado sobe ao rolar (${p0} → ${p1.p})`);
   await p.screenshot({ path: `${out}/${W}-depois-3-rolado.png` });
   await p.evaluate(() => { document.querySelector('.topic-screen-body').scrollTop = 160; }); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${W}-depois-3b-meio.png` });
   await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1000); const dd = p.locator('.rael-pop button:has-text("Depois")'); if (await dd.count()) await dd.first().click().catch(() => {});
   await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(500);
   ck((await p.locator('.wc-card').count()) === 1, `${tag}: foto persiste após recarregar`);
  } else {
   const bytes = Buffer.alloc(3000, 1); await p.setInputFiles('.wc-add input', { name: 'x.png', mimeType: 'image/png', buffer: fs.readFileSync(__dirname + '/../public/favicon.png').length ? fs.readFileSync(__dirname + '/../public/favicon.png') : bytes }).catch(() => {}); await p.waitForTimeout(800);
   ck(await p.locator('.wc-hero').count() === 1, `${tag}: "Adicionar foto" cria o destaque`);
  }
  for (const e of new Set(errs)) ck(false, `${tag} erro de página: ${e}`); await ctx.close(); }
 await b.close(); console.log(fail ? `${fail} falha(s)` : 'TUDO OK'); process.exit(fail ? 1 : 0); })();
