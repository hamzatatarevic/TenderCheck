import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
mkdirSync(".tendercheck", { recursive: true });
export const db = new DatabaseSync(".tendercheck/national.sqlite");
db.exec(
  "PRAGMA busy_timeout=8000; PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL",
);
export const tables = {
  SuppliersBase: ["Id,Name,TaxNumber", "PersonalityType eq 'JuridicalPerson'"],
  UnregisteredSuppliersBase: ["Id,Name,SupplierId", "IsNaturalPerson eq false"],
  ContractingAuthoritiesBase: ["Id,Name"],
  AwardsBase: ["Id,Value,ContractDate,NumberOfReceivedOffers"],
  SupplierGroups: ["Id,LotId", "IsAwarded eq true and LotId ne null"],
  SupplierGroupSupplierLinks: ["Id,SupplierGroupId,SupplierId"],
  SupplierGroupUnregisteredSupplierLinks: [
    "Id,SupplierGroupId,UnregisteredSupplierId",
  ],
  LotsBase: ["Id,ProcedureId"],
  ProceduresBase: [
    "Id,Name,Number,ContractingAuthorityId,IsMasterAgreement,Type",
  ],
};
export const norm = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replaceAll("đ", "dj")
    .replace(/[^\p{L}\d]/gu, "");
db.exec(
  "CREATE TABLE IF NOT EXISTS progress(name TEXT PRIMARY KEY,cursor INTEGER,loaded INTEGER,total INTEGER,done INTEGER);CREATE TABLE IF NOT EXISTS checked(key TEXT PRIMARY KEY, stamp INTEGER)",
);
for (const [t, [fields]] of Object.entries(tables)) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS " +
      t +
      "(" +
      fields
        .split(",")
        .map((k) =>
          k === "Id"
            ? "Id INTEGER PRIMARY KEY"
            : k +
              (/Id$|Offers|Agreement/.test(k)
                ? " INTEGER"
                : k === "Value"
                  ? " REAL"
                  : " TEXT"),
        )
        .join(",") +
      ",search TEXT)",
  );
  for (const f of fields
    .split(",")
    .filter((k) => k !== "Id" && k.endsWith("Id")))
    db.exec(
      "CREATE INDEX IF NOT EXISTS idx_" + t + f + " ON " + t + "(" + f + ")",
    );
}
export async function get(t, where = "", count = false) {
  const [fields, filter] = tables[t];
  const q = [filter, where]
    .filter(Boolean)
    .map((x) => "(" + x + ")")
    .join(" and ");
  const url =
    "https://open.ejn.gov.ba/" +
    t +
    "?$top=1000&$orderby=Id&$select=" +
    fields +
    (q ? "&$filter=" + encodeURIComponent(q) : "") +
    (count ? "&$count=true" : "");
  const r = await fetch(url, {
    signal: AbortSignal.timeout(40000),
    cache: "no-store",
  });
  if (!r.ok)
    throw Object.assign(Error(t + " HTTP " + r.status), {
      status: r.status,
      wait: Number(r.headers.get("retry-after")),
    });
  const x = await r.json();
  if (!Array.isArray(x.value)) throw Error("Format");
  return x;
}
export function put(t, rows, after = () => {}) {
  const keys = tables[t][0].split(",");
  const st = db.prepare(
    "INSERT OR REPLACE INTO " +
      t +
      " VALUES (" +
      keys.map(() => "?").join(",") +
      ",?)",
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const r of rows)
      st.run(
        ...keys.map((k) =>
          typeof r[k] === "boolean" ? Number(r[k]) : (r[k] ?? null),
        ),
        t.endsWith("SuppliersBase") ? norm(r.Name) : null,
      );
    after();
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
