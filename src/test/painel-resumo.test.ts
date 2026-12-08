import { describe, expect, it } from 'vitest';
import { buildSessoes, buildRefeicoes, buildResumo, sha256Hex, newPainelToken, dateKey } from '@/lib/painel-resumo';

describe('painel-resumo', () => {
  const now = Date.parse('2026-11-26T15:00:00Z');
  it('soma refeições, água, último peso e treinos do dia (fuso Bahia)', () => {
    const r = buildResumo([
      { at: '2026-11-26T11:00:00Z', kind: 'meal', value: 500, unit: 'kcal' },
      { at: '2026-11-26T12:00:00Z', kind: 'meal', value: 300.4 },
      { at: '2026-11-26T12:30:00Z', kind: 'water', value: 500 },
      { at: '2026-11-26T09:00:00Z', kind: 'weight', value: 80.5 },
      { at: '2026-11-26T13:00:00Z', kind: 'weight', value: 80.1 },
      { at: '2026-11-27T01:00:00Z', kind: 'meal', value: 100 }, // 22h do dia 26 na Bahia
    ], [{ name: 'Push', start: now - 3600_000 * 2, end: now - 3600_000, exercises: [{ sets: [{ done: true }, { done: false }] }] }], 2, now);
    const d = r.at(-1)!;
    expect(d.date).toBe('2026-11-26');
    expect(d.kcal).toBe(900); expect(d.refeicoes).toBe(3); expect(d.aguaMl).toBe(500); expect(d.pesoKg).toBe(80.1);
    expect(d.treinos).toEqual([{ nome: 'Push', series: 1, minutos: 60 }]);
    expect(r).toHaveLength(2);
  });
  it('token e hash', async () => {
    const t = newPainelToken();
    expect(t).toMatch(/^fp_[0-9a-f]{48}$/);
    expect(await sha256Hex('a')).toBe('ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb');
    expect(dateKey('2026-11-27T01:00:00Z')).toBe('2026-11-26');
  });
  it('refeições por dia com macros', () => {
    const r = buildRefeicoes([{ id: 'a', name: 'Ovo', detail: '2 un', calories: 150, protein: 12.34, at: '2026-11-26T11:00:00Z', time: '08:00', slotId: 'cafe' }, { name: 'velho', calories: 1, at: '2026-01-01T00:00:00Z' }], 2, now);
    expect(r['2026-11-26']).toEqual([{ id: 'a', nome: 'Ovo', detalhe: '2 un', kcal: 150, p: 12.3, c: 0, f: 0, fib: 0, hora: '08:00', slot: 'cafe' }]);
    expect(Object.keys(r)).toHaveLength(2);
  });
  it('sessões com nomes e só séries feitas', () => {
    const r = buildSessoes([{ id: 'w', name: 'Push', start: now - 3600_000, end: now, exercises: [{ id: 'x', sets: [{ kg: 50, reps: 10, done: true }, { kg: 20, reps: 15, done: true, type: 'W' }, { kg: 60, reps: 5, done: false }] }, { id: 'vazio', sets: [] }] }, { name: 'velho', start: 0, exercises: [] }], { x: 'Supino' }, 3, now);
    expect(r).toEqual([{ id: 'w', data: '2026-11-26', nome: 'Push', minutos: 60, exercicios: [{ nome: 'Supino', series: [{ kg: 50, reps: 10 }, { kg: 20, reps: 15, aquecimento: true }] }] }]);
  });
});
