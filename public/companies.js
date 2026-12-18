const el = (id) => document.getElementById(id);
const add = (p, t, s) => {
  const x = document.createElement(t);
  x.textContent = s;
  p.append(x);
  return x;
};
const number = (n) => n.toLocaleString("de-DE");
const money = (n) =>
  (n / 100).toLocaleString("de-DE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " KM";
const sum = (rows) => rows.reduce((s, r) => s + Math.round(r.Value * 100), 0);
const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Sarajevo" });
let timer,
  serial = 0,
  token = 0,
  key = "",
  list = [],
  offset = 0,
  page = 0;
async function api(params, method = "GET") {
  const r = await fetch("/api/companies?" + new URLSearchParams(params), {
    method,
    signal: AbortSignal.timeout(18000),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  return d;
}
export function openCompany(id, name) {
  clearTimeout(timer);
  serial++;
  key = id;
  el("hits").replaceChildren();
  el("corp").value = name;
  load(false, ++token);
}
async function find() {
  const q = el("corp").value.trim(),
    seq = ++serial;
  try {
    const { rows, progress } = await api({ q, offset });
    if (seq !== serial) return;
    const n = progress.reduce((a, x) => a + x.loaded, 0),
      total = progress.reduce((a, x) => a + x.total, 0);
    el("firmStats").textContent =
      "Pozadinski uvoz · " +
      number(n) +
      " od približno " +
      number(total) +
      " zapisa u " +
      progress.length +
      " tabela";
    el("importbar").value = total ? n / total : 0;
    const p = el("hits");
    p.replaceChildren();
    if (q.length < 2) return;
    add(
      p,
      "p",
      rows.length
        ? "Pronađeno: " +
            rows[0].hits +
            " · Prikaz " +
            (offset + 1) +
            "–" +
            (offset + rows.length)
        : "Nema rezultata. Pokušaj s kraćim nazivom.",
    );
    for (const r of rows) {
      const b = add(p, "button", "");
      b.className = "row";
      add(b, "span", r.Name);
      add(
        b,
        "small",
        (r.TaxNumber ? "JIB " + r.TaxNumber : "Neregistrovani dobavljač") +
          " · ID " +
          r.key.slice(1) +
          " →",
      );
      b.onclick = () => {
        key = r.key;
        el("corp").value = r.Name;
        p.replaceChildren();
        load(false, ++token);
        el("firmDetail").scrollIntoView({ block: "start" });
      };
    }
    if (offset)
      add(p, "button", "← Prethodni").onclick = () => {
        offset -= 25;
        find();
      };
    if (rows[0]?.hits > offset + 25)
      add(p, "button", "Sljedeći →").onclick = () => {
        offset += 25;
        find();
      };
  } catch {
    el("hits").textContent = "Pretraga nije dostupna. Pokušaj ponovo.";
  }
}
el("corp").oninput = () => {
  if (location.hash.startsWith("#firma/"))
    history.replaceState(null, "", "#firms");
  serial++;
  token++;
  offset = 0;
  el("firmDetail").hidden = true;
  el("hits").replaceChildren();
  clearTimeout(timer);
  timer = setTimeout(find, 250);
};
el("corp").onfocus = () => {
  if (el("corp").value) el("corp").select();
};
el("refresh").onclick = () => load(true, ++token);
el("checkProgress").onclick = find;
find();
async function load(force, id, poll = false) {
  const state = el("firmState");
  el("firmDetail").hidden = false;
  if (!poll) {
    el("refresh").disabled = true;
    el("firmTitle").textContent = el("corp").value;
    state.textContent = "Provjeravam lokalnu bazu…";
    el("companyData").hidden = true;
    el("riskFilter").value = "";
    el("contractQuery").value = "";
  }
  try {
    const d = await api({ key }, force ? "POST" : "GET");
    if (id !== token) return;
    if (
      !force &&
      !poll &&
      !d.running &&
      (!d.stamp || Date.now() - d.stamp > 86400000)
    )
      return load(true, id, true);
    el("corp").value = d.company;
    el("firmTitle").textContent = d.company + " · ID " + key.slice(1);
    el("refresh").disabled = d.running;
    state.textContent = [
      d.running
        ? "Provjeravam portal… " +
          (d.total != null ? d.loaded + " / " + d.total + " lotova" : "")
        : "",
      d.error || "",
      d.stamp
        ? "Sačuvani presjek · " + new Date(d.stamp).toLocaleString("hr-HR")
        : "Nepotpuni rezultati",
      d.aliases ? "Službeno povezanih zapisa: " + d.aliases : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (d.records.length || d.stamp) {
      el("companyData").hidden = false;
      show(d.records);
    }
    if (d.running) setTimeout(() => load(false, id, true), 1800);
  } catch (e) {
    if (id === token) {
      state.textContent = e.message || "Dohvat nije uspio. Pokušaj ponovo.";
      el("refresh").disabled = false;
    }
  }
}
function show(records) {
  const years = new Map();
  list = records
    .map((r) => {
      const date = r.ContractDate ? day.format(new Date(r.ContractDate)) : "";
      const year = date.slice(0, 4);
      if (year && r.authorityId) {
        if (!years.has(r.authorityId)) years.set(r.authorityId, new Set());
        years.get(r.authorityId).add(year);
      }
      return { ...r, date, year };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const r of list) {
    r.flags = [];
    if (r.NumberOfReceivedOffers === 1)
      r.flags.push("Jedna zaprimljena ponuda");
    if (years.get(r.authorityId)?.size >= 3)
      r.flags.push("Isti organ u najmanje 3 godine");
  }
  const known = list.filter((r) => Number.isFinite(r.Value)),
    single = known.filter((r) => !r.group && r.framework === false);
  const box = el("totals");
  box.replaceChildren();
  for (const [k, v] of [
    ["Dodjele · jedinstveni lotovi", list.length],
    [
      "Samostalni ugovori · " + single.length,
      single.length ? money(sum(single)) : "—",
    ],
    ["Grupne ili nejasne veze", list.filter((r) => r.group).length],
    ["Dodjele sa signalom", list.filter((r) => r.flags.length).length],
  ]) {
    const x = add(box, "div", k);
    add(x, "b", v);
  }
  const graph = el("years");
  graph.replaceChildren();
  add(
    graph,
    "p",
    "Vrijednost svih dodjela s poznatim iznosom (" +
      known.length +
      "): " +
      (known.length ? money(sum(known)) : "—") +
      ". Uključuje pune iznose grupnih dodjela i okvirnih sporazuma. To nije prihod firme ni iznos isplate.",
  );
  if (single.length) {
    add(graph, "h3", "Samostalni ugovori po godinama");
    const groups = [...new Set(single.map((r) => r.year))].map((y) => [
      y,
      sum(single.filter((r) => r.year === y)),
    ]);
    const max = Math.max(1, ...groups.map((x) => x[1]));
    for (const [year, value] of groups) {
      const bar = add(
        graph,
        "div",
        (year || "Bez datuma") + " · " + money(value),
      );
      bar.className = "bar";
      bar.style.setProperty("--width", (value / max) * 100 + "%");
    }
  }
  page = 0;
  draw();
}
function draw() {
  const q = el("contractQuery").value.toLowerCase().trim(),
    mode = el("riskFilter").value;
  const rows = list.filter(
    (r) =>
      [r.title, r.number, r.authority, r.year]
        .join(" ")
        .toLowerCase()
        .includes(q) &&
      (!mode ||
        (mode === "one" && r.NumberOfReceivedOffers === 1) ||
        (mode === "flags" && r.flags.length) ||
        (mode === "group" && r.group)),
  );
  const p = el("contracts");
  p.replaceChildren();
  add(p, "p", rows.length + " rezultata");
  for (const r of rows.slice(page * 15, page * 15 + 15)) {
    const a = add(p, "article", "");
    add(
      a,
      "small",
      (r.date || "Bez datuma") + " · " + (r.number || "Bez broja"),
    );
    add(a, "h3", r.title || "Naziv nedostupan");
    add(a, "p", r.authority || "Organ nije povezan");
    add(
      a,
      "b",
      (r.Value == null ? "Iznos nepoznat" : money(Math.round(r.Value * 100))) +
        (r.group ? " · grupa ili nepotpuna veza" : "") +
        (r.framework ? " · okvirni sporazum" : ""),
    );
    add(
      a,
      "small",
      "Primljene ponude: " + (r.NumberOfReceivedOffers || "nepoznato"),
    );
    if (r.flags.length) add(a, "strong", r.flags.join(" · "));
    for (const [name, url] of [
      ["Dodjela", "Awards?$filter=Id eq " + r.Id],
      ["Grupa dobavljača", "SupplierGroups?$filter=LotId eq " + r.Id],
    ]) {
      const link = add(a, "a", name + " ↗");
      link.href = "https://open.ejn.gov.ba/" + url;
      link.target = "_blank";
      link.rel = "noopener";
    }
  }
  if (page)
    add(p, "button", "← Prethodna").onclick = () => {
      page--;
      draw();
      p.scrollIntoView();
    };
  if (rows.length > (page + 1) * 15)
    add(p, "button", "Sljedeća →").onclick = () => {
      page++;
      draw();
      p.scrollIntoView();
    };
}
for (const id of ["riskFilter", "contractQuery"])
  el(id).oninput = () => {
    page = 0;
    draw();
  };
