// Carrega os prints das Novidades só do tema atual do aparelho (claro ou escuro),
// para o slide acompanhar o tema sem baixar os dois conjuntos.
export async function carregarPrintsNovidades(tema: 'light' | 'dark'): Promise<Record<string, string>> {
  const m = tema === 'dark' ? await import('./novidades-prints-escuro') : await import('./novidades-prints-claro');
  return m.printsNovidades;
}
