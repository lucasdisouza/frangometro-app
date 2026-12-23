import { useState } from 'react';
import { Pencil, Plus, Trash2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useComplete } from './complete-state';
import { Sheet } from './electric-parts';
import { HevyImport } from './hevy-import';
import { OnboardingTraining } from './onboarding-training';
import type { Routine } from './complete-data';
import { isReservedRoutineName, RESERVED_ROUTINE_NAME_ERROR } from './onboarding-schedule-rules';

/** Tela "Suas rotinas": criar quantas quiser, editar, remover e importar do Hevy. */
export function OnboardingRoutines() {
  const c = useComplete();
  const [draft, setDraft] = useState<Routine | null>(null);
  const [error, setError] = useState('');
  const [hevy, setHevy] = useState(false);
  const save = () => {
    if (!draft) return;
    if (!draft.name.trim() || !draft.exercises.length) { setError('Dê um nome e adicione pelo menos um exercício.'); return; }
    if (isReservedRoutineName(draft.name)) { setError(RESERVED_ROUTINE_NAME_ERROR); return; }
    const exists = c.routines.some(r => r.id === draft.id);
    c.setRoutines(exists ? c.routines.map(r => r.id === draft.id ? draft : r) : [...c.routines, { ...draft, name: draft.name.trim() }]);
    setDraft(null); setError('');
  };
  const blank = (): Routine => ({ id: crypto.randomUUID(), name: `Rotina ${String.fromCharCode(65 + (c.routines.length % 26))}`, exercises: [] });
  return <div className="ob-routines">
    {c.routines.length === 0 && <p className="ob-sub">Nenhuma rotina ainda. Crie a sua ou importe do Hevy.</p>}
    <ul className="ob-routine-list">{c.routines.map(r => <li key={r.id} className="ob-routine"><span><strong>{r.name}</strong><small>{r.exercises.length} {r.exercises.length === 1 ? "exercício" : "exercícios"}</small></span>
      <Button variant="tool" size="touch" aria-label={`Editar ${r.name}`} onClick={() => { setDraft(structuredClone(r)); setError(''); }}><Pencil /></Button>
      <Button variant="tool" size="touch" aria-label={`Remover ${r.name}`} onClick={() => c.setRoutines(c.routines.filter(x => x.id !== r.id))}><Trash2 /></Button></li>)}</ul>
    <div className="ob-routine-actions">
      <Button variant="app" size="touch" className="e-wide" onClick={() => { setDraft(blank()); setError(''); }}><Plus />Criar rotina</Button>
      <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => setHevy(true)}><Download />Importar do Hevy</Button>
    </div>
    <Sheet className="onboarding-sheet onboarding-nested" title={c.routines.some(r => r.id === draft?.id) ? "Editar rotina" : "Nova rotina"} open={!!draft} close={() => { setDraft(null); setError(''); }}
      footer={<>{error && <p role="alert" className="e-auth-error">{error}</p>}<Button variant="app" size="touch" className="e-wide" onClick={save}>Salvar rotina</Button></>}>
      <div className="ob-nested-body">{draft && <OnboardingTraining draft={draft} change={setDraft} />}</div>
    </Sheet>
    <Sheet className="onboarding-sheet onboarding-nested" title="Importar do Hevy" open={hevy} close={() => setHevy(false)}><div className="ob-nested-body"><HevyImport /></div></Sheet>
  </div>;
}
