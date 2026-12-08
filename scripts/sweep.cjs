// Varredura: clica em cada botão de cada aba e registra falhas. Uso: node scripts/sweep.cjs [url] [pastaPrints]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const shots = process.argv[3] || '';
const SIZES = [[390, 844], [360, 640]];
const TABS = ['Hoje', 'Comer', 'Treino', 'Evolução', 'Perfil'];
const findings = [];
const add = (sev, where, msg) => { const k = `${sev}|${where}|${msg}`; if (!findings.includes(k)) { findings.push(k); console.log(`[${sev}] ${where}: ${msg}`); } };
const prep = async (b, w, h) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  p.on('pageerror', e => errs.push('PAGEERROR ' + String(e).slice(0, 200)));
  await p.addInitScript(() => { try { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); } catch {} });
  p.setDefaultTimeout(4000); p.setDefaultNavigationTimeout(45000); await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
  const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) await r.first().click().catch(() => {});
  return { ctx, p, errs };
};
const audit = (p) => p.evaluate(() => {
  const out = []; const vw = document.documentElement.clientWidth;
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  for (const b of document.querySelectorAll('button,a[href],[role=button]')) { if (!vis(b)) continue; const n = (b.getAttribute('aria-label') || b.textContent || b.title || '').trim(); if (!n) out.push('ícone sem texto/aria-label: ' + b.outerHTML.slice(0, 90)); const r = b.getBoundingClientRect(); if (r.height < 30 && r.width < 30) out.push(`alvo pequeno ${Math.round(r.width)}x${Math.round(r.height)}: ${n.slice(0, 30)}`); }
  for (const i of document.querySelectorAll('input,textarea,select')) { if (!vis(i) || i.type === 'hidden' || i.type === 'checkbox' || i.type === 'radio') continue; const lab = (i.getAttribute('aria-label') || i.closest('label')?.textContent || (i.id && document.querySelector(`label[for="${i.id}"]`)?.textContent) || i.placeholder || '').trim(); if (!lab) out.push('campo sem rótulo: ' + i.outerHTML.slice(0, 100)); if (i.type === 'text' && !i.inputMode && i.tagName === 'INPUT' && /(kg|cm|kcal|peso|altura|idade|meta|quant|s[ée]ries|reps|carga|min|hora|%)/i.test(lab + i.name + i.id)) out.push('texto livre para número (sem inputMode): ' + lab.slice(0, 40)); if (i.type === 'text' && /(objetivo|sexo|n[ií]vel|atividade|tipo|modo|unidade)/i.test(lab)) out.push('TEXTO LIVRE onde deveria ser seleção: ' + lab.slice(0, 40) + ' = "' + i.value + '"'); if (i.type === 'number' && !i.min && !i.max) out.push('número sem min/max: ' + lab.slice(0, 40)); const r = i.getBoundingClientRect(); if (r.right > vw + 1) out.push('campo estoura a tela: ' + lab.slice(0, 30)); }
  if (document.documentElement.scrollWidth > vw) out.push('rolagem horizontal da página ' + (document.documentElement.scrollWidth - vw) + 'px');
  const txt = document.body.innerText; if (/undefined|NaN|\[object|null\b/.test(txt)) out.push('texto com undefined/NaN/null: ' + (txt.match(/.{0,30}(undefined|NaN|\[object|null\b).{0,20}/) || [''])[0]);
  const sheet = document.querySelector('.topic-screen-body,[role=dialog]'); if (sheet && sheet.innerText.trim().length < 12 && !sheet.querySelector('input,select,img,canvas,svg')) out.push('folha/tela vazia');
  for (const el of document.querySelectorAll('h1,h2,h3,h4,p,span,button,label')) { if (!vis(el)) continue; if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible' && getComputedStyle(el).textOverflow === 'clip') out.push('texto cortado: ' + el.textContent.trim().slice(0, 40)); }
  return [...new Set(out)];
});
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of SIZES) {
    const size = `${w}x${h}`;
    for (const tab of TABS) {
      let { ctx, p, errs } = await prep(b, w, h);
      await p.getByRole('link', { name: new RegExp(tab) }).first().click().catch(() => add('ALTA', `${size} ${tab}`, 'aba não abre')); await p.waitForTimeout(900);
      for (const m of await audit(p)) add('M', `${size} ${tab}`, m);
      if (shots) await p.screenshot({ path: `${shots}/${tab}-${w}.png` });
      const n = await p.locator('button:visible, a[href]:visible').count();
      await ctx.close();
      for (let i = 0; i < n; i++) {
        ({ ctx, p, errs } = await prep(b, w, h));
        await p.getByRole('link', { name: new RegExp(tab) }).first().click().catch(() => {}); await p.waitForTimeout(700);
        const btn = p.locator('button:visible, a[href]:visible').nth(i);
        const label = ((await btn.getAttribute('aria-label').catch(() => '')) || (await btn.innerText().catch(() => '')) || '').trim().replace(/\s+/g, ' ').slice(0, 40) || `#${i}`;
        if (/Sair da conta|Excluir|Apagar|Deletar|Limpar tudo/i.test(label)) { await ctx.close(); continue; }
        const before = await p.evaluate(() => document.body.innerHTML.length + '|' + location.pathname);
        const ei = errs.length;
        await btn.click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(700);
        const after = await p.evaluate(() => document.body.innerHTML.length + '|' + location.pathname);
        const where = `${size} ${tab} > ${label}`;
        if (before === after) add('B', where, 'botão não muda nada (possível botão morto)');
        for (const m of await audit(p)) add('M', where, m);
        for (const e of errs.slice(ei)) add('ALTA', where, 'erro no console: ' + e);
        if (shots && before !== after) await p.screenshot({ path: `${shots}/${tab}-${w}-${i}.png` });
        await ctx.close();
      }
    }
  }
  await b.close();
})();
