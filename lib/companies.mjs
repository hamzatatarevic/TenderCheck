import { enabled, postgres, companySearch, writeProfile } from "./postgres.mjs";
import { db, get, put, norm } from "./national.mjs";
const registered = "SupplierGroupSupplierLinks",
  other = "SupplierGroupUnregisteredSupplierLinks";
db.exec(
  "CREATE TABLE IF NOT EXISTS profiles(key TEXT PRIMARY KEY,stamp INTEGER,records TEXT)",
);
const jobs = new Map();
const ids = (rows, k) => [
  ...new Set(rows.map((x) => x[k]).filter(Number.isSafeInteger)),
];
export async function search(text, offset = 0) {
  const term = norm(text);
  if (enabled)
    return {
      rows: await companySearch(term, offset),
      progress: db.prepare("select * from progress").all(),
    };
  const sql = `WITH companies AS (
 SELECT 'r'||Id key,Name,TaxNumber,search FROM SuppliersBase
 UNION ALL SELECT 'u'||u.Id,u.Name,null,u.search FROM UnregisteredSuppliersBase u
 WHERE NOT EXISTS(SELECT 1 FROM SuppliersBase s WHERE s.Id=u.SupplierId)
 UNION ALL SELECT 'r'||s.Id,s.Name,s.TaxNumber,u.search FROM UnregisteredSuppliersBase u JOIN SuppliersBase s ON s.Id=u.SupplierId)
 SELECT key,Name,TaxNumber,count(*) OVER() AS hits FROM companies
 WHERE search LIKE ? OR TaxNumber LIKE ? GROUP BY key ORDER BY min(search NOT LIKE ?),Name,key LIMIT 25 OFFSET ?`;
  const rows =
    term.length >= 2
      ? db.prepare(sql).all("%" + term + "%", term + "%", term + "%", offset)
      : [];
  return { rows, progress: db.prepare("select * from progress").all() };
}
function identity(key) {
  const id = Number(key.slice(1)),
    reg = key.startsWith("r");
  const company = db
    .prepare(
      "select Id,Name from " +
        (reg ? "SuppliersBase" : "UnregisteredSuppliersBase") +
        " where Id=?",
    )
    .get(id);
  if (!company) throw Error("Unknown");
  return {
    ...company,
    reg,
    aliases: reg
      ? db
          .prepare(
            "select Id from UnregisteredSuppliersBase where SupplierId=?",
          )
          .all(id)
          .map((x) => x.Id)
      : [id],
  };
}
async function fetchSet(t, field, values) {
  const result = [];
  for (let i = 0; i < values.length; i += 100) {
    const clause = field + " in (" + values.slice(i, i + 100).join(",") + ")";
    let cursor = 0;
    for (;;) {
      const rows = (await get(t, clause + " and Id gt " + cursor)).value;
      if (!rows.length) break;
      put(t, rows);
      result.push(...rows);
      if (rows.length < 1000) break;
      cursor = rows.at(-1).Id;
    }
  }
  return result;
}
const index = (rows) => new Map(rows.map((x) => [x.Id, x]));
async function sync(key, job) {
  const c = identity(key);
  const links = [
    ...(await fetchSet(registered, "SupplierId", c.reg ? [c.Id] : [])),
    ...(await fetchSet(other, "UnregisteredSupplierId", c.aliases)),
  ];
  const won = await fetchSet(
    "SupplierGroups",
    "Id",
    ids(links, "SupplierGroupId"),
  );
  const lots = ids(won, "LotId").sort((a, b) => b - a);
  job.total = lots.length;
  const records = [];
  for (let i = 0; i < lots.length; i += 100) {
    const batch = lots.slice(i, i + 100);
    const awards = await fetchSet("AwardsBase", "Id", batch);
    const lotMap = index(await fetchSet("LotsBase", "Id", batch));
    const proc = index(
      await fetchSet(
        "ProceduresBase",
        "Id",
        ids([...lotMap.values()], "ProcedureId"),
      ),
    );
    const groups = await fetchSet("SupplierGroups", "LotId", batch);
    const groupIds = ids(groups, "Id");
    const members = [
      ...(await fetchSet(registered, "SupplierGroupId", groupIds)),
      ...(await fetchSet(other, "SupplierGroupId", groupIds)),
    ];
    for (const a of awards) {
      const l = lotMap.get(a.Id),
        p = proc.get(l?.ProcedureId);
      const g = groups.filter((x) => x.LotId === a.Id);
      const participation = members.filter((m) =>
        g.some((x) => x.Id === m.SupplierGroupId),
      );
      const solo =
        g.length === 1 &&
        participation.length === 1 &&
        won.some((w) => w.Id === g[0].Id);
      const authority =
        p &&
        db
          .prepare("select Name from ContractingAuthoritiesBase where Id=?")
          .get(p.ContractingAuthorityId)?.Name;
      records.push({
        ...a,
        procedure: p?.Id,
        title: p?.Name,
        number: p?.Number,
        authority,
        authorityId: p?.ContractingAuthorityId,
        framework: p?.IsMasterAgreement,
        group: !solo,
      });
    }
    job.loaded += batch.length;
    job.records = records;
  }
  const stamp = Date.now();
  if (enabled) await writeProfile(key, stamp, records);
  db.prepare("INSERT OR REPLACE INTO profiles VALUES (?,?,?)").run(
    key,
    stamp,
    JSON.stringify(records),
  );
  job.stamp = stamp;
}
export async function profile(key, start = false) {
  const c = identity(key);
  let job = jobs.get(key);
  if (job && !job.running && Date.now() - job.ended > 60000) {
    jobs.delete(key);
    job = null;
  }
  const saved = enabled
    ? (
        await postgres().query(
          "select stamp::float8 as stamp,records::text as records from tendercheck.profiles where key=$1",
          [key],
        )
      ).rows[0]
    : db.prepare("SELECT * FROM profiles WHERE key=?").get(key);
  if (start && !job?.running && (!saved || Date.now() - saved.stamp > 30000)) {
    if ([...jobs.values()].filter((x) => x.running).length >= 3)
      throw Error("Busy");
    job = { running: true, loaded: 0, total: null, records: [] };
    jobs.set(key, job);
    sync(key, job)
      .catch((e) => {
        job.error =
          e.status === 429
            ? "Portal je ograničio pristup. Pokušaj za nekoliko minuta."
            : "Provjera nije završena. Pokušaj ponovo.";
      })
      .finally(() => {
        job.running = false;
        job.ended = Date.now();
      });
  }
  const records = saved ? JSON.parse(saved.records) : job?.records || [];
  return {
    company: c.Name,
    aliases: c.reg ? c.aliases.length : 0,
    stamp: saved?.stamp,
    running: !!job?.running,
    loaded: job?.loaded,
    total: job?.total,
    error: job?.error,
    records,
  };
}
