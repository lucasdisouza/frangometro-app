// Trava de deploy (23/12/2026): a tela inicial quebrou em produção com o
// HTML referenciando chunks /assets/* que respondiam 404. O build só passa
// se todo asset de cliente citado pela entrada/manifest do servidor existir
// em .output/public. (Chunks só de SSR citam /assets/*.js que não são
// públicos; por isso a conferência é na entrada e no manifest, não em tudo.)
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const fontes = [".output/server/index.mjs"];
if (existsSync(".output/server")) {
  for (const nome of readdirSync(".output/server")) {
    if (/^_tanstack-start-manifest.*\.mjs$/.test(nome)) fontes.push(join(".output/server", nome));
  }
}

const citados = new Set();
for (const arquivo of fontes) {
  if (!existsSync(arquivo)) continue;
  const texto = readFileSync(arquivo, "utf8");
  for (const m of texto.matchAll(/\/assets\/[A-Za-z0-9._-]+\.(?:js|css|webp|png|jpg|svg|woff2?)/g)) {
    if (m[0].includes("_tanstack-start-manifest")) continue;
    citados.add(m[0]);
  }
}

const faltando = [...citados].filter((asset) => !existsSync(join(".output/public", asset)));
console.log(`[assets] ${citados.size - faltando.length}/${citados.size} assets de cliente citados no build`);
if (citados.size === 0 || faltando.length > 0) {
  console.error(`[assets] ERRO: assets citados e ausentes: ${faltando.slice(0, 20).join(", ") || "(nenhum citado)"}`);
  process.exit(1);
}
