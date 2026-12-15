// Micronutrientes (fase 1): 8 micros, snapshot na refeição ao lançar.
// Ausente != zero: item sem dado não entra na soma nem finge 0 — a cobertura
// diz de quantos itens o número saiu. Fora do score, sempre.
// %VD: valor diário de referência único brasileiro (IN 75/2020, Anexo II,
// rotulagem de alimentos em geral). Só aparece com cobertura >= 70% daquele
// micro; abaixo disso o total é parcial e se apresenta como parcial.
export type MicroKey = 'ferro' | 'calcio' | 'potassio' | 'magnesio' | 'zinco' | 'sodio' | 'vitc' | 'vita';
/** Totais da porção lançada (snapshot). Chave ausente = sem dado, não zero. */
export type MicroSnapshot = Partial<Record<MicroKey, number>>;
/** Valores por 100 g como guardados na biblioteca (micros_100g) e no industrializado. */
export type Micros100g = Partial<Record<Exclude<MicroKey, 'vita'> extends infer K ? `${K & string}_mg` : never, number>> & { vita_mcg?: number };

export const MICRO_INFO: { key: MicroKey; nome: string; unidade: 'mg' | 'mcg'; vd: number; casas: number }[] = [
  { key: 'ferro', nome: 'Ferro', unidade: 'mg', vd: 14, casas: 1 },
  { key: 'calcio', nome: 'Cálcio', unidade: 'mg', vd: 1000, casas: 0 },
  { key: 'potassio', nome: 'Potássio', unidade: 'mg', vd: 3500, casas: 0 },
  { key: 'magnesio', nome: 'Magnésio', unidade: 'mg', vd: 420, casas: 0 },
  { key: 'zinco', nome: 'Zinco', unidade: 'mg', vd: 11, casas: 1 },
  { key: 'sodio', nome: 'Sódio', unidade: 'mg', vd: 2000, casas: 0 },
  { key: 'vitc', nome: 'Vitamina C', unidade: 'mg', vd: 100, casas: 0 },
  { key: 'vita', nome: 'Vitamina A', unidade: 'mcg', vd: 800, casas: 0 },
];
export const VD_MIN_COVERAGE = 0.7;

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Escala micros/100 g para as gramas lançadas. Sem nenhum dado -> undefined (não grava snapshot vazio). */
export function scaleMicros(micros100g: Micros100g | undefined, grams: number): MicroSnapshot | undefined {
  if (!micros100g || !(grams > 0)) return undefined;
  const out: MicroSnapshot = {};
  for (const { key } of MICRO_INFO) {
    const v = key === 'vita' ? micros100g.vita_mcg : micros100g[`${key}_mg` as keyof Micros100g];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[key] = r2((v * grams) / 100);
  }
  return Object.keys(out).length ? out : undefined;
}

/** Reescala um snapshot de porção conhecida para outras gramas (meu alimento / prato guardado). */
export function rescaleSnapshot(snapshot: MicroSnapshot | undefined, fromGrams: number, toGrams: number): MicroSnapshot | undefined {
  if (!snapshot || !(fromGrams > 0) || !(toGrams > 0)) return undefined;
  const out: MicroSnapshot = {};
  for (const { key } of MICRO_INFO) {
    const v = snapshot[key];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[key] = r2((v * toGrams) / fromGrams);
  }
  return Object.keys(out).length ? out : undefined;
}

/** Snapshot de um item da biblioteca (micros_100g da TACO) nas gramas lançadas. */
export function foodMicros(item: object, grams: number): MicroSnapshot | undefined {
  return scaleMicros((item as { micros_100g?: Micros100g }).micros_100g, grams);
}

export type MicroDayLine = {
  key: MicroKey; nome: string; unidade: 'mg' | 'mcg';
  total: number | null; // null = nenhum item do dia tem esse dado
  itensComDado: number; itensTotal: number;
  vdPercent: number | null; // null abaixo da cobertura mínima: parcial não vira % do dia
};
export type MicroDay = { itensTotal: number; itensComDado: number; linhas: MicroDayLine[] };

/** Agrega os snapshots dos itens lançados no dia, com cobertura honesta por micro. */
export function aggregateMicros(items: { micros?: MicroSnapshot }[]): MicroDay {
  const itensTotal = items.length;
  const itensComDado = items.filter(i => i.micros && Object.keys(i.micros).length > 0).length;
  const linhas = MICRO_INFO.map(info => {
    let total = 0; let comDado = 0;
    for (const item of items) {
      const v = item.micros?.[info.key];
      if (typeof v === 'number' && Number.isFinite(v)) { total += v; comDado++; }
    }
    const cobertura = itensTotal ? comDado / itensTotal : 0;
    return {
      key: info.key, nome: info.nome, unidade: info.unidade,
      total: comDado ? r2(total) : null,
      itensComDado: comDado, itensTotal,
      vdPercent: comDado && cobertura >= VD_MIN_COVERAGE ? Math.round((total / info.vd) * 100) : null,
    };
  });
  return { itensTotal, itensComDado, linhas };
}

/** Uma fala do Rael, qualitativa: nunca carência, nunca suplemento, nunca % absorvido. */
export function raelMicroLine(items: { micros?: MicroSnapshot }[], day: MicroDay): string {
  if (!day.itensTotal) return 'Nada lançado ainda. Os micros aparecem conforme você registra, sem pressa e sem sermão.';
  if (!day.itensComDado) return 'Os itens de hoje não trouxeram dado de micronutriente. Sem dado, eu não invento número.';
  // Interação qualitativa (fase 2 enxuta): vitamina C e ferro no mesmo item/prato.
  if (items.some(i => (i.micros?.ferro ?? 0) > 0 && (i.micros?.vitc ?? 0) > 0))
    return 'Ferro e vitamina C apareceram juntos hoje: dupla que se ajuda na absorção. O resto é constância, não milagre.';
  if (day.itensComDado < day.itensTotal)
    return 'Parte do dia veio sem dado de micro, então o total é parcial. Número honesto vale mais que número bonito.';
  return 'Dia com dado completo nos itens lançados. Isso é retrato do registro, não exame de sangue.';
}
