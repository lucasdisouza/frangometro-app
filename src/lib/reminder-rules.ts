// Regras puras dos lembretes em segundo plano (testadas). Sem rede.
export type ReminderKind = 'agua' | 'refeicoes' | 'treino' | 'peso' | 'relatorio';
export type ReminderType = { on: boolean; time: string; days: number[] };
export type ReminderTypes = Partial<Record<ReminderKind, ReminderType>>;
export const KINDS: ReminderKind[] = ['agua', 'refeicoes', 'treino', 'peso', 'relatorio'];
export const LABELS: Record<ReminderKind, string> = { agua: 'Água', refeicoes: 'Refeições', treino: 'Treino', peso: 'Peso e medidas (semanal)', relatorio: 'Relatório do Rael (domingo)' };
export const DEFAULTS: Record<ReminderKind, ReminderType> = {
  agua: { on: false, time: '10:00', days: [0, 1, 2, 3, 4, 5, 6] },
  refeicoes: { on: false, time: '12:00', days: [0, 1, 2, 3, 4, 5, 6] },
  treino: { on: false, time: '18:00', days: [1, 2, 3, 4, 5] },
  peso: { on: false, time: '08:00', days: [1] },
  relatorio: { on: false, time: '19:00', days: [0] },
};
// Texto curto, sem culpa; peso/corpo neutro porque aparece na tela bloqueada.
export const TEXTS: Record<ReminderKind, { title: string; body: string; path: string; tag: string }> = {
  agua: { title: 'Frangômetro', body: 'A garrafa mandou lembrança. Um gole conta.', path: '/', tag: 'frangometro-lembrete-agua' },
  refeicoes: { title: 'Frangômetro', body: 'Hora de anotar a refeição. Sem julgamento, só registro.', path: '/comer', tag: 'frangometro-lembrete-refeicoes' },
  treino: { title: 'Frangômetro', body: 'O halter perguntou de você. Vale até treino curto.', path: '/treino', tag: 'frangometro-lembrete-treino' },
  peso: { title: 'Frangômetro', body: 'Lembrete semanal de registro.', path: '/evolucao', tag: 'frangometro-lembrete-peso' },
  relatorio: { title: 'Frangômetro', body: 'O Rael fechou a semana. Quer ver?', path: '/', tag: 'frangometro-lembrete-relatorio' },
};
export const MAX_PER_DAY = 4;
export const QUIET_START = 22; export const QUIET_END = 7;
export const WINDOW_MIN = 60;

/** Data/hora local no fuso informado. */
export function localParts(now: Date, timeZone = 'America/Bahia') {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false });
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  const hour = Number(p['hour']) % 24;
  return { date: `${p['year']}-${p['month']}-${p['day']}`, minutes: hour * 60 + Number(p['minute']), hour, weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(String(p['weekday'])) };
}
export function inQuiet(hour: number) { return hour >= QUIET_START || hour < QUIET_END; }

/** Quais lembretes enviar agora. sentToday = tipos já enviados hoje (data local). */
export function dueReminders(o: { now: Date; timeZone?: string; enabled: boolean; types: ReminderTypes; pausedOn?: string | null; sentToday: string[]; windowMin?: number }): ReminderKind[] {
  if (!o.enabled) return [];
  const l = localParts(o.now, o.timeZone || 'America/Bahia');
  if (inQuiet(l.hour) || o.pausedOn === l.date) return [];
  let room = MAX_PER_DAY - o.sentToday.length; const out: ReminderKind[] = [];
  for (const k of KINDS) {
    const t = o.types[k]; if (!t?.on || room <= 0 || o.sentToday.includes(k) || !t.days.includes(l.weekday)) continue;
    const [h, m] = t.time.split(':').map(Number); const at = (h ?? 0) * 60 + (m ?? 0);
    if (l.minutes >= at && l.minutes < at + (o.windowMin ?? WINDOW_MIN)) { out.push(k); room--; }
  }
  return out;
}

// ── Sistema único de lembretes ────────────────────────────────────────────────
// Uma configuração só (documento sincronizado `reminders`): o push com o app
// fechado lê o espelho dela no servidor e o aviso dentro do app é a entrega
// fallback da MESMA configuração, não uma segunda configuração divergente.
export type ReminderConfig = { enabled: boolean; timezone: string; types: Record<ReminderKind, ReminderType>; pausedOn: string | null };
export const emptyReminderConfig = (timezone = 'America/Bahia'): ReminderConfig => ({ enabled: false, timezone, types: structuredClone(DEFAULTS), pausedOn: null });

export const validTime = (t: unknown): t is string => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** Aceita qualquer coisa guardada/sincronizada e devolve configuração válida (desligada por padrão). */
export function normalizeReminderConfig(raw: unknown): ReminderConfig {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<ReminderConfig>;
  const types = {} as Record<ReminderKind, ReminderType>;
  for (const k of KINDS) {
    const t = src.types?.[k];
    types[k] = {
      on: t?.on === true,
      time: validTime(t?.time) ? t.time : DEFAULTS[k].time,
      days: Array.isArray(t?.days) ? [...new Set(t.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [...DEFAULTS[k].days],
    };
  }
  return {
    enabled: src.enabled === true,
    timezone: typeof src.timezone === 'string' && src.timezone ? src.timezone : 'America/Bahia',
    types,
    pausedOn: typeof src.pausedOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(src.pausedOn) ? src.pausedOn : null,
  };
}
export const configPristine = (c: ReminderConfig) => !c.enabled && !c.pausedOn && KINDS.every(k => !c.types[k].on);

/**
 * Migração das duas configurações antigas (push no servidor × dentro do app
 * no aparelho) para a única: ligado se estava ligado em qualquer uma,
 * horário/dias do push quando existiam.
 */
export function mergeLegacyReminders(server: unknown, inApp: unknown): ReminderConfig {
  const base = normalizeReminderConfig(server && typeof server === 'object'
    ? { ...(server as Record<string, unknown>), pausedOn: (server as Record<string, unknown>)['paused_on'] ?? (server as Record<string, unknown>)['pausedOn'] }
    : null);
  const legacy = (inApp && typeof inApp === 'object' ? inApp : {}) as Record<string, { on?: unknown; time?: unknown } | undefined>;
  const map: Record<string, ReminderKind> = { agua: 'agua', refeicao: 'refeicoes', treino: 'treino' };
  for (const [old, kind] of Object.entries(map)) {
    const v = legacy[old];
    if (v?.on === true && !base.types[kind].on) base.types[kind] = { ...base.types[kind], on: true, time: validTime(v.time) ? v.time : base.types[kind].time };
  }
  base.enabled = base.enabled || KINDS.some(k => base.types[k].on);
  return base;
}

/**
 * Horários derivados do que a pessoa já organizou: refeições no horário do
 * almoço (slot), treino nos dias do plano. Sem slot/plano, mantém o padrão.
 * planWeekdays: 0=domingo..6=sábado, dias com treino planejado.
 */
export function deriveReminderDefaults(o: { slots?: { name: string; time: string; hidden?: boolean }[]; planWeekdays?: number[] }): Partial<Record<ReminderKind, Partial<ReminderType>>> {
  const out: Partial<Record<ReminderKind, Partial<ReminderType>>> = {};
  const slots = (o.slots ?? []).filter(s => !s.hidden && validTime(s.time));
  const lunch = slots.find(s => /almo/i.test(s.name)) ?? slots.find(s => s.time >= '11:00' && s.time <= '14:30');
  if (lunch) out.refeicoes = { time: lunch.time };
  const days = [...new Set((o.planWeekdays ?? []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  if (days.length) out.treino = { days };
  return out;
}
/** Dias da semana (0=domingo) com treino no plano, a partir dos próximos 7 dias. */
export function planWeekdays(planned: (date: string) => string, today: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const id = planned(key);
    if (id && id !== 'rest') out.push(d.getDay());
  }
  return out.sort();
}

export type ReminderShown = { date: string; kinds: ReminderKind[] };
export const REMINDER_ACTIONS: Record<ReminderKind, string> = { agua: 'Beber água', refeicoes: 'Anotar refeição', treino: 'Ver treino', peso: 'Registrar', relatorio: 'Ver a semana' };

/**
 * Entrega dentro do app (fallback do mesmo sistema): mesma configuração,
 * mesmos dias/silêncio/pausa do push; vale até o silêncio das 22h e não
 * lembra do que já foi feito ou já foi mostrado hoje.
 */
export function dueInAppReminder(o: { now: Date; config: ReminderConfig; shown: ReminderShown | null; done?: Partial<Record<ReminderKind, boolean>> }): ReminderKind | null {
  const l = localParts(o.now, o.config.timezone);
  const shownToday = o.shown?.date === l.date ? o.shown.kinds : [];
  const due = dueReminders({ now: o.now, timeZone: o.config.timezone, enabled: o.config.enabled, types: o.config.types, pausedOn: o.config.pausedOn, sentToday: shownToday, windowMin: 24 * 60 });
  return due.find(k => !o.done?.[k]) ?? null;
}
export function markReminderShown(shown: ReminderShown | null, kind: ReminderKind, date: string): ReminderShown {
  const kinds = shown?.date === date ? shown.kinds : [];
  return { date, kinds: kinds.includes(kind) ? kinds : [...kinds, kind] };
}
