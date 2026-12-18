# TenderCheck • local API
Node 24, npm ci, npm run dev, open http://127.0.0.1:3210/tendercheck.html. Use the same Next app and relative /api URLs. The root page is the earlier Orbit starter. No authentication or multi-tenant isolation. Keep on localhost and use synthetic or public data only.

## Integration
POST /api/analyze or POST /api/tenders creates and returns a tender (201). Use multipart file (text PDF up to 10 MB and 100 pages) or JSON {name,text}. Optional ai=true sends extracted call text to Gemini, never applicant files. Leave off for local rules. Both routes create records, use only one.

    const form = new FormData()
    form.set('file', file)
    const res = await fetch('/api/analyze',{method:'POST',body:form})
    const t = await res.json()
    if (!res.ok) throw Error(t.error)
    console.log(t.id,t.requirements,t.warnings)

GET /api/tenders and /api/tenders/{id} return the list and detail. Each contains id, name, pages (text), requirements, documents (metadata), reviews, warnings, engine, model, revision, complete, missing and readiness (confirmed fraction as integer percent or null). Each requirement has id, page (1-based), clause (nullable), evidence (normalized excerpt), status, manual_review, risk_candidate, deadline (boolean), date (ISO calendar day or null), candidates, source and reason. Render as text. Use the original excerpt for time and timezone.

POST /api/documents multipart file and tenderId returns updated tender. POST /api/match JSON {tenderId} finds candidate passages with two shared words. Missing means no confirmed proof, not proof of absence. No automatic validity or expiry check. PATCH /api/requirements/{id} JSON {tenderId,status,note,documentId} records human judgment. Use pending, missing, manual_review or complete. Completing a document requires its uploaded ID. All three operations return the updated tender.

GET /api/deadlines lists deadline excerpts, including unresolved dates. GET /api/dashboard returns counts. GET /api/health checks configuration only. Errors contain error. 409 reload, 422 review input or configuration, 503 Gemini unconfigured.

## Setup
Copy .env.example to .env.local if missing. Set GEMINI_API_KEY and GEMINI_MODEL to a model ID enabled for your key. Restart server and explicitly check Gemini for public data. Failure does not silently switch to local extraction. Only exact matching line index and normalized quote accepted. AI selects source lines and marks ambiguity. Rules merge candidates and compute dates. Both can miss context, especially multiline clauses, tables and scans. Verify manually.

Default SQLite file .tendercheck/data.sqlite stores tender aggregates including extracted pages, not binary PDFs. For a separate empty Supabase project run docs/supabase.sql, set TENDER_STORE=supabase, SUPABASE_URL and server-only SUPABASE_SERVICE_ROLE_KEY. Restart. No automatic data migration. Never expose secrets to frontend or commit them.

Groq option: set GROQ_API_KEY in .env.local and send ai=groq to /api/analyze for public call text. Choose Local rules to stay offline. Mock test: node demo/groq-test.mjs.
