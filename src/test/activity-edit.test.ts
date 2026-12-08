import { describe, it, expect } from 'vitest';
import { deleteActivity, editActivity, isHidden, restoreActivity, hiddenStravaRecords } from '@/components/frangometro/activity-edit-rules';
import { activitiesOn } from '@/components/frangometro/day-activity';
import { burnedKcal } from '@/components/frangometro/daily-balance-rules';
const at = new Date('2026-11-28T10:00:00').toISOString();
const man = { id: 'm', at, kind: 'activity' as const, name: 'Caminhda', value: 5, unit: 'min', source: 'registro manual' as const, details: JSON.stringify({ km: 1, kcal: 20 }) };
const str = { id: 's', legacyId: 'strava:1', at, kind: 'activity' as const, name: 'Caminhada', value: 60, unit: 'min', source: 'registro manual' as const, details: JSON.stringify({ provider: 'Strava', kcal: 300 }) };
const day = (d: string | number) => new Date(d).toISOString().slice(0, 10);
describe('editar e apagar atividade', () => {
  it('edita manual e mostra km', () => {
    const r = editActivity([man, str], 'm', { name: 'Caminhada', minutes: 90, km: 21.71, kcal: 400, at, note: 'shopping, praia e orla' });
    const e = activitiesOn(r, [], '2026-11-28').find(x => x.id === 'm')!;
    expect(e).toMatchObject({ name: 'Caminhada', minutes: 90, km: 21.71, kcal: 400 });
    expect(r.find(x => x.id === 'm')!.text).toBe('shopping, praia e orla');
  });
  it('não edita Strava nem aceita dado inválido', () => {
    expect(editActivity([str], 's', { name: 'x', minutes: 5, km: null, kcal: null, at, note: '' })).toEqual([str]);
    expect(editActivity([man], 'm', { name: '', minutes: 5, km: null, kcal: null, at, note: '' })).toEqual([man]);
  });
  it('apaga manual e devolve cópia; oculta Strava sem remover', () => {
    const a = deleteActivity([man, str], 'm'); expect(a.records).toEqual([str]); expect(a.removed).toEqual(man);
    const b = deleteActivity([man, str], 's'); expect(b.records).toHaveLength(2); expect(b.hidden).toBe(true); expect(isHidden(b.records[1]!)).toBe(true);
    expect(activitiesOn(b.records, [], '2026-11-28').map(x => x.id)).toEqual(['m']);
    expect(burnedKcal(b.records, [], day, '2026-11-28')).toBe(20);
  });
  it('traz de volta a atividade do Strava ocultada, atualizando valores', () => {
    const hid = deleteActivity([man, str], 's').records;
    expect(hiddenStravaRecords(hid).map(x => x.id)).toEqual(['s']);
    const back = restoreActivity(hid, 's', { minutes: 39, kcal: 512 });
    expect(isHidden(back[1]!)).toBe(false); expect(back[1]!.value).toBe(39); expect(JSON.parse(back[1]!.details!).kcal).toBe(512);
    expect(hiddenStravaRecords(back)).toEqual([]);
    expect(restoreActivity(hid, 's')[1]!.value).toBe(60);
  });
});
