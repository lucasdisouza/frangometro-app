// Deploy novo apaga os chunks antigos: aparelho com HTML velho em cache pede um
// arquivo que não existe mais e o import dinâmico falha. Isso não é erro da tela,
// é versão velha — a saída é recarregar uma vez pra pegar o HTML novo.
const PADROES = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /loading chunk [\w-]+ failed/i,
  /chunkloaderror/i,
  /failed to load module script/i,
];

export function isChunkLoadError(error: unknown): boolean {
  const texto = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return PADROES.some(p => p.test(texto));
}

export const CHUNK_RELOAD_KEY = 'frangometro:chunk-reload-at';

/** Recarrega no máximo 1x por minuto: se o erro persistir, mostra a tela de erro em vez de loop. */
export function shouldAutoReload(lastAt: number | null, now: number): boolean {
  return lastAt === null || !Number.isFinite(lastAt) || now - lastAt > 60_000;
}
