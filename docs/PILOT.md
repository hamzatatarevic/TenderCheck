# Prati novac BiH
Node 24. npm ci, npm run build, node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3211
Open /novac.html for the pilot or /tendercheck.html for PDF analysis. Keep this demo local. Browser storage is tied to host and port. Do not enter sensitive information. Reports include local annotations.

Source https://open.ejn.gov.ba/docs/index.html. Reproduce the frozen 2021-12-18 through 2026-12-18 UTC query using node demo/import.mjs then node demo/suppliers.mjs. Rerun together and verify before publishing. Data may be corrected by the agency. Count is records in Awards, not distinct procedures. Join Awards.Id to Lots.Id only where ProcedureId agrees, then SupplierGroups.LotId and IsAwarded, SupplierGroupSupplierLinks, Suppliers.Id. Missing links including unregistered suppliers are not inferred. No automatic background polling. The map loads only on request. No evidence of payment or corruption follows from a procurement record.

Dual mode sends tender text only to configured providers. Up to 14000 serialized characters try both, above that Gemini only up to 120000. Conservative routing heuristic, not a quality benchmark. If both respond, differences trigger manual review. If a service fails, review warnings. No model selected by default. Do not send sensitive tenders.

Test with node demo/portal.mjs on port 3211. Public dataset and source code are in the archive, never API keys or private notes.
