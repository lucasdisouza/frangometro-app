import { Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { exercises, type Routine } from './complete-data';
import { ExerciseLibrary } from './exercise-library';
import { ExerciseRest } from './exercise-rest';
import { WorkoutNumber } from './workout-number';
import { Sheet } from './electric-parts';
import { onboardingExercise } from './onboarding-training-rules';
import { useState } from 'react';

export function OnboardingTraining({draft,change}:{draft:Routine;change:(draft:Routine)=>void}) {
 const c=useComplete();const [adding,setAdding]=useState(false);
 const library=[...exercises,...c.customExercises];
 return <div className="onboarding-training">
  <label className="e-field">Nome da rotina<input value={draft.name} onChange={e=>change({...draft,name:e.target.value})}/></label>
  {draft.exercises.map((ex,index)=><section key={`${ex.id}-${index}`} className="onboarding-training-ex">
   <div className="onboarding-training-title"><strong>{library.find(v=>v.id===ex.id)?.nome??ex.id}</strong><Button variant="tool" size="touch" aria-label={`Remover exercício ${index+1}`} onClick={()=>change({...draft,exercises:draft.exercises.filter((_,i)=>i!==index)})}><Minus/></Button></div>
   <div className="c-form-grid">
    <label className="e-field">Séries<WorkoutNumber min="1" max="12" value={ex.sets.length} onChange={value=>change({...draft,exercises:draft.exercises.map((x,i)=>i===index?{...x,sets:Array.from({length:Math.min(12,Math.max(1,Math.floor(value)))},()=>({...x.sets[0]??onboardingExercise(x.id).sets[0],kg:x.sets[0]?.kg??0,reps:x.sets[0]?.reps??10,done:false,type:'' as const,rpe:8}))}:x)})}/></label>
    <label className="e-field">Repetições<WorkoutNumber min="0" value={ex.sets[0]?.reps??10} onChange={value=>change({...draft,exercises:draft.exercises.map((x,i)=>i===index?{...x,sets:x.sets.map(s=>({...s,reps:value}))}:x)})}/></label>
    <label className="e-field">Carga · kg<WorkoutNumber inputMode="decimal" min="0" value={ex.sets[0]?.kg??0} onChange={value=>change({...draft,exercises:draft.exercises.map((x,i)=>i===index?{...x,sets:x.sets.map(s=>({...s,kg:value}))}:x)})}/></label>
    <ExerciseRest label={`Descanso exercício ${index+1} · segundos`} value={ex.rest} onChange={value=>change({...draft,exercises:draft.exercises.map((x,i)=>i===index?{...x,rest:value}:x)})}/>
   </div>
  </section>)}
  <Button variant="tool" size="touch" className="e-wide e-outline" onClick={()=>setAdding(true)}><Plus/>Adicionar exercício</Button>
  <Sheet className="onboarding-sheet onboarding-nested" title="Adicionar exercício" open={adding} close={()=>setAdding(false)}><div className="ob-nested-body"><ExerciseLibrary onSelect={ex=>{change({...draft,exercises:[...draft.exercises,onboardingExercise(ex.id)]});setAdding(false);}}/></div></Sheet>
 </div>;
}