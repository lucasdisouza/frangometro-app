// Verificador do calendário, de montar a semana e do editor de rotina. Uso: node scripts/verify-calendar.cjs [url] [pasta-de-prints]
// Falha (código 1) se houver rolagem horizontal, legenda fora da tela, rótulo de dia escondido, botão pequeno, texto virando só ícone ou cor fora da paleta.
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/'; const shots = process.argv[3] || '';
let bad = 0; const fail = m => { bad++; console.log('FALHA  ' + m); };
const rgb = c => (c.match(/[\d.]+/g) || []).map(Number);
// Só amarelo pastel, preto, branco e cinza: saturação baixa ou matiz amarelo (40–70°).
const okColor = c => { const [r, g, b, a = 1] = rgb(c); if (a === 0) return true; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 40) return true; const h = mx === r ? 60 * (((g - b) / (mx - mn)) % 6) : mx === g ? 60 * ((b - r) / (mx - mn) + 2) : 60 * ((r - g) / (mx - mn) + 4); const hh = (h + 360) % 360; return hh >= 38 && hh <= 70; };
(async () => {
  const b = await chromium.launch();
  for (const [W, H] of [[390, 844], [360, 640]]) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const p = await ctx.newPage(); const tag = `${W}x${H}`; const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
    await p.addInitScript(() => { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); localStorage.setItem('frangometro:v2:onboarded', 'true'); localStorage.setItem('frangometro:dismiss-banner', '1'); });
await p.addInitScript(()=>{
 if(localStorage.getItem('verify-seeded'))return;localStorage.setItem('verify-seeded','1');
 const key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
 const ex=id=>({id,sets:[{kg:20,reps:10,done:true,type:'',rpe:8}],rest:90,min:8,max:12,note:''});
 const routines=['Push','Pull','Legs'].map((n,i)=>({id:'r'+i,name:n,exercises:[ex('supino-reto-barra')]}));
 const now=new Date();now.setHours(7,0,0,0);
 const start=new Date(now.getFullYear(),now.getMonth(),1,12);
 const days=['r0','r1','r2','rest','r0','rest'];
 const hist=[];
 for(let i=1;i<=12;i+=1){const d=new Date(now.getTime()-i*86400000);const idx=Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate(),12)-start)/86400000);const r=days[((idx%6)+6)%6];if(r==='rest'||i%4===0||idx<0)continue;hist.push({id:'h'+i,name:routines[+r[1]].name,routineId:r,start:d.getTime(),end:d.getTime()+3600000,exercises:[ex('supino-reto-barra')],origin:'App',note:''});}
 const act=new Date(now.getTime()-2*86400000);
 localStorage.setItem('frangometro:v2:routines',JSON.stringify(routines));
 localStorage.setItem('frangometro:v2:history',JSON.stringify(hist));
 localStorage.setItem('frangometro:v2:training-plan',JSON.stringify({start:key(start),days,exceptions:{}}));
 localStorage.setItem('frangometro:v2:records',JSON.stringify([{id:'a1',kind:'activity',name:'Corrida',value:35,at:act.toISOString(),details:JSON.stringify({provider:'Strava',distance:5.2})}]));
});

    p.setDefaultTimeout(6000); await p.goto(url, { waitUntil: 'networkidle' }); await p.waitForTimeout(2500);
    const dep = p.locator('.rael-pop button:has-text("Depois")'); if (await dep.count()) await dep.first().click().catch(() => {});
    const snap = async n => { if (shots) { await p.waitForTimeout(400); await p.screenshot({ path: `${shots}/${tag}-${n}.png` }); } };
    const hscroll = async w => { const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) fail(`${tag} ${w}: rolagem horizontal +${o}`); };
    const overflowIn = async (w, sel) => { const r = await p.evaluate(sel => { const vw = document.documentElement.clientWidth; const root = document.querySelector(sel) || document.body; for (const e of root.querySelectorAll('*')) { const q = e.getBoundingClientRect(); if (q.width && !e.closest('svg') && (q.right > vw + 1 || q.left < -1)) return e.tagName + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(q.left) + '→' + Math.round(q.right); } return ''; }, sel); if (r) fail(`${tag} ${w}: corta/estoura ${r}`); };
    const calendarChecks = async w => {
      await p.waitForSelector('.tcal-day');
      await p.evaluate(() => document.querySelector('.tcal-legend')?.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
      const m = await p.evaluate(() => { const l = document.querySelector('.tcal-legend').getBoundingClientRect(); const nav = document.querySelector('nav')?.getBoundingClientRect(); const first = document.querySelector('.tcal-day').getBoundingClientRect();
        const days = [...document.querySelectorAll('.tcal-day')]; const small = days.filter(d => d.dataset.status === 'none' || d.querySelector('small').textContent.trim()).length; const smallFont = Math.min(...days.map(d => parseFloat(getComputedStyle(d.querySelector('small')).fontSize)));
        const bgs = days.map(d => { const cs = getComputedStyle(d); return [cs.backgroundColor, cs.borderTopColor, cs.color]; }).flat(); const sw = [...document.querySelectorAll('.tcal-swatch')].map(e => { const cs = getComputedStyle(e); return [cs.backgroundColor, cs.borderTopColor]; }).flat();
        return { legendTop: l.top, legendBottom: l.bottom, navTop: nav ? nav.top : innerHeight, firstTop: first.top, labelled: small, total: days.length, smallFont, minH: Math.min(...days.map(d => d.getBoundingClientRect().height)), colors: [...new Set([...bgs, ...sw])], legendItems: document.querySelectorAll('.tcal-legend li').length, mondayFirst: document.querySelector('.tcal-dow').textContent }; });
      if (m.legendBottom > m.navTop) fail(`${tag} ${w}: legenda escondida atrás da barra`); if (m.legendTop < 0) fail(`${tag} ${w}: legenda acima da tela`);
      if (m.labelled < m.total) fail(`${tag} ${w}: dia com plano sem rótulo (${m.total - m.labelled} de ${m.total})`); if (m.smallFont < 11) fail(`${tag} ${w}: rótulo do dia com ${m.smallFont}px (<11)`);
      if (m.minH < 44) fail(`${tag} ${w}: casa do dia com ${m.minH}px (<44)`); if (m.legendItems !== 5) fail(`${tag} ${w}: legenda com ${m.legendItems} itens (esperado 5)`); if (m.mondayFirst !== 'SEG') fail(`${tag} ${w}: semana não começa na segunda`);
      for (const c of m.colors) if (!okColor(c)) fail(`${tag} ${w}: cor fora da paleta ${c}`);
      await hscroll(w); await overflowIn(w, '.tcal');
    };
    const dayChecks = async w => {
      await p.locator('.tcal-day').nth(10).click(); await p.waitForTimeout(500); await snap(w + '-dia');
      const t = await p.evaluate(() => document.body.innerText); for (const s of ['O que rolou', 'Treino deste dia', 'Folga']) if (!t.includes(s)) fail(`${tag} ${w}: folha do dia sem "${s}"`);
      const h = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.tcal-choices button')].map(e => e.getBoundingClientRect().height))); if (h < 43) fail(`${tag} ${w}: botão do dia com ${h}px`);
      // persistência: escolher Folga no dia, recarregar, conferir
      await p.locator('.tcal-choices button', { hasText: /^Folga$/ }).click(); await p.waitForTimeout(400); await overflowIn(w + ' folha', '[role=dialog], .topic-screen'); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2200); const d2 = p.locator('.rael-pop button:has-text("Depois")'); if (await d2.count()) await d2.first().click().catch(() => {});
      return true;
    };
    // 1) Treino > Plano
    await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(600); await p.locator('.e-tabs button', { hasText: /^Plano$/ }).first().click(); await p.waitForTimeout(500);
    await calendarChecks('Treino>Plano'); await snap('1-treino-plano'); await dayChecks('Treino>Plano');
    await p.getByRole('link', { name: /Treino/ }).first().click(); await p.locator('.e-tabs button', { hasText: /^Plano$/ }).first().click(); await p.waitForSelector('.tcal-day');
    const persisted = await p.evaluate(() => { const plan = JSON.parse(localStorage['frangometro:v2:training-plan']); return Object.values(plan.exceptions).includes('rest'); }); if (!persisted) fail(`${tag}: dia marcado como Folga não persistiu após recarregar`);
    // 2) Montar minha semana
    await p.getByRole('button', { name: /Montar minha semana/ }).first().click(); await p.waitForTimeout(500); await snap('2-semana-seq');
    const texts = await p.evaluate(() => document.querySelector('.sched').innerText); for (const s of ['Dias da semana', 'Sequência', 'Salvar', 'Adicionar dia']) if (!texts.includes(s)) fail(`${tag} montar semana: falta o texto "${s}" (virou só ícone?)`);
    await overflowIn('montar semana (seq)', '.sched'); await hscroll('montar semana');
    await p.getByRole('tab', { name: 'Dias da semana' }).click(); await p.waitForTimeout(300); await snap('3-semana-dias'); await overflowIn('montar semana (dias)', '.sched');
    const sel = p.locator('.ob-week select').nth(0); await sel.selectOption({ index: 1 }); await p.getByRole('button', { name: /^Salvar/ }).last().click(); await p.waitForTimeout(500);
    const wk = await p.evaluate(() => JSON.parse(localStorage['frangometro:v2:training-plan'])); if (wk.days.length !== 7) fail(`${tag}: salvar semana não gravou 7 dias (${wk.days.length})`);
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(2000); const wk2 = await p.evaluate(() => JSON.parse(localStorage['frangometro:v2:training-plan']).days.length); if (wk2 !== 7) fail(`${tag}: semana não persistiu após recarregar`);
    // 3) Evolução > Calendário
    const d3 = p.locator('.rael-pop button:has-text("Depois")'); if (await d3.count()) await d3.first().click().catch(() => {});
    await p.getByRole('link', { name: /Evolução/ }).first().click(); await p.waitForTimeout(500); await p.locator('.e-tabs button', { hasText: /^Calendário$/ }).first().click(); await p.waitForTimeout(500);
    await calendarChecks('Evolução>Calendário'); await snap('4-evolucao');
    // 4) Editor de rotina
    await p.getByRole('link', { name: /Treino/ }).first().click(); await p.waitForTimeout(400); await p.getByRole('button', { name: /Minhas rotinas/ }).first().click(); await p.waitForTimeout(400);
    const rt = await p.evaluate(() => document.body.innerText); if (!/Nova rotina/.test(rt)) fail(`${tag} rotinas: botão "Nova rotina" sem texto`);
    await p.locator('.hv-routine-body').first().click(); await p.waitForTimeout(500); await snap('5-editor');
    const ed = await p.evaluate(() => document.body.innerText); for (const s of ['Mais opções', 'Adicionar exercício', 'Apagar rotina', 'Salvar rotina']) if (!ed.includes(s)) fail(`${tag} editor de rotina: falta texto "${s}"`); if (ed.includes('Aquecimento W')) fail(`${tag} editor: ainda mostra "Aquecimento W"`);
    await hscroll('editor de rotina'); await overflowIn('editor de rotina', '.topic-screen, [role=dialog]');
    await p.keyboard.press('Escape');
    // 5) Mapa muscular: legenda
    await p.locator('.e-tabs button', { hasText: /^Mapa$/ }).first().click().catch(async () => { await p.getByRole('button', { name: /Voltar/ }).first().click().catch(() => {}); await p.locator('.e-tabs button', { hasText: /^Mapa$/ }).first().click(); }); await p.waitForTimeout(500);
    if (!(await p.locator('.body-legend').count())) fail(`${tag} mapa muscular: sem legenda de intensidade`); const tb = await p.evaluate(() => [...document.querySelectorAll('.e-body-toolbar .e-tabs button')].map(e => Math.round(e.getBoundingClientRect().height))); if (tb.some(h => h > 52)) fail(`${tag} mapa: Frente/Costas ou Séries/Volume gigante (${tb.join(',')}px)`); await hscroll('mapa'); await snap('6-mapa');
    for (const e of new Set(errs)) fail(`${tag} erro de página: ${e}`);
    await ctx.close();
  }
  await b.close(); console.log(bad ? `\n${bad} falha(s)` : '\nTUDO PASSOU (390x844 e 360x640)'); process.exit(bad ? 1 : 0);
})();
