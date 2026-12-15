/* eslint-disable @typescript-eslint/no-explicit-any */
// Importação do Frangômetro antigo para o app novo. Regras: ./migracao-regras (porte literal).
// Puro: recebe e devolve o "store" (chaves do aparelho sem prefixo). Nunca envia nada a rede/IA e não loga conteúdo.
import * as R from './migracao-regras';
const { planejar, aplicar, desfazer, novoRepo, validar, iso, totais, TABELAS } = R as any;
export { planejar, aplicar, desfazer, novoRepo, validar, iso, totais, TABELAS };

export const OUTRO_APP = 'Esse arquivo não é do Frangômetro antigo';
export const STORE_KEYS = ['records', 'meals', 'history', 'routines', 'custom-exercises', 'plates', 'photos', 'taf-tests', 'metrics', 'slots', 'profile', 'base-data', 'legacy-imports', 'legacy-extras', 'sound', 'weight'] as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Store = any;
export type Categoria = 'pesos' | 'refeicoes' | 'agua' | 'humor' | 'sono' | 'atividades' | 'treinos' | 'rotinas' | 'exercicios' | 'alimentos' | 'receitas' | 'refeicoesSalvas' | 'taf' | 'fotos' | 'medidas' | 'camposMedida' | 'extras';
export const CATEGORIAS: Categoria[] = ['pesos', 'refeicoes', 'agua', 'humor', 'sono', 'atividades', 'treinos', 'rotinas', 'exercicios', 'alimentos', 'receitas', 'refeicoesSalvas', 'taf', 'fotos', 'medidas', 'camposMedida', 'extras'];
export const NOMES: Record<Categoria, string> = { pesos: 'Pesos', refeicoes: 'Itens de refeição', agua: 'Água (dias)', humor: 'Humor', sono: 'Sono', atividades: 'Atividades', treinos: 'Treinos', rotinas: 'Rotinas', exercicios: 'Exercícios próprios', alimentos: 'Alimentos próprios', receitas: 'Receitas', refeicoesSalvas: 'Refeições salvas', taf: 'Testes TAF', fotos: 'Fotos', medidas: 'Medidas', camposMedida: 'Campos de medida', extras: 'Extras sem tela no app novo' };
export type Linha = { lidos: number; importados: number; jaExistiam: number; ignorados: number };
export type Ignorado = { perfil: string; tipo: string; id: string; motivo: string };
export type ImportLog = { id: string; at: string; perfil: string; nome: string; linhas: Record<string, Linha>; ignorados: Ignorado[]; desfeita?: boolean; aviso: string[]; pesoDefinido?: number };

/** Lê .json ou texto colado. Nunca lança: erro amigável. */
export function lerArquivo(texto: string): { erro?: string; plano?: any; bruto?: any } {
  let o: any; try { o = JSON.parse(texto.replace(/^\uFEFF/, '').trim()); } catch { return { erro: 'Arquivo incompleto ou JSON inválido. Exporte ou copie tudo novamente.' }; }
  if (!o || o.app !== 'rael-fit') return { erro: OUTRO_APP };
  const erros = validar(o);
  if (erros.length) return { erro: erros.join(' ') };
  if (Array.isArray(o.docs) || o.docs === null) return { erro: 'Os dados do backup precisam estar em docs, por nome e data.' };
  try { const plano = planejar(o); return { plano, bruto: o }; } catch { return { erro: 'Um registro do backup tem formato inválido. Nada foi importado; confira o arquivo original.' }; }
}
export function planejarComo(o: any, souLucas: boolean): any { return planejar(o, { incluirLegadoDono: souLucas }); }

const SLOT: Record<string, string> = { cafe: 'breakfast', almoco: 'lunch', lanche: 'afternoon', jantar: 'dinner', ceia: 'legacy-ceia' };
const at = (data: string, hora?: string | null) => `${data}T${hora && /^\d{2}:\d{2}$/.test(hora) ? hora : '12:00'}:00-03:00`;
const moods = ['Péssimo', 'Meio bleh', 'De boa', 'Bem demais', 'No auge'];
const ms = (isoStr: string | null, data: string) => new Date(isoStr ?? at(data)).getTime();

/** Todos os legacyId já presentes no store (inclusive itens editados depois). */
export function legacyIds(store: Store): Set<string> {
  const s = new Set<string>();
  for (const k of STORE_KEYS) { const v = store[k]; if (Array.isArray(v)) v.forEach((x: any) => x?.legacyId && s.add(x.legacyId)); }
  Object.keys(store['legacy-extras'] ?? {}).forEach(k => s.add(k));
  return s;
}

/** Converte um perfil do plano em itens do app novo. Retorna o novo store e o relatório. */
export function aplicarNoApp(store0: Store, perfil: any, ignoradosPerfil: Ignorado[], importId: string, now = new Date().toISOString(), uuid: () => string = () => crypto.randomUUID()): { store: Store; log: ImportLog } {
  const store: Store = { ...store0 };
  for (const k of ['records', 'meals', 'history', 'routines', 'custom-exercises', 'plates', 'photos', 'taf-tests', 'metrics', 'legacy-imports']) store[k] = [...(store0[k] ?? [])];
  store.slots = [...(store0.slots ?? [{ id: 'breakfast', name: 'Café da manhã', time: '07:30' }, { id: 'lunch', name: 'Almoço', time: '12:30' }, { id: 'afternoon', name: 'Lanche da tarde', time: '16:00' }, { id: 'dinner', name: 'Jantar', time: '19:30' }])];
  store['legacy-extras'] = { ...(store0['legacy-extras'] ?? {}) };
  const existe = legacyIds(store);
  const linhas = {} as Record<Categoria, Linha>; CATEGORIAS.forEach(c => linhas[c] = { lidos: 0, importados: 0, jaExistiam: 0, ignorados: 0 });
  const base = { importId, source: 'registro manual' as const };
  const put = (cat: Categoria, legacyId: string, add: () => void) => { linhas[cat].lidos++; if (existe.has(legacyId)) { linhas[cat].jaExistiam++; return; } existe.add(legacyId); add(); linhas[cat].importados++; };
  const rec = (x: any) => store.records.push({ id: uuid(), ...base, ...x });

  perfil.pesos.forEach((p: any) => put('pesos', p.legacyId, () => rec({ legacyId: p.legacyId, at: at(p.data), kind: 'weight', name: 'Peso', value: p.kg, unit: 'kg' })));
  perfil.agua.forEach((p: any) => put('agua', p.legacyId, () => rec({ legacyId: p.legacyId, at: at(p.data), kind: 'water', name: 'Água', value: p.ml, unit: 'ml', details: 'total do dia (app antigo)' })));
  // Refeição que ficou no aparelho mas perdeu o registro (ex.: a sincronia trocou os registros): refaz só o registro ligado a ela.
  let refeitos = 0;
  perfil.refeicoes.forEach((r: any) => {
    const meal = store.meals.find((m: any) => m.legacyId === r.legacyId);
    if (!meal || existe.has(r.legacyId + ':registro')) return;
    existe.add(r.legacyId + ':registro'); refeitos++;
    rec({ legacyId: r.legacyId + ':registro', importId, at: meal.at ?? at(r.data), kind: 'meal', name: meal.name ?? r.nome, value: meal.calories ?? r.kcal, unit: 'kcal', mealId: meal.id, slotId: meal.slotId, text: meal.detail, details: JSON.stringify({ protein: meal.protein ?? r.p, carbs: meal.carbs ?? r.c, fat: meal.fat ?? r.g, fiber: meal.fiber ?? r.f }) });
  });
  perfil.refeicoes.forEach((r: any) => put('refeicoes', r.legacyId, () => {
    const slotId = SLOT[r.refeicao] ?? 'lunch';
    if (slotId === 'legacy-ceia' && !store.slots.some((s: any) => s.id === slotId)) store.slots.push({ id: slotId, name: 'Ceia', time: '22:00' });
    const slot = store.slots.find((s: any) => s.id === slotId); const id = uuid(); const when = at(r.data, slot?.time);
    const detail = `${r.quantidade} ${r.modo === 'g' ? 'g' : r.modo === 'un' ? 'un' : 'porção'}`;
    store.meals.push({ id, legacyId: r.legacyId, importId, name: r.nome, detail, calories: r.kcal, protein: r.p, carbs: r.c, fat: r.g, fiber: r.f, time: slot?.time ?? '12:00', at: when, slotId });
    rec({ legacyId: r.legacyId + ':registro', at: when, kind: 'meal', name: r.nome, value: r.kcal, unit: 'kcal', mealId: id, slotId, text: detail, details: JSON.stringify({ protein: r.p, carbs: r.c, fat: r.g, fiber: r.f }) });
  }));
  perfil.humor.forEach((h: any) => put('humor', h.legacyId, () => rec({ legacyId: h.legacyId, at: at(h.data, h.hora), kind: 'mood', name: h.nota ? moods[h.nota - 1] : 'Nota', value: h.nota ?? 0, unit: '1-5', text: h.texto })));
  perfil.atividades.forEach((a: any) => put('atividades', a.legacyId, () => rec({ legacyId: a.legacyId, at: at(a.data), kind: 'activity', name: a.nome, value: a.minutos, unit: 'min', details: JSON.stringify({ kcal: a.kcal, met: a.met }) })));
  perfil.sono.forEach((s: any) => put('sono', s.legacyId, () => rec({ legacyId: s.legacyId, at: at(s.data), kind: 'sleep', name: 'Sono', value: Math.round(Number(s.horas) * 60), unit: 'min' })));
  perfil.medidas.campos.forEach((c: any) => put('camposMedida', c.legacyId, () => store.metrics.push({ id: 'legacy-' + c.id + '-' + perfil.legacyPerfil, legacyId: c.legacyId, importId, name: c.nome, side: 'Sem lado', unit: 'cm', period: c.freq_dias === 30 ? 'Mensal' : c.freq_dias === 14 ? 'Quinzenal' : c.freq_dias === 7 ? 'Semanal' : 'Quando eu quiser', reminder: false })));
  perfil.medidas.registros.forEach((m: any) => put('medidas', m.legacyId, () => {
    Object.entries(m.valores ?? {}).forEach(([cid, v]) => { const campo = perfil.medidas.campos.find((c: any) => c.id === cid); rec({ legacyId: `${m.legacyId}:${cid}`, legacyGroup: m.legacyId, at: at(m.data), kind: 'metric', name: campo?.nome ?? cid, value: Number(v), unit: 'cm' }); });
    store['legacy-extras'][m.legacyId] = { importId, tipo: 'grupo de medida' };
  }));
  // Exercícios próprios do app antigo ganham id 'legacy-<id>'; rotinas e treinos apontam para esse mesmo id.
  const proprios = new Set(perfil.exercicios.map((e: any) => e.id)); const exId = (eid: string) => proprios.has(eid) ? 'legacy-' + eid : eid;
  perfil.treinos.forEach((t: any) => put('treinos', t.legacyId, () => store.history.push({
    id: uuid(), legacyId: t.legacyId, importId, name: t.nome || 'Treino importado', routineId: t.rotinaLegacyId ? 'legacy-' + t.rotinaLegacyId : undefined, planId: 'primary',
    start: ms(t.inicio, t.data), ...(t.fim ? { end: ms(t.fim, t.data) } : {}), inicioISO: t.inicio, countInVolume: t.contar, origin: t.origem === 'hevy' ? 'Hevy' : 'App', note: t.contar ? '' : 'Não conta no volume (marcado no app antigo)',
    exercises: t.exercicios.map((e: any) => ({ id: exId(e.eid), note: e.nome, rest: 90, min: 0, max: 0, sets: e.series.map((s: any) => ({ kg: s.kg, reps: s.reps, done: s.feita, rpe: 0, type: s.tipo === 'aquecimento' ? 'W' : s.tipo === 'drop' ? 'D' : s.tipo === 'falha' ? 'F' : '' })) })),
  })));
  perfil.rotinas.forEach((r: any) => put('rotinas', r.legacyId, () => store.routines.push({ id: 'legacy-' + r.legacyId.split(':rotina:')[1], legacyId: r.legacyId, importId, name: r.nome, taf: r.taf, exercises: (r.itens ?? []).map((i: any) => ({ id: exId(i.eid), note: '', rest: Number(i.desc) || 0, min: Number(i.min) || 0, max: Number(i.max) || 0, sets: [...Array(Number(i.aq) || 0).fill('W'), ...Array(Math.max(0, (Number(i.series) || 0))).fill('')].map(type => ({ kg: 0, reps: 0, done: false, rpe: 0, type })) })) })));
  perfil.exercicios.forEach((e: any) => put('exercicios', e.legacyId, () => store['custom-exercises'].push({ id: 'legacy-' + e.id, legacyId: e.legacyId, importId, nome: e.nome, grupo_muscular: e.grupo ?? 'Outro', equipamento: e.equip ?? '', tipo: e.tipo ?? 'carga', musculos: '', como_fazer: [], dica: '', erro_comum: '', imagens: [] })));
  perfil.alimentos.forEach((a: any) => put('alimentos', a.legacyId, () => store.plates.push({ id: uuid(), legacyId: a.legacyId, importId, name: a.nome, detail: `${a.cat ?? 'Alimento'} · app antigo`, calories: Number(a.kcal) || 0, protein: Number(a.p) || 0, carbs: Number(a.c) || 0, fat: Number(a.g) || 0, portion: 100, unit: 'g', category: 'Alimentos' })));
  perfil.receitas.forEach((r: any) => put('receitas', r.legacyId, () => store.plates.push({ id: uuid(), legacyId: r.legacyId, importId, name: r.nome, detail: `${(r.itens ?? []).length} itens · app antigo (macros a conferir)`, calories: 0, protein: 0, carbs: 0, fat: 0, portion: Number(r.porcoes) || 1, unit: 'porção', category: 'Receitas', legacyItens: r.itens })));
  perfil.refeicoesSalvas.forEach((r: any) => put('refeicoesSalvas', r.legacyId, () => store.plates.push({ id: uuid(), legacyId: r.legacyId, importId, name: r.nome, detail: `${(r.itens ?? []).length} itens · app antigo (macros a conferir)`, calories: 0, protein: 0, carbs: 0, fat: 0, portion: 1, unit: 'porção', category: 'Refeições', legacyItens: r.itens })));
  perfil.taf.forEach((t: any) => put('taf', t.legacyId, () => store['taf-tests'].push({ legacyId: t.legacyId, importId, at: at(t.data), run: t.corrida_m ?? 0, abs: t.abdominal ?? 0, bar: t.barra ?? 0 })));
  perfil.fotos.forEach((f: any) => put('fotos', f.legacyId, () => store.photos.push({ id: uuid(), legacyId: f.legacyId, importId, at: f.t ?? now, view: f.progresso_data ? 'Progresso (app antigo)' : 'Treino (app antigo)', src: f.dataUrl })));
  const extras: [string, any][] = [['favoritos', perfil.favoritos?.length ? perfil.favoritos : null], ['planoAlimentar', perfil.planoAlimentar], ['configRefeicoes', perfil.configRefeicoes], ['semanaRotacao', perfil.semanaRotacao]];
  const aviso: string[] = [];
  if (refeitos) aviso.push(`${refeitos} registros de refeição refeitos (a refeição já estava no aparelho).`);
  extras.forEach(([k, v]) => { if (v == null) return; const id = `${perfil.legacyPerfil}:extra:${k}`; put('extras', id, () => { store['legacy-extras'][id] = { importId, tipo: k, valor: v }; }); aviso.push(`${k}: o app novo não tem essa tela; guardado como extra do app antigo, não descartado.`); });
  const u = perfil.usuario ?? {}; const p = { ...(store0.profile ?? {}) };
  if ((!p.name || p.name === 'você') && u.nome) p.name = u.nome;
  store.profile = p;
  // Idade/altura/fórmula vivem em Dados base (base-data), não no profile; só preenche o que está vazio.
  const baseData: any = { ...(store0['base-data'] ?? {}) };
  if (baseData.age == null && u.idade) baseData.age = Number(u.idade);
  if (baseData.height == null && u.altura_cm) baseData.height = Number(u.altura_cm);
  if ((!baseData.formula || baseData.formula === 'Prefiro não informar') && u.sexo) baseData.formula = u.sexo === 'm' || u.sexo === 'M' ? 'Masculina' : u.sexo === 'f' || u.sexo === 'F' ? 'Feminina' : baseData.formula;
  if (Object.keys(baseData).length) store['base-data'] = baseData;
  const ultimoPeso = [...perfil.pesos].sort((a: any, b: any) => a.data.localeCompare(b.data)).at(-1)?.kg;
  let pesoDefinido: number | undefined;
  if (!Number(store0.weight) && ultimoPeso && linhas.pesos.importados) { store.weight = ultimoPeso; pesoDefinido = ultimoPeso; }
  ignoradosPerfil.forEach(i => { const c = ({ peso: 'pesos', medida: 'medidas', treino: 'treinos', sono: 'sono', refeicao: 'refeicoes' } as any)[i.tipo]; if (c) { linhas[c as Categoria].lidos++; linhas[c as Categoria].ignorados++; } });
  const log: ImportLog = { id: importId, at: now, perfil: perfil.legacyPerfil, nome: perfil.nome || perfil.usuario?.nome || perfil.legacyPerfil, linhas, ignorados: ignoradosPerfil, aviso, ...(pesoDefinido ? { pesoDefinido } : {}) };
  store['legacy-imports'].push(log);
  return { store, log };
}

export function tudoConferido(log: ImportLog) { return Object.values(log.linhas).every(l => l.lidos === l.importados + l.jaExistiam + l.ignorados); }

/** Remove só o que esta importação criou. Itens criados depois ficam. */
export function desfazerNoApp(store0: Store, importId: string): { store: Store; removidos: number } {
  const store: Store = { ...store0 }; let removidos = 0;
  for (const k of STORE_KEYS) { const v = store0[k]; if (Array.isArray(v) && k !== 'legacy-imports') { store[k] = v.filter((x: any) => { const hit = x?.importId === importId; if (hit) removidos++; return !hit; }); } }
  store['legacy-extras'] = Object.fromEntries(Object.entries(store0['legacy-extras'] ?? {}).filter(([, v]: any) => v?.importId !== importId));
  const log = (store0['legacy-imports'] ?? []).find((l: ImportLog) => l.id === importId);
  if (log?.pesoDefinido && store0.weight === log.pesoDefinido) store.weight = 0;
  store['legacy-imports'] = (store0['legacy-imports'] ?? []).map((l: ImportLog) => l.id === importId ? { ...l, desfeita: true } : l);
  return { store, removidos };
}

export function relatorioCSV(log: ImportLog) {
  const q = (s: unknown) => `"${String(s).replace(/"/g, '""')}"`;
  return ['categoria,lidos,importados,ja_existiam,ignorados', ...CATEGORIAS.map(c => [NOMES[c], log.linhas[c]?.lidos ?? 0, log.linhas[c]?.importados ?? 0, log.linhas[c]?.jaExistiam ?? 0, log.linhas[c]?.ignorados ?? 0].join(',')), '', 'tipo,id,motivo', ...log.ignorados.map(i => [q(i.tipo), q(i.id), q(i.motivo)].join(','))].join('\n');
}
