// Datas mais fáceis de ler: "Hoje", "Amanhã", "Ontem"… sempre acompanhadas da data.
import { dateKey } from './training-plan';

const DAY = 86400000;
const noon = (key: string) => new Date(`${key}T12:00:00`).getTime();

/** "Hoje", "Amanhã", "Ontem" ou "Anteontem"; vazio para os outros dias. */
export function relativeDay(date: Date | number | string, today: string = dateKey()): string {
  const key = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : dateKey(date);
  const diff = Math.round((noon(key) - noon(today)) / DAY);
  return ({ 0: 'Hoje', 1: 'Amanhã', [-1]: 'Ontem', [-2]: 'Anteontem' } as Record<number, string>)[diff] ?? '';
}

const toDate = (date: Date | number | string) => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00`) : new Date(date);

/** Data com o dia relativo na frente: "Hoje · 15/11/2026". Mesmo formato de antes para os outros dias. */
export function dayLabel(date: Date | number | string, options?: Intl.DateTimeFormatOptions, today: string = dateKey()): string {
  const text = toDate(date).toLocaleDateString('pt-BR', options);
  const rel = relativeDay(date, today);
  return rel ? `${rel} · ${text}` : text;
}

/** Versão curta para o seletor de dia: "Hoje · 15 de nov." ou "qui · 12 de nov." (ano só se for outro). */
export function shortDayLabel(date: string, today: string = dateKey()): string {
  const d = toDate(date);
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  const text = d.toLocaleDateString('pt-BR', sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  const rel = relativeDay(date, today);
  return `${rel || d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')} · ${text}`;
}
