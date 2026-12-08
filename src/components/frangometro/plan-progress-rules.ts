import type { Workout } from './complete-data';
export type PlanId='primary'|'secondary';
export function workoutPlan(w:Workout):PlanId{return w.planId==='secondary'?'secondary':'primary';}
export function planWorkouts(history:Workout[],id:PlanId){return history.filter(w=>w.origin!=='Painel'&&workoutPlan(w)===id);}
export function metricProgress(current:number,target:number,direction:'increase'|'decrease'='increase'){
 if(!Number.isFinite(current)||!Number.isFinite(target)||current<0||target<=0)return null;
 if(direction==='decrease')return current>0?Math.min(100,target/current*100):null;
 return Math.min(100,current/target*100);
}