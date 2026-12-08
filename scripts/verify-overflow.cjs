// Verificador de corte/overflow das telas de configurações do Perfil. Uso: node scripts/verify-overflow.cjs [url] [saida.png]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const shotDir = process.argv[3] || '';
const closeConsent = async p => { await p.waitForTimeout(2200); const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) { await r.first().click({ timeout: 3000 }).catch(() => undefined); await p.waitForTimeout(500); } };
const SIZES = [[390, 844], [360, 640]];
// STRESS=1 simula o iPhone real: barra de abas mais alta (área segura de 34px) e página de fundo muito alta, como em Comer.
const STRESS = process.env.STRESS === '1';
// Cópia da marcação do Lembretes logado (campo de hora, dias, cartões), com as mesmas classes do app, para provar o layout sem precisar de login.
const loggedReminders = () => {
  const body = document.querySelector('.topic-screen-body'); if (!body) return;
  const day = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<button class="tool-button">${d}</button>`).join('');
  body.innerHTML = `<div class="reminders-screen"><p class="e-muted">Desligados por padrão. No máximo 4 por dia, nada entre 22h e 7h. Fuso: America/Bahia.</p>
  <div class="reminder-device-row"><span class="reminder-device-name">Neste aparelho</span><span class="reminder-device-state">Ativas</span><button class="tool-button reminder-device-btn">Desligar</button></div>
  <div class="reminder-kinds">${['Água', 'Refeições', 'Treino', 'Peso', 'Relatório'].map((k, n) => `<div class="reminder-kind"><button class="ph-row"><span class="ph-title">${k}</span><span class="ph-value">Ligado · ${10 + n}:00</span></button>${n === 0 ? `<fieldset class="section-space"><label class="c-checkbox"><input type="checkbox" checked/>Ligado</label><label class="e-field">Horário<input type="time" value="10:00"/></label><div class="action-row">${day}</div></fieldset>` : ''}</div>`).join('')}</div>
  <div class="action-row section-space"><button class="tool-button">Pausar por hoje</button></div></div>`;
};
const SCREENS = [
  { name: 'Lembretes logado', open: async p => { await p.locator('.e-header button').first().click(); await p.waitForTimeout(600); await p.evaluate(loggedReminders); } },
  { name: 'Lembretes', open: p => p.locator('.e-header button').first().click() },
  { name: 'Horários', open: p => p.getByRole('button', { name: /Refeições do dia/ }).first().click() },
  { name: 'Metas corporais', open: p => p.getByRole('button', { name: /Metas do corpo/ }).first().click() },
  { name: 'Meus dados', open: p => p.getByRole('button', { name: /Meus dados/ }).first().click() },
  { name: 'Conta e salvamento', open: p => p.getByRole('button', { name: /Entrar na conta|Conta e salvamento/ }).first().click() },
  { name: 'Cópia e importação', open: p => p.getByRole('button', { name: /Cópia e importação/ }).first().click() },
  { name: 'Rael e IA', open: p => p.getByRole('button', { name: /Rael e IA/ }).first().click() },
  { name: 'Ajuda', open: p => p.getByRole('button', { name: /^Ajuda/ }).first().click() },
  { name: 'Sobre e termos', open: p => p.getByRole('button', { name: /Sobre e termos/ }).first().click() },
  { name: 'Aparência', open: p => p.getByRole('button', { name: /Aparência/ }).first().click() },
  { name: 'Privacidade', open: p => p.getByRole('button', { name: /Privacidade/ }).first().click() },
  { name: 'Aplicativos', open: p => p.getByRole('button', { name: /Strava e Hevy/ }).first().click() },
];
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const [w, h] of SIZES) for (const s of SCREENS) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); await p.addInitScript(() => { try { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); } catch {} }); p.setDefaultTimeout(5000); p.setDefaultNavigationTimeout(45000); await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(800);
    await p.evaluate(() => { try { localStorage.setItem('frangometro:dismiss-banner', '1'); } catch {} });
    await closeConsent(p);
    if (!s.name.startsWith('Lembretes')) { await p.getByRole('link', { name: /Perfil/ }).click(); await p.waitForTimeout(900); await closeConsent(p); }
    if (STRESS) { await p.addStyleTag({ content: '.e-nav{padding-bottom:42px!important}.app-paged-main{height:1400px!important}' }); await p.waitForTimeout(400); }
    try { await s.open(p); } catch (e) { console.log(`${w}x${h} ${s.name}: NÃO ABRIU ${String(e).slice(0,160)}`); await ctx.close(); continue; }
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const sheet = document.querySelector('.topic-screen') || document.querySelector('[role=dialog]');
      if (!sheet) return { error: 'sem folha' };
      const body = sheet.querySelector('.topic-screen-body') || sheet;
      const out = [];
      for (const el of sheet.querySelectorAll('*')) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        if (el.closest('svg')) continue;
        if (r.right > vw + 0.5 || (r.left < -0.5 && r.right > 0.5)) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} dir=${Math.round(r.right)}>${vw}`);
      }
      const nav = [...document.querySelectorAll('nav')].map(n => n.getBoundingClientRect().top).filter(t => t > 100)[0] ?? window.innerHeight;
      const before = body.scrollTop; body.scrollTop = 99999;
      const kids = [...body.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 0; });
      const lastBottom = Math.max(0, ...kids.filter(e => { const b = e.getBoundingClientRect(); return b.bottom <= window.innerHeight + 4000 && getComputedStyle(e).visibility !== 'hidden'; }).map(e => e.getBoundingClientRect().bottom));
      const sr = sheet.getBoundingClientRect();
      return { docOverflowX: document.documentElement.scrollWidth - vw, bodyOverflowX: body.scrollWidth - body.clientWidth, offscreen: out.slice(0, 6), lastBottom: Math.round(lastBottom), navTop: Math.round(nav), scrollable: body.scrollHeight > body.clientHeight, sheetTop: Math.round(sr.top), sheetBottom: Math.round(sr.bottom), before };
    });
    if (r.scrollable) { const c = await p.context().newCDPSession(p); const box = await p.locator('.topic-screen-body').first().boundingBox(); await p.evaluate(() => { document.querySelector('.topic-screen-body').scrollTop = 0; }); await c.send('Input.synthesizeScrollGesture', { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2), yDistance: -200, gestureSourceType: 'default', speed: 800 }); await p.waitForTimeout(400); r.touchScrolled = await p.evaluate(() => document.querySelector('.topic-screen-body').scrollTop); if (!(r.touchScrolled > 0)) r.error = 'rolagem por toque não funcionou'; }
    const hidden = r.lastBottom > r.navTop + 0.5 || r.sheetBottom > r.navTop + 0.5;
    const fail = r.error || r.docOverflowX > 0 || r.bodyOverflowX > 0 || (r.offscreen && r.offscreen.length) || hidden;
    if (fail) bad++;
    console.log(`${fail ? 'FALHA' : 'ok   '} ${w}x${h} ${s.name}: ${JSON.stringify(r)}`);
    if (shotDir) await p.screenshot({ path: `${shotDir}/${s.name.replace(/\W+/g, '-')}-${w}x${h}.png` });
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
