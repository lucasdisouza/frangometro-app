import { Button } from '@/components/ui/button';
import type { Exercise } from './complete-data';
import { ExerciseThumb } from './exercise-library';
import { swapSuggestions } from './exercise-swap-rules';

// Aparelho ocupado ou não rolou? Três equivalentes do mesmo músculo, de preferência com outro equipamento.
export function SwapPicker({currentId,inWorkout,library,onPick,onMore}:{currentId:string;inWorkout:string[];library:Exercise[];onPick:(id:string)=>void;onMore:()=>void}) {
 const current=library.find(e=>e.id===currentId);
 const options=swapSuggestions(currentId,inWorkout,library);
 return <div className="swap-picker">
  <p className="swap-intro">{current?`No lugar de ${current.nome}, estes trabalham o mesmo músculo. As séries ficam, só a carga zera.`:'Escolha o exercício novo. As séries ficam, só a carga zera.'}</p>
  {options.map(o=><button type="button" key={o.id} className="swap-option" onClick={()=>onPick(o.id)}><ExerciseThumb exercise={o}/><span><strong>{o.nome}</strong><small>{o.equipamento}{current&&o.equipamento!==current.equipamento?' · outro equipamento':''}</small></span></button>)}
  {!options.length&&<p className="swap-intro">Não achei equivalente direto. Procure na biblioteca.</p>}
  <Button variant="tool" size="touch" className="e-outline e-wide" onClick={onMore}>Ver outros na biblioteca</Button>
 </div>;
}
