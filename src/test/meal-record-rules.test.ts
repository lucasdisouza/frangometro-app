import { describe,it,expect } from 'vitest';
import { mealsForDate,copyMealToDate,moveMealToSlot,moveMealToOther } from '@/components/frangometro/meal-record-rules';
const meal={id:'one',name:'Almoço',detail:'Arroz',calories:128,protein:2.5,carbs:28.1,fat:.2,fiber:1.6,time:'12:00',slotId:'lunch',at:new Date('2026-11-14T12:00:00').toISOString()};
describe('Recorded meal dates and slots',()=>{
 it('copies to another date with a distinct identity and preserves nutrients',()=>{const copy=copyMealToDate(meal,'2026-11-15','two');expect(copy.id).toBe('two');expect(copy.calories).toBe(128);expect(copy.protein).toBe(2.5);expect(mealsForDate([meal,copy],'2026-11-15','2026-11-14')).toEqual([copy]);});
 it('moves between meal slots without altering calories or nutrients',()=>{const moved=moveMealToSlot(meal,{id:'dinner',name:'Jantar'});expect(moved.slotId).toBe('dinner');expect(moved.name).toBe('Jantar');expect(moved.calories).toBe(128);expect(moved.fiber).toBe(1.6);});
 it('moves to Outros registros without matching any slot',()=>{const moved=moveMealToOther(meal);expect(moved.slotId).toBe('outros');expect(moved.calories).toBe(128);});
 it('keeps legacy undated samples only on today',()=>{expect(mealsForDate([{...meal,at:undefined} as unknown as typeof meal],'2026-11-15','2026-11-14')).toEqual([]);});
});
import { reconcileMealRecords } from '@/components/frangometro/meal-record-rules';
import type { JournalRecord } from '@/components/frangometro/journal-data';
const at='2026-11-14T12:00:00.000Z';
const m1={id:'a',name:'Almoço',detail:'Arroz',calories:500,protein:30,time:'12:00',slotId:'lunch',at};
const rec=(o:Partial<JournalRecord>):JournalRecord=>({id:'r1',at,kind:'meal',name:'Almoço',value:500,unit:'kcal',source:'registro manual',mealId:'a',slotId:'lunch',text:'Arroz',details:JSON.stringify({protein:30,carbs:null,fat:null,fiber:null}),...o});
describe('reconcileMealRecords',()=>{
 it('retorna o mesmo array quando já está alinhado',()=>{const rs=[rec({})];expect(reconcileMealRecords([m1],rs)).toBe(rs);});
 it('alinha o espelho divergente sem perder nada',()=>{const rs=[rec({value:300,name:'Lanche',slotId:'snack'}),{...rec({id:'w',kind:'water',name:'Água',value:250,unit:'ml'}),mealId:undefined} as unknown as JournalRecord];const out=reconcileMealRecords([m1],rs);expect(out).toHaveLength(2);expect(out[0]).toMatchObject({id:'r1',value:500,name:'Almoço',slotId:'lunch'});expect(out[1]).toBe(rs[1]);});
 it('cria o registro que falta com id estável e não apaga órfãos',()=>{const orphan=rec({id:'o',mealId:'zzz'});const out=reconcileMealRecords([m1],[orphan]);expect(out).toContain(orphan);expect(out.find(r=>r.mealId==='a')).toMatchObject({id:'meal-a',value:500,kind:'meal'});expect(reconcileMealRecords([m1],out)).toBe(out);});
 it('ignora refeições de exemplo e sem data',()=>{const rs:JournalRecord[]=[];expect(reconcileMealRecords([{...m1,id:'demo-1'},({...m1,id:'b',at:undefined} as unknown as typeof m1)],rs)).toBe(rs);});
});
