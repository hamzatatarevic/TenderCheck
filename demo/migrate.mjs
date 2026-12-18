import { DatabaseSync, backup } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { tables } from "../lib/national.mjs";
import {
  postgres,
  companySearch,
  writeProfile,
  saveTender,
} from "../lib/postgres.mjs";
import assert from "node:assert/strict";
const test = process.argv.includes("--test");
const target = test
  ? new (await import("@electric-sql/pglite")).PGlite()
  : postgres();
const sql = async (q, p = []) => (await target.query(q, p)).rows;
const resume = process.argv.find((x) => /^\.tendercheck\/backup-\d+$/.test(x));
const folder = resume || ".tendercheck/backup-" + Date.now();
if (!resume) mkdirSync(folder);
async function snapshot(name) {
  if (resume)
    return new DatabaseSync(folder + "/" + name + ".sqlite", {
      readOnly: true,
    });
  const source = new DatabaseSync(".tendercheck/" + name + ".sqlite", {
    readOnly: true,
  });
  await backup(source, folder + "/" + name + ".sqlite");
  source.close();
  return new DatabaseSync(folder + "/" + name + ".sqlite", { readOnly: true });
}
const national = await snapshot("national"),
  data = await snapshot("data");
const names = [...Object.keys(tables), "profiles", "progress", "tenders"];
const quote = (x) => '"' + x + '"';
async function size() {
  if (test) return;
  const mb =
    Number(
      (await sql("SELECT pg_database_size(current_database()) AS n"))[0].n,
    ) / 1000000;
  console.log("Database MB", Math.ceil(mb));
  if (mb > 435) throw Error("Space limit");
}
async function copy(name) {
  const db = name === "tenders" ? data : national;
  const columns = db.prepare("pragma table_info(" + name + ")").all();
  assert(columns.length);
  const fields = columns.map((c) => quote(c.name));
  const types = columns.map((c) =>
    c.name === "payload" || c.name === "records"
      ? "jsonb"
      : c.type === "INTEGER"
        ? "bigint"
        : c.type === "REAL"
          ? "numeric"
          : "text",
  );
  const dest = "tendercheck." + quote(name);
  const definition = fields
    .map((f, i) => f + " " + types[i] + (columns[i].pk ? " PRIMARY KEY" : ""))
    .join(",");
  await sql("CREATE TABLE IF NOT EXISTS " + dest + " (" + definition + ")");
  await sql("REVOKE ALL ON " + dest + " FROM PUBLIC");
  if (!test) await sql("REVOKE ALL ON " + dest + " FROM anon,authenticated");
  const read = db.prepare(
    "SELECT * FROM " +
      quote(name) +
      " ORDER BY " +
      fields[0] +
      " LIMIT 2500 OFFSET ?",
  );
  const count = db.prepare("SELECT count(*) n FROM " + quote(name)).get().n;
  const limit =
    test && !process.argv.includes("--full") && count > 80000 ? 5000 : count;
  let loaded = 0;
  if (resume && fields[0] === '"Id"') {
    const done = await sql('SELECT count(*) n,max("Id") mx FROM ' + dest);
    const n = Number(done[0].n);
    if (
      n &&
      db
        .prepare("select count(*) n from " + quote(name) + " where Id<=?")
        .get(Number(done[0].mx)).n === n
    )
      loaded = n;
  }
  while (loaded < limit) {
    const rows = read.all(loaded);
    for (const r of rows)
      for (const k of ["records", "payload"]) if (r[k]) r[k] = JSON.parse(r[k]);
    const update = ["tenders", "profiles"].includes(name)
      ? "NOTHING"
      : "UPDATE SET " +
        fields
          .slice(1)
          .map((f) => f + "=excluded." + f)
          .join(",");
    await sql(
      "INSERT INTO " +
        dest +
        " SELECT * FROM jsonb_populate_recordset(null::" +
        dest +
        ",$1::jsonb) ON CONFLICT (" +
        fields[0] +
        ") DO " +
        update,
      [JSON.stringify(rows)],
    );
    loaded += rows.length;
    if (loaded % 50000 === 0) await size();
  }
  const n = Number((await sql("SELECT count(*) n FROM " + dest))[0].n);
  if (n < loaded) throw Error("Verification failed");
  if (["profiles", "tenders"].includes(name)) {
    for (const r of db.prepare("SELECT * FROM " + name).all()) {
      const [remote] = await sql(
        "SELECT * FROM " + dest + " WHERE " + fields[0] + "=$1",
        [r[columns[0].name]],
      );
      const field = name === "profiles" ? "records" : "payload";
      assert.deepEqual(remote[field], JSON.parse(r[field]));
    }
  }
  console.log(name, loaded, "verified", n);
}
try {
  console.log("Backup", folder);
  await size();
  await sql("CREATE SCHEMA IF NOT EXISTS tendercheck");
  await sql("REVOKE ALL ON SCHEMA tendercheck FROM PUBLIC");
  if (!test)
    await sql("REVOKE ALL ON SCHEMA tendercheck FROM anon,authenticated");
  for (const name of names) {
    await copy(name);
    await size();
  }
  const example = national
    .prepare(
      "SELECT Id,search FROM SuppliersBase WHERE length(search)>4 order by Id limit 1",
    )
    .get();
  assert(
    (await companySearch(example.search, 0, target)).some(
      (x) => x.key === "r" + example.Id,
    ),
  );
  if (test) {
    const t = { id: "qa" };
    await saveTender(t, target);
    await saveTender(t, target);
    await assert.rejects(saveTender({ id: "qa", revision: 1 }, target));
    await writeProfile("qa", 1, [], target);
  }
  console.log(test ? "LOCAL TEST PASS" : "CLOUD SNAPSHOT VERIFIED");
} catch (e) {
  console.error(
    "Stopped:",
    e.code || e.name,
    e.message === "Space limit" ? "Capacity guard" : "",
  );
  process.exitCode = 1;
} finally {
  national.close();
  data.close();
  if (test) await target.close();
  else await target.end();
}
