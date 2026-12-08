import type { MealSlot } from './journal-data';

export const defaultMealSlots: MealSlot[] = [
 {id:'breakfast',name:'Café da manhã',time:'07:30'},
 {id:'lunch',name:'Almoço',time:'12:30'},
 {id:'afternoon',name:'Lanche da tarde',time:'16:00'},
 {id:'dinner',name:'Jantar',time:'19:30'},
];
export const standardMealSlots = defaultMealSlots.filter(s=>s.id!=='afternoon');
export type SlottedMeal = {slotId?:string;name:string;calories:number};
export function belongsToSlot(meal:SlottedMeal,slot:MealSlot) {
 return meal.slotId ? meal.slotId===slot.id : meal.name===slot.name;
}
export function activeMealSlots(slots:MealSlot[]) {return slots.filter(s=>!s.hidden);}
export function completedMealSlots(slots:MealSlot[],meals:SlottedMeal[]) {
 return activeMealSlots(slots).filter(s=>meals.some(m=>belongsToSlot(m,s))).length;
}
export function slotHasRecords(slot:MealSlot,meals:SlottedMeal[],records:{kind:string;name:string;slotId?:string}[]) {
 return meals.some(m=>belongsToSlot(m,slot)) || records.some(r=>r.kind==='meal'&&(r.slotId?r.slotId===slot.id:r.name===slot.name));
}
export function moveMealSlot(slots:MealSlot[],from:string,to:string) {
 const start=slots.findIndex(s=>s.id===from);const end=slots.findIndex(s=>s.id===to);
 if(start<0||end<0||start===end)return slots;
 const result=[...slots];const [slot]=result.splice(start,1);if(!slot)return slots;
 result.splice(end,0,slot);return result;
}
export function resetMealSlots(slots:MealSlot[],hasRecords:(s:MealSlot)=>boolean) {
 const defaults=standardMealSlots.map(s=>({...slots.find(v=>v.id===s.id),...s,hidden:false}));
 return [...defaults,...slots.filter(s=>!defaults.some(v=>v.id===s.id)&&hasRecords(s)).map(s=>({...s,hidden:true}))];
}