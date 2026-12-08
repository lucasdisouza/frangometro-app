# Presentation rules
- Profile measurement fields use explicit side identities and preserve legacy unsided metrics; direct saving must not require demographics or change targets.
- Encode top-level null document values with a reserved envelope and decode on pull; PostgREST otherwise converts ended-workout null to SQL NULL and blocks a whole sync batch.
- Keep onboarding drafts local to the eight-step wizard and commit only on explicit target/plan confirmation; reuse the tested target formulas so incomplete answers never invent demographics or overwrite existing plans.
- Use explicit topic screens and short forms, never automatic CSS-column pagination; topic navigation preserves predictable app interactions and avoids splitting controls arbitrarily.
- Express display, label, numeric and body typography through shared global font tokens; this keeps the dial and workout logger consistent across themes.
- Never zoom or scale an entire page to make it fit; preserve readable fonts and use scoped layouts or intentional inner scrolling instead.
- Keep secondary explanations in explicit InfoText dialogs and retain descriptive aria labels on symbol buttons; hidden explanations and abbreviated actions must remain accessible without altering record handlers.

- Keep Hoje totals derived from the existing selected-day store, with a single launcher and scoped viewport/nav sizing; presentation changes must not mutate nutrition rules or other tabs.

- Render Comer summaries from all active journal slots and mount its local menu in the title after hydration; retain saved slot identities and existing meal editors.
- Track saved Gemini-key availability separately from the editable field and reveal test/remove controls only after local save; never test a key automatically.

- Keep base-demographic editing in the dedicated optional screen or initial wizard, with live previews using the shared validated formulas and explicit before/after target confirmation; other screens link there instead of repeating demographic inputs.

- Keep sports credentials encrypted in server-only account/provider rows and OAuth states single-use; read providers only on user request and confirm imports before writing journal/workout records.
- Synchronize Hevy routines/workouts and completed Strava activities only after explicit confirmation; copy only new items, preserve external IDs, and never propagate edits or deletions.
- Keep Strava-imported activities out of AI context and preserve explicit external provenance, stable import identities and absent calorie values.
- Render the selected original raster on launch and derive install/favicon variants by proportionate crop/padding, not image regeneration.
- Maintain the Auth signup profile trigger with a pinned search path and revoked public execution; document rows reference public profiles, so a missing profile prevents first-account synchronization.
- Import asset JSON pointers from source directories rather than public directories; Vite must bundle the pointer while CDN URLs serve the binary.

- Keep the active logger as a scrolling list with a sticky summary, all sets visible and fixed rest controls; only this screen is exempt from the no-scroll presentation rule.
- Keep tab overviews fixed inside the viewport; constrain exceptional long record lists to their own area so navigation and summaries never scroll away.
- Keep objective headers and body-goal selectors anchored, with one body metric visible at a time; numeric summaries wrap within their own grid track rather than colliding with adjacent values.
- Share photo review across meal entry surfaces; selection stays local and explicit analysis sends the optional observation, preventing automatic uploads.
- Training exposes Strava history through the existing sports view; viewing never imports automatically, and the Rael invitation disappears for connected accounts.
