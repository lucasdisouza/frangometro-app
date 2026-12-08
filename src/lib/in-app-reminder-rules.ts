// Lembretes dentro do app (sem conta, só neste aparelho). Regras puras e testadas.
import { inQuiet, localParts } from './reminder-rules';

export type InAppKind = 'agua' | 'refeicao' | 'treino';
export type InAppPref = { on: boolean; time: string };
export type InAppPrefs = Record<InAppKind, InAppPref>;
export type InAppShown = { date: string; kinds: InAppKind[] };

export const IN_APP_KINDS: InAppKind[] = ['agua', 'refeicao', 'treino'];
export const IN_APP_LABELS: Record<InAppKind, string> = { agua: 'Água', refeicao: 'Refeição', treino: 'Treino' };
export const IN_APP_DEFAULTS: InAppPrefs = {
  agua: { on: false, time: '10:00' },
  refeicao: { on: false, time: '12:00' },
  treino: { on: false, time: '18:00' },
};
export const IN_APP_TEXTS: Record<InAppKind, { line: string; action: string; path: '/' | '/comer' | '/treino' }> = {
  agua: { line: 'A garrafa mandou lembrança. Um gole conta.', action: 'Beber água', path: '/' },
  refeicao: { line: 'Hora de anotar a refeição. Sem julgamento, só registro.', action: 'Anotar refeição', path: '/comer' },
  treino: { line: 'O halter perguntou de você. Vale até treino curto.', action: 'Ver treino', path: '/treino' },
};

export const validTime = (t: unknown): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Aceita qualquer coisa guardada no aparelho e devolve preferências válidas (desligadas por padrão). */
export function normalizeInAppPrefs(raw: unknown): InAppPrefs {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Record<string, Partial<InAppPref> | undefined>;
  const out = {} as InAppPrefs;
  for (const k of IN_APP_KINDS) {
    const v = src[k];
    out[k] = { on: v?.on === true, time: validTime(v?.time) ? v.time : IN_APP_DEFAULTS[k].time };
  }
  return out;
}

/** Qual lembrete mostrar agora, um por vez: ligado, horário já passou hoje, fora do silêncio 22h–7h, ainda não mostrado hoje e não cumprido. */
export function dueInApp(o: { now: Date; timeZone?: string; prefs: InAppPrefs; shown: InAppShown | null; done?: Partial<Record<InAppKind, boolean>> }): InAppKind | null {
  const l = localParts(o.now, o.timeZone || 'America/Bahia');
  if (inQuiet(l.hour)) return null;
  const already = o.shown?.date === l.date ? o.shown.kinds : [];
  for (const k of IN_APP_KINDS) {
    const p = o.prefs[k];
    if (!p?.on || !validTime(p.time) || already.includes(k) || o.done?.[k]) continue;
    if (l.minutes >= toMinutes(p.time)) return k;
  }
  return null;
}

/** Marca um lembrete como mostrado hoje (zera ao virar o dia). */
export function markShown(shown: InAppShown | null, kind: InAppKind, date: string): InAppShown {
  const kinds = shown?.date === date ? shown.kinds : [];
  return { date, kinds: kinds.includes(kind) ? kinds : [...kinds, kind] };
}
