import type { Routine, WorkoutExercise } from './complete-data';
import type { TrainingPlan } from './training-plan';

export function onboardingExercise(id: string): WorkoutExercise {
 return {id,sets:[{kg:0,reps:10,done:false,type:'',rpe:8}],rest:90,min:8,max:12,note:''};
}
export function confirmOnboardingRoutine(routines: Routine[], plan: TrainingPlan, draft: Routine, days: string[]) {
 if (!draft.name.trim() || !draft.exercises.length) return null;
 return {routines:[...routines,draft],plan:plan.days.length?plan:{...plan,days:days.length?days:[]}};
}