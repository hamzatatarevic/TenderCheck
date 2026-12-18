const el = (id) => document.getElementById(id);
let current;
async function api(path, body, method = body ? "POST" : "GET") {
  const multi = body instanceof FormData;
  const res = await fetch("/api/" + path, {
    signal: AbortSignal.timeout(70000),
    method,
    body: multi ? body : JSON.stringify(body),
    headers: multi ? {} : { "Content-Type": "application/json" },
  });
  const data = await res.json().catch(() => {
    throw Error("Neispravan odgovor servera. Pokušaj ponovo.");
  });
  if (!res.ok) throw Error(data.error);
  return data;
}
async function run(fn) {
  el("msg").textContent = "Analiza u toku…";
  try {
    await fn();
    el("msg").textContent = "";
  } catch (e) {
    el("msg").textContent = e.message + " · Pokušaj ponovo.";
  }
}
async function refresh(id) {
  const list = await api("tenders");
  el("previous").replaceChildren(
    new Option("Odaberi poziv", ""),
    ...list.map((t) => new Option(t.name + " · " + t.id.slice(0, 6), t.id)),
  );
  if (id) {
    el("previous").value = id;
    show(await api("tenders/" + id));
  }
}
el("call").onsubmit = (e) => {
  e.preventDefault();
  run(async () => refresh((await api("analyze", new FormData(el("call")))).id));
};
el("previous").onchange = (e) => {
  const id = e.target.value;
  if (id) run(() => refresh(id));
  else {
    el("panel").hidden = true;
    el("items").replaceChildren();
  }
};
el("proof").onsubmit = (e) => {
  e.preventDefault();
  run(async () => {
    const tenderId = current.id,
      f = new FormData(el("proof"));
    f.set("tenderId", tenderId);
    await api("documents", f);
    show(await api("match", { tenderId }));
  });
};
function show(t) {
  current = t;
  el("panel").hidden = false;
  el("subject").textContent = t.name;
  el("stats").textContent =
    (t.engine === "rules" ? "Lokalna pravila" : "AI + pravila") +
    " · " +
    t.complete +
    "/" +
    t.requirements.length +
    " potvrđeno · " +
    t.missing +
    " nedostaje · " +
    t.documents.length +
    " dokumenata";
  el("warn").textContent = t.warnings
    .map((w) =>
      w.includes("unavailable:") ? "Jedan AI servis nije dostupan." : w,
    )
    .join(" / ");
  el("items").replaceChildren();
  for (const r of t.requirements) {
    const a = document.createElement("article");
    el("items").append(a);
    function add(tag, text) {
      const n = document.createElement(tag);
      n.textContent = text;
      a.append(n);
      return n;
    }
    add(
      "strong",
      (r.risk_candidate ? "Moguće isključenje · " : "") +
        (r.manual_review ? "Provjeri ručno" : r.status) +
        (r.date ? " · " + r.date : ""),
    );
    add("blockquote", r.evidence);
    add(
      "small",
      "Stranica " +
        r.page +
        " · Odredba " +
        (r.clause || "bez oznake") +
        " · " +
        r.source,
    );
    add("p", r.reason);
    for (const c of r.candidates)
      add(
        "p",
        "Kandidat · " +
          t.documents.find((d) => d.id === c.documentId).name +
          " p. " +
          c.page +
          " — " +
          c.evidence,
      );
    const doc = add("select", "");
    doc.hidden = !r.document;
    doc.append(
      new Option("Odaberi dokaz", ""),
      ...t.documents.map((d) => new Option(d.name, d.id)),
    );
    doc.value = r.documentId || "";
    for (const status of ["complete", "manual_review"]) {
      add(
        "button",
        status === "complete" ? "Potvrdi" : "Ponovo otvori",
      ).onclick = () => {
        const note = prompt("Šta je provjereno?");
        if (note)
          run(async () =>
            show(
              await api(
                "requirements/" + r.id,
                { tenderId: t.id, documentId: doc.value, status, note },
                "PATCH",
              ),
            ),
          );
      };
    }
  }
}
run(() => refresh());
