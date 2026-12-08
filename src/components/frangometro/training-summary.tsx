import { useComplete } from "./complete-state";
import { exercises } from "./complete-data";
import { dayLabel } from "./day-labels";
import { trainingSummary } from "./training-summary-rules";

const diff = (a: number, b: number, unit = "") => {
  const d = a - b;
  return d === 0
    ? "igual à semana anterior"
    : `${d > 0 ? "+" : ""}${d.toLocaleString("pt-BR")}${unit} vs semana anterior`;
};

/** Abertura de Análises: como foi a semana e o que subiu de carga. */
export function TrainingSummary() {
  const c = useComplete();
  const s = trainingSummary(c.history);
  const name = (id: string) =>
    [...exercises, ...c.customExercises].find((x) => x.id === id)?.nome ?? "Exercício";
  return (
    <section className="training-summary">
      <div className="metric-strip">
        <span>
          Treinos · 7 dias<strong>{s.week}</strong>
          <small>{diff(s.week, s.prev)}</small>
        </span>
        <span>
          Volume · 7 dias<strong>{s.volume.toLocaleString("pt-BR")} kg</strong>
          <small>{diff(s.volume, s.prevVolume, " kg")}</small>
        </span>
      </div>
      <h3 className="section-space">Recordes de carga · 30 dias</h3>
      {s.records.length ? (
        <ul className="part-detail-list">
          {s.records.slice(0, 5).map((r) => (
            <li key={r.id}>
              <span>
                <strong>{name(r.id)}</strong>
                <small>{dayLabel(r.at)}</small>
              </span>
              <b>{r.kg.toLocaleString("pt-BR")} kg</b>
            </li>
          ))}
        </ul>
      ) : (
        <p className="e-muted">Nenhuma carga nova nos últimos 30 dias.</p>
      )}
    </section>
  );
}
