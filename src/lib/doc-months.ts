// Listas que crescem sem parar (diário, refeições, treinos) vão para a conta divididas por mês.
// Assim cada anotação reenvia só o mês dela, e não o histórico inteiro. Funções puras e testáveis.
import { mergeDoc } from "@/components/frangometro/sync-merge";

export const MONTHLY_KEYS = ["records", "meals", "history"] as const;
export type MonthlyKey = (typeof MONTHLY_KEYS)[number];
export const NO_DATE = "sem-data";

export const isMonthlyKey = (key: string): key is MonthlyKey =>
  (MONTHLY_KEYS as readonly string[]).includes(key);
export const monthDocKey = (key: MonthlyKey, month: string) => `${key}@${month}`;

// "records@2026-11" -> { base: "records", month: "2026-11" }; "records" -> { base: "records", month: null }.
export function parseDocKey(docKey: string): { base: string; month: string | null } {
  const at = docKey.indexOf("@");
  return at < 0
    ? { base: docKey, month: null }
    : { base: docKey.slice(0, at), month: docKey.slice(at + 1) };
}

// Mês do item: diário e refeições usam `at`; treinos usam `start`. Sem data válida: balde "sem-data".
export function monthOf(key: MonthlyKey, item: unknown): string {
  if (!item || typeof item !== "object") return NO_DATE;
  const raw =
    key === "history" ? (item as { start?: unknown }).start : (item as { at?: unknown }).at;
  if (typeof raw !== "string" && typeof raw !== "number") return NO_DATE;
  const time = new Date(raw).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString().slice(0, 7) : NO_DATE;
}

// Divide preservando a ordem original dentro de cada mês.
export function splitByMonth(key: MonthlyKey, list: unknown[]): Map<string, unknown[]> {
  const out = new Map<string, unknown[]>();
  for (const item of list) {
    const month = monthOf(key, item);
    const bucket = out.get(month);
    if (bucket) bucket.push(item);
    else out.set(month, [item]);
  }
  return out;
}

// Junta os meses em ordem: "sem-data" primeiro, depois do mais antigo ao mais novo.
export function joinMonths(parts: { month: string; items: unknown[] }[]): unknown[] {
  const rank = (m: string) => (m === NO_DATE ? "" : m);
  return [...parts]
    .sort((a, b) => rank(a.month).localeCompare(rank(b.month)))
    .flatMap((p) => p.items);
}

export type DocRow = { key: string; value: unknown; updated_at?: string | null };

const timeOf = (row: DocRow) => {
  const t = Date.parse(row.updated_at ?? "");
  return Number.isFinite(t) ? t : 0;
};

/**
 * Monta a lista de uma chave a partir das linhas da conta.
 * Só o documento antigo inteiro: vale ele. Com meses: valem os meses; se o documento inteiro
 * for mais novo que todos os meses (aparelho ainda na versão anterior), os itens dele são somados, sem apagar nada.
 */
export function resolveMonthly(
  key: MonthlyKey,
  rows: DocRow[],
): { found: boolean; value: unknown[]; fromMonths: boolean } {
  const whole = rows.find((r) => r.key === key);
  const months = rows.filter((r) => {
    const p = parseDocKey(r.key);
    return p.base === key && p.month !== null;
  });
  const wholeValue = Array.isArray(whole?.value) ? (whole.value as unknown[]) : [];
  if (!months.length) return { found: Boolean(whole), value: wholeValue, fromMonths: false };
  const joined = joinMonths(
    months.map((r) => ({
      month: parseDocKey(r.key).month ?? NO_DATE,
      items: Array.isArray(r.value) ? (r.value as unknown[]) : [],
    })),
  );
  const newestMonth = Math.max(...months.map(timeOf));
  const value =
    whole && timeOf(whole) > newestMonth ? (mergeDoc(joined, wholeValue) as unknown[]) : joined;
  return { found: true, value, fromMonths: true };
}

// Impressão digital curta do texto de um mês, para saber se ele mudou desde o último envio.
export function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + ":" + text.length.toString(36);
}

/**
 * Quais meses precisam subir: os que mudaram desde o último envio, e os que esvaziaram (sobem como lista vazia).
 * Sem registro anterior para a chave (primeira vez na versão nova), sobem todos.
 */
export function changedMonths(
  key: MonthlyKey,
  list: unknown[],
  sent: Record<string, string>,
): { docKey: string; items: unknown[]; fp: string }[] {
  const buckets = splitByMonth(key, list);
  const out: { docKey: string; items: unknown[]; fp: string }[] = [];
  for (const [month, items] of buckets) {
    const docKey = monthDocKey(key, month);
    const fp = fingerprint(JSON.stringify(items));
    if (sent[docKey] !== fp) out.push({ docKey, items, fp });
  }
  const emptyFp = fingerprint("[]");
  for (const docKey of Object.keys(sent)) {
    const p = parseDocKey(docKey);
    if (p.base !== key || p.month === null || buckets.has(p.month) || sent[docKey] === emptyFp)
      continue;
    out.push({ docKey, items: [], fp: emptyFp });
  }
  return out;
}

// Meses que o Painel precisa para olhar `days` dias para trás (fuso não importa: pega um mês a mais).
export function monthsCovering(days: number, now = Date.now()): string[] {
  const out = new Set<string>();
  for (let i = 0; i <= days + 1; i++)
    out.add(new Date(now - i * 86400_000).toISOString().slice(0, 7));
  return [...out, NO_DATE];
}
