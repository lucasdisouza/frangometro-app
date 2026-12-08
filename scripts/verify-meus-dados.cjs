// Meus dados > Altura, peso e rotina: tocar nos campos não pode fechar a tela. Persistência após recarregar. Uso: node scripts/verify-meus-dados.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(`${c ? 'ok   ' : 'FALHA'} ${m}`); };
const seed = async p => p.addInitScript(() => { try { if (!sessionStorage.getItem('seed')) { sessionStorage.setItem('seed', '1'); localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); } } catch {} });
const toPerfil = async p => { await p.waitForTimeout(2200); const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) await r.first().click().catch(() => {}); await p.getByRole('link', { name: /Perfil/ }).click(); await p.waitForTimeout(900); };
const overflow = p => p.evaluate(() => { const sh = document.querySelector('.base-data-sheet'); if (!sh) return ['sem sheet']; const vw = document.documentElement.clientWidth; const bad = [...sh.querySelectorAll('*')].filter(e => !e.closest('svg') && e.getBoundingClientRect().width && e.getBoundingClientRect().right > vw + 0.5).length; const body = sh.querySelector('.topic-screen-body'); const save = sh.querySelector('.base-save button').getBoundingClientRect(); return bad ? ['fora da tela: ' + bad] : save.bottom > innerHeight + 0.5 ? ['Salvar cortado'] : []; });
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [360, 640]]) {
    const tag = `${w}x${h}`;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); await seed(p); await p.goto(url, { waitUntil: 'networkidle' }); await toPerfil(p);
    await p.locator('.ph-row', { hasText: /Meus dados/ }).first().click(); await p.waitForTimeout(600);
    await p.locator('.ph-row', { hasText: /Altura, peso e rotina/ }).click(); await p.waitForTimeout(600);
    ok(await p.locator('.base-data-sheet').count() === 1, `${tag} Dados base abriu`);
    for (const label of ['Peso (kg)', 'Altura (cm)', 'Idade (anos)']) { await p.getByLabel(label).tap(); await p.waitForTimeout(400); ok(await p.locator('.base-data-sheet').count() === 1, `${tag} tocar em ${label} mantém a tela`); }
    await p.getByLabel('Peso (kg)').fill('81'); await p.getByLabel('Altura (cm)').fill('177'); await p.getByLabel('Idade (anos)').fill('31');
    await p.getByRole('radio', { name: 'Feminino' }).tap(); await p.getByLabel('Atividade').selectOption('Leve'); await p.waitForTimeout(300);
    ok(await p.locator('.base-data-sheet').count() === 1, `${tag} sexo/atividade mantêm a tela`);
    ok((await overflow(p)).length === 0, `${tag} sem corte ${(await overflow(p)).join(';')}`);
    await p.getByRole('button', { name: 'Salvar' }).tap(); await p.waitForTimeout(500);
    await p.getByRole('button', { name: /Guardar dados e manter metas/ }).tap(); await p.waitForTimeout(600);
    ok(await p.locator('.base-data-sheet').count() === 0, `${tag} salvou e fechou só Dados base`);
    ok(await p.locator('.e-sheet', { hasText: 'Seu nome' }).count() === 1, `${tag} voltou para Meus dados (tela anterior certa)`);
    await p.reload({ waitUntil: 'networkidle' }); await toPerfil(p);
    await p.locator('.ph-row', { hasText: /Meus dados/ }).first().click(); await p.waitForTimeout(500); await p.locator('.ph-row', { hasText: /Altura, peso e rotina/ }).click(); await p.waitForTimeout(500);
    const v = await Promise.all(['Peso (kg)', 'Altura (cm)', 'Idade (anos)'].map(l => p.getByLabel(l).inputValue()));
    ok(v.join() === '81,177,31', `${tag} persistiu após recarregar (${v})`);
    await ctx.close();
  }
  await b.close(); console.log(bad ? `${bad} FALHA(S)` : 'tudo ok'); process.exit(bad ? 1 : 0);
})();
