/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-nocheck -- port literal de migracao-frangometro.js (regras sem mudança). Ver docs/migracao.md.
// Migração Frangômetro antigo (backup "rael-fit" v3/v4) -> modelo neutro "migracao-v1".
// Módulo puro (sem DOM, sem rede). Serve de REFERÊNCIA: o Lovable deve portar esta lógica para o app novo (TS) e passar nos mesmos testes.
// Uso: const {planejar, aplicar, desfazer} = require('./migracao-frangometro.js')

const BAHIA = '-03:00'; // America/Bahia: UTC-3 fixo (sem horário de verão desde 2019)
const MEALS = ['cafe', 'almoco', 'lanche', 'jantar', 'ceia'];
const iso = ms => { if (!(ms > 0)) return null; const d = new Date(ms - 3 * 3600e3); return d.toISOString().slice(0, 19) + BAHIA; };
const r2 = x => Math.round(x * 100) / 100;
const num = x => (typeof x === 'number' && isFinite(x)) ? x : (parseFloat(x) || 0);
const dataOk = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s + 'T12:00:00Z'));
function fator(e) { return e.modo === 'g' ? num(e.qtd) / 100 : e.modo === 'un' ? num(e.qtd) * num(e.unG) / 100 : num(e.qtd); }
function totais(e) { const k = fator(e), b = e.base || {}; return { kcal: r2(num(b.kcal) * k), p: r2(num(b.p) * k), c: r2(num(b.c) * k), g: r2(num(b.g) * k), f: r2(num(b.f) * k) }; }

// Legado: o app antigo (importação única de 03/11) injeta pesos e uma medida de 19/10 do dono em todo aparelho. NÃO são do testador.
const LEG_MED = { data: '2026-10-19', v: { m0: 116, m1: 42, m2: 44.5, m5: 120 } };
function ehLegado1103(k, d) {
  if (!k.startsWith('dia-') || !d || d._t !== 0) return false;
  const vazio = MEALS.every(m => !((d.ref || {})[m] || []).length);
  return vazio && !num(d.agua) && d.peso != null && !(d.checkins || []).length && !(d.atv || []).length && !d.nota;
}

function validar(o) {
  const erros = [];
  if (!o || o.app !== 'rael-fit') erros.push('Não é um backup do Frangômetro (app diferente de "rael-fit").');
  else if (!o.docs || typeof o.docs !== 'object') erros.push('Arquivo sem dados (docs ausente).');
  else if (![1, 2, 3, 4].includes(o.v)) erros.push('Versão do arquivo desconhecida: ' + o.v);
  return erros;
}

function normPerfil(pid, nome, docs, fotosTodas, ign, filtraLegado) {
  const out = { legacyPerfil: pid, nome, usuario: null, pesos: [], refeicoes: [], agua: [], humor: [], sono: [], medidas: { campos: [], registros: [] }, atividades: [], treinos: [], rotinas: [], exercicios: [], alimentos: [], receitas: [], refeicoesSalvas: [], favoritos: [], planoAlimentar: null, configRefeicoes: null, taf: [], fotos: [] };
  const L = (tipo, id, motivo) => ign.push({ perfil: pid, tipo, id, motivo });
  const P = docs.perfil || {};
  out.usuario = { nome: P.nome || nome || '', sexo: P.sexo || null, idade: P.idade || null, altura_cm: P.altura || null, peso_inicial_kg: P.peso || null, atividade: P.atividade || null, objetivo: P.objetivo || null, ajuste_kcal: P.ajuste != null ? P.ajuste : null, meta_peso_kg: P.metaPeso || null, meta_data: P.metaData || null, metas_manuais: P.metasAuto === false ? (P.metas || {}) : null, incremento_kg: P.incremento || null, onboarding_feito: !!P.onb, jejum: P.jejum || null, jejum_hist: P.jejumHist || [] };
  Object.keys(docs).sort().forEach(k => {
    const d = docs[k]; if (!d || typeof d !== 'object') return;
    if (k.startsWith('dia-')) {
      const data = k.slice(4); if (!dataOk(data)) { L('dia', k, 'data inválida'); return; }
      if (d._del) { L('dia', k, 'dia apagado no app antigo'); return; }
      if (filtraLegado && ehLegado1103(k, d)) { L('peso', k, 'legado do dono (importação de 03/11), não é seu'); return; }
      if (d.peso != null && num(d.peso) > 0) out.pesos.push({ legacyId: `${pid}:${k}:peso`, data, kg: r2(num(d.peso)) });
      if (num(d.agua) > 0) out.agua.push({ legacyId: `${pid}:${k}:agua`, data, ml: Math.round(num(d.agua)) });
      Object.keys(d.ref || {}).forEach(m => (d.ref[m] || []).forEach((e, i) => {
        if (!e || !e.nome) { L('refeicao', `${k}/${m}/${i}`, 'item sem nome'); return; }
        out.refeicoes.push({ legacyId: `${pid}:${k}:${m}:${e.id || i}`, data, refeicao: m, nome: e.nome, quantidade: num(e.qtd), modo: e.modo || 'porcao', ...totais(e), base: e.base || null, origem: e.src || null });
      }));
      const ck = Array.isArray(d.checkins) && d.checkins.length ? d.checkins : (num(d.humor) > 0 || d.nota ? [{ hora: null, humor: num(d.humor), nota: d.nota || '' }] : []);
      ck.forEach((c, i) => { if (num(c.humor) > 0 || c.nota) out.humor.push({ legacyId: `${pid}:${k}:humor:${c.hora || 'dia'}:${i}`, data, hora: c.hora || null, nota: num(c.humor) || null, texto: c.nota || '' }); });
      (d.atv || []).forEach((a, i) => out.atividades.push({ legacyId: `${pid}:${k}:atv:${i}`, data, nome: a.nome, minutos: num(a.min), met: num(a.met), kcal: num(a.kcal) }));
    } else if (k.startsWith('treino-')) {
      if (d._del) { L('treino', k, 'treino apagado no app antigo'); return; }
      if (!dataOk(d.data)) { L('treino', k, 'data inválida'); return; }
      out.treinos.push({ legacyId: `${pid}:${k}`, nome: d.nome, rotinaLegacyId: d.rotinaId || null, data: d.data, inicio: iso(d.inicio), fim: iso(d.fim), duracao_s: d.inicio && d.fim ? Math.round((d.fim - d.inicio) / 1000) : null, origem: d.origem || (d.hevy ? 'hevy' : 'app'), contar: !d.ignorar, prs: d.prs || [],
        exercicios: (d.ex || []).map((x, xi) => ({ ordem: xi + 1, eid: x.eid, nome: x.nome, tipo: x.tipo, series: (x.series || []).map((s, si) => ({ ordem: si + 1, kg: num(s.kg), reps: num(s.reps), tipo: s.tipo === 'aq' ? 'aquecimento' : s.tipo === 'drop' ? 'drop' : s.tipo === 'falha' ? 'falha' : 'normal', feita: s.ok !== false })) })) });
    } else if (k === 'ativo') { L('treino', k, 'treino em andamento não migra (termine ou descarte antes)'); }
    else if (k !== 'perfil') { L('outro', k, 'tipo de dado sem destino no app novo (guardado no relatório)'); }
  });
  out.rotinas = (P.rotinas || []).map(r => ({ legacyId: `${pid}:rotina:${r.id}`, nome: r.nome, taf: !!r.taf, itens: r.itens || [] }));
  out.exercicios = (P.exCustom || []).map(e => ({ legacyId: `${pid}:ex:${e.id}`, ...e }));
  out.alimentos = (P.alimentos || []).map(a => ({ legacyId: `${pid}:alim:${a.key || a.id || a.nome}`, ...a }));
  out.receitas = (P.receitas || []).map(r => ({ legacyId: `${pid}:rec:${r.id}`, ...r }));
  out.refeicoesSalvas = (P.salvas || []).map(s => ({ legacyId: `${pid}:salva:${s.id}`, ...s }));
  out.favoritos = (P.favs || []).slice();
  out.planoAlimentar = P.planoAlim && Object.keys(P.planoAlim).length ? P.planoAlim : null;
  out.configRefeicoes = P.refeicoes || null;
  out.semanaRotacao = P.semana && Object.keys(P.semana).length ? P.semana : null;
  Object.keys(P.sono || {}).sort().forEach(dt => { if (dataOk(dt)) out.sono.push({ legacyId: `${pid}:sono:${dt}`, data: dt, horas: r2(num(P.sono[dt])) }); else L('sono', dt, 'data inválida'); });
  const med = P.med || {};
  out.medidas.campos = (med.campos || []).map(c => ({ legacyId: `${pid}:medcampo:${c.id}`, id: c.id, nome: c.nome, freq_dias: c.freq || null }));
  (med.hist || []).forEach(h => {
    if (h.data === LEG_MED.data && JSON.stringify(h.v) === JSON.stringify(LEG_MED.v) && filtraLegado) { L('medida', h.data, 'legado do dono (importação de 03/11), não é seu'); return; }
    out.medidas.registros.push({ legacyId: `${pid}:med:${h.data}`, data: h.data, valores: h.v });
  });
  Object.keys(P.taf || {}).sort().forEach(dt => out.taf.push({ legacyId: `${pid}:taf:${dt}`, data: dt, corrida_m: P.taf[dt].corrida != null ? P.taf[dt].corrida : null, abdominal: P.taf[dt].abd != null ? P.taf[dt].abd : null, barra: P.taf[dt].barra != null ? P.taf[dt].barra : null }));
  const tids = new Set(out.treinos.map(t => t.legacyId));
  (fotosTodas || []).forEach(f => { if (tids.has(`${pid}:treino-${f.w}`) || String(f.w).startsWith('prog:')) out.fotos.push({ legacyId: `foto:${f.id}`, treinoLegacyId: String(f.w).startsWith('prog:') ? null : `${pid}:treino-${f.w}`, progresso_data: String(f.w).startsWith('prog:') ? f.w.slice(5) : null, t: iso(f.t), dataUrl: f.d }); });
  return out;
}

// Monta o plano completo (sem gravar nada). Retorna {erros, plano, ignorados, contagens, preferencias}
function planejar(o, opts) {
  opts = opts || {};
  const erros = validar(o); if (erros.length) return { erros };
  const ign = [], perfis = [], filtra = o.origem !== 'painel' && !opts.incluirLegadoDono; // Painel e dono: os pesos antigos são reais
  const pid0 = (o.perfil && o.perfil.id) || 'main', nome0 = (o.perfil && o.perfil.nome) || '';
  const fotos = Array.isArray(o.fotos) ? o.fotos : [];
  perfis.push(normPerfil(pid0, nome0, o.docs, fotos, ign, filtra));
  (o.perfis || []).forEach(p => perfis.push(normPerfil(p.id, p.nome || '', p.docs || {}, [], ign, filtra)));
  const prefs = {}; const ls = o.ls || {};
  if (ls['frango:som'] != null) prefs.som_descanso = ls['frango:som'] !== '0';
  if (ls['frango:taf-on'] != null) prefs.taf_ativo = ls['frango:taf-on'] === '1';
  Object.keys(ls).forEach(k => { if (!['frango:som', 'frango:taf-on'].includes(k)) ign.push({ perfil: pid0, tipo: 'preferencia', id: k, motivo: 'preferência técnica do app antigo' }); });
  (o.lixeira || []).forEach(x => ign.push({ perfil: pid0, tipo: 'lixeira', id: x.id, motivo: 'perfil apagado (cópia de segurança), não migra por padrão' }));
  const cont = { perfis: perfis.length };
  const soma = (k, f) => perfis.reduce((s, p) => s + f(p), 0);
  ['pesos', 'refeicoes', 'agua', 'humor', 'sono', 'atividades', 'treinos', 'rotinas', 'exercicios', 'alimentos', 'receitas', 'refeicoesSalvas', 'taf', 'fotos'].forEach(k => { cont[k] = soma(k, p => p[k].length); });
  cont.medidas = soma('m', p => p.medidas.registros.length);
  cont.series = soma('s', p => p.treinos.reduce((a, t) => a + t.exercicios.reduce((b, e) => b + e.series.length, 0), 0));
  cont.ignorados = ign.length;
  return { erros: [], perfis, ignorados: ign, contagens: cont, preferencias: prefs, origem: { v: o.v, exportado: o.exportado, fuso: 'America/Bahia' } };
}

// Repositório em memória que imita o banco do app novo: chave única (usuario, legacyId). Aplicar duas vezes NÃO duplica.
const TABELAS = ['pesos', 'refeicoes', 'agua', 'humor', 'sono', 'atividades', 'treinos', 'rotinas', 'exercicios', 'alimentos', 'receitas', 'refeicoesSalvas', 'taf', 'fotos'];
function novoRepo() { const r = { importacoes: [] }; TABELAS.forEach(t => r[t] = new Map()); r.medidas = new Map(); r.medcampos = new Map(); return r; }
function aplicar(repo, plano, idImport) {
  const log = { id: idImport, novos: {}, ja_existiam: {}, atualizados: {}, chaves: [] };
  const put = (tab, store, x) => {
    const m = repo[store], ex = m.get(x.legacyId);
    if (!ex) { m.set(x.legacyId, Object.assign({ importId: idImport }, x)); log.novos[tab] = (log.novos[tab] || 0) + 1; log.chaves.push([store, x.legacyId]); }
    else if (JSON.stringify(Object.assign({}, ex, { importId: undefined })) === JSON.stringify(Object.assign({}, x, { importId: undefined }))) log.ja_existiam[tab] = (log.ja_existiam[tab] || 0) + 1;
    else { log.ja_existiam[tab] = (log.ja_existiam[tab] || 0) + 1; /* regra: o que já existe no app novo NÃO é sobrescrito; editado lá vale lá */ }
  };
  plano.perfis.forEach(p => {
    TABELAS.forEach(t => p[t].forEach(x => put(t, t, x)));
    p.medidas.registros.forEach(x => put('medidas', 'medidas', x)); p.medidas.campos.forEach(x => put('medcampos', 'medcampos', x));
  });
  repo.importacoes.push(log); return log;
}
function desfazer(repo, idImport) {
  const log = repo.importacoes.find(l => l.id === idImport); if (!log) return 0; let n = 0;
  log.chaves.forEach(([store, id]) => { const x = repo[store].get(id); if (x && x.importId === idImport) { repo[store].delete(id); n++; } });
  log.desfeita = true; return n; // só remove o que ESTA importação criou; dados criados/editados no app novo ficam
}
export { planejar, aplicar, desfazer, novoRepo, validar, iso, totais, TABELAS };
