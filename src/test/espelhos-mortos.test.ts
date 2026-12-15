import { describe, expect, it } from 'vitest';
import { hasDeadProfileFields, stripDeadProfileFields } from '@/components/frangometro/complete-state';
import { SYNC_KEYS } from '@/components/frangometro/cloud-sync';
import { activityDescriptions, activityFactors, genericTargets } from '@/components/frangometro/personal-target-rules';

describe('limpeza de espelhos mortos', () => {
  it('profile antigo perde só os campos mortos, sem tocar nome/metas', () => {
    const antigo = { name: 'Lucas', age: 30, height: 175, sex: 'Masculino', activity: 'Moderada', goal: 'Vida mais saudável', addExercise: true, ...genericTargets, step: 2, taf: false };
    expect(hasDeadProfileFields(antigo)).toBe(true);
    const limpo = stripDeadProfileFields(antigo);
    expect(limpo).toEqual({ name: 'Lucas', ...genericTargets, step: 2, taf: false });
    expect(hasDeadProfileFields(limpo)).toBe(false);
    expect(stripDeadProfileFields(limpo)).toEqual(limpo); // idempotente: dado da nuvem não ressuscita campo
  });
  it('estados mortos saíram da sincronia (linha antiga na nuvem não volta)', () => {
    for (const key of ['dark', 'trained', 'week']) expect(SYNC_KEYS).not.toContain(key);
    for (const key of ['profile', 'base-data', 'meals', 'records']) expect(SYNC_KEYS).toContain(key);
  });
  it('descrição de atividade é fonte única para todos os fatores', () => {
    expect(Object.keys(activityDescriptions).sort()).toEqual(Object.keys(activityFactors).sort());
    for (const texto of Object.values(activityDescriptions)) expect(texto.length).toBeGreaterThan(10);
  });
});
