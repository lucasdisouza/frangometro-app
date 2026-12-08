import { describe,it,expect } from 'vitest';
import { activityKinds,estimateCalories,paceLabel } from '@/components/frangometro/activity-rules';
describe('Activity rules',()=>{
 it('lists the requested activities with search-friendly names',()=>{const names=activityKinds.map(a=>a.name);for(const n of ['Caminhada','Corrida','Bike','Patins','Natação','Futebol','Beach tennis','Vôlei','Basquete','Tênis','Lutas','Dança','Pular corda','Trilha','Remo','Elíptico','Outra'])expect(names).toContain(n);});
 it('uses the supplied MET values',()=>{const met=(n:string)=>activityKinds.find(a=>a.name===n)?.met;expect(met('Caminhada')).toBe(3.5);expect(met('Corrida')).toBe(9.8);expect(met('Bike')).toBe(7.5);expect(met('Patins')).toBe(7);expect(met('Natação')).toBe(6);expect(met('Futebol')).toBe(7);expect(met('Beach tennis')).toBe(6);});
 it('estimates MET x weight x hours with neutral effort',()=>{expect(estimateCalories(3.5,70,60,3)).toBe(245);});
 it('adjusts lightly by effort',()=>{expect(estimateCalories(3.5,70,60,1)).toBe(Math.round(245*0.9));expect(estimateCalories(3.5,70,60,5)).toBe(Math.round(245*1.1));});
 it('returns zero for invalid input',()=>{expect(estimateCalories(3.5,0,60,3)).toBe(0);expect(estimateCalories(3.5,70,0,3)).toBe(0);});
 it('formats pace only with distance',()=>{expect(paceLabel(30,5)).toBe('6:00 /km');expect(paceLabel(32.5,5)).toBe('6:30 /km');expect(paceLabel(30,0)).toBeNull();});
});
