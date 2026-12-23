// Build próprio (sem Lovable): TanStack Start + Nitro com saída para Cloudflare Workers.
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";
import { readFileSync } from "node:fs";

// Prints das Novidades: a fonte é base64 em novidades-prints-{claro,escuro}.ts,
// mas o slide baixa só o WebP dele. Este plugin emite cada print como arquivo
// estático no build, sem importar o conjunto no JS (chunk era ~900 KB).
const printsNovidades = () => ({
  name: "prints-novidades",
  generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: Buffer }) => void }) {
    for (const tema of ["claro", "escuro"] as const) {
      const src = readFileSync(`src/components/frangometro/novidades-prints-${tema}.ts`, "utf8");
      for (const m of src.matchAll(/'([a-z0-9-]+)': 'data:image\/webp;base64,([^']+)'/g)) {
        this.emitFile({ type: "asset", fileName: `novidades/${tema}/${m[1]}.webp`, source: Buffer.from(m[2]!, "base64") });
      }
    }
  },
});

export default defineConfig({
  resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"] },
  build: { sourcemap: false },
  plugins: [
    printsNovidades(),
    tsconfigPaths(),
    tailwindcss(),
    tanstackStart({ server: { entry: "server" } }),
    // cloudflare-durable: o Durable Object do Nitro guarda o alarme do fim do
    // descanso (aviso com app fechado) sem depender de segredos do QStash.
    nitro({ preset: "cloudflare-durable", plugins: ["./src/server/plugins/rest-alarm.ts", "./src/server/plugins/reminders-cron.ts"], cloudflare: { wrangler: { name: "frangometro", vars: { SUPABASE_URL: "https://dodrnhwushzwwpkpuchy.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_jCV6XitGw8uUGsHVlEtlLg_7zkWWHg-" }, triggers: { crons: ["*/5 * * * *"] }, durable_objects: { bindings: [{ name: "$DurableObject", class_name: "$DurableObject" }] }, migrations: [{ tag: "v1", new_sqlite_classes: ["$DurableObject"] }] } } }),
    viteReact(),
  ],
});
