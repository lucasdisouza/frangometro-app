import { Sheet } from './electric-parts';
import { aggregateMicros, raelMicroLine, MICRO_INFO, type MicroSnapshot } from './micronutrientes';
import { dayLabel } from './day-labels';
import { estimateMicrosForMeal } from './nutrient-estimate';

// Folha de micronutrientes do dia (padrão da folha do Balanço): grade 2x4,
// selo de cobertura, uma fala do Rael e o disclaimer na própria folha.
export function MicronutrientesSheet({ open, close, date, items }: {
  open: boolean; close: () => void; date: string; items: { micros?: MicroSnapshot; detail?: string; calories?: number }[];
}) {
  const estimated = items.map(i => { const micros = estimateMicrosForMeal({ detail: i.detail ?? '', micros: i.micros, calories: i.calories }); return micros ? { micros } : {}; });
  const day = aggregateMicros(estimated);
  const casas = new Map(MICRO_INFO.map(i => [i.key, i.casas]));
  const format = (v: number, key: string) =>
    v.toLocaleString('pt-BR', { minimumFractionDigits: casas.get(key as never) ?? 0, maximumFractionDigits: casas.get(key as never) ?? 0 });
  return <Sheet title="Micronutrientes do dia" open={open} close={close}>
    <p className="e-label">{dayLabel(date)}</p>
    <p className="micro-coverage" role="status">
      {day.itensTotal === 0
        ? 'Nenhum item lançado neste dia.'
        : `Dados e estimativas de ${day.itensComDado} de ${day.itensTotal} ${day.itensTotal === 1 ? 'item' : 'itens'} lançados.`}
    </p>
    <dl className="micro-grid">
      {day.linhas.map(linha => <div key={linha.key}>
        <dt>{linha.nome}</dt>
        <dd>{linha.total === null ? 'sem dado' : <>{format(linha.total, linha.key)} <small>{linha.unidade}</small></>}</dd>
        <small className="micro-note">
          {linha.total === null
            ? 'nenhum item trouxe esse dado'
            : linha.vdPercent !== null
              ? `${linha.vdPercent}% do valor diário de referência`
              : `parcial · dado em ${linha.itensComDado} de ${linha.itensTotal} itens`}
        </small>
      </div>)}
    </dl>
    <p className="micro-rael">{raelMicroLine(estimated, day)}</p>
    <p className="e-muted">Retrato do que foi lançado: valores da Tabela TACO (NEPA/Unicamp), do rótulo/base aberta e, quando o item não trouxe snapshot, estimativa da base pelo nome e gramas registrados (sem gramas, pela caloria que você lançou). Item sem dado nem estimativa não conta como zero, e o % usa o valor diário de referência brasileiro de rotulagem. Isto não é avaliação médica, não diagnostica carência e não recomenda suplemento.</p>
  </Sheet>;
}
