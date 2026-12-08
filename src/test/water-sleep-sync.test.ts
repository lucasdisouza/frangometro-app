import { describe, expect, it } from 'vitest';
import type { JournalRecord } from '@/components/frangometro/journal-data';
import { removeWater, waterTotal, clampSleep, setSleep, sleepFor, formatSleep } from '@/components/frangometro/water-sleep-rules';
import { repairExerciseRefs, repairSleepRecords } from '@/components/frangometro/data-repair';
import { mergeDoc, markUnsynced, readUnsynced, clearUnsynced } from '@/components/frangometro/sync-merge';

const day = '2026-11-14';
const w = (id: string, value: number, at = `${day}T12:00:00-03:00`): JournalRecord => ({ id, at, kind: 'water', name: 'Água', value, unit: 'ml', source: 'registro manual' });

describe('água: tirar e pôr', () => {
  it('tirar 250 ml remove o último copo de 250', () => {
    const r = removeWater([w('a', 250), w('b', 250)], day);
    expect(r.map(x => x.id)).toEqual(['a']); expect(waterTotal(r, day)).toBe(250);
  });
  it('tirar 250 ml de um total importado de 1750 deixa 1500', () => {
    expect(waterTotal(removeWater([w('imp', 1750)], day), day)).toBe(1500);
  });
  it('nunca fica abaixo de zero e não mexe em outro dia', () => {
    const other = w('o', 500, '2026-11-13T12:00:00-03:00');
    const r = removeWater([other, w('a', 100)], day);
    expect(waterTotal(r, day)).toBe(0); expect(r).toEqual([other]);
    expect(removeWater(r, day)).toBe(r);
  });
});

describe('sono livre', () => {
  it('aceita menos de 6h e vai de 15 em 15 min, entre 0 e 16h', () => {
    expect(clampSleep(4 * 60 + 30)).toBe(270); expect(clampSleep(-15)).toBe(0); expect(clampSleep(20 * 60)).toBe(960); expect(clampSleep(5 * 60 + 7)).toBe(300);
  });
  it('salvar troca o sono do mesmo dia em vez de somar', () => {
    const a = setSleep([], day, 420, `${day}T08:00:00-03:00`, 's1');
    const b = setSleep(a, day, 330, `${day}T09:00:00-03:00`, 's2');
    expect(b.filter(r => r.kind === 'sleep')).toHaveLength(1); expect(sleepFor(b, day)).toBe(330); expect(formatSleep(330)).toBe('5h 30min');
  });
  it('sono importado em horas (7,5 h) vira 450 min', () => {
    const r = repairSleepRecords([{ id: 'x', at: `${day}T12:00:00-03:00`, kind: 'sleep', name: 'Sono', value: 7.5, unit: 'h', source: 'registro manual' }]);
    expect(r[0]).toMatchObject({ value: 450, unit: 'min' });
  });
});

describe('nomes dos exercícios importados', () => {
  it('rotina com id antigo "c-…" passa a apontar para o exercício próprio "legacy-c-…" e perde a nota com o código', () => {
    const known = new Set(['supino-reto-barra', 'legacy-c-abc']);
    const [r] = repairExerciseRefs([{ id: 'r', exercises: [{ id: 'c-abc', note: 'c-abc' }, { id: 'supino-reto-barra', note: '' }] }], known);
    expect(r!.exercises.map(e => e.id)).toEqual(['legacy-c-abc', 'supino-reto-barra']); expect(r!.exercises[0]!.note).toBe('');
  });
  it('sem nada a consertar devolve a mesma lista', () => {
    const items = [{ exercises: [{ id: 'supino-reto-barra' }] }];
    expect(repairExerciseRefs(items, new Set(['supino-reto-barra']))).toBe(items);
  });
});

describe('sincronia não apaga o que ainda não subiu', () => {
  it('junta registros do aparelho com os da conta por id', () => {
    expect(mergeDoc([{ id: 'a', v: 2 }, { id: 'imp', v: 9 }], [{ id: 'a', v: 1 }, { id: 'b', v: 3 }])).toEqual([{ id: 'a', v: 2 }, { id: 'b', v: 3 }, { id: 'imp', v: 9 }]);
  });
  it('fila de envio guarda e limpa chaves', () => {
    const m = new Map<string, string>(); const st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    markUnsynced(st, ['records', 'meals']); expect([...readUnsynced(st)]).toEqual(['records', 'meals']);
    clearUnsynced(st, ['records', 'meals']); expect(readUnsynced(st).size).toBe(0);
  });
});

import { workoutAchievements } from '@/components/frangometro/workout-sharing-rules';
describe('recordes e compartilhamento com exercício próprio', () => {
  it('mostram o nome do exercício próprio, não o código', () => {
    const workout = { id: 'w', name: 'PUSH A', start: 1, exercises: [{ id: 'legacy-c-abc', note: '', rest: 90, min: 0, max: 0, sets: [{ kg: 40, reps: 8, done: true, rpe: 0, type: '' }] }] };
    const rows = workoutAchievements(workout as never, [], [{ id: 'legacy-c-abc', nome: 'Supino do meu jeito' }]);
    expect(rows[0]?.name).toBe('Supino do meu jeito');
  });
});

import { repairCustomExercises } from '@/components/frangometro/data-repair';
describe('exercícios próprios importados', () => {
  it('ganham lista de imagens vazia para o treino não quebrar', () => {
    const fixed = repairCustomExercises([{ id: 'legacy-c-1', nome: 'Supino do meu jeito', grupo_muscular: 'Peito', equipamento: '', tipo: 'carga', musculos: '', como_fazer: [], dica: '', imagem: '' } as never]);
    expect((fixed[0] as unknown as { imagens: string[] }).imagens).toEqual([]);
    expect((fixed[0] as unknown as { erro_comum: string }).erro_comum).toBe('');
  });
  it('não mexe no que já está completo', () => {
    const ok = [{ id: 'custom-1', nome: 'A', grupo_muscular: 'Peito', equipamento: '', tipo: 'carga', musculos: '', como_fazer: [], dica: '', erro_comum: '', imagens: [] }];
    expect(repairCustomExercises(ok)).toBe(ok);
  });
});
