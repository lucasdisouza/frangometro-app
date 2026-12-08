// Verifica o Perfil em grupos: estrutura, corte e persistência após recarregar. Uso: node scripts/verify-perfil.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(`${c ? 'ok   ' : 'FALHA'} ${m}`); };
const prep = async (p, w) => { await p.addInitScript(() => { try { if (!sessionStorage.getItem('seed')) { sessionStorage.setItem('seed', '1'); localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); } } catch {} }); };
const toPerfil = async p => { await p.waitForTimeout(2200); const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) await r.first().click().catch(() => {}); await p.getByRole('link', { name: /Perfil/ }).click(); await p.waitForTimeout(900); };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [360, 640]]) {
    const tag = `${w}x${h}`;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); await prep(p, w); await p.goto(url, { waitUntil: 'networkidle' }); await toPerfil(p);
    // estrutura
    const titles = await p.locator('.ph-group-title').allTextContents();
    ok(['Conta', 'Metas e objetivos', 'Treino e aplicativos', 'Avisos', 'Dados', 'App', 'Sobre'].every((t, i) => titles[i] === t), `${tag} grupos: ${titles.join(' | ')}`);
    ok(await p.locator('.ph input, .ph select, .ph textarea').count() === 0, `${tag} sem campos soltos na tela principal`);
    const rows = await p.locator('.ph-row').count(); const noIcon = await p.locator('.ph-row:not(:has(.ph-icon))').count();
    ok(rows >= 12 && noIcon === 0, `${tag} ${rows} linhas, todas com ícone e seta`);
    // corte: sem rolagem horizontal; última linha alcança acima da barra de abas
    const m = await p.evaluate(() => { const sc = document.querySelector('.screen-content'); sc.scrollTop = 99999; const nav = document.querySelector('.e-nav').getBoundingClientRect().top; const rs = [...document.querySelectorAll('.ph-row')]; const last = rs[rs.length - 1].getBoundingClientRect(); const cut = rs.filter(r => r.scrollWidth > r.clientWidth + 1).length; const trunc = [...document.querySelectorAll('.ph-title')].filter(e => e.scrollWidth > e.clientWidth + 1).length; return { x: document.documentElement.scrollWidth - document.documentElement.clientWidth, cardX: sc.scrollWidth - sc.clientWidth, lastBottom: last.bottom, nav, cut, trunc }; });
    ok(m.x <= 0 && m.cardX <= 0 && m.cut === 0 && m.trunc === 0, `${tag} sem corte lateral nem título cortado (${JSON.stringify(m)})`);
    ok(m.lastBottom <= m.nav - 4, `${tag} última linha acima da barra de abas (${Math.round(m.lastBottom)} <= ${Math.round(m.nav)})`);
    // telas internas
    for (const [row, expectText] of [[/Meus dados/, 'Seu nome'], [/Entrar na conta/, 'Entrar ou criar conta'], [/Cópia e importação/, 'Baixar cópia completa'], [/Rael e IA/, 'Papo com o Rael'], [/^Ajuda/, 'Meus dados estão seguros'], [/Aparência/, 'Estilo'], [/Strava e Hevy/, null], [/Metas diárias/, null], [/Notificações/, null], [/Privacidade/, null]]) {
      await p.evaluate(() => { document.querySelector('.screen-content').scrollTop = 0; }); await p.waitForTimeout(150);
      await p.locator('.ph-row', { hasText: row }).first().scrollIntoViewIfNeeded(); await p.locator('.ph-row', { hasText: row }).first().click(); await p.waitForTimeout(700);
      const s = await p.evaluate(() => { const sh = document.querySelector('.e-sheet'); if (!sh) return null; const r = sh.getBoundingClientRect(); const vw = document.documentElement.clientWidth; const off = [...sh.querySelectorAll('*')].filter(e => { if (e.closest('svg')) return false; const q = e.getBoundingClientRect(); return q.width && q.right > vw + 0.5; }).length; return { top: r.top, bottom: r.bottom, h: innerHeight, off, text: sh.innerText }; });
      ok(!!s && s.top <= 0.5 && s.bottom >= s.h - 0.5 && s.off === 0 && (!expectText || s.text.includes(expectText)), `${tag} tela "${row.source}" abre cheia, sem corte lateral${expectText ? ' e com "' + expectText + '"' : ''}`);
      if (row.source === 'Notificações') { const txt = await p.evaluate(() => document.querySelector('.e-sheet').innerText); ok(/Entre na sua conta|Desligados por padrão/.test(txt), `${tag} Notificações abre (sem conta: lembretes dentro do app; linhas por tipo só logado)`); }
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      if (await p.locator('.e-sheet').count()) await p.locator('.topic-close').last().click().catch(() => {}); await p.waitForTimeout(300);
    }
    // persistência após recarregar: nome, somar treino, tema
    await p.locator('.ph-row', { hasText: /Meus dados/ }).first().click(); await p.waitForTimeout(500);
    await p.getByLabel('Seu nome').fill('Teste Persistência'); const chk = p.getByLabel('Somar as calorias do treino à meta'); const before = await chk.isChecked(); await chk.click(); await p.waitForTimeout(300); await p.locator('.topic-close').last().click(); await p.waitForTimeout(400);
    await p.locator('.ph-row', { hasText: /Aparência/ }).first().click(); await p.waitForTimeout(500); await p.getByRole('radio', { name: 'Escuro' }).click(); await p.waitForTimeout(300); await p.locator('.topic-close').last().click(); await p.waitForTimeout(400);
    await p.reload({ waitUntil: 'networkidle' }); await toPerfil(p);
    ok((await p.locator('.ph-head h2').innerText()) === 'Teste Persistência', `${tag} nome persiste após recarregar`);
    ok((await p.locator('.ph-row', { hasText: /Aparência/ }).innerText()).includes('Escuro'), `${tag} tema persiste após recarregar`);
    await p.locator('.ph-row', { hasText: /Meus dados/ }).first().click(); await p.waitForTimeout(500);
    ok((await p.getByLabel('Somar as calorias do treino à meta').isChecked()) === !before, `${tag} "somar treino" persiste após recarregar`);
    await ctx.close();
  }
  await b.close(); console.log(bad ? `${bad} FALHAS` : 'TUDO OK'); process.exit(bad ? 1 : 0);
})();
