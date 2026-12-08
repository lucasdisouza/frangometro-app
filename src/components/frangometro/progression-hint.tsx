import { TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { WorkoutExercise } from './complete-data';
import { useComplete } from './complete-state';
import { useLocalState } from './local-state';
import { applyProgression, applyStallLoad, applyStallReps, progressionSuggestion, stallSuggestion } from './progression-rules';

// Sugestão de aumentar a carga (progressão dupla) no começo do exercício, com aceitar ou ignorar.
// Nasce de um padrão de treinos (topo da faixa ou travado), nunca de um treino isolado.
const fmt = (n: number) => String(n).replace('.', ',');
export function ProgressionHint({ exercise, equipment, onApply }: { exercise: WorkoutExercise; equipment: string; onApply: (next: WorkoutExercise) => void }) {
  const c = useComplete();
  const [dismissed, setDismissed] = useLocalState<Record<string, string>>('progression-dismissed', {});
  const p = progressionSuggestion(c.history, exercise, equipment, c.profile.step);
  const stall = p ? null : stallSuggestion(c.history, exercise, equipment, c.profile.step);
  const untouched = exercise.sets.some(s => !s.done && s.type !== 'W');
  if (!untouched) return null;
  const dismiss = (ref: string) => setDismissed(d => ({ ...d, [exercise.id]: ref }));
  if (stall && dismissed[exercise.id] !== stall.ref) {
    return <div className="hv-progression" role="status"><TrendingUp /><span>{stall.sessions} treinos seguidos com {fmt(stall.kg)} kg e as mesmas repetições. Que tal mais 1 repetição, ou {fmt(stall.altKg)} kg × {stall.reps0}?</span><Button variant="app" size="touch" onClick={() => { onApply(applyStallReps(exercise, stall)); dismiss(stall.ref); }}>+1 rep</Button><Button variant="app" size="touch" onClick={() => { onApply(applyStallLoad(exercise, stall)); dismiss(stall.ref); }}>{fmt(stall.altKg)} kg</Button><Button variant="tool" size="touch" onClick={() => dismiss(stall.ref)}>Ignorar</Button></div>;
  }
  if (!p || dismissed[exercise.id] === p.ref) return null;
  return <div className="hv-progression" role="status"><TrendingUp /><span>Bateu {exercise.max} reps em todas as séries nos últimos {p.sessions} treinos com {fmt(p.from)} kg. Que tal {fmt(p.kg)} kg × {p.reps}?</span><Button variant="app" size="touch" onClick={() => { onApply(applyProgression(exercise, p)); dismiss(p.ref); }}>Aceitar</Button><Button variant="tool" size="touch" onClick={() => dismiss(p.ref)}>Ignorar</Button></div>;
}
