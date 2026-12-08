// Verificador de Objetivos e Metas diárias com dados semeados. Uso: node scripts/verify-goals.cjs [url] [pasta-prints]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5199/';
const shots = process.argv[3] || '';
const SIZES = [[390, 844], [360, 640]];
const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = (off, h = 10) => { const d = new Date(); d.setDate(d.getDate() + off); d.setHours(h, 0, 0, 0); return d; };
const weekIdx = (new Date().getDay() + 6) % 7; // 0 = segunda
function seed() {
  const set = (k, v) => localStorage.setItem('frangometro:v2:' + k, JSON.stringify(v));
  const weekIdx = (new Date().getDay() + 6) % 7;
  const T = (n, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d; };
  const wk = (id, off, kg) => ({ id, name: 'Treino ' + id, start: T(off).getTime(), end: T(off, 11).getTime(), origin: 'App', note: '', exercises: [{ id: 'supino-reto-barra', rest: 60, min: 6, max: 10, note: '', sets: [{ kg, reps: 8, done: true, type: '', rpe: 8 }] }] });
  const hist = [wk('h-hoje', 0, 90), wk('h-ant', -10, 80)];
  const records = [
    { id: 'w1', at: T(-14).toISOString(), kind: 'weight', name: 'Peso', value: 90, unit: 'kg', source: 'registro manual' },
    { id: 'w2', at: T(-1).toISOString(), kind: 'weight', name: 'Peso', value: 87.4, unit: 'kg', source: 'registro manual' },
    { id: 'a1', at: T(-weekIdx).toISOString(), kind: 'activity', name: 'Corrida', value: 35, unit: 'min', source: 'registro manual' },
    { id: 'wt', at: T(0).toISOString(), kind: 'water', name: 'Água', value: 3500, unit: 'ml', source: 'registro manual' },
  ];
  const meals = [{ id: 'm1', name: 'Almoço', detail: '', calories: 900, time: '12:00', protein: 170, at: T(0).toISOString() }];
  set('history', hist); set('records', records); set('meals', meals); set('weight', 87.4);
  set('profile', { name: 'Lucas', age: 30, height: 177, sex: 'Não informar', activity: 'Moderada', goal: 'Perder', calories: 2731, protein: 180.5, carbs: 240, fat: 65, fiber: 30, water: 3948, step: 2, addExercise: false, taf: false });
  set('base-data', { weight: 87.4, height: 177, age: 30, formula: 'Masculina', activity: 'Moderado', objective: 'Perder', pace: 0.5, targetWeight: 80 });
  set('goals', [{ id: 'legacy', name: 'Treinar por semana', target: 4, current: 0, unit: 'treinos', start: '2026-11-22', end: '2026-12-22' }]);
  set('onboarded', true);
}
const closeConsent = async p => { await p.waitForTimeout(2200); const r = p.locator('.rael-pop button:has-text("Depois")'); if (await r.count()) { await r.first().click({ timeout: 3000 }).catch(() => undefined); await p.waitForTimeout(500); } };
const overflow = p => p.evaluate(() => {
  const vw = document.documentElement.clientWidth; const out = [];
  const root = document.querySelector('.topic-screen') || document.querySelector('[role=dialog]') || document.querySelector('.objectives-screen');
  if (!root) return ['sem tela'];
  for (const el of root.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('svg')) continue; if (r.right > vw + 0.5 || r.left < -0.5) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}/${vw}`); }
  const nav = [...document.querySelectorAll('nav')].map(n => n.getBoundingClientRect().top).filter(t => t > 100)[0] ?? innerHeight;
  const sheet = document.querySelector('.topic-screen'); if (sheet) { const body = sheet.querySelector('.topic-screen-body') || sheet; const bottom = body.getBoundingClientRect().bottom; if (bottom > nav + 1 && getComputedStyle(document.querySelector('nav') || document.body).display !== 'none' && nav < innerHeight - 5) out.push(`corpo ${Math.round(bottom)} passa da barra ${Math.round(nav)}`); }
  return out;
});
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'OK ' : 'FALHA'} ${m}`); if (!c) bad++; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.setDefaultNavigationTimeout(60000);
    await p.addInitScript(() => { try { localStorage.setItem('frangometro:device-consent', 'termos-2026-11-14-e'); } catch {} });
    await p.goto(url, { waitUntil: 'networkidle' }); await p.evaluate(seed); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(600); await closeConsent(p);
    let dt; const tag = `${w}x${h}`;
    await p.getByRole('link', { name: /Evolução/ }).click(); await p.waitForTimeout(700); await closeConsent(p);
    await p.getByRole('tab', { name: 'Objetivos' }).click(); await p.waitForTimeout(600);
    const txt = await p.locator('.objectives-list').innerText();
    ok(/Treinar por semana/.test(txt) && /2 de 4/.test(txt), `${tag} legado "Treinar por semana" conta o treino de HOJE + a corrida de segunda (2 de 4): ${txt.replace(/\s+/g, ' ').slice(0, 90)}`);
    if (shots) await p.screenshot({ path: `${shots}/${tag}-1-objetivos-semeado.png` });
    // criar: peso
    await p.getByRole('button', { name: 'Adicionar objetivo' }).click(); await p.waitForTimeout(400);
    await p.locator('.goal-kinds button', { hasText: 'Peso corporal' }).click(); await p.waitForTimeout(300);
    ok(/87,4 kg/.test(await p.locator('.goal-form').innerText()), `${tag} peso de hoje vem do registro (87,4 kg)`);
    await p.getByLabel('Meta', { exact: true }).fill('82'); await p.getByRole('button', { name: '3 meses' }).click();
    if (shots) await p.screenshot({ path: `${shots}/${tag}-2-novo-peso.png` });
    ok((await overflow(p)).length === 0, `${tag} novo peso sem corte ${(await overflow(p)).join('; ')}`);
    await p.getByRole('button', { name: /Salvar objetivo/ }).click(); await p.waitForTimeout(500);
    // criar: carga
    await p.getByRole('button', { name: 'Adicionar objetivo' }).click(); await p.locator('.goal-kinds button', { hasText: 'Carga em um exercício' }).click();
    const sel = p.locator('.goal-form select'); const opts = await sel.locator('option').allInnerTexts(); ok(opts.length > 1, `${tag} exercícios do histórico na lista: ${opts.slice(1, 3)}`);
    await sel.selectOption({ index: 1 }); await p.getByLabel('Meta', { exact: true }).fill('100'); await p.getByRole('button', { name: '6 meses' }).click(); await p.getByRole('button', { name: /Salvar objetivo/ }).click(); await p.waitForTimeout(400);
    // criar: proteína (semanal) e minutos
    for (const [name, meta] of [['Bater a proteína', '5'], ['Minutos de atividade', '150']]) { await p.getByRole('button', { name: 'Adicionar objetivo' }).click(); await p.locator('.goal-kinds button', { hasText: name }).click(); await p.getByLabel('Meta', { exact: true }).fill(meta); await p.getByRole('button', { name: /Salvar objetivo/ }).click(); await p.waitForTimeout(300); }
    // meta inválida
    await p.getByRole('button', { name: 'Adicionar objetivo' }).click(); await p.locator('.goal-kinds button', { hasText: 'Treinar por semana' }).click(); await p.getByLabel('Meta', { exact: true }).fill('9'); await p.getByRole('button', { name: /Salvar objetivo/ }).click();
    ok(/1 a 7/.test(await p.locator('.goal-form [role=alert]').innerText()), `${tag} meta 9 dias/semana é recusada`);
    await p.getByRole('button', { name: /Fechar|Close/ }).first().click().catch(() => p.keyboard.press('Escape')); await p.waitForTimeout(400);
    const list = await p.locator('.objectives-list').innerText();
    ok(/Peso corporal/.test(list) && /87,4 kg/.test(list) && /Supino/i.test(list) && !/supino-reto-barra/.test(list) && /Bater a proteína/.test(list) && /Minutos de atividade/.test(list), `${tag} cartões criados com valor real: ${list.replace(/\s+/g, ' ').slice(0, 200)}`);
    ok(/Faltam 5,4 kg/.test(list), `${tag} peso: faltam 5,4 kg (87,4 -> 82)`);
    ok(/90 kg/.test(list), `${tag} carga atual vem do histórico (90 kg)`);
    if (shots) await p.screenshot({ path: `${shots}/${tag}-3-objetivos-cartoes.png` });
    ok((await overflow(p)).length === 0, `${tag} lista sem corte ${(await overflow(p)).join('; ')}`);
    // persistência após recarregar
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(600); await closeConsent(p);
    await p.getByRole('link', { name: /Evolução/ }).click(); await p.waitForTimeout(500); await p.getByRole('tab', { name: 'Objetivos' }).click(); await p.waitForTimeout(500);
    const after = await p.locator('.objectives-list').innerText();
    ok(/Peso corporal/.test(after) && /Bater a proteína/.test(after) && /87,4 kg/.test(after), `${tag} PERSISTE após recarregar`);
    // excluir
    await p.locator('.goal-card', { hasText: 'Minutos de atividade' }).click(); await p.getByRole('button', { name: 'Excluir objetivo' }).click(); await p.getByRole('button', { name: /Toque de novo/ }).click(); await p.waitForTimeout(300);
    ok(!/Minutos de atividade/.test(await p.locator('.objectives-list').innerText()), `${tag} exclui com confirmação`);
    // Metas diárias
    await p.getByRole('link', { name: /Perfil/ }).click(); await p.waitForTimeout(700); await closeConsent(p);
    await p.getByRole('button', { name: /Conta e preferências/ }).first().click().catch(() => {}); await p.waitForTimeout(500);
    await p.getByRole('button', { name: /Metas diárias/ }).first().click(); await p.waitForTimeout(500);
    dt = p.locator('.daily-targets');
    ok(await dt.count() === 1 && await dt.getByLabel('Calorias', { exact: true }).inputValue() === '2731', `${tag} Metas diárias mostra 2731 kcal`);
    ok(await dt.getByLabel('Proteína', { exact: true }).inputValue() === '180.5' && await dt.getByLabel('Água', { exact: true }).inputValue() === '3948', `${tag} proteína 180.5 e água 3948`);
    ok(await dt.getByRole('radio', { name: /Perder peso/ }).getAttribute('aria-checked') === 'true' && (await p.locator('.daily-targets input[type=text], .daily-targets input:not([inputmode])').count()) === 0, `${tag} Objetivo é seleção (Perder marcado), sem campo de texto`);
    if (shots) await p.screenshot({ path: `${shots}/${tag}-4-metas-diarias.png` });
    ok((await overflow(p)).length === 0, `${tag} Metas diárias sem corte ${(await overflow(p)).join('; ')}`);
    await dt.getByLabel('Calorias', { exact: true }).fill('200'); ok(/800/.test(await p.locator('.dt-grid').innerText()), `${tag} 200 kcal é recusado (limite 800 a 6.000)`);
    await dt.getByLabel('Calorias', { exact: true }).fill('2600'); await dt.getByRole('radio', { name: /Manter peso/ }).click(); await p.getByRole('button', { name: /Salvar metas/ }).click(); await p.waitForTimeout(400);
    await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(500);
    const saved = await p.evaluate(() => ({ p: JSON.parse(localStorage.getItem('frangometro:v2:profile')), b: JSON.parse(localStorage.getItem('frangometro:v2:base-data')), m: JSON.parse(localStorage.getItem('frangometro:v2:target-manual')) }));
    ok(saved.p.calories === 2600 && saved.b.objective === 'Manter' && saved.m.includes('calories'), `${tag} metas e objetivo PERSISTEM: kcal ${saved.p.calories}, objetivo ${saved.b.objective}, manual ${saved.m}`);
    await ctx.close();
  }
  await b.close(); console.log(bad ? `\n${bad} FALHA(S)` : '\nTUDO OK'); process.exit(bad ? 1 : 0);
})();
