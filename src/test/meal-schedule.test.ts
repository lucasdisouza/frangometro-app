import { describe,it,expect } from 'vitest';
import { defaultMealSlots,activeMealSlots,completedMealSlots,belongsToSlot,slotHasRecords,moveMealSlot,resetMealSlots } from '@/components/frangometro/meal-schedule';
describe('Personal meal schedule',()=>{
 it('starts with four editable meal slots',()=>{expect(defaultMealSlots.map(s=>s.name)).toEqual(['Café da manhã','Almoço','Lanche da tarde','Jantar']);});
 it('hides slots without dropping calories from their entries',()=>{const slots=[{id:'lunch',name:'Almoço',time:'12:30',hidden:true}];const meals=[{slotId:'lunch',name:'Almoço',calories:620}];expect(activeMealSlots(slots)).toHaveLength(0);expect(completedMealSlots(slots,meals)).toBe(0);expect(meals.reduce((n,m)=>n+m.calories,0)).toBe(620);});
 it('keeps entries associated when a slot is renamed',()=>{expect(belongsToSlot({slotId:'lunch',name:'Almoço',calories:620},{id:'lunch',name:'Pré-treino',time:'12:30'})).toBe(true);});
 it('preserves legacy name-only membership',()=>{expect(belongsToSlot({name:'Almoço',calories:620},defaultMealSlots[1] as typeof defaultMealSlots[number])).toBe(true);});
 it('counts a slot once rather than once per food',()=>{expect(completedMealSlots(defaultMealSlots,[{slotId:'lunch',name:'Almoço',calories:100},{slotId:'lunch',name:'Almoço',calories:200}])).toBe(1);});
 it('blocks removal when a historical record exists',()=>{expect(slotHasRecords({id:'custom',name:'Ceia',time:'22:00'},[],[{kind:'meal',name:'Ceia',slotId:'custom'}])).toBe(true);});
 it('applies reordered positions immediately',()=>{expect(moveMealSlot(defaultMealSlots,'dinner','breakfast').map(s=>s.id)).toEqual(['dinner','breakfast','lunch','afternoon']);});
 it('resets to three slots and retains recorded extras hidden',()=>{const extra={id:'extra',name:'Ceia',time:'22:00'};const result=resetMealSlots([...defaultMealSlots,extra],s=>s.id==='extra');expect(activeMealSlots(result).map(s=>s.name)).toEqual(['Café da manhã','Almoço','Jantar']);expect(result.find(s=>s.id==='extra')?.hidden).toBe(true);});
});