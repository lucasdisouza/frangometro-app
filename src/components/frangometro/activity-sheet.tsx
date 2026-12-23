import { Sheet } from './electric-parts';
import { useState } from 'react';
import { Anchor, Bike, Check, CircleDot, Flame, Footprints, Mountain, Music, Orbit, Plus, Repeat, Search, Sun, Swords, Trophy, Waves, Wind } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { useComplete } from './complete-state';
import { activityKinds, estimateCalories, paceLabel, type ActivityKind } from './activity-rules';

const icons: Record<string, typeof Footprints> = {
 'Caminhada': Footprints, 'Corrida': Flame, 'Bike': Bike, 'Patins': Wind, 'Natação': Waves,
 'Futebol': Trophy, 'Beach tennis': Sun, 'Vôlei': CircleDot, 'Basquete': CircleDot, 'Tênis': CircleDot,
 'Lutas': Swords, 'Dança': Music, 'Pular corda': Repeat, 'Trilha': Mountain, 'Remo': Anchor, 'Elíptico': Orbit, 'Outra': Plus,
};
const effortLabels = ['Muito leve', 'Leve', 'Moderado', 'Forte', 'Máximo'];

export function ActivitySheet({ close }: { close: () => void }) {
 const s = useFrango(); const j = useJournal(); const c = useComplete();
 const [query, setQuery] = useState(''); const [kind, setKind] = useState<ActivityKind | null>(null); const [custom, setCustom] = useState('');
 const [minutes, setMinutes] = useState('30'); const [km, setKm] = useState(''); const [effort, setEffort] = useState(3);
 const [note, setNote] = useState(''); const [when, setWhen] = useState(() => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); });
 const [kcal, setKcal] = useState<number | null>(null); const [saved, setSaved] = useState(false);const [details,setDetails]=useState(false);
 const list = activityKinds.filter(a => a.name.toLowerCase().includes(query.trim().toLowerCase()));
 const name = kind?.name === 'Outra' ? custom.trim() : (kind?.name ?? '');
 const duration = Number(minutes); const distance = Number(km);
 const weight = c.baseData.weight ?? s.weight ?? 70;
 const estimated = kind ? estimateCalories(kind.met, weight, duration, effort) : 0;
 const shown = kcal ?? estimated;
 const pace = kind?.distance ? paceLabel(duration, distance) : null;
 function register() {
  if (!kind || !name || !Number.isFinite(duration) || duration <= 0 || saved) return;
  const at = new Date(when);
  j.record('activity', name, duration, 'min', {
   at: Number.isFinite(at.getTime()) ? at.toISOString() : new Date().toISOString(),
   ...(note.trim() ? { text: note.trim() } : {}),
   details: JSON.stringify({ km: kind.distance && distance > 0 ? distance : null, kcal: shown, effort }),
  });
  setSaved(true);
  s.setNotice(`${name}, ${duration} min. Até o sofá pediu um tempo.`);
  setTimeout(close, 1500);
 }
 if (!kind) return <>
  <label className="e-field">Atividade<input value={query} placeholder="Caminhada, futebol, dança…" onChange={e => setQuery(e.target.value)} /></label>
  <div className="activity-grid" role="listbox" aria-label="Atividades">
   {list.slice(0,6).map(a => { const Icon = icons[a.name] ?? Plus; return <Button key={a.name} variant="tool" size="touch" role="option" aria-selected={false} onClick={() => setKind(a)}><Icon /><span>{a.name}</span></Button>; })}
   {!list.length && <p className="c-empty">Nenhuma atividade com esse nome.</p>}{!list.some(a=>a.name==='Outra')&&<Button variant="tool" size="touch" onClick={()=>setKind(activityKinds.find(a=>a.name==='Outra')??list[0]??null)}><Plus/><span>Outra (nome livre)</span></Button>}
  </div>
 </>;
 return <>
  <Button variant="tool" size="touch" className="e-outline hv-back" onClick={() => setKind(null)}>Voltar</Button>
  {kind.name === 'Outra' && <label className="e-field">Nome da atividade<input required value={custom} placeholder="Ex.: Slackline" onChange={e => setCustom(e.target.value)} /></label>}
  <label className="e-field">Duração · minutos<input type="number" min="1" value={minutes} onChange={e => { setMinutes(e.target.value); setKcal(null); }} /></label>
  {kind.distance && <label className="e-field">Distância · km · opcional<input type="number" min="0" step="any" inputMode="decimal" value={km} onChange={e => setKm(e.target.value)} /></label>}
  <span className="e-label">ESFORÇO · {effortLabels[effort - 1]}</span>
  <div className="e-chips" role="radiogroup" aria-label="Esforço de 1 a 5">{[1, 2, 3, 4, 5].map(n => <Button key={n} variant="tool" size="touch" role="radio" aria-checked={effort === n} data-active={effort === n} onClick={() => { setEffort(n); setKcal(null); }}>{n}</Button>)}</div>
  <Button variant="tool" size="touch" className="e-wide e-outline" onClick={()=>setDetails(true)}>Detalhes</Button><Sheet title="Detalhes" open={details} close={()=>setDetails(false)}>  <label className="e-field">Data e hora<input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} /></label>
  <label className="e-field">Anotação · opcional<input value={note} placeholder="Como foi?" onChange={e => setNote(e.target.value)} /></label>
  <label className="e-field">Calorias · estimativa<div className="activity-kcal"><input type="number" min="0" aria-label="Calorias estimadas" value={shown} onChange={e => setKcal(Number(e.target.value))} /><span>~{estimated} kcal (estimativa){pace ? ` · pace ${pace}` : ''}</span></div></label>
<Button variant="app" size="touch" className="e-wide" onClick={()=>setDetails(false)}>Salvar</Button></Sheet>
  <Button variant="app" size="touch" className="e-wide" disabled={!name || !Number.isFinite(duration) || duration <= 0 || saved} onClick={register}>{saved ? <><Check />Registrada</> : 'Registrar atividade'}</Button>
 </>;
}
