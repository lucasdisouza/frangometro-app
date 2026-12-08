import { describe, expect, it } from 'vitest';
import { matchImportExercise, matchLibraryExercise, parseHevy } from '@/components/frangometro/complete-data';
import { exerciseKey } from '@/components/frangometro/exercise-match';

describe('importação do Hevy com os exercícios novos', () => {
  it('casa pelo nome exato em inglês ou português dos extras', () => {
    expect(matchImportExercise('Zercher Squats')).toBe('fe-zercher-squats');
    expect(matchImportExercise('Agachamento Zercher')).toBe('fe-zercher-squats');
  });
  it('não muda o que já casava com os 175 curados nem o reparo automático', () => {
    expect(matchImportExercise('Bench Press (Barbell)')).toBe(matchLibraryExercise('Bench Press (Barbell)'));
    expect(matchLibraryExercise('Zercher Squats')).toBeNull();
    expect(matchImportExercise('Exercício inventado')).toBeNull();
  });
  it('CSV novo usa o id do extra', () => {
    const csv = 'title,start_time,end_time,exercise_title,set_type,weight_kg,reps\nLeg,2026-11-30 10:00,2026-11-30 11:00,Zercher Squats,normal,60,8\n';
    expect(parseHevy(csv)[0]!.exercises[0]!.id).toBe('fe-zercher-squats');
  });
  it('treino antigo com id hv- conta como o mesmo exercício', () => {
    const names = new Map<string, string>();
    expect(exerciseKey({ id: 'hv-zerchersquats', title: 'Zercher Squats' }, names)).toBe('fe-zercher-squats');
  });
});
