import { useEffect, useState } from 'react';
import { storagePrefix } from './local-state';
import { markUnsynced } from './sync-merge';
import { configPristine, emptyReminderConfig, mergeLegacyReminders, normalizeReminderConfig, type ReminderConfig } from '@/lib/reminder-rules';

// Configuração ÚNICA de lembretes: documento sincronizado `reminders`.
// Push (app fechado) lê o espelho no servidor; dentro do app é fallback dela.
export const REMINDERS_KEY = 'reminders';
const LEGACY_IN_APP_KEY = `${storagePrefix}in-app-reminders`;
const MIGRATED_KEY = `${storagePrefix}reminders-migrated`;
const EVENT = 'frango-reminders';
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bahia'; } catch { return 'America/Bahia'; } };
function readRaw(): unknown { try { const v = localStorage.getItem(storagePrefix + REMINDERS_KEY); return v ? JSON.parse(v) : null; } catch { return null; } }
export function readReminderConfig(): ReminderConfig {
  const raw = readRaw();
  if (raw) return normalizeReminderConfig(raw);
  // Primeira vez no sistema único: junta a configuração antiga de dentro do app.
  try {
    if (!localStorage.getItem(MIGRATED_KEY)) {
      const legacy = localStorage.getItem(LEGACY_IN_APP_KEY);
      if (legacy) return mergeLegacyReminders(null, JSON.parse(legacy));
    }
  } catch { /* segue no padrão desligado */ }
  return emptyReminderConfig(zone());
}
export function writeReminderConfig(config: ReminderConfig) {
  try {
    localStorage.setItem(storagePrefix + REMINDERS_KEY, JSON.stringify(config));
    localStorage.setItem(MIGRATED_KEY, '1');
    markUnsynced(localStorage, [REMINDERS_KEY]);
  } catch { window.dispatchEvent(new CustomEvent('frango-storage-error')); }
  window.dispatchEvent(new CustomEvent('frango-doc-changed', { detail: { key: REMINDERS_KEY } }));
  window.dispatchEvent(new Event(EVENT));
}
export function useReminderConfig() {
  const [config, setConfig] = useState<ReminderConfig>(() => emptyReminderConfig());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => { setConfig(readReminderConfig()); setReady(true); };
    load();
    window.addEventListener(EVENT, load);
    window.addEventListener('storage', load);
    const replaced = (e: Event) => { if ((e as CustomEvent<{ key: string }>).detail?.key === REMINDERS_KEY) load(); };
    window.addEventListener('frango-doc-replaced', replaced);
    return () => { window.removeEventListener(EVENT, load); window.removeEventListener('storage', load); window.removeEventListener('frango-doc-replaced', replaced); };
  }, []);
  const save = (next: ReminderConfig) => { setConfig(next); writeReminderConfig(next); };
  return [config, save, ready] as const;
}
export { configPristine };
