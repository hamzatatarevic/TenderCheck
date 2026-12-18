import { randomUUID } from "node:crypto";
import { analyze, pages, ensure } from "../../../lib/analysis.mjs";
import { list, save } from "../../../lib/store.mjs";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const uuid = /^[a-f0-9-]{36}$/;
function summary(t) {
  const complete = t.requirements.filter((r) => r.status === "complete").length;
  return {
    ...t,
    documents: t.documents.map(({ pages, ...d }) => d),
    complete,
    readiness: t.requirements.length
      ? Math.floor((100 * complete) / t.requirements.length)
      : null,
    missing: t.requirements.filter((r) => r.status === "missing").length,
  };
}
async function handle(req: Request) {
  const url = new URL(req.url),
    route = url.pathname.slice(5),
    [resource, id, sub] = route.split("/");
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    !/^((localhost)|(127\.0\.0\.1))(:\d+)?$/.test(
      req.headers.get("host") || "",
    ) ||
    (req.headers.has("origin") &&
      new URL(req.headers.get("origin")).host !== req.headers.get("host"))
  )
    return json({ error: "Local demo only" }, 403);
  try {
    if (req.method === "GET") {
      if (route === "health")
        return json({
          store: process.env.TENDER_STORE || "sqlite",
          groq: !!process.env.GROQ_API_KEY,
          gemini: !!(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL),
        });
      if (id && !uuid.test(id)) return json({ error: "Invalid id" }, 400);
      const all = (await list(id)).map(summary);
      if (resource === "tenders")
        return id
          ? all.length
            ? json(all[0])
            : json({ error: "Not found" }, 404)
          : json(all);
      if (route === "dashboard")
        return json({
          tenders: all.length,
          missing: all.reduce((n, t) => n + t.missing, 0),
          review: all
            .flatMap((t) => t.requirements)
            .filter((r) => r.status === "manual_review").length,
        });
      if (route === "deadlines")
        return json(
          all
            .flatMap((t) =>
              t.requirements
                .filter((r) => r.deadline)
                .map((r) => ({ ...r, tenderId: t.id, name: t.name })),
            )
            .sort((a, b) => (a.date || "z").localeCompare(b.date || "z")),
        );
      return json({ error: "Not found" }, 404);
    }
    if (Number(req.headers.get("content-length")) > 11000000)
      return json({ error: "Max 10 MB" }, 413);
    const multi = req.headers
      .get("content-type")
      ?.includes("multipart/form-data");
    const b = multi
      ? Object.fromEntries(await req.formData())
      : await req.json();
    if (
      req.method === "POST" &&
      ["analyze", "tenders", "documents"].includes(route)
    ) {
      const file = b.file;
      let text: string[];
      if (file instanceof File) {
        ensure(file.size <= 10000000, "PDF too large");
        const bytes = new Uint8Array(await file.arrayBuffer());
        ensure(
          Buffer.from(bytes.slice(0, 5)).toString() === "%PDF-",
          "Expected PDF",
        );
        text = await pages(bytes);
      } else {
        ensure(
          typeof b.text === "string" && b.text.trim(),
          "Expected PDF or text",
        );
        text = [b.text];
      }
      ensure(text.join("").length <= 300000, "Too much text");
      const name = String(b.name || file?.name || "Untitled").slice(0, 200);
      if (route === "documents") {
        ensure(uuid.test(b.tenderId), "Invalid tender");
        const [t] = await list(b.tenderId);
        if (!t) return json({ error: "Not found" }, 404);
        t.documents.push({ id: randomUUID(), name, pages: text });
        await save(t);
        return json(summary(t), 201);
      }
      if (b.ai === "groq" && !process.env.GROQ_API_KEY)
        return json({ error: "Configure GROQ_API_KEY first" }, 503);
      if (b.ai === "true" || b.ai === true) {
        if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL)
          return json({ error: "Configure Gemini first" }, 503);
      }
      const t = {
        id: randomUUID(),
        name,
        created: new Date().toISOString(),
        pages: text,
        documents: [],
        reviews: [],
        ...(await analyze(
          text,
          b.ai === "true" ||
            b.ai === true ||
            b.ai === "groq" ||
            b.ai === "dual",
          b.ai === "dual" ? "dual" : b.ai === "groq" ? "groq" : "gemini",
        )),
      };
      await save(t);
      return json(summary(t), 201);
    }
    ensure(uuid.test(b.tenderId), "Invalid tender");
    const [t] = await list(b.tenderId);
    if (!t) return json({ error: "Not found" }, 404);
    if (req.method === "POST" && route === "match") {
      for (const r of t.requirements) {
        if (!r.document || r.reviewed) continue;
        const words =
          r.evidence
            .toLowerCase()
            .match(/[\p{L}]{4,}/gu)
            ?.filter(
              (w) =>
                ![
                  "must",
                  "shall",
                  "provide",
                  "submit",
                  "bidder",
                  "applicant",
                  "valid",
                  "required",
                ].includes(w),
            ) || [];
        r.candidates = t.documents.flatMap((d) =>
          d.pages.flatMap((p, i) =>
            p
              .split("\n")
              .filter(
                (s) =>
                  new Set(words.filter((w) => s.toLowerCase().includes(w)))
                    .size >= 2,
              )
              .map((s) => ({ documentId: d.id, page: i + 1, evidence: s })),
          ),
        );
        if (r.candidates.length) {
          r.status = "manual_review";
          r.manual_review = true;
          r.reason = "Confirm manually — document not verified";
        }
      }
    } else if (
      req.method === "PATCH" &&
      resource === "requirements" &&
      id &&
      !sub
    ) {
      const r = t.requirements.find((x) => x.id === id);
      if (!r) return json({ error: "Not found" }, 404);
      ensure(
        ["complete", "manual_review", "missing", "pending"].includes(
          b.status,
        ) &&
          typeof b.note === "string" &&
          b.note.trim(),
        "Review note required",
      );
      if (b.status === "complete" && r.document)
        ensure(
          t.documents.some((d) => d.id === b.documentId),
          "Select document",
        );
      Object.assign(r, {
        status: b.status,
        reason: b.note,
        manual_review: b.status === "manual_review",
        reviewed: b.status === "complete",
        documentId: b.status === "complete" ? b.documentId : null,
      });
      t.reviews.push({
        id,
        status: r.status,
        note: b.note,
        documentId: r.documentId,
        at: new Date().toISOString(),
      });
    } else return json({ error: "Not found" }, 404);
    await save(t);
    return json(summary(t));
  } catch (e) {
    if (e?.status === 401 || e?.status === 403)
      return json(
        {
          error:
            "AI provider denied access. Check project tier and permissions or select local rules for local rules.",
        },
        403,
      );
    if (e?.status === 429)
      return json(
        { error: "AI quota reached. Retry later or select local rules." },
        429,
      );
    if (e?.message?.includes("fetch failed"))
      return json(
        { error: "AI unreachable. Check network or select local rules." },
        503,
      );
    if (e instanceof Error && e.message === "Conflict")
      return json({ error: "Reload and retry" }, 409);
    return json(
      {
        error:
          "Unable to verify input or process request. Confirm manually. Check PDF, configuration and review fields.",
      },
      422,
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH };
