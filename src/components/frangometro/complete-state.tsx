import { emptyBase,genericTargets,type BaseData,type Targets } from './personal-target-rules';
import { createContext,useContext,useEffect,useMemo,useState,type ReactNode } from 'react';
import { emptyDefaults } from './display-rules';
import { useLocalState,storagePrefix } from './local-state';
import { initialRoutines,demoHistory,exercises as libraryExercises,matchLibraryExercise,normalize as normalizeName,type Workout,type Routine,type WorkoutExercise } from './complete-data';
import { repairExerciseRefs,repairCustomExercises,repairHevyRefs,repairLegacyRefs } from './data-repair';
import { dateKey,plannedRoutine,type TrainingPlan } from './training-plan';
import { migrateRestRoutines } from './onboarding-schedule-rules';
import { uniqueWorkouts } from './workout-analysis';
import { countsAsWorkout } from './workout-finish-rules';
import { exerciseNames,previousExercise,alignedPrevious } from './exercise-match';
import { closeSessionReason,rememberEnded,forgetDeleted,withoutDeleted } from './workout-session-rules';
import { emptyBodyGoals, type BodyGoalsDoc } from './body-goal-rules';
import { emptyExtras, normalizeExtras, type OnboardingExtras } from './onboarding-draft-rules';
export type TafPlan={competition:string;deadline:string;tests:{id:string;name:string;unit:string;target:number;current:number;direction?:'increase'|'decrease'}[]};
export type { Goal } from './goal-rules';
import type { Goal } from './goal-rules';
export type ProgressPhoto={id:string;at:string;view:string;src:string};
const DEAD_PROFILE_FIELDS=['age','height','sex','activity','goal','addExercise'] as const;
export function hasDeadProfileFields(profile:object){return DEAD_PROFILE_FIELDS.some(k=>k in profile);}
export function stripDeadProfileFields<T extends object>(profile:T):T{const next={...profile} as Record<string,unknown>;for(const k of DEAD_PROFILE_FIELDS)delete next[k];return next as T;}
export function useCompleteValues(){
 const [baseData,setBaseData,baseDataReady]=useLocalState<BaseData>('base-data',emptyBase);const [bodyGoals,setBodyGoals]=useLocalState<BodyGoalsDoc>('body-goals',emptyBodyGoals);const [targetManual,setTargetManual]=useLocalState<(keyof Targets)[]>('target-manual',[]);const [targetHistory,setTargetHistory]=useLocalState<{at:string;targets:Targets;source:string}[]>('target-history',[]);const [lastTargetSuggestion,setLastTargetSuggestion]=useLocalState<string|null>('last-target-suggestion',null);
 const [routines,setRoutines]=useLocalState<Routine[]>('routines',emptyDefaults().routines);
 const [hiddenRoutines,setHiddenRoutines]=useLocalState<string[]>('hidden-routines',[]);
 const [exerciseLinks,setExerciseLinks]=useLocalState<Record<string,string>>('exercise-links',{});
 const [history,setHistory,historyReady]=useLocalState<Workout[]>('history',emptyDefaults().history);
 const [session,setSession,sessionReady]=useLocalState<Workout|null>('active-workout',null);
 // Treinos terminados ou descartados: um aparelho antigo não consegue reabrir o mesmo treino.
 const [endedWorkouts,setEndedWorkouts,endedReady]=useLocalState<string[]>('ended-workouts',[]);
 const [deletedWorkouts,setDeletedWorkouts]=useLocalState<string[]>('deleted-workouts',[]);
 const [today,setToday]=useState(dateKey());useEffect(()=>{setToday(dateKey());const timer=setInterval(()=>setToday(dateKey()),60000);return()=>clearInterval(timer);},[]);
 const [plan,setPlan]=useLocalState<TrainingPlan>('training-plan',()=>({start:dateKey(),days:[],exceptions:{}}));
 const [tafLog,setTafLog]=useLocalState<{at:string;competition:string;tests:TafPlan['tests']}[]>('taf-log',[]);
 const [tafPlan,setTafPlan]=useLocalState<TafPlan>('taf-plan',{competition:'',deadline:'',tests:[]});
 const [secondaryPlan,setSecondaryPlan]=useLocalState<TrainingPlan>('secondary-training-plan',()=>({start:dateKey(),days:[],exceptions:{}}));
 const [primaryTracking,setPrimaryTracking]=useLocalState<TafPlan>('primary-training-tracking',{competition:'',deadline:'',tests:[]});
 const [primaryLog,setPrimaryLog]=useLocalState<{at:string;competition:string;tests:TafPlan['tests']}[]>('primary-training-log',[]);
 const [onboarded,setOnboarded,onboardingReady]=useLocalState('onboarded',false);
 const [storedExtras,setExtras]=useLocalState<OnboardingExtras>('onboarding-extras',emptyExtras);const extras=useMemo(()=>normalizeExtras(storedExtras),[storedExtras]);
 const [storedCustomExercises,setCustomExercises]=useLocalState<import('./complete-data').Exercise[]>('custom-exercises',[]);
 // Exercícios próprios importados podem vir sem a lista de imagens; completa os campos para as telas não quebrarem.
 const customExercises=useMemo(()=>repairCustomExercises(storedCustomExercises),[storedCustomExercises]);
 // Rotinas/treinos importados que apontam para o id antigo do exercício próprio voltam a mostrar o nome.
 // Liga exercícios do Hevy ao catálogo sempre que rotinas/treinos mudarem (sincronização, nuvem, importação), não só ao abrir o app.
 useEffect(()=>{const known=new Set([...libraryExercises.map(e=>e.id),...customExercises.map(e=>e.id)]);const match=(name:string,id?:string)=>(id&&exerciseLinks['id:'+id])||exerciseLinks[normalizeName(name)]||matchLibraryExercise(name);const fix=<T extends {exercises?:{id:string;note?:string;title?:string}[]}>(v:T[])=>repairLegacyRefs(repairHevyRefs(repairExerciseRefs(v,known),match),customExercises,match);const needs=[...routines,...history].some(x=>x.exercises?.some(e=>e.id.startsWith('legacy-')&&customExercises.some(c=>c.id===e.id&&matchLibraryExercise(c.nome)))); if(needs){try{const k=storagePrefix+'backup-vinculo-hevy-2026-11-28';if(localStorage.getItem(k)===null)localStorage.setItem(k,JSON.stringify({routines,history,customExercises}));}catch{/* sem espaço: segue sem backup extra, nada é apagado */}} setRoutines(v=>fix(v));setHistory(v=>fix(v));setSession(v=>v?fix([v])[0]??v:v);},[customExercises,exerciseLinks,routines,history,session,setRoutines,setHistory,setSession]);
 // Dia de descanso tem nome travado (Descanso): rotina antiga chamada Folga/Descanso migra na carga.
 useEffect(()=>{const m=migrateRestRoutines(routines,[plan,secondaryPlan]);if(!m.changed)return;setRoutines(m.routines);setPlan(m.plans[0]!);setSecondaryPlan(m.plans[1]!);},[routines,plan,secondaryPlan,setRoutines,setPlan,setSecondaryPlan]);
 const [progressUndo,setProgressUndo]=useLocalState<Record<string,Routine>>('progress-undo',{});
 const plannedFor=(date:string)=>plannedRoutine(plan,date);
 const todayRoutine=routines.find(r=>r.id===plannedFor(today));
 const todayWorkouts=uniqueWorkouts(history).filter(w=>w.origin!=='Painel'&&countsAsWorkout(w)&&dateKey(w.start)===today);
 const [profile,setProfile,profileReady]=useLocalState('profile',{name:'você',...genericTargets,step:2,taf:false});
 // Espelho morto: idade/altura/sexo/atividade/objetivo vivem em Dados base (base-data); profile só guarda nome, metas, passo e TAF.
 // Dado antigo (local ou vindo da nuvem de outro aparelho) perde os campos mortos sem tocar no resto.
 useEffect(()=>{if(profileReady&&hasDeadProfileFields(profile))setProfile(v=>stripDeadProfileFields(v));},[profileReady,profile,setProfile]);
 // Chaves de estados mortos removidos: apaga a cópia local órfã para não voltar em exportação/restauração.
 useEffect(()=>{try{for(const k of ['dark','trained','week','session-active'])localStorage.removeItem(storagePrefix+k);}catch{/* sem acesso ao aparelho: segue */}},[]);
 const [goals,setGoals]=useLocalState<Goal[]>('goals',[]);
 const [photos,setPhotos]=useLocalState<ProgressPhoto[]>('photos',[]);
 const [restUntil,setRestUntil]=useLocalState('rest-until',0);
 const [trainingNoticeSeen,setTrainingNoticeSeen]=useLocalState('training-notice-seen',false);
 const [sound,setSound]=useLocalState('sound',false);
 const [vibration,setVibration]=useLocalState('vibration',false);
 const [tafTests,setTafTests]=useLocalState<{at:string;run:number;abs:number;bar:number}[]>('taf-tests',[]);
 const start=(r:Routine,planId:'primary'|'secondary'='primary')=>{if(session)return;const names=exerciseNames(customExercises);setSession({id:crypto.randomUUID(),name:r.name,routineId:r.id,planId,start:Date.now(),exercises:structuredClone(r.exercises).map(e=>{const prev=previousExercise(history,e,names);return {...e,sets:e.sets.map((s,i)=>{const p=alignedPrevious(prev,e.sets,i);return {...s,kg:p?.kg??s.kg,reps:p?.reps??s.reps,done:false};})};}),origin:'App',note:''});};
 // Apagar treino de verdade: some do histórico e fica lembrado, para não voltar da nuvem ou de outro aparelho.
 const deleteWorkouts=(ids:string[])=>{setDeletedWorkouts(v=>forgetDeleted(v,ids));setHistory(h=>h.filter(w=>!ids.includes(w.id)));};
 const restoreWorkouts=(items:Workout[])=>{setDeletedWorkouts(v=>v.filter(x=>!items.some(w=>w.id===x)));setHistory(h=>[...h,...items]);};
 useEffect(()=>{if(historyReady)setHistory(h=>withoutDeleted(h,deletedWorkouts));},[history,deletedWorkouts,historyReady,setHistory]);
 const endSession=()=>{if(session)setEndedWorkouts(v=>rememberEnded(v,session.id));setSession(null);setRestUntil(0);};
 useEffect(()=>{if(!sessionReady||!historyReady||!endedReady||!session)return;if(closeSessionReason(session,endedWorkouts,history.map(w=>w?.id),Date.now())){setEndedWorkouts(v=>rememberEnded(v,session.id));setSession(null);setRestUntil(0);}},[session,endedWorkouts,history,sessionReady,historyReady,endedReady,setSession,setEndedWorkouts,setRestUntil]);
 const updateExercises=(fn:(ex:WorkoutExercise[])=>WorkoutExercise[])=>setSession(w=>w?{...w,exercises:fn(w.exercises)}:w);
 return {deleteWorkouts,restoreWorkouts,hiddenRoutines,setHiddenRoutines,exerciseLinks,setExerciseLinks,secondaryPlan,setSecondaryPlan,primaryTracking,setPrimaryTracking,primaryLog,setPrimaryLog,baseData,setBaseData,baseDataReady,bodyGoals,setBodyGoals,targetManual,setTargetManual,targetHistory,setTargetHistory,lastTargetSuggestion,setLastTargetSuggestion,progressUndo,setProgressUndo,trainingNoticeSeen,setTrainingNoticeSeen,tafLog,setTafLog,today,plan,setPlan,plannedFor,todayRoutine,todayWorkouts,tafPlan,setTafPlan,onboarded,setOnboarded,onboardingReady,extras,setExtras,customExercises,setCustomExercises,routines,setRoutines,history,setHistory,session,setSession,endSession,profile,setProfile,goals,setGoals,photos,setPhotos,restUntil,setRestUntil,sound,setSound,vibration,setVibration,tafTests,setTafTests,start,updateExercises};
}
type Complete=ReturnType<typeof useCompleteValues>;
const Context=createContext<Complete|null>(null);
export function CompleteProvider({children}:{children:ReactNode}){const value=useCompleteValues();return <Context.Provider value={value}>{children}</Context.Provider>;}
export function useComplete(){const value=useContext(Context);if(!value)throw new Error('CompleteProvider required');return value;}