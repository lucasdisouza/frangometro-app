import {it,expect} from 'vitest';
import {planWorkouts,metricProgress} from '@/components/frangometro/plan-progress-rules';
import type {Workout} from '@/components/frangometro/complete-data';
import {workoutFingerprint} from '@/components/frangometro/complete-data';
const old:Workout={id:'old',name:'Treino',start:1,exercises:[],origin:'App',note:''};
it('keeps settled legacy workouts in primary without rewriting them',()=>{
 const secondary={...old,id:'second',planId:'secondary' as const};
 expect(planWorkouts([old,secondary],'primary')).toEqual([old]);
 expect(planWorkouts([old,secondary],'secondary')).toEqual([secondary]);
 expect(old).not.toHaveProperty('planId');
 expect(workoutFingerprint(old)).not.toEqual(workoutFingerprint({...old,planId:'secondary'}));
});
it('excludes demo sessions and tracks both metric directions',()=>{
 expect(planWorkouts([{...old,origin:'Painel'}],'primary')).toEqual([]);
 expect(metricProgress(5,10)).toBe(50);
 expect(metricProgress(12,10,'decrease')).toBeCloseTo(83.333);
 expect(metricProgress(0,10,'decrease')).toBeNull();
 expect(metricProgress(4,0)).toBeNull();
});