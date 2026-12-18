import { db } from "../../../lib/national.mjs";
import cities from "../../../public/AwardsCounts.json";
const root = "https://open.ejn.gov.ba/";
const cache = new Map<string, { time: number; data: any }>();
async function query(path: string) {
  const saved = cache.get(path);
  if (saved && Date.now() - saved.time < 1800000) return saved.data;
  const r = await fetch(root + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(18000),
  });
  if (!r.ok) throw Error(String(r.status));
  const data = await r.json();
  if (!Array.isArray(data.value)) throw Error("format");
  if (cache.size > 400) cache.delete(cache.keys().next().value);
  cache.set(path, { time: Date.now(), data });
  return data;
}
async function links(path, key, ids, fields, extra = "") {
  if (!ids.length) return [];
  const url =
    path +
    "?$select=" +
    fields +
    "&$filter=" +
    key +
    " in (" +
    [...new Set(ids)].join(",") +
    ")" +
    extra +
    "&$orderby=Id&$count=true";
  const out = [];
  for (let i = 0; i < 6; i++) {
    const d = await query(url + "&$skip=" + out.length);
    out.push(...d.value);
    if (out.length === d["@odata.count"]) return out;
  }
  throw Error("partial");
}
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams,
    city = p.get("city"),
    offset = Number(p.get("skip") || 0),
    kind = p.get("kind");
  if (
    !cities.some((c) => c.ContractingAuthorityCityName === city) ||
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > 500000 ||
    !["calls", "awards", "one"].includes(kind)
  )
    return Response.json({ error: "Invalid filter" }, { status: 400 });
  const call = kind === "calls",
    date = call ? "Announced" : "ContractDate";
  let filter =
    "ContractingAuthorityCityName eq '" +
    city +
    "' and " +
    date +
    " ge 2021-12-18T00:00:00Z" +
    (kind === "one" ? " and NumberOfReceivedOffers eq 1" : "");
  const search = p.get("q")?.trim().slice(0, 70);
  if (search)
    filter +=
      " and contains(tolower(" +
      (call ? "Name" : "ProcedureName") +
      "),'" +
      search.toLowerCase().replaceAll("'", "''") +
      "')";
  const fields =
    "Id,ContractingAuthorityName," +
    (call
      ? "Name,Number,Announced,Status,Type"
      : "ProcedureName,ProcedureNumber,ProcedureId,ProcedureType,LotName,Value,ContractDate,NumberOfReceivedOffers,IsMasterAgreement");
  const url =
    (call ? "Procedures" : "Awards") +
    "?$filter=" +
    encodeURIComponent(filter) +
    "&$select=" +
    fields +
    "&$orderby=" +
    date +
    " desc,Id desc&$top=50&$count=true&$skip=" +
    offset;
  try {
    const d = await query(url),
      rows = d.value,
      sup = {};
    let incomplete = false;
    if (!call && rows.length)
      try {
        const lots = await links(
          "Lots",
          "Id",
          rows.map((x) => x.Id),
          "Id,ProcedureId",
        );
        const groups = await links(
          "SupplierGroups",
          "LotId",
          lots
            .filter((l) =>
              rows.some(
                (r) => r.Id === l.Id && r.ProcedureId === l.ProcedureId,
              ),
            )
            .map((l) => l.Id),
          "LotId,Id",
          " and IsAwarded eq true",
        );
        const pairs = await links(
          "SupplierGroupSupplierLinks",
          "SupplierGroupId",
          groups.map((g) => g.Id),
          "SupplierGroupId,SupplierId",
        );
        const names = await links(
          "Suppliers",
          "Id",
          pairs.map((x) => x.SupplierId),
          "Id,Name",
        );
        for (const group of groups)
          for (const pair of pairs.filter(
            (x) => x.SupplierGroupId === group.Id,
          )) {
            const s = names.find((n) => n.Id === pair.SupplierId);
            if (s) (sup[group.LotId] ??= []).push({ ...s, group: group.Id });
          }
        const additional = await links(
          "SupplierGroupUnregisteredSupplierLinks",
          "SupplierGroupId",
          groups.map((g) => g.Id),
          "SupplierGroupId,UnregisteredSupplierId",
        );
        const lookup = db.prepare(
          "SELECT u.Id,u.Name,s.Id AS registered FROM UnregisteredSuppliersBase u LEFT JOIN SuppliersBase s ON u.SupplierId=s.Id WHERE u.Id=?",
        );
        for (const pair of additional) {
          const group = groups.find((g) => g.Id === pair.SupplierGroupId);
          const s = lookup.get(pair.UnregisteredSupplierId);
          if (group && s)
            (sup[group.LotId] ??= []).push({
              Id: s.Id,
              Name: s.Name,
              unregistered: true,
              group: group.Id,
              key: s.registered ? "r" + s.registered : "u" + s.Id,
            });
        }
      } catch {
        incomplete = true;
      }
    return Response.json({
      rows,
      sup,
      incomplete,
      count: d["@odata.count"],
      source: root + url,
    });
  } catch (e) {
    return Response.json(
      {
        error:
          e.message === "429"
            ? "Portal je privremeno ograničio zahtjeve. Pokušaj za minutu."
            : "Izvor trenutno nije dostupan. Pokušaj ponovo.",
      },
      { status: 503 },
    );
  }
}
