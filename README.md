Aktivna konfiguracija je Supabase PostgreSQL + lokalni SQLite. Vidi docs/SUPABASE.md. Port 3215.

# TenderCheck · Firme
Node 24. On Windows run Pokreni.cmd and open http://127.0.0.1:3215/index-bih.html#firms . Keep the machine awake. The national SQLite database is local to .tendercheck and excluded from the source archive. On another machine the register fills from scratch. Use node demo/resume.mjs for a resumable single background importer. Do not run demo/national.mjs in parallel. The progress indicator counts table records, including relational links, against initial API counts which can drift.

Search by legal name or registered JIB. The MVP covers public procurement registry entries from SuppliersBase (JuridicalPerson) and UnregisteredSuppliersBase (IsNaturalPerson false). It links aliases only through SupplierId. Profiles use the official e-Nabavke awarded lot groups across available dates. New profiles need a live connection. Completed profiles are cached for 24 hours and remain available during failed refreshes. Partial results are labelled. No standalone award records without a linked lot are inferred. Totals use award values, not disbursements. Test with node demo/links.mjs on the prepared machine.

# TenderCheck · Prati novac BiH

Node 24. npm ci, npm run build, node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3212
Open http://127.0.0.1:3212/. For development use npm run dev (3210). Copy .env.example to .env.local and add only available keys. The local demo does not implement user isolation. Use public data only. Never commit credentials.

## Data
Source https://open.ejn.gov.ba/docs/index.html. 18 December 2026 snapshot grouped by ContractingAuthorityCityName from 18 December 2021 UTC. Procedures uses Announced, Awards uses ContractDate. One means NumberOfReceivedOffers eq 1. These are different measures. The live register pages by 50. Click a municipality or select one, then choose the register type. Source search operates on the subject. Secondary filters and rankings cover loaded rows only. No inference of corruption or payment. Links to registered suppliers use matched lot and procedure IDs, awarded groups and supplier links. See docs/PILOT.md for the smaller offline sample.

Map adapted from https://www.geoboundaries.org/api/current/gbOpen/BIH/ADM3/ 2013 simplified polygons, public domain. Normalized names to the 143 e-Nabavke labels. Historical outlines are approximate. Stanari is shown as a point. Map is for navigation only.

## QA
With the server running on port 3212 and Edge installed, node demo/qa.mjs performs network calls and sends the synthetic public sample to configured AI services. It saves a demo record. node demo/groq-test.mjs is offline. Historical Orbit and pilot-only UI tests target previous pages.



PostgreSQL: npm run db:test for a local sample. npm run db:migrate copies a snapshot to the configured Supabase session pooler. Only after verifying the migration, use TENDER_STORE=postgres and restart the rebuilt app. SQLite remains necessary for the background importer and supplier lookups. No continuous cloud replication. The private tendercheck schema is separate from the legacy public.tenders REST option.
