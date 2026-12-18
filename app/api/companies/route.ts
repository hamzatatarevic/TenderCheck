import { db, put } from "../../../lib/national.mjs";
import { profile, search } from "../../../lib/companies.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(req: Request) {
  const send = (data: unknown, status = 200) =>
    Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
  const host = req.headers.get("host") || "";
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ||
    (req.headers.has("origin") &&
      req.headers.get("origin") !== "http://" + host)
  )
    return send({ error: "Local only" }, 403);
  const p = new URL(req.url).searchParams,
    key = p.get("key");
  try {
    if (!key && req.method === "GET")
      return send(
        await search(
          (p.get("q") || "").slice(0, 100),
          Math.max(0, parseInt(p.get("offset")) || 0),
        ),
      );
    if (!/^[ru][1-9]\d{0,9}$/.test(key || ""))
      return send({ error: "Provjeri oznaku firme." }, 400);
    if (
      key.startsWith("r") &&
      !db
        .prepare("select 1 from SuppliersBase where Id=?")
        .get(Number(key.slice(1)))
    ) {
      const id = Number(key.slice(1));
      const response = await fetch(
        "https://open.ejn.gov.ba/Suppliers?$select=Id,Name&$filter=Id eq " + id,
        { signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok)
        return send({ error: "Registar privremeno nije dostupan." }, 503);
      const supplier = (await response.json()).value?.[0];
      if (supplier?.Id === id && supplier.Name)
        put("SuppliersBase", [supplier]);
    }
    return send(await profile(key, req.method === "POST"));
  } catch (e) {
    return send(
      {
        error:
          e.message === "Unknown"
            ? "Firma nije pronađena."
            : "Baza je zauzeta. Pokušaj ponovo.",
      },
      e.message === "Unknown" ? 404 : 503,
    );
  }
}
export { handle as GET, handle as POST };
