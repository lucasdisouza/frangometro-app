// Verificador da Foto do treino: Baixar/Postar em 3 formatos, com/sem foto, com/sem Rael, 390x844 e 360x640.
// Também força planos B (toBlob nulo) e Rael de outra origem. Uso: node scripts/verify-foto-treino.cjs [url]
const { chromium } = require('playwright'); const zlib = require('zlib');
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const csv = ['title,start_time,end_time,exercise_title,set_type,weight_kg,reps'];
for (let d = 1; d <= 3; d++) { const dt = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10); for (const [ex, w] of [['Bench Press (Barbell)', 40 + d], ['Squat (Barbell)', 60 + d]]) for (let s = 0; s < 3; s++) csv.push(`Treino A,${dt} 07:00,${dt} 08:00,${ex},normal,${w},${8 + s}`); }
const FMT = [['Feed 4:5', 1080, 1350], ['Feed 1:1', 1080, 1080], ['Story 9:16', 1080, 1920]];
let bad = 0; const fail = m => { bad++; console.log('FALHA', m); };
(async () => {
  const b = await chromium.launch();
  for (const [W, H] of [[390, 844], [360, 640]]) for (const mode of ['normal', 'toBlobNulo', 'raelCrossOrigin']) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true, acceptDownloads: true }); const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.setDefaultNavigationTimeout(60000);
    const errs = []; p.on('pageerror', e => errs.push(String(e)));
    await p.addInitScript(m => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1');
      if (m === 'toBlobNulo') HTMLCanvasElement.prototype.toBlob = function (cb) { cb(null); };
      if (m === 'raelCrossOrigin') { const f = window.fetch; window.fetch = (u, ...r) => String(u).includes('rael') ? Promise.reject(new Error('cors')) : f(u, ...r); }
    }, mode);
    await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1200);
    const dep = p.locator('.rael-pop button:has-text("Depois")'); if (await dep.count()) await dep.first().click().catch(() => {});
    await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(400);
    await p.locator('.e-tabs button', { hasText: /Importar Hevy/ }).first().click().catch(async () => { await p.getByRole('button', { name: /Histórico/ }).first().click(); await p.getByRole('button', { name: /Importar Hevy/ }).first().click(); });
    await p.getByLabel(/cole o CSV/i).fill(csv.join('\n')); await p.getByRole('button', { name: /Conferir importação/ }).click(); await p.waitForTimeout(600);
    await p.getByRole('button', { name: /^Importar \d/ }).last().click(); await p.waitForTimeout(800);
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(1200); const d2 = p.locator('.rael-pop button:has-text("Depois")'); if (await d2.count()) await d2.first().click().catch(() => {});
    await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(500);
    const open = p.getByRole('button', { name: /Foto do treino/ }).first();
    if (!(await open.count())) { fail(`${W}x${H} ${mode}: botão Foto do treino não apareceu`); await ctx.close(); continue; }
    await open.click(); await p.waitForTimeout(700);
    // foto grande 4000x3000 (simula galeria 12MP)
    const big = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const g = c.getContext('2d'); g.fillStyle = '#3a6'; g.fillRect(0, 0, 4000, 3000); g.fillStyle = '#fc0'; g.fillRect(1000, 800, 2000, 1400); return c.toDataURL('image/jpeg', .8).split(',')[1]; });
    for (const [fname, fw, fh] of FMT) for (const withPhoto of [false, true]) for (const withRael of [false, true]) {
      const tag = `${W}x${H} ${mode} ${fname} foto=${withPhoto} rael=${withRael}`;
      await p.locator('.wp-formats button', { hasText: fname }).click();
      await p.locator('.wp-tabs button', { hasText: 'Rael' }).click();
      await p.locator('.wp-chips button', { hasText: withRael ? 'Halter' : 'Sem Rael' }).click(); await p.waitForTimeout(500);
      await p.locator('.wp-tabs button', { hasText: 'Foto' }).click();
      if (withPhoto) await p.locator('.wp-pick input[type=file]').setInputFiles({ name: 'g.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(big, 'base64') });
      await p.waitForTimeout(600);
      const dims = await p.evaluate(() => { const c = document.querySelector('canvas.wp-canvas'); return [c.width, c.height]; });
      if (dims[0] !== fw || dims[1] !== fh) fail(`${tag}: canvas ${dims}`);
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 6000 }).catch(() => null), p.getByRole('button', { name: 'Baixar' }).click()]);
      await p.waitForTimeout(400);
      const err = await p.locator('.wp-error').count() ? await p.locator('.wp-error').innerText() : '';
      if (err || !dl) fail(`${tag}: Baixar ${err || 'sem download'}`);
      else { const path = await dl.path(); const buf = require('fs').readFileSync(path); if (buf[0] !== 0xff || buf[1] !== 0xd8 || buf.length < 5000) fail(`${tag}: arquivo não é JPEG válido (${buf.length}B)`); }
      // Postar: sem Web Share no Chromium de teste, cai no download
      const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 6000 }).catch(() => null), p.getByRole('button', { name: 'Postar foto' }).click()]);
      await p.waitForTimeout(400);
      if (!dl2 || await p.locator('.wp-error').count()) fail(`${tag}: Postar falhou`);
    }
    const o = await p.evaluate(() => { const vw = document.documentElement.clientWidth, r = document.querySelector('.wp-actions').getBoundingClientRect(), s = document.querySelector('.workout-photo-sheet'); return { h: document.documentElement.scrollWidth - vw, bot: r.bottom, vh: innerHeight, sw: s ? s.scrollWidth - s.clientWidth : 0 }; });
    if (o.h > 0 || o.sw > 0) fail(`${W}x${H} ${mode}: rolagem horizontal ${JSON.stringify(o)}`);
    await p.screenshot({ path: `/tmp/foto-${W}-${mode}.png` });
    if (errs.length) fail(`${W}x${H} ${mode}: pageerror ${errs[0].slice(0, 120)}`);
    console.log(`ok ${W}x${H} ${mode} (18 combinações) layout ${JSON.stringify(o)}`);
    await ctx.close();
  }
  await b.close(); console.log(bad ? `${bad} FALHAS` : 'TUDO OK'); process.exit(bad ? 1 : 0);
})();
