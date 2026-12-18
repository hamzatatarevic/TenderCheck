import { enabled, postgres, saveTender } from "./postgres.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
const cloud = process.env.TENDER_STORE === "supabase";
let db;
function local() {
  if (!db) {
    mkdirSync(".tendercheck", { recursive: true });
    db = new DatabaseSync(".tendercheck/data.sqlite");
    db.exec(
      "CREATE TABLE IF NOT EXISTS tenders(id TEXT PRIMARY KEY,revision INTEGER,payload TEXT)",
    );
  }
  return db;
}
async function rest(query, method = "GET", data) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw Error("Missing Supabase configuration");
  const r = await fetch(
    process.env.SUPABASE_URL + "/rest/v1/tenders?" + query,
    {
      method,
      cache: "no-store",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(data),
    },
  );
  if (!r.ok) throw Error("Database unavailable");
  return r.json();
}
export async function list(id) {
  if (enabled)
    return (
      await postgres().query(
        "SELECT payload FROM tendercheck.tenders" + (id ? " WHERE id=$1" : ""),
        id ? [id] : [],
      )
    ).rows.map((r) => r.payload);
  if (cloud)
    return (await rest(id ? "id=eq." + id : "select=payload")).map(
      (x) => x.payload,
    );
  const rows = id
    ? local().prepare("SELECT payload FROM tenders WHERE id=?").all(id)
    : local().prepare("SELECT payload FROM tenders").all();
  return rows.map((x) => JSON.parse(x.payload));
}
export async function save(t) {
  if (enabled) return saveTender(t);
  const old = t.revision || 0;
  t.revision = old + 1;
  const { id, revision } = t;
  const ok = cloud
    ? (
        await rest(
          old ? "id=eq." + id + "&revision=eq." + old : "",
          old ? "PATCH" : "POST",
          { id, revision, payload: t },
        )
      ).length
    : old
      ? local()
          .prepare(
            "UPDATE tenders SET payload=?,revision=? WHERE id=? AND revision=?",
          )
          .run(JSON.stringify(t), revision, id, old).changes
      : local()
          .prepare("INSERT INTO tenders VALUES(?,?,?)")
          .run(id, revision, JSON.stringify(t)).changes;
  if (!ok) throw Error("Conflict");
}
