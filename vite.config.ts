// Build próprio (sem Lovable): TanStack Start + Nitro com saída para Cloudflare Workers.
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig({
  resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"] },
  build: { sourcemap: false },
  plugins: [
    tsconfigPaths(),
    tailwindcss(),
    tanstackStart({ server: { entry: "server" } }),
    // cloudflare-durable: o Durable Object do Nitro guarda o alarme do fim do
    // descanso (aviso com app fechado) sem depender de segredos do QStash.
    nitro({ preset: "cloudflare-durable", plugins: ["./src/server/plugins/rest-alarm.ts", "./src/server/plugins/reminders-cron.ts"], cloudflare: { wrangler: { name: "frangometro", vars: { SUPABASE_URL: "https://dodrnhwushzwwpkpuchy.supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_jCV6XitGw8uUGsHVlEtlLg_7zkWWHg-" }, triggers: { crons: ["*/5 * * * *"] }, durable_objects: { bindings: [{ name: "$DurableObject", class_name: "$DurableObject" }] }, migrations: [{ tag: "v1", new_sqlite_classes: ["$DurableObject"] }] } } }),
    viteReact(),
  ],
});
