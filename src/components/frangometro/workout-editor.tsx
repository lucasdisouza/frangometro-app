import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InfoText } from './info-text';
import { WorkoutNumber } from './workout-number';
import { exercises as library, type SetEntry, type Workout } from './complete-data';
import { useComplete } from './complete-state';
import { fromLocalInput, moveWorkoutStart, setWorkoutMinutes, toLocalInput, workoutMinutes } from './workout-finish-rules';

const TYPES = ['', 'W', 'D', 'F'] as const;

// Editar um treino já concluído (como o Hevy): nome, data e hora, duração, nota, séries.
export function WorkoutEditor({ workout, onSave }: { workout: Workout; onSave: (w: Workout) => void }) {
  const c = useComplete();
  const [draft, setDraft] = useState<Workout>(() => structuredClone(workout));
  const [when, setWhen] = useState(() => toLocalInput(workout.start));
  const names = [...library, ...c.customExercises];
  const patchSet = (ei: number, si: number, patch: Partial<SetEntry>) => setDraft(d => ({ ...d, exercises: d.exercises.map((e, i) => i === ei ? { ...e, sets: e.sets.map((s, j) => j === si ? { ...s, ...patch } : s) } : e) }));
  const addSet = (ei: number) => setDraft(d => ({ ...d, exercises: d.exercises.map((e, i) => i === ei ? { ...e, sets: [...e.sets, { ...(e.sets.at(-1) ?? { kg: 0, reps: 10, type: '' as const, rpe: 8 }), done: true }] } : e) }));
  const removeSet = (ei: number, si: number) => setDraft(d => ({ ...d, exercises: d.exercises.map((e, i) => i === ei ? { ...e, sets: e.sets.filter((_, j) => j !== si) } : e).filter(e => e.sets.length > 0) }));
  const save = () => {
    const parsed = fromLocalInput(when);
    onSave(parsed === null ? draft : moveWorkoutStart(draft, parsed));
  };
  return <>
    <label className="e-field">Nome<input aria-label="Nome do treino" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
    <label className="e-field">Data e hora de início<input aria-label="Início do treino" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} /></label>
    <label className="e-field">Duração · minutos<WorkoutNumber aria-label="Duração em minutos" min="1" value={workoutMinutes(draft)} onChange={value => setDraft(d => setWorkoutMinutes(d, value))} /></label>
    <label className="e-field">Nota do treino<textarea aria-label="Nota do treino" value={draft.note} onChange={e => setDraft({ ...draft, note: e.target.value })} /></label>
    {draft.exercises.map((e, ei) => <div className="routine-editor-ex" key={`${e.id}-${ei}`}>
      <h3>{names.find(x => x.id === e.id)?.nome ?? e.note ?? e.id}</h3>
      {e.sets.map((s, si) => <div className="workout-edit-set" key={si}>
        <Button variant="tool" size="touch" aria-label={`Tipo série ${ei + 1}-${si + 1}`} onClick={() => patchSet(ei, si, { type: TYPES[(TYPES.indexOf(s.type) + 1) % TYPES.length] ?? '' })}>{s.type || si + 1}</Button>
        <WorkoutNumber inputMode="decimal" min="0" aria-label={`Carga ${ei + 1}-${si + 1}`} value={s.kg} onChange={value => patchSet(ei, si, { kg: value })} />
        <WorkoutNumber inputMode="numeric" min="0" aria-label={`Repetições ${ei + 1}-${si + 1}`} value={s.reps} onChange={value => patchSet(ei, si, { reps: value })} />
        <Button variant="tool" size="touch" aria-label={`Remover série ${ei + 1}-${si + 1}`} onClick={() => removeSet(ei, si)}><Minus /></Button>
      </div>)}
      <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => addSet(ei)}><Plus />Adicionar série</Button>
    </div>)}
    {workout.externalIds?.strava && <InfoText>Este treino já está no Strava. A edição não altera o que já foi enviado.</InfoText>}
    <Button variant="app" size="touch" className="e-wide" onClick={save}>Salvar alterações</Button>
  </>;
}
