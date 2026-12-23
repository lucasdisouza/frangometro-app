<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Application rules
- Validate account identities through Auth getUser; isolate the browser working store across account transitions and clear it on sign-out, with owner-scoped RLS as the real authorization boundary, to prevent shared-device leaks.
- Keep password and redirect validation in a shared tested module; recovery forms must require a verified recovery flow rather than an ordinary signed-in session.
- Keep shared preview state in FrangoProvider with nested local journal/workout providers; hydrate browser persistence in effects to avoid SSR mismatches, without remote persistence.
- Express concept and light/dark themes through global semantic tokens and data attributes so every screen shares the selected identity.
- Home-screen support is manifest-only; do not register an app-shell service worker without explicit offline requirements.
- Keep the signature daily meter isolated in its own component; use shared electric-parts and focused training/journal modules so the complete prototype has consistent presentation without remote persistence.
- Keep Rael's pose image registry and browser-safe image component separate from phrase data; missing or failed pose images use the official asset, and event-triggered uniform transforms preserve proportions. Test pose availability on the isolated lab route.
- Keep daily-meter thresholds and level identities in a pure tested module, separate from the visual dial and sample support chips; this prevents display states from implying real score calculation.
- Keep the replaceable muscle SVG in a focused module and use accessible group labels instead of React-interpolated SVG titles; this avoids injected-source hydration mismatches.

- Keep journal records and preferences in a nested local provider; reports consume only explicitly recorded entries, excluding prototype samples, until remote persistence is separately approved.
- Keep consent, risk support, personalized meals and metrics in focused browser-safe modules; legal text must describe actual browser storage and label unimplemented AI behavior.
- Keep supplied food/exercise data, pure score/CSV/workout rules and asset registries separate from screens so imported records and repeated imports remain testable.
- Use journal meal slots as the single schedule for Perfil, Hoje and Comer; stable slot IDs preserve food membership through renaming, while hiding never removes recorded calories.
- Render Hoje's direct meal-entry shortcuts from those same journal slots; keep schedule editing above Comer's nutrition summary so discovery does not depend on scrolling.
- Keep quick food parsing pure and deterministic; require explicit food and gram confirmation for ambiguous text rather than inventing macros, and share photo camera/gallery selection across upload surfaces.
- Fill food nutrients from portion-scaled library values and apply optional per-item corrections through a shared pure resolver/editor; this keeps search and text entry consistent without requiring nutrition knowledge.
- Resolve training dates through the pure rotation/exception calendar module and preserve actual workout snapshots; shared planning never rewrites historical sessions.
- Keep meal identity/date edits linked to journal meal IDs and derive visible meals by date; copies get new IDs so totals and reports do not duplicate unrelated records.
- Keep onboarding, individual TAF, calendar and record charts in focused browser-safe modules; shared local providers preserve SSR-safe hydration and existing data.
- Share pure workout analysis for duplicate identities, completed-set records/charts, primary-muscle totals, linked supersets and bounded plate inventory; this keeps imports, summaries and active sessions consistent without destroying ambiguous records.
- Keep onboarding hatch phases separate from supplied image availability; animate whole raster images only and disclose missing art so progress never invents an unapproved mascot.
- Keep demonstration data opt-in and separate from recorded meals/history, and keep first-use acceptance device-scoped outside account clearing so empty accounts and account transitions remain honest.
- Build workout sharing in a browser-only canvas using semantic CSS tokens and tested record/format rules, so downloads preserve the displayed workout without transmitting health data.

- Keep tester AI keys exclusively in an unprefixed browser-only store and send explicit user requests directly to Google; disable project-funded server AI entry points to prevent owner spending and never include keys in sync, exports, telemetry or errors.
- Keep Rael scheduling/answer values/support checks pure and tested, with structured answers and visits in the account-scoped journal; never evaluate uploaded condition strings as code or seed replies.
- Version device consent independently of account consent, and share release/storage/legal text across screens so stale account acceptance cannot bypass new terms.

- Keep personalized target formulas, validation, conservative floors and weekly suggestion timing in a pure tested module; account-scoped base inputs/manual target flags/history require explicit before/after confirmation and optional onboarding never invents demographic values.

- Keep neutral blinking in an isolated raster component with preloaded absolute frames, visibility/reduced-motion guards and per-cycle random timeouts; share tested hatch/blink rules so image changes never shift the mascot.
- Share one Gemini activation screen across onboarding, Hoje and Perfil and broadcast device-key changes locally; this keeps individual-key availability consistent without transmitting keys.

- Keep Papo as one device-only conversation and reports in an isolated root provider outside sync/export keys; clear its namespace on account transitions to prevent shared-device leaks.
- Use installed AI Elements for transcript/composer/loading; preserve the explicitly requested direct-browser individual Gemini transport instead of a server-funded streaming gateway.
- Keep context consent off by default and gate app records separately from user-typed text; share tested usage, pose and proposal rules, with explicit confirmation for every mutation.
- Keep optional plan templates in a pure registry with zero initial targets/results and confirm replacements; this preserves historical measurements and avoids implying official requirements.
- Share objective/result UI and pure progress rules across both plans; snapshot plan identity on new workouts and treat legacy records as primary so independent calendars never rewrite history.
- Keep production source maps disabled and original-work rights notices separate from third-party licenses; browser-delivered code is inspectable, so never represent minification or notices as theft prevention.

- Share the validated exercise-rest input between routine drafts and active workout snapshots; arbitrary nonnegative whole seconds must persist without changing past workouts.
- Old-app import keeps the supplied rules verbatim in `src/lib/migracao-regras.ts` and maps them to device stores in `src/lib/migracao.ts` with `legacyId`/`importId` on every created item; this keeps reimport idempotent and undo scoped.
- Reminders are ONE system: a single synced `reminders` config (pure tested rules in `src/lib/reminder-rules.ts`), mirrored to the server for push delivery through a push-only `/sw.js` (no page caching) registered only in production on user tap, with VAPID keys derived server-side from a generated secret seed; the in-app banner is the fallback delivery of that same config, never a separate configuration. Meal/training reminder defaults derive from meal slots and plan days.
- Active workouts show only the Hevy-like logger; plan/history/stats live in their own tabs.
- Papo fires `frango-papo-opening`; the shared Sheet closes on it so nothing covers Papo.
- Rest-end sound/vibration timing: tested `rest-rules.ts`; unlock audio on a tap.
- Unpushed local slices are queued in `frangometro:v2:unsynced` and merged by id on pull, never overwritten, so imports/offline edits survive.

- Imports keep destination Cloud/assets/history; additive schema. See component rules.
- Novidades do Rael (`novidades-data.ts`): CONSTANT rule (Lucas, reinforced 23/12/2026: "essas novidades tem q ser constantes") — EVERY feature/improvement that changes how people use the app MUST be announced, always, in the same batch that ships the feature; a feature without its announcement is not done. Only fine adjustments and bug fixes stay out. Add the items under a new `versao` (greater than the last, compared numerically so `.10` > `.9`); people see only the items newer than their mark. One slide each with a print/screen exemplifying it (`novidades-prints-claro.ts` + `novidades-prints-escuro.ts` (o build emite WebP individual por slide), captured from the example screen in `novidades-tela.tsx` in both themes; the slide follows the device's current theme); no print in both themes, no announcement. The lock is automatic: `src/test/novidades-constantes.test.ts` fails on duplicate id, out-of-order version, missing example-screen case, missing light/dark print, or orphan print/case — run it before publishing any feature batch. Shown once per person per version (synced key `novidades-vista`), never to brand-new users, never over an active workout.
