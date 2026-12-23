import { describe,it,expect } from 'vitest';
import { calculatePlates,defaultPlates,uniqueWorkouts,possibleDuplicates,personalRecords,setRecords,exerciseStats,muscleStats,setCompletion,supersetGroup } from '@/components/frangometro/workout-analysis';
import { mergeWorkouts,exercises,type Workout,type WorkoutExercise,type SetEntry } from '@/components/frangometro/complete-data';
const set=(kg=40,reps=10,patch:Partial<SetEntry>={}):SetEntry=>({kg,reps,done:true,type:'',rpe:8,...patch});
const ex=(sets:SetEntry[],id='supino-reto-barra'):WorkoutExercise=>({id,sets,rest:90,min:8,max:12,note:''});
const w=(id:string,sets:SetEntry[],patch:Partial<Workout>={}):Workout=>({id,name:'Supino',start:1000,end:61000,origin:'App',note:'',exercises:[ex(sets)],...patch});
describe('Workout completion rules',()=>{
 it('counts exact copied sessions once even with different IDs',()=>expect(uniqueWorkouts([w('a',[set()]),w('b',[set()])])).toHaveLength(1));
 it('keeps distinct second sessions on the same day',()=>expect(uniqueWorkouts([w('a',[set()]),w('b',[set()],{start:2000})])).toHaveLength(2));
 it('does not erase empty sessions only because they share a timestamp',()=>expect(uniqueWorkouts([w('a',[],{exercises:[]}),w('b',[],{exercises:[]})])).toHaveLength(2));
 it('flags different same-time sessions for review instead of deleting them',()=>{const h=[w('a',[set()]),w('b',[set(50)],{origin:'Hevy'})];expect(uniqueWorkouts(h)).toHaveLength(2);expect(possibleDuplicates(h)).toHaveLength(1);});
 it('deduplicates copies within one import and against existing history',()=>expect(mergeWorkouts([w('a',[set()])],[w('b',[set()]),w('c',[set(60)]),w('d',[set(60)])])).toHaveLength(2));
 it('uses all history, not only the previous session, for records',()=>{const h=[w('a',[set(80,10)]),w('b',[set(30,10)],{start:2000})];expect(personalRecords(h,'supino-reto-barra').load).toBe(80);expect(setRecords(set(40,10),h,'supino-reto-barra').load).toBe(false);});
 it('excludes examples, unfinished sets and warmup from personal records',()=>{const h=[w('a',[set(40),set(100,10,{type:'W'}),set(120,10,{done:false})]),w('b',[set(200)],{origin:'Painel'})];expect(personalRecords(h,'supino-reto-barra')).toEqual({load:40,rm:53.3,reps:10,setVolume:400});});
 it('retains drop and failure sets in progression volume',()=>{const h=[w('a',[set(20,10,{type:'D'}),set(20,5,{type:'F'})])];expect(exerciseStats(h,'supino-reto-barra')[0]?.values).toEqual({Carga:20,'1RM estimado':26.7,Volume:300,Repetições:10});});
 it('counts only recorded primary-muscle sets once in selected period',()=>{const a=w('a',[set(),set(20,10,{type:'W'})]);expect(muscleStats([a,{...a,id:'copy'},w('demo',[set(200)],{origin:'Painel'})],exercises,'Peito',7,61000).series).toBe(1);expect(muscleStats([a],exercises,'Peito',7,61000).volume).toBe(400);});
 it('connects a chain of three superset exercises',()=>{const list=[{...ex([set()]),superset:true},{...ex([set()]),superset:true},ex([set()])];expect(supersetGroup(list,1)).toEqual({first:0,last:2,linked:true});});
 it('starts rest only after every exercise of the superset round is checked',()=>{const list=[{...ex([set()]),superset:true},ex([set(20,10,{done:false})])];expect(setCompletion(list,0,0)).toEqual({rest:0,next:1});list[1]=ex([set(20)]);expect(setCompletion(list,1,0)).toEqual({rest:90,next:null});const two=[{...ex([set(),set(20,10,{done:false})]),superset:true},ex([set(),set(20,10,{done:false})])];expect(setCompletion(two,1,0)).toEqual({rest:90,next:0});});
 it('calculates plates per side including the bar',()=>{const result=calculatePlates(60,20,defaultPlates);expect(result.plates).toEqual([{kg:20,count:1}]);expect(result.achieved).toBe(60);expect(result.exact).toBe(true);});
 it('respects available pairs and reports unachievable remainder',()=>{const result=calculatePlates(65,15,[{kg:10,pairs:2}]);expect(result.plates).toEqual([{kg:10,count:2}]);expect(result.achieved).toBe(55);expect(result.remainder).toBe(10);expect(result.exact).toBe(false);});
 it('rejects a total below bar weight',()=>expect(calculatePlates(10,20,defaultPlates).error).not.toBe(''));
 it('finds exact non-greedy combinations',()=>expect(calculatePlates(12,0,[{kg:4,pairs:1},{kg:3,pairs:2}]).plates).toEqual([{kg:3,count:2}]));
});describe('Informed duration-only workouts in the muscle map',()=>{
 const informed=(id:string,start:number,muscles:string[]):Workout=>({id,name:'Treino registrado rápido',start,end:start+1800000,origin:'App',note:'',exercises:[],muscles});
 it('counts three informed workouts in the week as non-zero',()=>{const h=[informed('a',55000,['Peito']),informed('b',56000,['Peito']),informed('c',57000,['Peito'])];expect(muscleStats(h,exercises,'Peito',7,61000).series).toBe(3);});
 it('counts Corpo todo in every muscle group',()=>{const h=[informed('a',55000,['Corpo todo'])];expect(muscleStats(h,exercises,'Costas',7,61000).series).toBe(1);expect(muscleStats(h,exercises,'Panturrilhas',7,61000).series).toBe(1);});
 it('ignores informed workouts outside the period and demo origin',()=>{const h=[informed('a',61000-8*86400000,['Peito']),{...informed('b',55000,['Peito']),origin:'Painel' as const}];expect(muscleStats(h,exercises,'Peito',7,61000).series).toBe(0);});
});
