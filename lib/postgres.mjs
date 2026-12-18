import { readFileSync } from "node:fs";
import pg from "pg";
export const enabled = process.env.TENDER_STORE === "postgres";
let pool;
export function postgres() {
  if (pool) return pool;
  const {
    TC_POOLER_HOST: host,
    TC_POOLER_USER: user,
    TC_DB_PASSWORD: password,
  } = process.env;
  if (
    !/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(host || "") ||
    !/^postgres\.[a-z0-9]+$/.test(user || "") ||
    !password
  )
    throw Error("Pooler settings missing");
  pool = new pg.Pool({
    host,
    user,
    password,
    port: 5432,
    database: "postgres",
    ssl: {
      rejectUnauthorized: true,
      ca: readFileSync("lib/supabase-ca.crt", "utf8"),
    },
    connectionTimeoutMillis: 12000,
    max: 3,
    idleTimeoutMillis: 15000,
  });
  pool.on("error", () => console.error("PostgreSQL connection unavailable"));
  return pool;
}
export async function companySearch(term, offset, client = postgres()) {
  if (term.length < 2) return [];
  const sql = `WITH c AS (
 SELECT 'r'||"Id" AS key,"Name","TaxNumber",search FROM tendercheck."SuppliersBase"
 UNION ALL
 SELECT coalesce('r'||s."Id",'u'||u."Id"),coalesce(s."Name",u."Name"),s."TaxNumber",u.search
 FROM tendercheck."UnregisteredSuppliersBase" u LEFT JOIN tendercheck."SuppliersBase" s ON s."Id"=u."SupplierId")
 SELECT key,"Name","TaxNumber",count(*) OVER()::int AS hits FROM c
 WHERE search LIKE $1 OR "TaxNumber" LIKE $2
 GROUP BY key,"Name","TaxNumber" ORDER BY bool_and(search NOT LIKE $2),"Name",key LIMIT 25 OFFSET $3`;
  return (await client.query(sql, ["%" + term + "%", term + "%", offset])).rows;
}
export async function writeProfile(key, stamp, records, client = postgres()) {
  await client.query(
    "INSERT INTO tendercheck.profiles VALUES($1,$2,$3) ON CONFLICT(key) DO UPDATE SET stamp=excluded.stamp,records=excluded.records WHERE profiles.stamp<excluded.stamp",
    [key, stamp, JSON.stringify(records)],
  );
}
export async function saveTender(t, client = postgres()) {
  const old = t.revision || 0;
  const next = { ...t, revision: old + 1 };
  const sql = old
    ? "UPDATE tendercheck.tenders SET revision=$2,payload=$3 WHERE id=$1 AND revision=$4 RETURNING id"
    : "INSERT INTO tendercheck.tenders VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id";
  const result = await client.query(sql, [
    t.id,
    next.revision,
    JSON.stringify(next),
    ...(old ? [old] : []),
  ]);
  if (!result.rows.length) throw Error("Conflict");
  t.revision = next.revision;
}
