import { Sheet } from './electric-parts';
import { aggregateMicros, raelMicroLine, MICRO_INFO, type MicroSnapshot } from './micronutrientes';
import { dayLabel } from './day-labels';

// Folha de micronutrientes do dia (padrão da folha do Balanço): grade 2x4,
// selo de cobertura, uma fala do Rael e o disclaimer na própria folha.
export function MicronutrientesSheet({ open, close, date, items }: {
  open: boolean; close: () => void; date: string; items: { micros?: MicroSnapshot }[];
}) {
  const day = aggregateMicros(items);
  const casas = new Map(MICRO_INFO.map(i => [i.key, i.casas]));
  const format = (v: number, key: string) =>
    v.toLocaleString('pt-BR', { minimumFractionDigits: casas.get(key as never) ?? 0, maximumFractionDigits: casas.get(key as never) ?? 0 });
  return <Sheet title="Micronutrientes do dia" open={open} close={close}>
    <p className="e-label">{dayLabel(date)}</p>
    <p className="micro-coverage" role="status">
      {day.itensTotal === 0
        ? 'Nenhum item lançado neste dia.'
        : `Dados de ${day.itensComDado} de ${day.itensTotal} ${day.itensTotal === 1 ? 'item' : 'itens'} lançados.`}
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
    <p className="micro-rael">{raelMicroLine(items, day)}</p>
    <p className="e-muted">Retrato do que foi lançado, com valores da Tabela TACO (NEPA/Unicamp) e do rótulo/base aberta quando existem. Item sem dado não conta como zero, e o % usa o valor diário de referência brasileiro de rotulagem. Isto não é avaliação médica, não diagnostica carência e não recomenda suplemento.</p>
  </Sheet>;
}
