# TenderCheck · development log
2026-12-18 · Codex session · draft for team review

## AI use
- Prior preparation. User asked for plugin advice, SaaS stack and starter. Codex generated Orbit, local tooling and browser smoke test. Check starter eligibility against event rules.
- Card 6 planning. Codex proposed four roles, features, example data, pricing hypotheses and pitch. Examples are synthetic. No market validation.
- Role allocation. User took parts 2 and 3. Codex proposed REST endpoints and evidence validation.
- Tool comparison. Codex checked documentation and local files. Team chose Codex.
- Implementation request. Codex inspected Git and workspace, installed packages and wrote API, extraction rules, Gemini adapter, persistence, demo, synthetic fixtures, tests and documentation. Verification below. Human code review pending. No Gemini inference during these tests.

## Decisions and reasons
- Keep frontend separate to avoid conflicts with member 1. Local branch because shared remote is unknown.
- Store extracted pages and document metadata in a versioned tender aggregate. SQLite avoids a cloud dependency. Supabase REST is optional.
- Require exact quoted evidence and derive calendar dates from text. Reject mismatches to prevent fabricated citations. Keep risk flags provisional and require manual confirmation for document matches.
- Explicit Gemini opt-in so uploads do not automatically leave the machine.

## Results
Codex executed node demo/test.mjs against localhost and TypeScript checking. Passed with synthetic PDFs. Two missing document requirements, ambiguous experience routed to review, rejection flagged, deadline on page 2 extracted, one candidate, no automatic completion. Review without a document rejected. After documented review 1/5 confirmed. Invalid date and unknown deadline stayed null, conflicting dates warned. Fabricated quotation and invalid file rejected. Headless Edge uploaded both PDFs and displayed five items and a candidate. Not tested against a real call, live Gemini or Supabase. Repeat tests create demo records. These results do not establish accuracy.

Team members should append each use with time, author, tool, prompt, evidence, changes and checks. Record each decision with rationale. Include actual human test results separately.
2026-12-18 Codex configuration and testing. Gemini model listing succeeded. Synthetic SampleCall and minimal prompt failed with 403, free tier unavailable for this project. No live AI output verified. Added provider errors.
2026-12-18 Codex added optional Groq after Gemini refused free access. Mock validation only, real key pending.
2026-12-18 Codex user request dual AI and public procurement pilot. Selected Stari Grad Sarajevo as first municipality. Queried official OpenAPI and verified pagination against counts. 1259 award rows, 1005 linked to registered suppliers, 71 with one offer, 1102 with unknown or zero offers. Explicit local notes instead of inferred payments. Production build and Edge filters, watchlist, note calculation, supplier navigation and mobile width passed. Live dual test used synthetic SampleCall.pdf. Groq succeeded, Gemini 403. No benchmark, real tenders were not sent to models. Review methodology and source records before public use.
2026-12-18 Codex unified interface using supplied design, national map and API, automatic AI routing. Verified all 143 selectors and count keys, Sarajevo and Tuzla live samples, single-offer and procedure views, simulated network outage with offline pilot, 390px width, sample PDF with 5 items, local fallback without keys and mock citation rejection. Full geographic data not manually audited. No new AI providers enabled.
Hybrid national register. Codex added SQLite importer, company profiles and source checks. User requested background sync. Live Edge test used supplier 51202 and separate unregistered entry 87267. Tested JIB, name, 390px, filter and cache. Group values and framework agreements excluded from solo total. Full background load still in progress.
Codex linked national supplier profiles by ID from award rows, details and ranking. Added Tailwind source, navigation and registry modules, code walkthrough. Next production build via Webpack passed. Edge on 3214 passed all three entry points, Back retaining filter, direct reload, mobile width and TenderCheck AI navigation. Live Tuzla sample returned both supplier types. SQLite remains local.
Supabase preparation. Codex added a private tendercheck schema migration, PostgreSQL storage paths and SQLite snapshots. Full local PGlite dry run passed with 800129 rows including profiles, progress and analyses. TypeScript passed. Cloud migration pending credentials. Background national ingestion remains on SQLite.
Supabase session pooler verified with Supabase Root 2021 CA. Migrated backup-1797590425285 into private schema tendercheck, resumed after connection reset. Verified 1514047 rows across 12 tables by primary key digests, aggregate award value, profile and analysis JSON, and rolled back test writes. Server 3215 returned 200 for PostgreSQL health, search, 167 profile records and 8 tenders. Import remains local.
