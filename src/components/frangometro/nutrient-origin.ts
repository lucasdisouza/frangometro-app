// Origem de um nutriente do dia: quais refeições/itens contribuíram, quanto
// cada um trouxe e qual a fatia do total. Item sem dado não finge zero:
// vai pra lista "sem dado", fora da soma. Estimativa (base TACO pelo nome e
// gramas) carrega o selo pra não se passar por rótulo.
export type OriginEntry = {
  label: string;
  sub?: string | undefined;
  value: number | null | undefined;
  estimated?: boolean;
};
export type OriginRow = { label: string; sub?: string | undefined; value: number; pct: number; estimated: boolean };
export type NutrientOrigin = { total: number; rows: OriginRow[]; semDado: string[] };

export function nutrientOrigin(entries: OriginEntry[]): NutrientOrigin {
  const comDado = entries.filter(
    (e): e is OriginEntry & { value: number } => typeof e.value === 'number' && Number.isFinite(e.value),
  );
  const total = comDado.reduce((n, e) => n + e.value, 0);
  const rows = comDado
    .map(e => ({
      label: e.label,
      sub: e.sub,
      value: e.value,
      pct: total > 0 ? Math.round((e.value / total) * 100) : 0,
      estimated: !!e.estimated,
    }))
    .sort((a, b) => b.value - a.value);
  const semDado = entries.filter(e => !(typeof e.value === 'number' && Number.isFinite(e.value))).map(e => e.label);
  return { total, rows, semDado };
}
