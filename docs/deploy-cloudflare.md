# Deploy na Cloudflare (sem Lovable)

- Worker: `frangometro` (https://frangometro.frangometro.workers.dev), ligado ao GitHub; branch de produção `main`.
- Settings > Builds: Build command `bun run build`; Deploy command `npx wrangler deploy -c .output/server/wrangler.json`.
- Variáveis públicas (`VITE_SUPABASE_*`) vêm do `.env` do repo. Segredos de runtime (SUPABASE_SERVICE_ROLE_KEY, STRAVA_*, SPORTS_CONNECTION_SECRET, VAPID_PRIVATE_SEED, QSTASH_*, PRIVATE_FEATURE_USERS) ficam em Settings > Variáveis e segredos e nunca no repo.
- Supabase: projeto `dodrnhwushzwwpkpuchy`; Google OAuth precisa do endereço do worker em Authentication > URL Configuration.
- Prévias (branches): Build `bun run build`; comando de preview `npx wrangler versions upload -c .output/server/wrangler.json`.
