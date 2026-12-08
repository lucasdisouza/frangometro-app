import { describe, expect, it } from 'vitest';
import type { SetEntry, Workout, WorkoutExercise } from '@/components/frangometro/complete-data';
import { applyStallLoad, applyStallReps, loadJump, progressionSuggestion, stallSuggestion } from '@/components/frangometro/progression-rules';
import hevy from './fixtures/hevy-lucas-recorte.json';

const DAY = 86_400_000;
const set = (kg: number, reps: number, type: SetEntry['type'] = ''): SetEntry => ({ kg, reps, done: true, type, rpe: 8 });
const ex = (sets: SetEntry[]): WorkoutExercise => ({ id: 'a', sets, rest: 90, min: 8, max: 12, note: '' });
// Linha do tempo: o primeiro item é o treino mais antigo.
const timeline = (...sessions: SetEntry[][]): Workout[] => sessions.map((sets, i) => ({ id: `w${i}`, name: 'T', start: (i + 1) * DAY, end: (i + 1) * DAY + 3_600_000, origin: 'App', note: '', exercises: [ex(sets)] }));
const top = (kg: number, n = 3) => Array.from({ length: n }, () => set(kg, 12));
const spec = { id: 'a', min: 8, max: 12 };
const prog = (h: Workout[], eq = 'Halter') => progressionSuggestion(h, spec, eq, 2);

describe('progressão dupla: sugerir carga por padrão', () => {
  it('um treino só no topo da faixa NÃO sugere', () => {
    expect(prog(timeline([set(10, 10), set(10, 10), set(10, 10)], top(30)))).toBeNull();
    expect(prog(timeline(top(30)))).toBeNull();
  });
  it('topo da faixa em 2 treinos seguidos sugere subir e voltar ao início da faixa', () => {
    expect(prog(timeline(top(30), top(30)))).toMatchObject({ kg: 32, from: 30, reps: 8, ref: 'w1', sessions: 2 });
  });
  it('aquecimento nunca conta e uma série abaixo do topo impede', () => {
    expect(prog(timeline([set(20, 5, 'W'), ...top(30)], [set(20, 5, 'W'), ...top(30)]))).toMatchObject({ kg: 32 });
    expect(prog(timeline(top(30), [set(30, 12), set(30, 12), set(30, 11)]))).toBeNull();
  });
  it('um treino ruim isolado depois do padrão não derruba a sugestão', () => {
    const bad = [set(30, 9), set(30, 8), set(30, 8)];
    expect(prog(timeline(top(30), top(30), bad))).toMatchObject({ kg: 32, from: 30 });
    expect(prog(timeline(top(30), top(30), [set(25, 12), set(25, 12)]))).toMatchObject({ kg: 32 });
  });
  it('dois treinos ruins seguidos derrubam', () => {
    const bad = [set(30, 9), set(30, 8), set(30, 8)];
    expect(prog(timeline(top(30), top(30), bad, bad))).toBeNull();
  });
  it('treino ruim no meio do padrão quebra a sequência', () => {
    expect(prog(timeline(top(30), [set(30, 9), set(30, 9), set(30, 9)], top(30)))).toBeNull();
  });
  it('já avançou de carga: não sugere de novo', () => {
    expect(prog(timeline(top(30), top(30), [set(32, 8), set(32, 8), set(32, 8)]))).toBeNull();
  });
  it('salto de 2,5% a 5% no passo do equipamento', () => {
    expect(loadJump(100, 'Barra', 2)).toBe(2.5);
    expect(loadJump(200, 'Barra', 2)).toBe(7.5);
    expect(loadJump(40, 'Máquina', 2)).toBe(5);
    expect(loadJump(30, 'Halter', 2)).toBe(2);
    expect(loadJump(150, 'Máquina', 2)).toBe(5);
  });
  it('é configurável', () => {
    const h = timeline(top(30), top(30), top(30));
    expect(progressionSuggestion(h.slice(0, 2), spec, 'Halter', 2, { sessions: 3 })).toBeNull();
    expect(progressionSuggestion(h, spec, 'Halter', 2, { sessions: 3 })).toMatchObject({ sessions: 3 });
  });
});

describe('treinos iguais sem avançar', () => {
  const same = [set(30, 10), set(30, 10), set(30, 9)];
  it('2 treinos com a mesma carga e as mesmas reps sugerem +1 rep ou mais carga', () => {
    const s = stallSuggestion(timeline(same, same), spec, 'Halter', 2);
    expect(s).toMatchObject({ kg: 30, reps: [11, 11, 10], altKg: 32, reps0: 8, ref: 'w1' });
  });
  it('um treino só, reps diferentes ou topo da faixa não contam como travado', () => {
    expect(stallSuggestion(timeline(same), spec, 'Halter', 2)).toBeNull();
    expect(stallSuggestion(timeline(same, [set(30, 10), set(30, 10), set(30, 10)]), spec, 'Halter', 2)).toBeNull();
    expect(stallSuggestion(timeline(top(30), top(30)), spec, 'Halter', 2)).toBeNull();
  });
  it('configura X treinos', () => {
    expect(stallSuggestion(timeline(same, same), spec, 'Halter', 2, { stallSessions: 3 })).toBeNull();
    expect(stallSuggestion(timeline(same, same, same), spec, 'Halter', 2, { stallSessions: 3 })).not.toBeNull();
  });
  it('aceitar aplica só nas séries pendentes', () => {
    const s = stallSuggestion(timeline(same, same), spec, 'Halter', 2)!;
    const cur = ex([{ ...set(20, 5, 'W'), done: false }, { ...set(30, 10), done: false }, { ...set(30, 10), done: false }, { ...set(30, 9), done: true }]);
    expect(applyStallReps(cur, s).sets.map(x => [x.kg, x.reps])).toEqual([[20, 5], [30, 11], [30, 11], [30, 9]]);
    expect(applyStallLoad(cur, s).sets.map(x => [x.kg, x.reps])).toEqual([[20, 5], [32, 8], [32, 8], [30, 9]]);
  });
});

// Dados reais: export do Hevy do Lucas (recorte). Percorre os treinos um a um, como o app veria em cada dia.
type Row = { data: string; exercicios: { nome: string; series: { kg: number; reps: number }[] }[] };
function realHistory(name: string): Workout[] {
  return (hevy.sessoes as Row[]).flatMap((s, i) => {
    const e = s.exercicios.find(x => x.nome === name);
    if (!e) return [];
    const start = Date.parse(`${s.data}T10:00:00Z`) + i;
    return [{ id: `r${i}`, name: 'T', start, end: start + 3_600_000, origin: 'Hevy' as const, note: '', exercises: [ex(e.series.map(x => set(x.kg, x.reps)))] }];
  });
}
describe('dados reais do Hevy do Lucas', () => {
  const names = ['Incline Bench Press (Barbell)', 'Bench Press (Barbell)', 'Lateral Raise (Dumbbell)', 'Triceps Pushdown', 'EZ Bar Biceps Curl', 'Chest Fly (Dumbbell)'];
  it('nunca sugere subir quando só o último treino bateu o topo; sempre há 2 no topo ou 1 ruim depois', () => {
    let hits = 0; let stalls = 0; let walks = 0;
    for (const n of names) {
      const h = realHistory(n);
      for (let k = 1; k <= h.length; k++) {
        const upTo = h.slice(0, k); walks++;
        const p = progressionSuggestion(upTo, spec, 'Barra', 2);
        if (stallSuggestion(upTo, spec, 'Barra', 2)) stalls++;
        if (!p) continue;
        hits++;
        const asc = upTo.map(w => w.exercises[0]!.sets);
        const last3 = asc.slice(-3);
        const ok = last3.slice(-2).every(s => s.every(x => x.reps >= 12 && x.kg === p.from)) || last3.slice(0, 2).every(s => s.every(x => x.reps >= 12 && x.kg === p.from));
        expect(ok, `${n} no treino ${k}`).toBe(true);
        expect(p.kg).toBeGreaterThan(p.from);
      }
    }
    expect(walks).toBeGreaterThan(100);
    console.log(`dados reais: ${walks} dias percorridos, ${hits} sugestões de subir carga, ${stalls} avisos de travado`);
  });
});
