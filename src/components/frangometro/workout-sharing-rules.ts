import { exercises,estimatedRM,type Workout } from './complete-data';
import { completedSets,personalRecords } from './workout-analysis';
export const shareFormats={'4:5':{width:1080,height:1350},'1:1':{width:1080,height:1080},'9:16':{width:1080,height:1920}} as const;
export function workoutAchievements(workout:Workout,history:Workout[],custom:{id:string;nome:string}[]=[]){
 const before=history.filter(w=>w.id!==workout.id&&w.start<workout.start);
 return workout.exercises.flatMap(e=>{const sets=completedSets(e);const baseline=personalRecords(before,e.id);const load=Math.max(0,...sets.map(s=>s.kg));const rm=Math.max(0,...sets.map(s=>estimatedRM(s.kg,s.reps)));const reps=Math.max(0,...sets.map(s=>s.reps));const volume=Math.max(0,...sets.map(s=>s.kg*s.reps));return [{id:e.id,name:[...exercises,...custom].find(x=>x.id===e.id)?.nome??(e.note||e.id),load,rm,reps,volume,repsRecord:reps>baseline.reps,volumeRecord:volume>baseline.setVolume,loadRecord:load>baseline.load,rmRecord:rm>baseline.rm}].filter(r=>r.loadRecord||r.rmRecord||r.repsRecord||r.volumeRecord);});
}