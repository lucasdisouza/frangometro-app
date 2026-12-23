import {describe,it,expect} from 'vitest';
import {datePlan,mondayOnOrBefore,scheduleDirty,sequencePlan,weekFromPlan,weeklyPlan} from '../components/frangometro/onboarding-schedule-rules';
import {plannedRoutine} from '../components/frangometro/training-plan';
const plan={start:'2026-11-01',days:[],exceptions:{'2026-11-10':'x','2026-12-25':'old'}};
describe('agenda do onboarding',()=>{
 it('acha a segunda-feira (22/11/2026 é domingo)',()=>{expect(mondayOnOrBefore('2026-11-22')).toBe('2026-11-16');expect(mondayOnOrBefore('2026-11-16')).toBe('2026-11-16');});
 it('dias da semana: quarta e sexta treinam, o resto descansa',()=>{
  const p=weeklyPlan(plan,'2026-11-22',['','','A','','B','',''])!;
  expect(plannedRoutine({...p,exceptions:{}},'2026-11-25')).toBe('A');
  expect(plannedRoutine({...p,exceptions:{}},'2026-11-27')).toBe('B');
  expect(plannedRoutine({...p,exceptions:{}},'2026-11-28')).toBe('rest');
  expect(weekFromPlan(p)).toEqual(['','','A','','B','','']);
 });
 it('semana toda de descanso é plano válido',()=>{const p=weeklyPlan(plan,'2026-11-22',[])!;expect(plannedRoutine({...p,exceptions:{}},'2026-11-22')).toBe('rest');});
 it('sequência A,B,rest recomeça hoje e repete',()=>{
  const p=sequencePlan(plan,'2026-11-22',['A','B','rest'])!;
  const r={...p,exceptions:{}};
  expect([22,23,24,25].map(d=>plannedRoutine(r,`2026-11-${d}`))).toEqual(['A','B','rest','A']);
  expect(sequencePlan(plan,'2026-11-22',['rest'])!.days).toEqual(['rest']);
 });
 it('datas trocam só as exceções de hoje em diante',()=>{
  const p=datePlan({...plan,exceptions:{'2026-11-10':'x','2026-12-25':'old'}},[{date:'2026-12-01',routineId:'A'}],'2026-11-22')!;
  expect(p.exceptions).toEqual({'2026-11-10':'x','2026-12-01':'A'});
  expect(datePlan(plan,[{date:'',routineId:'A'}],'2026-11-22')).toBeNull();
 });
 it('agenda mexida sem salvar é detectada para salvar ao avançar',()=>{
  const saved=weeklyPlan(plan,'2026-11-22',['A','','B','','','',''])!;
  expect(scheduleDirty(saved,'2026-11-22','semana',weekFromPlan(saved),[])).toBe(false);
  expect(scheduleDirty(saved,'2026-11-22','semana',['A','','B','','C','',''],[])).toBe(true);
  expect(scheduleDirty(plan,'2026-11-22','semana',['','','','','','',''],[])).toBe(true);
  expect(scheduleDirty(plan,'2026-11-22','sequencia',[],['A','rest'])).toBe(true);
 });
});
