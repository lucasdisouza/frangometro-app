import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { PopDialog } from './pop-dialog';
import { useJournal } from './journal-state';
import { useFrango } from './state';
import { activityKinds } from './activity-rules';
import { backupDeleted, deleteActivity, editActivity, isStravaRecord, parseDetails, validEdit } from './activity-edit-rules';

const localInput = (iso: string) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

// Editar (manual) e apagar/ocultar (manual ou Strava) uma atividade do dia.
export function ActivityTools({ id, name }: { id: string; name: string }) {
  const j = useJournal(); const s = useFrango();
  const rec = j.records.find(r => r.id === id && r.kind === 'activity');
  const [edit, setEdit] = useState(false); const [ask, setAsk] = useState(false);
  const [f, setF] = useState({ name: '', minutes: '', km: '', kcal: '', at: '', note: '' });
  if (!rec) return null;
  const strava = isStravaRecord(rec as typeof rec & { legacyId?: string });
  const d = parseDetails(rec.details);
  const hasKm = activityKinds.find(k => k.name === rec.name)?.distance ?? ((d.distance ?? d.km) != null);
  function open() { const km = d.distance ?? d.km; setF({ name: rec!.name, minutes: String(rec!.value), km: typeof km === 'number' ? String(km) : '', kcal: typeof d.kcal === 'number' ? String(Math.round(d.kcal)) : '', at: localInput(rec!.at), note: rec!.text ?? '' }); setEdit(true); }
  const draft = { name: f.name, minutes: Number(f.minutes), km: f.km.trim() === '' ? null : Number(f.km), kcal: f.kcal.trim() === '' ? null : Number(f.kcal), at: f.at };
  const full = { ...draft, note: f.note };
  function save() { if (!validEdit(full)) return; j.setRecords(v => editActivity(v, id, full)); setEdit(false); s.setNotice('Atividade corrigida.'); }
  function remove() {
    const out = deleteActivity(j.records, id);
    if (out.removed) backupDeleted(out.removed);
    j.setRecords(v => deleteActivity(v, id).records); setAsk(false);
    s.setNotice(out.hidden ? 'Atividade ocultada. O Strava não foi alterado.' : 'Atividade apagada.');
  }
  return <span className="act-tools">
    {!strava && <Button variant="tool" size="touch" className="act-tool" aria-label={`Editar ${name}`} onClick={open}><Pencil aria-hidden="true" /></Button>}
    <Button variant="tool" size="touch" className="act-tool" aria-label={`${strava ? 'Ocultar' : 'Apagar'} ${name}`} onClick={() => setAsk(true)}><Trash2 aria-hidden="true" /></Button>
    <Sheet title="Corrigir atividade" open={edit} close={() => setEdit(false)}>
      <label className="e-field">Nome<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label className="e-field">Duração · minutos<input type="number" min="1" inputMode="numeric" value={f.minutes} onChange={e => setF({ ...f, minutes: e.target.value })} /></label>
      {hasKm && <label className="e-field">Distância · km · opcional<input type="number" min="0" step="any" inputMode="decimal" value={f.km} onChange={e => setF({ ...f, km: e.target.value })} /></label>}
      <label className="e-field">Calorias · kcal<input type="number" min="0" inputMode="numeric" value={f.kcal} onChange={e => setF({ ...f, kcal: e.target.value })} /></label>
      <label className="e-field">Data e hora<input type="datetime-local" value={f.at} onChange={e => setF({ ...f, at: e.target.value })} /></label>
      <label className="e-field">Anotação · opcional<input value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></label>
      <Button variant="app" size="touch" className="e-wide" disabled={!validEdit(full)} onClick={save}>Salvar correção</Button>
    </Sheet>
    <PopDialog title={strava ? 'Ocultar atividade?' : 'Apagar atividade?'} open={ask} close={() => setAsk(false)}>
      <p className="e-pop-text">{strava ? 'Ela some do app e dos cálculos. O Strava não é alterado.' : 'Ela sai dos cálculos do dia. Guardo uma cópia de segurança neste aparelho.'}</p>
      <Button variant="app" size="touch" className="e-wide e-pop-danger" onClick={remove}>{strava ? 'Sim, ocultar' : 'Sim, apagar'}</Button>
      <Button variant="tool" size="touch" className="e-wide" onClick={() => setAsk(false)}>Manter</Button>
    </PopDialog>
  </span>;
}
