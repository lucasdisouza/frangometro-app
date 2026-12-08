import { describe,it,expect } from 'vitest';
import { plannedRoutine,workoutDay,monthDates,calendarSummary,type TrainingPlan } from '@/components/frangometro/training-plan';
import type { Routine,Workout } from '@/components/frangometro/complete-data';
const routines:Routine[]=[{id:'a',name:'Meu treino',exercises:[]},{id:'b',name:'Corrida',exercises:[]}];
const plan:TrainingPlan={start:'2026-11-01',days:['a','rest','b'],exceptions:{}};
const workout:Workout={id:'one',name:'Corrida real',start:new Date('2026-11-01T10:00:00').getTime(),end:new Date('2026-11-01T10:30:00').getTime(),origin:'App',exercises:[],note:''};
describe('Individual rotation and monthly calendar',()=>{
 it('supports a three-day rotation without imposing weekdays',()=>{expect(plannedRoutine(plan,'2026-11-01')).toBe('a');expect(plannedRoutine(plan,'2026-11-02')).toBe('rest');expect(plannedRoutine(plan,'2026-11-03')).toBe('b');expect(plannedRoutine(plan,'2026-11-04')).toBe('a');});
 it('leaves days before start and an empty rotation unplanned',()=>{expect(plannedRoutine(plan,'2026-10-31')).toBe('');expect(plannedRoutine({...plan,days:[]},'2026-11-01')).toBe('');});
 it('applies individual exceptions without rewriting actual history',()=>{const p={...plan,exceptions:{'2026-11-01':'rest'}};const day=workoutDay(p,[workout],routines,'2026-11-01','2026-11-14');expect(day.status).toBe('trained');expect(day.done[0]?.name).toBe('Corrida real');expect(plannedRoutine(p,'2026-11-01')).toBe('rest');});
 it('marks trained, planned rest, missed, future and no plan distinctly',()=>{expect(workoutDay(plan,[workout],routines,'2026-11-01','2026-11-14').status).toBe('trained');expect(workoutDay(plan,[],routines,'2026-11-02','2026-11-14').status).toBe('rest');expect(workoutDay(plan,[],routines,'2026-11-03','2026-11-14').status).toBe('missed');expect(workoutDay(plan,[],routines,'2026-11-15','2026-11-14').status).toBe('planned');expect(workoutDay({...plan,days:[]},[],routines,'2026-11-15','2026-11-14').status).toBe('none');});
 it('counts two sessions on one day as one trained day and two workouts',()=>{const result=calendarSummary(plan,[workout,{...workout,id:'two'}],routines,['2026-11-01'],'2026-11-14');expect(result.trained).toBe(1);expect(result.workouts).toBe(2);});
 it('creates all thirty dates of November',()=>{expect(monthDates('2026-11')).toHaveLength(30);expect(monthDates('2026-11').at(-1)).toBe('2026-11-30');});
});describe('activity days',()=>{
 it('counts an activity on a day with no plan as trained, but never hides a planned workout',()=>{
  const free:TrainingPlan={start:'2026-11-01',days:[],exceptions:{}};const act=new Set(['2026-11-14','2026-11-27']);
  expect(workoutDay(free,[],routines,'2026-11-14','2026-11-27',act).status).toBe('trained');
  expect(workoutDay(plan,[],routines,'2026-11-01','2026-11-01',new Set(['2026-11-01'])).status).toBe('planned');
  expect(calendarSummary(free,[],routines,['2026-11-14','2026-11-20'],'2026-11-27',act).trained).toBe(1);
 });
});
