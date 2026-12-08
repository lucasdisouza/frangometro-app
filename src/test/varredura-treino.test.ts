import { describe, expect, it } from 'vitest';
import { restMessages, pickRestMessageIndex, restMessageAt } from '@/lib/rest-messages';
import { restCallbackSchema } from '@/lib/rest-delivery.server';
import { repairHevyRefs } from '@/components/frangometro/data-repair';
import { matchLibraryExercise, type WorkoutExercise } from '@/components/frangometro/complete-data';
import { hevyWorkouts } from '@/lib/sports-rules';
import { lateText } from '@/components/frangometro/rest-panel';

describe('frases do aviso de descanso', () => {
  it('têm várias opções, todas com título e texto', () => {
    expect(restMessages.length).toBeGreaterThanOrEqual(12);
    for (const m of restMessages) { expect(m.title.length).toBeGreaterThan(3); expect(m.body.length).toBeGreaterThan(10); }
    expect(new Set(restMessages.map(m => m.body)).size).toBe(restMessages.length);
  });
  it('nunca repete a anterior em seguida e usa todas ao longo do tempo', () => {
    const seen = new Set<number>(); let prev: number | null = null;
    for (let i = 0; i < 2000; i++) { const n = pickRestMessageIndex(prev); expect(n).not.toBe(prev); seen.add(n); prev = n; }
    expect(seen.size).toBe(restMessages.length);
  });
  it('índice inválido cai na primeira frase e o callback aceita a variante', () => {
    expect(restMessageAt(999)).toBe(restMessages[0]);
    expect(restMessageAt(3)).toBe(restMessages[3]);
    const base = { user_id: '123e4567-e89b-42d3-a456-426614174000', due_at: '2026-11-20T10:00:00.000Z' };
    expect(restCallbackSchema.safeParse({ ...base, variant: 4 }).success).toBe(true);
    expect(restCallbackSchema.safeParse(base).success).toBe(true);
    expect(restCallbackSchema.safeParse({ ...base, variant: -1 }).success).toBe(false);
  });
});

describe('aviso "descanso acabou há"', () => {
  it('conta a partir do fim daquele descanso, em segundos ou minutos', () => {
    const t = 1_000_000;
    expect(lateText(t, t + 20_000)).toBe('20 s');
    expect(lateText(t, t + 5 * 60_000)).toBe('5 min');
  });
});

describe('vínculo do Hevy com o catálogo', () => {
  it('API com notas do usuário mantém o título e o reparo liga ao catálogo', () => {
    const [w] = hevyWorkouts([{ id: 'w1', title: 'Push', start_time: '2026-11-25T10:00:00Z', end_time: '2026-11-25T11:00:00Z', exercises: [
      { title: 'Supino Reto (Barra)', exercise_template_id: 'T1', notes: 'cotovelo ok', sets: [{ weight_kg: 60, reps: 8 }] },
    ] }]);
    const ex = w!.exercises[0]!;
    expect(ex.note).toBe('cotovelo ok');
    expect(ex.title).toBe('Supino Reto (Barra)');
    const [fixed] = repairHevyRefs([{ exercises: [ex] }], matchLibraryExercise);
    expect(fixed!.exercises[0]!.id).toBe('supino-reto-barra');
  });
  it('ligação manual por título ou por id vale mesmo sem casamento automático', () => {
    const ex = { id: 'hevy-ex:ZZ', note: '', title: 'Máquina Esquisita X', sets: [], rest: 90, min: 0, max: 0 } as WorkoutExercise;
    const links: Record<string, string> = { 'id:hevy-ex:ZZ': 'puxada-frente' };
    const match = (name: string, id?: string) => (id && links['id:' + id]) || matchLibraryExercise(name);
    expect(repairHevyRefs([{ exercises: [ex] }], match)[0]!.exercises[0]!.id).toBe('puxada-frente');
    expect(repairHevyRefs([{ exercises: [ex] }], matchLibraryExercise)[0]!.exercises[0]!.id).toBe('hevy-ex:ZZ');
  });
});
