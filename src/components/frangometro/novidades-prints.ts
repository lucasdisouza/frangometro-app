// Prints das Novidades como WebP individual por slide (emitidos no build
// pelo plugin prints-novidades a partir da fonte base64):
// o slide baixa só a própria imagem (~15 KB) no tema atual, nunca o conjunto
// inteiro embutido em JS (antes: chunk de ~900 KB pra mostrar 1 slide).
// O service worker guarda no cache local depois da primeira vez.
export const printNovidadeUrl = (tema: 'light' | 'dark', id: string): string =>
  `/novidades/${tema === 'dark' ? 'escuro' : 'claro'}/${id}.webp`;
