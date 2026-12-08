import {expect,it} from 'vitest';
import {createPlanModel,planModels} from '@/components/frangometro/plan-models';
it('offers generic optional models (no personal exam model) and permits a blank plan',()=>{
 expect(planModels.map(m=>m.id)).toEqual(['custom','run','strength','mobility']);
 expect(planModels.some(m=>/PC|TAF/.test(m.name))).toBe(false);
 expect(createPlanModel('custom')).toEqual({competition:'',deadline:'',tests:[]});
});
it('does not invent targets or user results',()=>{
 expect(createPlanModel('run')?.tests.map(t=>[t.target,t.current])).toEqual([[0,0],[0,0]]);
 expect(createPlanModel('pc-ba')).toBeNull();
 expect(createPlanModel('unknown')).toBeNull();
});
