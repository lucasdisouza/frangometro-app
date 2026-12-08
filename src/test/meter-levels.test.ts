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
