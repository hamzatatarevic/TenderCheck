import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import {
  postgres,
  companySearch,
  saveTender,
  writeProfile,
} from "../lib/postgres.mjs";
import { tables } from "../lib/national.mjs";
const root = process.argv[2];
if (!/^\.tendercheck\/backup-\d+$/.test(root))
  throw Error("Expected snapshot folder");
const db = new DatabaseSync(root + "/national.sqlite", { readOnly: true });
const data = new DatabaseSync(root + "/data.sqlite", { readOnly: true });
const p = postgres();
let total = 0;
try {
  for (const name of [
    ...Object.keys(tables),
    "progress",
    "profiles",
    "tenders",
  ]) {
    const local = name === "tenders" ? data : db;
    const pk = local
      .prepare("pragma table_info(" + name + ")")
      .all()
      .find((x) => x.pk).name;
    const hash = createHash("md5");
    let n = 0;
    for (const row of local
      .prepare(
        "SELECT " +
          pk +
          " k FROM " +
          name +
          " ORDER BY " +
          pk +
          " COLLATE BINARY",
      )
      .iterate()) {
      hash.update(String(row.k) + ",");
      n++;
    }
    const id = '"' + pk + '"';
    const order = pk === "Id" ? id : id + ' COLLATE "C"';
    const result = await p.query(
      `select count(*)::int n, md5(coalesce(string_agg(${id}::text||',','' order by ${order}),'')) digest from tendercheck."${name}"`,
    );
    assert.equal(result.rows[0].n, n);
    assert.equal(result.rows[0].digest, hash.digest("hex"));
    console.log(name, n);
    total += n;
  }
  const { rows } = await p.query(
    'SELECT sum(round("Value"*100)) cents FROM tendercheck."AwardsBase"',
  );
  assert.equal(
    Number(rows[0].cents),
    db.prepare("SELECT sum(round(Value*100)) cents FROM AwardsBase").get()
      .cents,
  );
  assert(
    (await companySearch("berlijeta", 0, p)).some((x) => x.key === "r51202"),
  );
  const c = await p.connect();
  try {
    await c.query("BEGIN");
    const t = { id: crypto.randomUUID() };
    await saveTender(t, c);
    await saveTender(t, c);
    assert.equal(t.revision, 2);
    await writeProfile(t.id, Date.now(), [], c);
  } finally {
    await c.query("ROLLBACK");
    c.release();
  }
  console.log(
    "Verified",
    total,
    (await p.query("SELECT pg_database_size(current_database()) bytes"))
      .rows[0],
  );
} catch (e) {
  console.error("Verification stopped", e.code || e.name);
  process.exitCode = 1;
} finally {
  await p.end();
  db.close();
  data.close();
}
