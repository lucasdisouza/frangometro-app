// Resumo diário só-leitura para o Painel do Lucas Quest. Funções puras e testáveis.
export type ResumoRecord = { at: string; kind: string; name?: string; value: number; unit?: string };
export type ResumoWorkout = { name: string; start: number; end?: number; exercises?: { sets?: { done?: boolean }[] }[] };
export type ResumoDia = {
  date: string; kcal: number; refeicoes: number; aguaMl: number; pesoKg: number | null;
  treinos: { nome: string; series: number; minutos: number | null }[];
};

export const PAINEL_LINK_KEY = 'painel-link';
export const dateKey = (iso: string | number) => {
  const d = new Date(iso);
  const p = new Date(d.getTime() - 3 * 3600_000); // America/Bahia (UTC-3, sem horário de verão)
  return p.toISOString().slice(0, 10);
};

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function newPainelToken() {
  const a = new Uint8Array(24); crypto.getRandomValues(a);
  return 'fp_' + [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function buildResumo(records: ResumoRecord[], history: ResumoWorkout[], days: number, now = Date.now()): ResumoDia[] {
  const out = new Map<string, ResumoDia>();
  for (let i = 0; i < days; i++) {
    const date = dateKey(now - i * 86400_000);
    out.set(date, { date, kcal: 0, refeicoes: 0, aguaMl: 0, pesoKg: null, treinos: [] });
  }
  for (const r of [...records].sort((a, b) => a.at.localeCompare(b.at))) {
    const d = out.get(dateKey(r.at)); if (!d || !Number.isFinite(r.value)) continue;
    if (r.kind === 'meal') { d.kcal += r.value; d.refeicoes += 1; }
    else if (r.kind === 'water') d.aguaMl += r.value;
    else if (r.kind === 'weight') d.pesoKg = r.value;
  }
  for (const w of history) {
    const d = out.get(dateKey(w.start)); if (!d) continue;
    const series = (w.exercises ?? []).reduce((n, e) => n + (e.sets ?? []).filter(s => s.done).length, 0);
    d.treinos.push({ nome: w.name, series, minutos: w.end ? Math.round((w.end - w.start) / 60000) : null });
  }
  return [...out.values()].map(d => ({ ...d, kcal: Math.round(d.kcal) })).sort((a, b) => a.date.localeCompare(b.date));
}

export type ResumoMeal = { id?: string; name: string; detail?: string; calories: number; protein?: number; carbs?: number; fat?: number; fiber?: number; at?: string; time?: string; slotId?: string };
export type ResumoRefeicao = { id: string; nome: string; detalhe: string; kcal: number; p: number; c: number; f: number; fib: number; hora: string; slot: string };

// Refeições por dia (com macros) para preencher os campos do Painel. Dia pela data `at` (fuso Bahia).
export function buildRefeicoes(meals: ResumoMeal[], days: number, now = Date.now()): Record<string, ResumoRefeicao[]> {
  const out: Record<string, ResumoRefeicao[]> = {};
  for (let i = 0; i < days; i++) out[dateKey(now - i * 86400_000)] = [];
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
  meals.forEach((m, idx) => {
    if (!m || !m.at) return;
    const day = out[dateKey(m.at)]; if (!day) return;
    day.push({ id: m.id ?? `m${idx}`, nome: String(m.name ?? ''), detalhe: String(m.detail ?? ''), kcal: Math.round(n(m.calories)), p: Math.round(n(m.protein) * 10) / 10, c: Math.round(n(m.carbs) * 10) / 10, f: Math.round(n(m.fat) * 10) / 10, fib: Math.round(n(m.fiber) * 10) / 10, hora: String(m.time ?? ''), slot: String(m.slotId ?? '') });
  });
  return out;
}

export type ResumoSet = { kg?: number; reps?: number; done?: boolean; type?: string };
export type ResumoWorkoutFull = { id?: string; name: string; start: number; end?: number; exercises?: { id: string; sets?: ResumoSet[] }[] };
export type ResumoSessao = { id: string; data: string; nome: string; minutos: number | null; exercicios: { nome: string; series: { kg: number; reps: number; aquecimento?: boolean }[] }[] };

// Sessões de treino completas para o campo treino/hevy do Painel (nomes vêm da biblioteca ou dos exercícios próprios).
export function buildSessoes(history: ResumoWorkoutFull[], names: Record<string, string>, days: number, now = Date.now()): ResumoSessao[] {
  const min = dateKey(now - (days - 1) * 86400_000);
  return history.filter(w => w && Number.isFinite(w.start) && dateKey(w.start) >= min).map(w => ({
    id: w.id ?? String(w.start), data: dateKey(w.start), nome: w.name,
    minutos: w.end ? Math.round((w.end - w.start) / 60000) : null,
    exercicios: (w.exercises ?? []).map(e => ({
      nome: names[e.id] ?? e.id,
      series: (e.sets ?? []).filter(s => s.done).map(s => ({ kg: Number(s.kg) || 0, reps: Number(s.reps) || 0, ...(s.type === 'W' ? { aquecimento: true } : {}) })),
    })).filter(e => e.series.length),
  })).filter(s => s.exercicios.length).sort((a, b) => a.data.localeCompare(b.data));
}
