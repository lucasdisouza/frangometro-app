import type { Meal } from './state';
import { dateKey } from './training-plan';
export function mealsForDate(meals:Meal[],date:string,today:string) {return meals.filter(m=>m.at?dateKey(m.at)===date:date===today);}
export function copyMealToDate(meal:Meal,date:string,id:string):Meal {return {...meal,id,at:new Date(`${date}T12:00:00`).toISOString()};}
export function moveMealToSlot(meal:Meal,slot:{id:string;name:string}):Meal {return {...meal,name:slot.name,slotId:slot.id};}
// 'outros' não casa com refeição nenhuma: o registro cai em Outros registros sem sumir do dia.
export function moveMealToOther(meal:Meal):Meal {return {...meal,slotId:'outros'};}
// Cada refeição existe em dois lugares: `meals` (o que as telas somam) e `records` (kind 'meal', usado por relatórios e histórico).
// `meals` é a fonte da verdade; esta função só ALINHA o espelho em `records` e NUNCA apaga nada.
import type { JournalRecord } from './journal-data';
export const mealRecordId=(mealId:string)=>`meal-${mealId}`;
function mealDetails(m:Meal){return JSON.stringify({protein:m.protein??null,carbs:m.carbs??null,fat:m.fat??null,fiber:m.fiber??null,...(m.micros?{micros:m.micros}:{})});}
export function reconcileMealRecords(meals:Meal[],records:JournalRecord[]):JournalRecord[] {
  const real=meals.filter(m=>m.id&&!m.id.startsWith('demo-'));
  const byMeal=new Map<string,JournalRecord>();records.forEach(r=>{if(r.kind==='meal'&&r.mealId&&!byMeal.has(r.mealId))byMeal.set(r.mealId,r);});
  let changed=false;const patched=new Map<string,JournalRecord>();const added:JournalRecord[]=[];
  for(const m of real){
    const id=m.id as string;const rec=byMeal.get(id);
    if(!rec){if(m.at){added.push({id:mealRecordId(id),at:m.at,kind:'meal',name:m.name,value:m.calories,unit:'kcal',source:'registro manual',mealId:id,...(m.slotId?{slotId:m.slotId}:{}),text:m.detail,details:mealDetails(m)});changed=true;}continue;}
    const next:JournalRecord={...rec,name:m.name,value:m.calories,text:m.detail,details:mealDetails(m),...(m.slotId?{slotId:m.slotId}:{}),...(m.at?{at:m.at}:{})};
    if(next.name!==rec.name||next.value!==rec.value||next.text!==rec.text||next.details!==rec.details||next.slotId!==rec.slotId||next.at!==rec.at){patched.set(rec.id,next);changed=true;}
  }
  if(!changed)return records;
  return [...records.map(r=>patched.get(r.id)??r),...added];
}
