export type Recado = { texto: string; contato?: string; tela?: string; em: string };
export const RECADO_FOLDER = 'recados';

/** Nome do arquivo em ordem de data, para a lista sair do mais novo ao mais antigo. */
export function recadoPath(now: number, rand: string): string {
  return `${RECADO_FOLDER}/${new Date(now).toISOString().replace(/[:.]/g, '-')}-${rand.replace(/[^a-z0-9]/gi, '').slice(0, 8)}.json`;
}

/** Aceita só texto simples e com tamanho limitado; o resto é descartado. */
export function cleanRecado(raw: Record<string, unknown>, at?: Date): Recado | null {
  const texto = typeof raw['texto'] === 'string' ? raw['texto'].trim().slice(0, 1500) : '';
  if (texto.length < 3) return null;
  const contato = typeof raw['contato'] === 'string' ? raw['contato'].trim().slice(0, 120) : '';
  const tela = typeof raw['tela'] === 'string' ? raw['tela'].trim().slice(0, 40) : '';
  const em = at ? at.toISOString() : typeof raw['em'] === 'string' ? raw['em'] : '';
  return { texto, ...(contato ? { contato } : {}), ...(tela ? { tela } : {}), em };
}
