import { estimatedRM, workoutFingerprint, type Workout, type WorkoutExercise, type SetEntry, type Exercise } from './complete-data';

export const completedSets = (e: WorkoutExercise) => e.sets.filter(s => s.done && s.type !== 'W' && Number.isFinite(s.kg) && Number.isFinite(s.reps) && s.kg >= 0 && s.reps > 0);
export function duplicateGroups(history: Workout[]) {
 const groups=new Map<string,Workout[]>();
 for(const w of history){const key=workoutFingerprint(w);groups.set(key,[...(groups.get(key)??[]),w]);}
 return [...groups.values()].filter(g=>g.length>1);
}
export function uniqueWorkouts(history: Workout[]) {
 const ids=new Set<string>();const prints=new Set<string>();
 return history.filter(w=>{const print=workoutFingerprint(w);if(ids.has(w.id)||prints.has(print))return false;ids.add(w.id);prints.add(print);return true;});
}
const localDay=(t:number)=>new Date(t).toDateString();
export function possibleDuplicates(history: Workout[]) {
 const rows=uniqueWorkouts(history).filter(w=>w.origin!=='Painel');const pairs:[Workout,Workout][]=[];
 rows.forEach((a,i)=>rows.slice(i+1).forEach(b=>{if((a.start===b.start||(a.name===b.name&&localDay(a.start)===localDay(b.start)))&&a.exercises.some(e=>b.exercises.some(x=>x.id===e.id)))pairs.push([a,b]);}));return pairs;
}
export type ExerciseMetric='Carga'|'1RM estimado'|'Volume'|'Repetições';
export function exerciseStats(history: Workout[],id: string,includeExamples=false) {
 return uniqueWorkouts(history).filter(w=>includeExamples||w.origin!=='Painel').map(w=>({w,sets:w.exercises.filter(e=>e.id===id).flatMap(completedSets)})).filter(r=>r.sets.length).sort((a,b)=>a.w.start-b.w.start).map(({w,sets})=>({w,sets,values:{Carga:Math.max(...sets.map(s=>s.kg)),'1RM estimado':Math.max(...sets.map(s=>estimatedRM(s.kg,s.reps))),Volume:sets.reduce((n,s)=>n+s.kg*s.reps,0),Repetições:Math.max(...sets.map(s=>s.reps))}}));
}
export function personalRecords(history: Workout[],id: string) {
 const sets=exerciseStats(history,id).flatMap(r=>r.sets);
 return {load:Math.max(0,...sets.map(s=>s.kg)),rm:Math.max(0,...sets.map(s=>estimatedRM(s.kg,s.reps))),reps:Math.max(0,...sets.map(s=>s.reps)),setVolume:Math.max(0,...sets.map(s=>s.kg*s.reps))};
}
export function setRecords(set: SetEntry,history: Workout[],id: string) {
 const baseline=personalRecords(history,id);if(!set.done||set.type==='W'||set.reps<=0)return {load:false,rm:false,reps:false,volume:false};
 return {load:set.kg>baseline.load,rm:set.kg>0&&estimatedRM(set.kg,set.reps)>baseline.rm,reps:set.reps>baseline.reps,volume:set.kg*set.reps>baseline.setVolume};
}
export function supersetGroup(exercises: WorkoutExercise[],index: number) {
 let first=index;let last=index;while(first>0&&exercises[first-1]?.superset)first--;while(last<exercises.length-1&&exercises[last]?.superset)last++;
 return {first,last,linked:first!==last};
}
export function setCompletion(exercises: WorkoutExercise[],index: number,setIndex: number) {
 const group=supersetGroup(exercises,index);const next=exercises.slice(index+1,group.last+1).findIndex(e=>!!e.sets[setIndex]&&!e.sets[setIndex]?.done);
 if(group.linked&&next>=0)return {rest:0,next:index+1+next};
 const pending=exercises.slice(group.first,index).findIndex(e=>!!e.sets[setIndex]&&!e.sets[setIndex]?.done);
 if(group.linked&&pending>=0)return {rest:0,next:group.first+pending};
 const upcoming=group.linked?exercises.slice(group.first,group.last+1).findIndex(e=>e.sets.some(s=>!s.done)):-1;
 return {rest:exercises[group.last]?.rest??0,next:upcoming>=0?group.first+upcoming:null};
}
export function muscleStats(history: Workout[],library: Exercise[],name: string,days: number,now=Date.now(),includeExamples=false) {
 const matches=(group:string)=>name===group||(name==='Braços'&&['Bíceps','Tríceps','Antebraço'].includes(group))||(name==='Pernas'&&['Quadríceps','Posteriores'].includes(group))||(name==='Panturrilhas'&&group==='Panturrilha');
 const inPeriod=(w:Workout)=>(includeExamples||w.origin!=='Painel')&&w.countInVolume!==false&&w.start>=now-days*86400000&&w.start<=now;
 const exerciseRows=uniqueWorkouts(history).filter(inPeriod).flatMap(w=>w.exercises.flatMap(e=>{const item=library.find(x=>x.id===e.id);const sets=completedSets(e);return item&&matches(item.grupo_muscular)&&sets.length?[{w,item,sets}]:[];}));
 // Treinos informados só com duração contam 1 marca no grupo escolhido ("Corpo todo" conta em todos).
 const informedRows=uniqueWorkouts(history).filter(w=>inPeriod(w)&&w.muscles?.some(m=>m==='Corpo todo'||matches(m))).map(w=>({w,item:{nome:'Treino informado (só duração)'},sets:[{kg:0,reps:1,done:true,type:'',rpe:0}]}));
 const rows=[...exerciseRows,...informedRows].sort((a,b)=>b.w.start-a.w.start);
 return {series:rows.reduce((n,r)=>n+r.sets.length,0),volume:rows.reduce((n,r)=>n+r.sets.reduce((v,s)=>v+s.kg*s.reps,0),0),rows};
}
export type PlateStock={kg:number;pairs:number};
export const defaultPlates:PlateStock[]=[25,20,15,10,5,2.5,1.25].map(kg=>({kg,pairs:4}));
export function calculatePlates(total:number,bar:number,stock:PlateStock[]) {
 if(!Number.isFinite(total)||!Number.isFinite(bar)||bar<0||total<bar)return {error:'A carga total precisa ser maior ou igual à barra.',plates:[],achieved:bar,remainder:0,exact:false};
 const target=Math.round((total-bar)*50);const available=stock.filter(p=>p.kg>0&&p.pairs>0).sort((a,b)=>b.kg-a.kg);
 if(target>100000)return {error:'Use uma carga total de até 2.000 kg acima da barra.',plates:[],achieved:bar,remainder:0,exact:false};
 const sums=new Map<number,number[]>();sums.set(0,available.map(()=>0));
 available.forEach((p,i)=>{for(let copy=0;copy<Math.min(20,Math.floor(p.pairs));copy++){for(const [sum,counts] of [...sums.entries()].sort((a,b)=>b[0]-a[0])){const next=sum+Math.round(p.kg*100);if(next>target)continue;const updated=[...counts];updated[i]=(updated[i]??0)+1;const existing=sums.get(next);if(!existing||updated.reduce((a,b)=>a+b,0)<existing.reduce((a,b)=>a+b,0))sums.set(next,updated);}}});
 const best=Math.max(...sums.keys());const counts=sums.get(best)??[];const achieved=Math.round((bar+best/50)*100)/100;const remainder=Math.round((total-achieved)*100)/100;
 return {error:'',plates:available.map((p,i)=>({kg:p.kg,count:counts[i]??0})).filter(p=>p.count),achieved,remainder,exact:remainder===0};
}
/**
 * Recorde de uma série durante o treino: só a PRIMEIRA série que supera o recorde anterior do exercício.
 * Compara com o histórico anterior ao treino e com as séries de trabalho já feitas neste exercício neste treino;
 * aquecimento nunca conta e, sem histórico, não há o que superar.
 */
export function sessionSetRecords(sets: SetEntry[], index: number, history: Workout[], id: string) {
 const none={load:false,rm:false,reps:false,volume:false};const set=sets[index];
 if(!set||!set.done||set.type==='W'||!(set.reps>0)||!exerciseStats(history,id).length)return none;
 const base=personalRecords(history,id);
 const earlier=sets.filter((s,i)=>i!==index&&i<index&&s.done&&s.type!=='W'&&s.reps>0);
 const best={load:Math.max(base.load,...earlier.map(s=>s.kg)),rm:Math.max(base.rm,...earlier.map(s=>estimatedRM(s.kg,s.reps))),reps:Math.max(base.reps,...earlier.map(s=>s.reps)),volume:Math.max(base.setVolume,...earlier.map(s=>s.kg*s.reps))};
 return {load:set.kg>best.load,rm:set.kg>0&&estimatedRM(set.kg,set.reps)>best.rm,reps:set.reps>best.reps,volume:set.kg*set.reps>best.volume};
}
