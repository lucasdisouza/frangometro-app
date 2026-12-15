import { describe, it, expect } from 'vitest';
import { activitiesOn, activityDays, exerciseLine, shownKcal } from '@/components/frangometro/day-activity';
const at = (d: string, h = 9) => new Date(`${d}T${String(h).padStart(2, '0')}:00:00`).toISOString();
const strava = { id: 'a1', at: at('2026-11-22'), kind: 'activity' as const, name: 'Patinação', value: 62, unit: 'min', source: 'registro manual' as const, details: JSON.stringify({ kcal: 488, distance: 11.4, provider: 'Strava' }) };
const manual = { id: 'a2', at: at('2026-11-22', 18), kind: 'activity' as const, name: 'Caminhada', value: 30, unit: 'min', source: 'registro manual' as const };
describe('Exercícios do dia', () => {
  it('mostra a patinação do Strava com nome, minutos e calorias', () => {
    const [e] = activitiesOn([strava], [], '2026-11-22');
    expect(e).toMatchObject({ name: 'Patinação', minutes: 62, kcal: 488, km: 11.4, source: 'Strava' });
    expect(exerciseLine(e!)).toBe('62 min · 488 kcal · 11,4 km');
  });
  it('estima calorias (marcadas com ~) quando não vêm do Strava', () => {
    const e = activitiesOn([manual], [], '2026-11-22')[0]!;
    expect(shownKcal(e)).toEqual({ value: 150, estimated: true });
    expect(exerciseLine(e)).toBe('30 min · ~150 kcal');
  });
  it('junta treinos de academia, ordena por hora e ignora outros dias e o Painel', () => {
    const w = (id: string, origin: 'Hevy' | 'Painel', start: number) => ({ id, name: 'Push A', start, end: start + 3600000, exercises: [], origin, note: '' });
    const list = activitiesOn([manual, strava], [w('w1', 'Hevy', new Date(at('2026-11-22', 7)).getTime()), w('w2', 'Painel', new Date(at('2026-11-22', 8)).getTime()), w('w3', 'Hevy', new Date(at('2026-11-21', 7)).getTime())], '2026-11-22');
    expect(list.map(x => x.id)).toEqual(['w1', 'a1', 'a2']);
  });
  it('indexa dias com atividade para o calendário', () => {
    expect(Object.keys(activityDays([strava, manual, { ...manual, id: 'a3', at: at('2026-11-20') }])).sort()).toEqual(['2026-11-20', '2026-11-22']);
  });
});

describe('Calorias da patinação sem kcal do Strava (30/11, id 21175250822)', () => {
  const rows = [{ id: 21175250822, name: 'Patinação inline matinal', sport_type: 'InlineSkate', start_date: '2026-11-30T09:53:35Z', moving_time: 1505, elapsed_time: 2334, distance: 2650 }];
  it('usa (MET−1) × peso × tempo (líquido estimado) em vez de 5 kcal/min', async () => {
    const { stravaActivities } = await import('@/lib/sports-rules');
    const a = stravaActivities(rows)[0]!;
    const rec = { id: 'x', at: a.at, kind: 'activity' as const, name: a.name, value: a.minutes, unit: 'min', source: 'registro manual' as const, details: JSON.stringify({ kcal: a.kcal, distance: a.distanceKm, provider: 'Strava', sport: a.sport }) };
    const [e] = activitiesOn([rec], [], '2026-11-30');
    expect(shownKcal(e!)!.value).toBe(195); // sem peso: legado (39 min × 5)
    expect(shownKcal(e!, 112.6)).toEqual({ value: 439, estimated: true }); // líquida: (7−1) × 112,6 × 39/60
    expect(exerciseLine(e!, 112.6)).toContain('~439 kcal');
  });
  it('kcal do Strava é bruta: mostra líquida (sem o repouso, que já está no basal)', () => {
    const [e] = activitiesOn([strava], [], '2026-11-22');
    expect(shownKcal(e!)).toEqual({ value: 488, estimated: false }); // sem peso, mantém
    expect(shownKcal(e!, 112.6)).toEqual({ value: 372, estimated: false }); // 488 − 112,6×62/60
  });
  it('musculação na lista usa a mesma conta líquida do balanço, não 5 kcal/min fixo', () => {
    const start = new Date(at('2026-11-22', 7)).getTime();
    const w = { id: 'w9', name: 'LEGS', start, end: start + 70 * 60000, origin: 'App' as const, note: '', exercises: [{ id: 'a', sets: Array.from({ length: 12 }, () => ({ kg: 60, reps: 12, done: true, type: '' })) }] };
    const [e] = activitiesOn([], [w as never], '2026-11-22');
    // MET 4,03 → (4,03−1) × 105 × 70/60 ≈ 372
    expect(shownKcal(e!, 105)).toEqual({ value: 371, estimated: true });
  });
  it('atividade de força que repete treino some da lista; esporte legítimo fica', () => {
    const start = new Date(at('2026-11-22', 7)).getTime();
    const w = { id: 'w9', name: 'Push', start, end: start + 3600000, origin: 'App' as const, note: '', exercises: [] };
    const shadow = { id: 'a9', at: at('2026-11-22', 7), kind: 'activity' as const, name: 'Push', value: 55, unit: 'min', source: 'registro manual' as const, details: JSON.stringify({ kcal: 300, provider: 'Strava', sport: 'WeightTraining' }) };
    const skate = { ...shadow, id: 'a10', name: 'Patinação', details: JSON.stringify({ kcal: 200, provider: 'Strava', sport: 'InlineSkate' }) };
    expect(activitiesOn([shadow, skate], [w as never], '2026-11-22').map(x => x.id)).toEqual(['a10', 'w9']);
  });
});
