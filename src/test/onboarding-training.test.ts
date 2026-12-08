import {describe,it,expect} from 'vitest';
import {confirmOnboardingRoutine,onboardingExercise} from '../components/frangometro/onboarding-training-rules';
const draft={id:'new',name:'Minha rotina',exercises:[onboardingExercise('supino')]};
const plan={start:'2026-11-17',days:[],exceptions:{}};
describe('criação de rotina no início',()=>{
 it('guarda exercícios somente na confirmação',()=>{
  const saved=confirmOnboardingRoutine([],plan,draft,['new','rest']);
  expect(saved?.routines[0]?.exercises[0]?.id).toBe('supino');
  expect(saved?.plan.days).toEqual(['new','rest']);
  expect(plan.days).toEqual([]);
 });
 it('preserva plano e rotinas anteriores',()=>{
  const old={...draft,id:'old'};
  const saved=confirmOnboardingRoutine([old],{...plan,days:['old','rest']},draft,['new']);
  expect(saved?.plan.days).toEqual(['old','rest']);
  expect(saved?.routines.map(r=>r.id)).toEqual(['old','new']);
 });
 it('não cria uma rotina vazia',()=>expect(confirmOnboardingRoutine([],plan,{...draft,exercises:[]},[])).toBeNull());
});