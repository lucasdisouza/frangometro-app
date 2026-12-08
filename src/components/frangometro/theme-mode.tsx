import { useEffect, useState } from 'react';
import { useLocalState } from './local-state';

export type ThemePref = 'auto' | 'light' | 'dark';
export const themeOptions: { id: ThemePref; name: string }[] = [
  { id: 'auto', name: 'Automático' },
  { id: 'light', name: 'Claro' },
  { id: 'dark', name: 'Escuro' },
];

// Preferência do aparelho (não sincroniza com a conta): automático segue o sistema.
export function useThemeMode(): { pref: ThemePref; setPref: (v: ThemePref) => void; mode: 'light' | 'dark' } {
  const [pref, setPref] = useLocalState<ThemePref>('theme', 'auto');
  const [system, setSystem] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    const q = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => setSystem(q.matches ? 'dark' : 'light');
    sync();
    q.addEventListener('change', sync);
    return () => q.removeEventListener('change', sync);
  }, []);
  return { pref, setPref, mode: pref === 'auto' ? system : pref };
}

export function ThemePicker({ pref, setPref }: { pref: ThemePref; setPref: (v: ThemePref) => void }) {
  return (
    <section className="theme-picker" aria-label="Aparência">
      <span className="e-label">APARÊNCIA</span>
      <div role="radiogroup" aria-label="Tema do app">
        {themeOptions.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={pref === o.id} data-active={pref === o.id} onClick={() => setPref(o.id)}>
            <i className={`theme-dot theme-dot-${o.id}`} aria-hidden="true" />
            {o.name}
          </button>
        ))}
      </div>
    </section>
  );
}
