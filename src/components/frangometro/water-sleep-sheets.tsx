import { useState } from 'react';
import { Droplets, Minus, Moon, Plus, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import { useComplete } from './complete-state';
import { SLEEP_DEFAULT, SLEEP_STEP, clampSleep, formatSleep, setSleep, sleepFor } from './water-sleep-rules';

const atNow = (date: string) => new Date(`${date}T${new Date().toTimeString().slice(0, 8)}`).toISOString();

export function WaterSheet() {
  const s = useFrango(); const c = useComplete();
  return <div className="e-adjust">
    <p className="e-adjust-value" aria-live="polite"><strong>{(s.water / 1000).toLocaleString('pt-BR')}</strong> litros <small>de {(c.profile.water / 1000).toLocaleString('pt-BR')} L</small></p>
    <div className="e-adjust-row">
      <Button variant="tool" size="touch" className="e-outline" disabled={s.water <= 0} onClick={s.unDrink} aria-label="Tirar 250 ml"><Minus />250 ml</Button>
      <Button variant="app" size="touch" onClick={s.drink} aria-label="Bebi 250 ml"><Plus /><Droplets />250 ml</Button>
    </div>
    <p className="e-muted">Errou o copo? O menos tira o último que você anotou.</p>
  </div>;
}

export function SleepSheet({ close }: { close: () => void }) {
  const s = useFrango(); const j = useJournal();
  const current = sleepFor(j.records, s.selectedDate);
  const [minutes, setMinutes] = useState(current ?? SLEEP_DEFAULT);
  const change = (delta: number) => setMinutes(m => clampSleep(m + delta));
  return <div className="e-adjust">
    <p className="e-adjust-value" aria-live="polite"><Moon /><strong>{formatSleep(minutes)}</strong></p>
    <div className="e-adjust-row">
      <Button variant="tool" size="touch" className="e-outline" disabled={minutes <= 0} onClick={() => change(-SLEEP_STEP)} aria-label="Menos 15 minutos"><Minus />15 min</Button>
      <Button variant="tool" size="touch" className="e-outline" onClick={() => change(SLEEP_STEP)} aria-label="Mais 15 minutos"><Plus />15 min</Button>
    </div>
    <div className="e-adjust-chips" aria-label="Atalhos de horas">{[4, 5, 6, 7, 8, 9].map(h => <Button key={h} variant="tool" size="touch" className="e-outline" aria-pressed={minutes === h * 60} onClick={() => setMinutes(h * 60)}>{h}h</Button>)}</div>
    <Button variant="app" size="touch" className="e-wide" onClick={() => { j.setRecords(v => setSleep(v, s.selectedDate, minutes, atNow(s.selectedDate), crypto.randomUUID())); s.setNotice('Sono anotado. O travesseiro agradece.'); close(); }}><Check />Salvar sono</Button>
    {current !== null && <p className="e-muted">Salvar troca o sono já anotado neste dia ({formatSleep(current)}).</p>}
  </div>;
}
