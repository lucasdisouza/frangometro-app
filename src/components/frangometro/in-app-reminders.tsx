import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { storagePrefix } from './local-state';
import { useFrango } from './state';
import { useComplete } from './complete-state';
import { dueInApp, IN_APP_KINDS, IN_APP_LABELS, IN_APP_TEXTS, markShown, normalizeInAppPrefs, validTime, type InAppKind, type InAppPrefs, type InAppShown } from '@/lib/in-app-reminder-rules';
import { localParts } from '@/lib/reminder-rules';

// Preferências só deste aparelho; não entram na conta nem na sincronização.
const PREFS_KEY = `${storagePrefix}in-app-reminders`;
const SHOWN_KEY = `${storagePrefix}in-app-reminders-shown`;
const EVENT = 'frango-in-app-reminders';
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bahia'; } catch { return 'America/Bahia'; } };
function read<T>(key: string): T | null { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : null; } catch { return null; } }

export function useInAppPrefs() {
  const [prefs, setState] = useState<InAppPrefs>(() => normalizeInAppPrefs(null));
  useEffect(() => { const load = () => setState(normalizeInAppPrefs(read(PREFS_KEY))); load(); window.addEventListener(EVENT, load); window.addEventListener('storage', load); return () => { window.removeEventListener(EVENT, load); window.removeEventListener('storage', load); }; }, []);
  const save = (next: InAppPrefs) => { setState(next); try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* sem espaço: segue só nesta sessão */ } window.dispatchEvent(new Event(EVENT)); };
  return [prefs, save] as const;
}

export function InAppReminders() {
  const [prefs, save] = useInAppPrefs();
  return <section className="section-space in-app-reminders" aria-labelledby="in-app-title">
    <h4 id="in-app-title">Lembretes dentro do app</h4>
    <p className="e-muted">Funcionam sem conta, só neste aparelho, enquanto o app está aberto. Desligados por padrão; nada entre 22h e 7h.</p>
    {IN_APP_KINDS.map(k => <fieldset key={k} className="section-space"><legend className="e-label">{IN_APP_LABELS[k]}</legend>
      <label className="c-checkbox"><input type="checkbox" checked={prefs[k].on} onChange={e => save({ ...prefs, [k]: { ...prefs[k], on: e.target.checked } })} />Ligado</label>
      <label className="e-field">Horário<input type="time" aria-label={`Horário · ${IN_APP_LABELS[k]}`} value={prefs[k].time} onChange={e => { if (validTime(e.target.value)) save({ ...prefs, [k]: { ...prefs[k], time: e.target.value } }); }} /></label>
    </fieldset>)}
  </section>;
}

export function InAppReminderBanner() {
  const [prefs] = useInAppPrefs(); const s = useFrango(); const c = useComplete();
  const [current, setCurrent] = useState<InAppKind | null>(null);
  const done = { agua: s.water >= c.profile.water && c.profile.water > 0, treino: c.todayWorkouts.length > 0 };
  useEffect(() => {
    const check = () => { if (document.hidden) return; setCurrent(v => v ?? dueInApp({ now: new Date(), timeZone: zone(), prefs, shown: read<InAppShown>(SHOWN_KEY), done })); };
    check(); const t = setInterval(check, 30000); document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, [prefs, done.agua, done.treino]);
  if (!current) return null;
  const close = () => { try { localStorage.setItem(SHOWN_KEY, JSON.stringify(markShown(read<InAppShown>(SHOWN_KEY), current, localParts(new Date(), zone()).date))); } catch { /* ignore */ } setCurrent(null); };
  const text = IN_APP_TEXTS[current];
  return <aside className="in-app-banner" role="status" aria-label={`Lembrete · ${IN_APP_LABELS[current]}`}>
    <p><span className="e-label">LEMBRETE · {IN_APP_LABELS[current].toUpperCase()}</span>{text.line}</p>
    <div className="action-row">{current === 'agua' ? <Button variant="app" size="touch" onClick={() => { s.drink(); close(); }}>{text.action}</Button> : <Button asChild variant="app" size="touch" onClick={close}><Link to={text.path}>{text.action}</Link></Button>}<Button variant="tool" size="touch" className="e-outline" onClick={close}>Agora não</Button></div>
  </aside>;
}
