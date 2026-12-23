import { useMemo, useState } from 'react';
import { CalendarDays, Check, Moon } from 'lucide-react';
import { initialsOf } from './frangada-rules';
import {
  buildGranjaCalendar, initialCalendarDay,
  type CalendarCheckin, type CalendarEntry, type CalendarPerson,
} from './granja-calendar-rules';

// Calendário da Granja (pedido do Lucas, 23/12): acompanhar por foto quem
// fez check-in em cada dia do desafio — e quem ainda não fez, sem vergonha.
// Só quem é do grupo privado vê; foto só aparece se a pessoa postou foto de
// prova (sem foto, vão as iniciais). Perfil pausado/bloqueado nem chega aqui
// (o servidor filtra). Peso, carga, local e horário nunca entram.

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const fmtFull = (s: string) => new Date(`${s}T12:00:00`)
  .toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

function Face({ entry, size }: { entry: CalendarEntry; size: 'mini' | 'list' }) {
  const done = entry.state === 'treino' || entry.state === 'descanso';
  if (entry.photoUrl || entry.person.avatarUrl) {
    return <img className={`granja-face granja-face-${size}`}
      src={entry.photoUrl ?? entry.person.avatarUrl ?? ''}
      alt={entry.photoUrl ? `Foto do check-in de ${entry.person.displayName}` : `Foto de ${entry.person.displayName}`}
      loading="lazy" decoding="async" />;
  }
  return <span className={`granja-face granja-face-${size} granja-face-initials`}
    data-done={done || undefined} aria-hidden="true">
    {initialsOf(entry.person.displayName)}
  </span>;
}

export function GranjaCalendar({ startsOn, endsOn, today, people, checkins, meId }: {
  startsOn: string;
  endsOn: string;
  today: string;
  people: CalendarPerson[];
  checkins: CalendarCheckin[];
  meId: string;
}) {
  const { weeks, days } = useMemo(
    () => buildGranjaCalendar({ startsOn, endsOn, today, people, checkins }),
    [startsOn, endsOn, today, people, checkins]);
  const [selected, setSelected] = useState(() => initialCalendarDay(startsOn, endsOn, today));
  const day = days.find(d => d.date === selected) ?? days[0];
  if (!people.length || !day) return null;

  const done = day.entries.filter(e => e.state === 'treino' || e.state === 'descanso');
  const invalidated = day.entries.filter(e => e.state === 'invalidado');
  const missing = day.entries.filter(e => e.state === 'sem-registro');
  const missingLabel = day.when === 'futuro'
    ? 'Ainda vem'
    : day.when === 'hoje' ? 'Ainda não fez — dá tempo' : 'Sem registro neste dia';

  return <section className="granja-calendar" aria-label="Calendário da Granja">
    <header>
      <strong><CalendarDays aria-hidden /> Calendário da Granja</strong>
      <span>quem fez check-in, dia a dia</span>
    </header>
    <p className="e-muted granja-privacy">
      Só quem é deste grupo privado vê. A foto só aparece se a pessoa postou
      foto de prova; sem foto, vão as iniciais. Perfil pausado ou bloqueado
      some daqui. Peso, carga, local e horário nunca entram.
    </p>

    <div className="granja-weekdays" aria-hidden="true">
      {WEEKDAYS.map((w, i) => <span key={i}>{w}</span>)}
    </div>
    <div className="granja-grid" role="group" aria-label="Dias do desafio">
      {weeks.flatMap((week, wi) => week.map((d, di) => d
        ? <button key={d.date} type="button" className="granja-day"
            data-selected={d.date === day.date || undefined}
            data-today={d.when === 'hoje' || undefined}
            data-future={d.when === 'futuro' || undefined}
            aria-pressed={d.date === day.date}
            aria-label={`${fmtFull(d.date)}: ${d.done} de ${d.total} fizeram check-in`}
            onClick={() => setSelected(d.date)}>
            <span className="granja-day-num">{d.dayOfMonth}</span>
            <span className="granja-day-faces" aria-hidden="true">
              {d.entries.filter(e => e.state === 'treino' || e.state === 'descanso')
                .slice(0, 4).map(e => <Face key={e.person.userId} entry={e} size="mini" />)}
              {d.done > 4 && <span className="granja-face granja-face-mini granja-face-more">+{d.done - 4}</span>}
            </span>
            <span className="granja-day-count">{d.done}/{d.total}</span>
          </button>
        : <span key={`vazio-${wi}-${di}`} className="granja-day granja-day-empty" aria-hidden="true" />))}
    </div>

    <div className="granja-day-detail" aria-live="polite">
      <strong>{day.when === 'hoje' ? 'Hoje · ' : ''}{fmtFull(day.date)} — {day.done} de {day.total} fizeram check-in</strong>
      {done.length > 0 && <ul className="granja-people">
        {done.map(e => <li key={e.person.userId}>
          <Face entry={e} size="list" />
          <span><b>{e.person.displayName}{e.person.userId === meId ? ' (você)' : ''}</b>
            <small>{e.state === 'treino'
              ? <><Check aria-hidden /> treino{e.photoUrl ? ' · foto de prova' : ''}</>
              : <><Moon aria-hidden /> descanso planejado</>}</small></span>
        </li>)}
      </ul>}
      {done.length === 0 && <p className="e-muted">
        {day.when === 'futuro' ? 'Esse dia ainda vem.' : 'Ninguém fez check-in neste dia ainda.'}
      </p>}
      {invalidated.length > 0 && <p className="e-muted">
        Invalidado pelo admin: {invalidated.map(e => e.person.displayName).join(', ')}.
      </p>}
      {missing.length > 0 && <>
        <span className="granja-missing-label">{missingLabel}</span>
        <ul className="granja-people granja-people-missing">
          {missing.map(e => <li key={e.person.userId}>
            <Face entry={e} size="list" />
            <span><b>{e.person.displayName}{e.person.userId === meId ? ' (você)' : ''}</b></span>
          </li>)}
        </ul>
        <p className="e-muted">Sem registro num dia não é falta: a meta é semanal, e descanso planejado conta.</p>
      </>}
    </div>
  </section>;
}
