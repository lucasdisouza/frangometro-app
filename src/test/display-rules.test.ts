import { expect,it } from 'vitest';
import { emptyDefaults,visibleBalance,deviceAccepted } from '@/components/frangometro/display-rules';
import { shareFormats,workoutAchievements } from '@/components/frangometro/workout-sharing-rules';
import type { Workout } from '@/components/frangometro/complete-data';
it('new accounts start without sample meals, water, weight, mood or training',()=>{expect(emptyDefaults()).toEqual({meals:[],water:0,weight:0,mood:'Não registrado',routines:[],history:[]});});
it('does not calculate a balance before two meal records',()=>{expect(visibleBalance(500,1,2100)).toBe(null);expect(visibleBalance(1000,2,2100)).toBe(-1100);});
it('keeps device acceptance regardless of the current account consent',()=>{expect(deviceAccepted('true','false')).toBe(true);expect(deviceAccepted(null,'true')).toBe(true);expect(deviceAccepted(null,null)).toBe(false);});
it('exports exactly the three requested image ratios',()=>{expect(Object.values(shareFormats).map(f=>f.width/f.height)).toEqual([4/5,1,9/16]);});
it('reports load and estimated RM records against earlier workouts only',()=>{const w:Workout={id:'new',name:'Treino',start:2000,end:3000,origin:'App',note:'',exercises:[{id:'supino-reto-halter',note:'',min:8,max:12,rest:90,sets:[{kg:20,reps:10,done:true,type:'',rpe:8}]}]};const before={...w,id:'old',start:1000,exercises:w.exercises.map(e=>({...e,sets:e.sets.map(s=>({...s,kg:10}))}))};expect(workoutAchievements(w,[before,w])[0]).toMatchObject({load:20,rm:26.7,loadRecord:true,rmRecord:true});});