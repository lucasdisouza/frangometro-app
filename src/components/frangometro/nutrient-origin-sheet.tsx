import { Sheet } from './electric-parts';
import { nutrientOrigin, type OriginEntry } from './nutrient-origin';

// Lista "de onde veio": refeições/itens do maior pro menor, valor, fatia do
// dia e selo "estimado" quando o número saiu da base, não do rótulo.
export function OriginList({ entries, unit, casas = 1 }: { entries: OriginEntry[]; unit: string; casas?: number | undefined }) {
  const origin = nutrientOrigin(entries);
  const format = (v: number) =>
    v.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: casas });
  if (!origin.rows.length)
    return <p className="e-muted">Nenhum item do dia trouxe esse dado. Sem dado, eu não invento número.</p>;
  return <>
    <ul className="nutrient-origin-list">
      {origin.rows.map((row, i) => <li key={`${row.label}-${i}`}>
        <span className="nutrient-origin-main">
          <strong>{row.label}</strong>
          {row.sub && <small>{row.sub}</small>}
        </span>
        <span className="nutrient-origin-value">
          <strong>{format(row.value)} <small>{unit}</small></strong>
          <small>{`${row.pct}% do dia${row.estimated ? ' · estimado' : ''}`}</small>
        </span>
      </li>)}
    </ul>
    {origin.semDado.length > 0 && <p className="e-muted nutrient-origin-semdado">
      Sem dado (não conta como zero): {origin.semDado.join(', ')}.
    </p>}
  </>;
}

export function NutrientOriginSheet({ open, close, nome, entries, unit, casas }: {
  open: boolean; close: () => void; nome: string; entries: OriginEntry[]; unit: string; casas?: number | undefined;
}) {
  return <Sheet title={`De onde veio: ${nome}`} open={open} close={close}>
    <OriginList entries={entries} unit={unit} casas={casas} />
    <p className="e-muted">Valores do que foi lançado no dia. “Estimado” é a base TACO pelo nome e gramas registrados, não o rótulo.</p>
  </Sheet>;
}
