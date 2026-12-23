import type { Routine, Workout } from './complete-data';
import { uniqueWorkouts } from './workout-analysis';
import { countsAsWorkout } from './workout-finish-rules';
export type TrainingPlan = { start:string; days:string[]; exceptions:Record<string,string> };
export function dateKey(date:Date|number|string=new Date()) { const d=new Date(date);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
export function dayDistance(a:string,b:string) {const parts=(s:string)=>s.split('-').map(Number);const [ay=0,am=1,ad=1]=parts(a);const [by=0,bm=1,bd=1]=parts(b);return Math.round((Date.UTC(by,bm-1,bd)-Date.UTC(ay,am-1,ad))/86400000);}
export function plannedRoutine(plan:TrainingPlan,date:string) {if(Object.hasOwn(plan.exceptions,date))return plan.exceptions[date]??'';const distance=dayDistance(plan.start,date);if(distance<0||!plan.days.length)return '';return plan.days[distance%plan.days.length]??'';}
/** active: dias com atividade registrada (caminhada, Strava). Num dia sem plano, atividade conta como treino. */
export function workoutDay(plan:TrainingPlan,history:Workout[],routines:Routine[],date:string,today:string,active?:Set<string>) {
 const done=uniqueWorkouts(history).filter(w=>countsAsWorkout(w)&&dateKey(w.start)===date);const id=plannedRoutine(plan,date);const routine=routines.find(r=>r.id===id);
 const status=done.length?'trained':id==='rest'||(id&&!routine)?'rest':routine?(date<today?'missed':'planned'):active?.has(date)&&date<=today?'trained':'none';
 return {date,done,routine,status} as const;
}
export function monthDates(month:string) {const [year=2026,m=1]=month.split('-').map(Number);return Array.from({length:new Date(year,m,0).getDate()},(_,i)=>`${month}-${String(i+1).padStart(2,'0')}`);}
export function calendarSummary(plan:TrainingPlan,history:Workout[],routines:Routine[],dates:string[],today:string,active?:Set<string>) {const days=dates.map(d=>workoutDay(plan,history,routines,d,today,active));return {trained:days.filter(d=>d.status==='trained').length,rest:days.filter(d=>d.status==='rest').length,missed:days.filter(d=>d.status==='missed').length,planned:days.filter(d=>d.status==='planned').length,workouts:days.reduce((n,d)=>n+d.done.length,0)};}