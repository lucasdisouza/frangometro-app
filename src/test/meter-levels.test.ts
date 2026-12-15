import { describe,it,expect } from 'vitest';
import { clampScore,getMeterLevel,meterLevels } from '@/components/frangometro/meter-levels';
describe('Daily meter states',()=>{
 it('keeps the score between zero and one hundred',()=>{expect(clampScore(-8)).toBe(0);expect(clampScore(120)).toBe(100);expect(clampScore(NaN)).toBe(0);});
 it('uses PINTINHO below 40',()=>{expect(getMeterLevel(0).name).toBe('PINTINHO');expect(getMeterLevel(39).name).toBe('PINTINHO');});
 it('uses FRANGO from 40 through 79',()=>{expect(getMeterLevel(40).name).toBe('FRANGO');expect(getMeterLevel(79).name).toBe('FRANGO');});
 it('uses GALO ALFA from 80 through 100',()=>{expect(getMeterLevel(80).name).toBe('GALO ALFA');expect(getMeterLevel(100).name).toBe('GALO ALFA');});
 it('assigns the requested Rael form to every level',()=>{expect(meterLevels.map(l=>l.pose)).toEqual(['pintinho','frango','galo-alfa']);});
});import { dailyScore } from '@/components/frangometro/meter-levels';
describe('Daily score above-goal rules',()=>{
 const base={calorieGoal:2000,protein:0,proteinGoal:140,activityMinutes:0,rest:false,water:0,waterGoal:2500,meals:0};
 it('keeps full calorie points exactly at the goal',()=>{expect(dailyScore({...base,calories:2000}).parts.Calorias).toBe(35);});
 it('drops to about half at 120 percent of the goal',()=>{const p=dailyScore({...base,calories:2400}).parts.Calorias;expect(p).toBeGreaterThan(15);expect(p).toBeLessThan(20);});
 it('zeroes calorie points at 150 percent or more',()=>{expect(dailyScore({...base,calories:3000}).parts.Calorias).toBe(0);expect(dailyScore({...base,calories:4000}).parts.Calorias).toBe(0);});
 it('never penalizes protein or water above the goal',()=>{const r=dailyScore({...base,calories:0,protein:400,water:9000});expect(r.parts['Proteína']).toBe(25);expect(r.parts['Água']).toBe(10);});
});
import { effectiveCalorieGoal, TRAINING_CREDIT_FRACTION } from '@/components/frangometro/meter-levels';
describe('crédito de treino no anel',()=>{
 const base={calorieGoal:2000,protein:0,proteinGoal:140,activityMinutes:60,rest:false,water:0,waterGoal:2500,meals:3};
 it('meta do dia = meta + 50% do gasto líquido do treino',()=>{
  expect(TRAINING_CREDIT_FRACTION).toBe(0.5);
  expect(effectiveCalorieGoal(2000,400)).toBe(2200);
  expect(effectiveCalorieGoal(2000,0)).toBe(2000);
  expect(dailyScore({...base,calories:2200,burnedKcal:400}).parts.Calorias).toBe(35);
  expect(dailyScore({...base,calories:2200}).parts.Calorias).toBeLessThan(35);
 });
 it('comer até o equilíbrio (saldo zero) não tira ponto; acima dele decai',()=>{
  // gasto do dia 2600 (basal 2200 + treino 400): até 2600 ponto cheio
  expect(dailyScore({...base,calories:2600,burnedKcal:400,spentKcal:2600}).parts.Calorias).toBe(35);
  const above=dailyScore({...base,calories:2900,burnedKcal:400,spentKcal:2600}).parts.Calorias;
  expect(above).toBeLessThan(35);expect(above).toBeGreaterThan(0);
  expect(dailyScore({...base,calories:3700,burnedKcal:400,spentKcal:2600}).parts.Calorias).toBe(0);
 });
});
