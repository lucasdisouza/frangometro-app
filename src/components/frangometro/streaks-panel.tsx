import { useMemo } from 'react';
import { Award, Flame, Lock } from 'lucide-react';
import { useComplete } from './complete-state';
import { useGoalData } from './goals-taf';
import { goalView, normalizeGoal } from './goal-rules';
import { achievements, streaks } from './streak-rules';

/** Sequências (atual e recorde) e conquistas, calculadas do que você já registra. */
export function StreaksPanel() {
  const c = useComplete(); const d = useGoalData();
  const goalsDone = useMemo(() => c.goals.map(normalizeGoal).filter(g => goalView(g, d, c.today).status === 'done').length, [c.goals, d, c.today]);
  const list = useMemo(() => streaks(d, c.today), [d, c.today]);
  const badges = useMemo(() => achievements(d, c.today, { goalsDone }), [d, c.today, goalsDone]);
  const won = badges.filter(b => b.done).length;
  return <section className="streaks-panel" aria-label="Sequências e conquistas">
    <div className="streaks-head"><h3><Flame size={18} /> Sequências</h3></div>
    <div className="streak-grid">{list.map(s => <div className="streak-tile" key={s.id} data-on={s.current > 0} title={s.hint}>
      <span>{s.label}</span><strong>{s.current}<small> {s.unit}</small></strong><em>Recorde {s.best}</em>
    </div>)}</div>
    <p className="streak-note">Treino conta semanas com 3+ dias; os outros contam dias. Hoje entra assim que você bate.</p>
    <details className="achievements"><summary><Award size={18} /> Conquistas · {won} de {badges.length}</summary>
      <ul>{badges.map(b => <li key={b.id} data-done={b.done}>
        <i aria-hidden="true">{b.done ? <Award size={18} /> : <Lock size={16} />}</i>
        <span><strong>{b.label}</strong><small>{b.detail}</small>{!b.done && <progress max={b.target} value={b.value} aria-label={`${b.label}: ${b.value} de ${b.target}`} />}</span>
        <b>{b.done ? 'Feito' : `${b.value}/${b.target}`}</b>
      </li>)}</ul>
    </details>
  </section>;
}
