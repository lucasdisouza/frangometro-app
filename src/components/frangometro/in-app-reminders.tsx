import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { storagePrefix } from './local-state';
import { useFrango } from './state';
import { useComplete } from './complete-state';
import { useReminderConfig } from './reminders-store';
import { dueInAppReminder, LABELS, localParts, markReminderShown, REMINDER_ACTIONS, TEXTS, type ReminderKind, type ReminderShown } from '@/lib/reminder-rules';

// Entrega dentro do app: fallback do sistema único de lembretes (mesma
// configuração do push), para quando o app está aberto. Sem configuração própria.
const SHOWN_KEY = `${storagePrefix}reminders-shown`;
function readShown(): ReminderShown | null { try { const v = localStorage.getItem(SHOWN_KEY); return v ? JSON.parse(v) as ReminderShown : null; } catch { return null; } }

export function InAppReminderBanner() {
  const [config] = useReminderConfig(); const s = useFrango(); const c = useComplete();
  const [current, setCurrent] = useState<ReminderKind | null>(null);
  const done = {
    agua: s.water >= c.profile.water && c.profile.water > 0,
    treino: c.todayWorkouts.length > 0,
    refeicoes: s.selectedDate === c.today && s.meals.length > 0,
  };
  useEffect(() => {
    const check = () => { if (document.hidden) return; setCurrent(v => v ?? dueInAppReminder({ now: new Date(), config, shown: readShown(), done })); };
    check(); const t = setInterval(check, 30000); document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, [config, done.agua, done.treino, done.refeicoes]);
  if (!current) return null;
  const close = () => { try { localStorage.setItem(SHOWN_KEY, JSON.stringify(markReminderShown(readShown(), current, localParts(new Date(), config.timezone).date))); } catch { /* ignore */ } setCurrent(null); };
  const text = TEXTS[current];
  return <aside className="in-app-banner" role="status" aria-label={`Lembrete · ${LABELS[current]}`}>
    <p><span className="e-label">LEMBRETE · {LABELS[current].toUpperCase()}</span>{text.body}</p>
    <div className="action-row">{current === 'agua' ? <Button variant="app" size="touch" onClick={() => { s.drink(); close(); }}>{REMINDER_ACTIONS[current]}</Button> : <Button asChild variant="app" size="touch" onClick={close}><Link to={text.path}>{REMINDER_ACTIONS[current]}</Link></Button>}<Button variant="tool" size="touch" className="e-outline" onClick={close}>Agora não</Button></div>
  </aside>;
}
