import { describe,expect,it } from 'vitest';
import { goalView,normalizeGoal,goalProblem,createGoal,weekDates,sessionsIn,type Goal,type GoalData,type GoalKind } from '../components/frangometro/goal-rules';
import { targetProblem,changedTargets,targetOrigin } from '../components/frangometro/daily-targets-rules';
import type { JournalRecord } from '../components/frangometro/journal-data';
import type { Workout } from '../components/frangometro/complete-data';

const TODAY='2026-11-18'; // quarta-feira; semana 16/11 a 22/11
const at=(d:string,h=10)=>new Date(`${d}T${String(h).padStart(2,'0')}:00:00`).toISOString();
const rec=(kind:JournalRecord['kind'],d:string,value:number,name='x',details?:string):JournalRecord=>({id:`${kind}${d}${value}`,at:at(d),kind,name,value,unit:'',source:'registro manual',...(details?{details}:{})});
const wk=(id:string,d:string,exId='supino',kg=80):Workout=>({id,name:'A',start:new Date(`${d}T10:00:00`).getTime(),end:new Date(`${d}T11:00:00`).getTime(),origin:'App',note:'',exercises:[{id:exId,rest:60,min:6,max:10,note:'',sets:[{kg,reps:8,done:true,type:'',rpe:8},{kg:kg+50,reps:8,done:true,type:'W',rpe:5}]}]});
const base=(o:Partial<GoalData>={}):GoalData=>({records:[],workouts:[],meals:[],profile:{calories:2000,protein:150,water:3000},weightNow:null,exerciseNames:new Map([['supino','Supino reto']]),...o});
const g=(kind:GoalKind,target:number,o:Partial<Goal>={}):Goal=>({id:'1',name:'n',target,current:0,unit:'',start:'2026-11-01',end:'',kind,...o});

describe('objetivos mensuráveis',()=>{
 it('semana vai de segunda a domingo',()=>{const w=weekDates(TODAY);expect(w[0]).toBe('2026-11-16');expect(w[6]).toBe('2026-11-22');});
 it('treinar por semana conta o treino de HOJE e a atividade do Strava, por dias diferentes',()=>{
  const d=base({workouts:[wk('a','2026-11-18'),wk('b','2026-11-18')],records:[rec('activity','2026-11-16',40,'Corrida')]});
  const v=goalView(g('workouts_week',4),d,TODAY);expect(v.current).toBe(2);expect(v.leftText).toBe('Faltam 2 dias');expect(v.dots?.filter(x=>x.hit).length).toBe(2);expect(v.dots?.[2]).toMatchObject({hit:true,today:true});
 });
 it('treino da semana passada não entra',()=>{expect(goalView(g('workouts_week',4),base({workouts:[wk('a','2026-11-15')]}),TODAY).current).toBe(0);});
 it('status: bate a meta, adiantado, e não fecha mais a semana',()=>{
  const done=base({workouts:['16','17','18','19'].map(x=>wk(x,`2026-11-${x}`))});expect(goalView(g('workouts_week',4),done,TODAY).status).toBe('done');
  expect(goalView(g('workouts_week',7),base({workouts:['16'].map(x=>wk(x,`2026-11-${x}`))}),TODAY).status).toBe('behind');
  expect(goalView(g('workouts_week',4),base({workouts:['16','17','18'].map(x=>wk(x,`2026-11-${x}`))}),TODAY).status).toBe('ahead');
 });
 it('proteína, água e calorias por dias na meta',()=>{
  const meal=(d:string,p:number,k:number)=>({name:'Almoço',detail:'',calories:k,time:'12:00',protein:p,at:at(d)});
  const d=base({meals:[meal('2026-11-16',160,2000),meal('2026-11-17',100,2500),meal('2026-11-18',155,900)],records:[rec('water','2026-11-16',3000),rec('water','2026-11-17',1000),rec('water','2026-11-17',2100)]});
  expect(goalView(g('protein_days',5),d,TODAY).current).toBe(2);
  expect(goalView(g('water_days',5),d,TODAY).current).toBe(2);
  expect(goalView(g('calories_days',5),d,TODAY).current).toBe(1); // 16 ok, 17 fora, hoje ainda não fechou
 });
 it('minutos de atividade somam treino e Strava',()=>{expect(goalView(g('minutes_week',150),base({workouts:[wk('a','2026-11-17')],records:[rec('activity','2026-11-18',30)]}),TODAY).current).toBe(90);});
 it('peso: parte do valor inicial, usa o registro mais recente, funciona para perder e ganhar',()=>{
  const d=base({records:[rec('weight','2026-11-10',90),rec('weight','2026-11-17',87)]});
  const v=goalView(g('weight',84,{startValue:90,end:'2026-12-16'}),d,TODAY);expect(v.current).toBe(87);expect(v.fraction).toBeCloseTo(0.5);expect(v.leftText).toMatch(/^Faltam 3 kg/);
  expect(goalView(g('weight',70,{startValue:60,end:'2026-12-16'}),base({records:[rec('weight','2026-11-17',63)]}),TODAY).fraction).toBeCloseTo(0.3);
  expect(goalView(g('weight',84,{startValue:90,end:'2026-12-16'}),base({records:[rec('weight','2026-11-17',92)]}),TODAY).fraction).toBe(0);
 });
 it('prazo vencido e sem registro',()=>{
  expect(goalView(g('weight',84,{startValue:90,end:'2026-11-10'}),base({weightNow:88}),TODAY).statusLabel).toBe('Prazo passou');
  expect(goalView(g('fat',15,{startValue:20,end:'2026-12-16'}),base(),TODAY).status).toBe('nodata');
 });
 it('carga: maior série feita, sem aquecimento',()=>{
  const v=goalView(g('lift',100,{exerciseId:'supino',end:'2026-12-16'}),base({workouts:[wk('a','2026-11-10','supino',80),wk('b','2026-11-17','supino',90)]}),TODAY);
  expect(v.current).toBe(90);expect(v.title).toBe('Supino reto');expect(v.fraction).toBeCloseTo(0.9);
 });
 it('objetivo antigo "Treinar por semana" vira automático; outros viram personalizado',()=>{
  expect(normalizeGoal({id:'1',name:'Treinar por semana',target:4,current:0,unit:'treinos',start:'2026-11-22',end:'2026-12-22'})).toMatchObject({kind:'workouts_week',unit:'dias',end:''});
  expect(normalizeGoal({id:'2',name:'Ler',target:10,current:3,unit:'livros',start:'2026-11-01',end:''}).kind).toBe('custom');
  expect(goalView({id:'2',name:'Ler',target:10,current:3,unit:'livros',start:'2026-11-01',end:''},base(),TODAY).fraction).toBeCloseTo(0.3);
 });
 it('valida limites e prazo',()=>{
  expect(goalProblem('workouts_week',9,{today:TODAY})).toMatch(/1 a 7/);
  expect(goalProblem('weight',80,{today:TODAY,end:'2026-11-18',startValue:90})).toMatch(/prazo/i);
  expect(goalProblem('weight',90,{today:TODAY,end:'2026-12-18',startValue:90})).toMatch(/diferente/);
  expect(goalProblem('weight',80,{today:TODAY,end:'2026-12-18',startValue:null})).toMatch(/Informe/);
  expect(goalProblem('lift',80,{today:TODAY,end:'2026-12-18'})).toMatch(/exerc/i);
  expect(goalProblem('weight',80,{today:TODAY,end:'2026-12-18',startValue:90})).toBeNull();
  expect(createGoal('workouts_week',{target:4},TODAY,'x')).toMatchObject({kind:'workouts_week',end:'',unit:'dias'});
 });
});
describe('metas diárias',()=>{
 it('limites válidos e origem',()=>{
  expect(targetProblem('calories',200)).toMatch(/800/);expect(targetProblem('calories',null)).not.toBeNull();expect(targetProblem('water',2500)).toBeNull();expect(targetProblem('protein',999)).not.toBeNull();
  expect(targetOrigin('protein',['protein'],true)).toBe('manual');expect(targetOrigin('fat',[],false)).toBe('genérica');
  expect(changedTargets({calories:2000,protein:140,carbs:240,fat:65,fiber:30,water:2500},{calories:2000,protein:150,carbs:null,fat:65,fiber:30,water:2500})).toEqual(['protein']);
 });
});

describe('sessão de treino sem contagem dobrada',()=>{
 it('treino finalizado conta 1: histórico + sombra antiga + força do Strava não viram 3',()=>{
  const d=base({workouts:[wk('a','2026-11-18')],records:[
   rec('workout','2026-11-18',1,'Treino concluído'),
   rec('activity','2026-11-18',55,'A',JSON.stringify({sport:'WeightTraining',kcal:300})),
   rec('activity','2026-11-18',30,'Patinação',JSON.stringify({sport:'InlineSkate',kcal:200})),
  ]});
  expect(sessionsIn(d,'qualquer','2026-11-01','2026-11-18')).toHaveLength(2); // treino + patinação
  expect(sessionsIn(d,'treino','2026-11-01','2026-11-18')).toHaveLength(1);
 });
});
