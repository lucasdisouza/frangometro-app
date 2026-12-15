// Trava de deploy (15/12/2026): as imagens de exercício e do Rael vivem em
// public/ e precisam sair no .output/public. Se o build gerar a pasta sem
// elas, o deploy sobe com imagem quebrada em produção — melhor falhar aqui.
import { readdirSync, existsSync } from "node:fs";

const esperado = [
  ["public/exercises", ".output/public/exercises", ".jpg"],
  ["public/rael", ".output/public/rael", ".webp"],
];

let falhou = false;
for (const [origem, destino, ext] of esperado) {
  const naOrigem = readdirSync(origem).filter((f) => f.endsWith(ext)).length;
  const noDestino = existsSync(destino)
    ? readdirSync(destino).filter((f) => f.endsWith(ext)).length
    : 0;
  console.log(`[imagens] ${destino}: ${noDestino}/${naOrigem} ${ext}`);
  if (naOrigem === 0 || noDestino !== naOrigem) falhou = true;
}

if (falhou) {
  console.error("[imagens] ERRO: imagens de public/ não entraram no build.");
  process.exit(1);
}
