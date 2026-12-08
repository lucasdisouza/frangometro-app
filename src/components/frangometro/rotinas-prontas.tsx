import { Button } from '@/components/ui/button';
import { exercises } from './complete-data';
import { modelosTreino, type ModeloTreino } from './rotinas-prontas-modelos';

const nomeDe = (id: string) => exercises.find(e => e.id === id)?.nome ?? id;

/** Lista de treinos prontos. Escolher um só acrescenta rotinas; as que a pessoa já tem ficam como estão. */
export function RotinasProntas({ onEscolher }: { onEscolher: (modelo: ModeloTreino) => void }) {
 return <div className="rotinas-prontas">
  <p className="e-muted">Escolha um modelo. Ele entra em Minhas rotinas, e você ajusta exercícios, séries e cargas quando quiser.</p>
  {modelosTreino.map(m => <article className="rotina-pronta" key={m.id}>
   <h3>{m.nome}</h3>
   <p>{m.para}</p>
   <p className="e-muted">{m.frequencia}.</p>
   {m.dias.map(d => <details key={d.nome}><summary>{d.nome} · {d.itens.length} exercícios</summary><ul>{d.itens.map(([id, series, min, max]) => <li key={id}>{nomeDe(id)} · {series}x {min}–{max}</li>)}</ul></details>)}
   <Button variant="app" size="touch" className="e-wide" onClick={() => onEscolher(m)}>{m.dias.length > 1 ? `Adicionar as ${m.dias.length} rotinas` : 'Adicionar rotina'}</Button>
  </article>)}
 </div>;
}

