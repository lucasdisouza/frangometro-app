import { Mountain } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { WorkoutExercise } from './complete-data';
import { useComplete } from './complete-state';
import { useLocalState } from './local-state';
import { applyDeload, plateauSuggestion, progressionSuggestion, stallSuggestion } from './progression-rules';

// Aviso de platô: a carga travou por 3 treinos. Sugere uma semana mais leve; a pessoa aceita ou ignora.
export function PlateauHint({ exercise, equipment, onApply }: { exercise: WorkoutExercise; equipment: string; onApply: (next: WorkoutExercise) => void }) {
  const c = useComplete();
  const [dismissed, setDismissed] = useLocalState<Record<string, string>>('plateau-dismissed', {});
  const [progDismissed] = useLocalState<Record<string, string>>('progression-dismissed', {});
  if (progressionSuggestion(c.history, exercise, equipment, c.profile.step)) return null;
  // O aviso de "travou, +1 rep" vem primeiro; a semana leve só aparece depois que a pessoa o dispensa.
  const stall = stallSuggestion(c.history, exercise, equipment, c.profile.step);
  if (stall && progDismissed[exercise.id] !== stall.ref) return null;
  const p = plateauSuggestion(c.history, exercise.id, equipment, c.profile.step);
  if (!p || dismissed[exercise.id] === p.ref) return null;
  if (!exercise.sets.some(s => !s.done && s.type !== 'W')) return null;
  const dismiss = () => setDismissed(d => ({ ...d, [exercise.id]: p.ref }));
  return <div className="hv-progression hv-plateau" role="status"><Mountain /><span>Travou aqui: {p.sessions} treinos sem passar de {p.kg} kg × {p.reps}. Acontece com todo mundo. Uma semana mais leve costuma destravar: {p.deloadKg} kg hoje e volta a subir no próximo.</span><Button variant="app" size="touch" onClick={() => { onApply(applyDeload(exercise, p)); dismiss(); }}>Usar {p.deloadKg} kg</Button><Button variant="tool" size="touch" onClick={dismiss}>Ignorar</Button></div>;
}
