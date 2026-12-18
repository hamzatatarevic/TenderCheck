import { tab } from "./js/navigation.js";
import { register } from "./js/awards.js";
const $ = (id) => document.getElementById(id);
function add(p, tag, text) {
  const n = document.createElement(tag);
  n.textContent = text;
  p.append(n);
  return n;
}
const num = (n) => n.toLocaleString("de-DE");
async function local(name) {
  const r = await fetch("/" + name + ".json");
  if (!r.ok) throw Error("Podaci nisu dostupni");
  return r.json();
}
let kind = "awards",
  city,
  all = [],
  companies = {},
  request = 0,
  search = "",
  retryOffset = 0;
function renderCalls() {
  $("records").replaceChildren();
  for (const x of all) {
    const a = add($("records"), "article", "");
    add(a, "b", x.Name);
    add(
      a,
      "p",
      x.ContractingAuthorityName +
        " · " +
        x.Number +
        " · " +
        String(x.Announced).slice(0, 10) +
        " · " +
        x.Status,
    );
    const link = add(a, "a", "Izvor #" + x.Id);
    link.href = "https://open.ejn.gov.ba/Procedures?$filter=Id eq " + x.Id;
    link.target = "_blank";
    link.rel = "noopener";
  }
}
async function load(next = "awards", offset = 0) {
  const token = ++request;
  kind = next;
  retryOffset = offset;
  const calls = kind === "calls",
    pilot = kind === "pilot";
  $("heading").textContent = pilot
    ? "Općina Stari Grad · lokalni uzorak"
    : city +
      " · " +
      (calls ? "Postupci" : kind === "one" ? "Jedna ponuda" : "Dodjele");
  for (const id of ["calls", "one", "awards"])
    $(id).classList.toggle("selected", id === kind);
  $("state").textContent = "Učitavam podatke…";
  $("retry").hidden = $("more").hidden = $("source").hidden = true;
  if (!offset) {
    all = [];
    companies = {};
    $("awardView").hidden = $("ranking").hidden = true;
    $("records").replaceChildren();
    $("q").value = $("mode").value = "";
    $("sort").selectedIndex = 0;
  }
  try {
    const params = new URLSearchParams({
      city,
      kind,
      skip: String(offset),
      q: search,
    });
    const data = pilot
      ? { ...(await local("awards")), sup: await local("suppliers") }
      : await (
          await fetch("/api/bih?" + params, {
            signal: AbortSignal.timeout(55000),
          })
        ).json();
    if (token !== request) return;
    if (data.error) throw Error(data.error);
    if (!Array.isArray(data.rows)) throw Error("Neispravan odgovor izvora.");
    all = [...new Map([...all, ...data.rows].map((x) => [x.Id, x])).values()];
    Object.assign(companies, data.sup);
    if (calls) renderCalls();
    else {
      register(all, companies, city);
      $("awardView").hidden = $("ranking").hidden = false;
    }
    $("state").textContent =
      "Učitano " +
      num(all.length) +
      " od " +
      num(data.count ?? all.length) +
      (data.incomplete ? " · Veze firmi trenutno nisu dostupne." : "");
    $("more").hidden =
      pilot || offset + data.rows.length >= data.count || !data.rows.length;
    $("more").onclick = () => load(kind, offset + data.rows.length);
    $("retry").hidden = !data.incomplete;
    if (data.source) {
      $("source").href = data.source;
      $("source").hidden = false;
    }
  } catch (e) {
    if (token !== request) return;
    $("state").textContent =
      e.message + " Dostupan je sačuvani uzorak Stari Grad.";
    $("retry").hidden = false;
  }
}
$("retry").onclick = () => load(kind, retryOffset);
function openList(k) {
  $("term").value = search = "";
  load(k);
  tab("register");
}
for (const k of ["awards", "calls", "one", "pilot"])
  $(k).onclick = () => openList(k);
$("find").onsubmit = (e) => {
  e.preventDefault();
  search = $("term").value.trim();
  load(kind === "pilot" ? "awards" : kind);
};
async function init() {
  const [paths, ...datasets] = await Promise.all(
    ["map", "ProceduresCounts", "AwardsCounts", "AwardsOneCounts"].map(local),
  );
  const counts = datasets.map(
    (d) => new Map(d.map((x) => [x.ContractingAuthorityCityName, x.N])),
  );
  const cities = [...counts[0].keys()].sort((a, b) => a.localeCompare(b, "bs"));
  const labels = ["Postupci", "Dodjele", "Jedna ponuda"];
  for (const [i, v] of [
    cities.length,
    ...datasets.map((d) => d.reduce((s, r) => s + r.N, 0)),
  ].entries()) {
    add(add($("numbers"), "div", ["Područja", ...labels][i]), "b", num(v));
  }
  const svg = $("geo");
  let zoom = 1,
    cx = 292,
    cy = 300;
  function view() {
    const w = 585 / zoom,
      h = 600 / zoom;
    svg.setAttribute(
      "viewBox",
      [
        Math.max(0, Math.min(585 - w, cx - w / 2)),
        Math.max(0, Math.min(600 - h, cy - h / 2)),
        w,
        h,
      ].join(" "),
    );
  }
  $("plus").onclick = () => {
    zoom = Math.min(7, zoom * 1.6);
    view();
  };
  $("minus").onclick = () => {
    zoom = Math.max(1, zoom / 1.6);
    view();
  };
  $("reset").onclick = () => {
    zoom = 1;
    view();
  };
  function choose(c) {
    city = c;
    $("city").value = c;
    $("summary").replaceChildren();
    svg.querySelectorAll("[data-city]").forEach((n) => {
      n.classList.toggle("active", n.dataset.city === c);
      if (n.dataset.city === c) {
        const box = n.getBBox();
        cx = box.x + box.width / 2;
        cy = box.y + box.height / 2;
      }
    });
    view();
    $("tip").textContent = c + " · " + num(counts[1].get(c)) + " dodjela";
    labels.forEach((label, i) => {
      const b = add($("summary"), "button", label);
      add(b, "b", num(counts[i].get(c)) + " →");
      b.onclick = () => openList(["calls", "awards", "one"][i]);
    });
    search = $("term").value = "";
    load();
  }
  function shape(type, attrs) {
    const n = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    svg.append(n);
    return n;
  }
  for (const c of cities) $("city").add(new Option(c, c));
  for (const c of [...Object.keys(paths), "STANARI"]) {
    const v = counts[1].get(c);
    const n = paths[c]
      ? shape("path", { d: paths[c], "fill-rule": "evenodd" })
      : shape("circle", { cx: 319, cy: 121, r: 6 });
    n.dataset.city = c;
    n.setAttribute(
      "fill",
      c === "STANARI"
        ? "#103049"
        : ["#dceee9", "#b3ddcf", "#77bda8", "#3f9880", "#14644f"][
            [500, 1500, 4000, 10000].filter((x) => v > x).length
          ],
    );
    n.onpointerenter = () => {
      $("tip").textContent = c + " · " + num(v) + " dodjela";
    };
    n.onclick = () => choose(c);
    n.setAttribute("aria-label", c);
  }
  for (const [name, x, y] of [
    ["Bihać", 30, 107],
    ["Banja Luka", 179, 115],
    ["Tuzla", 440, 166],
    ["Sarajevo", 403, 304],
    ["Mostar", 318, 402],
    ["Trebinje", 390, 540],
  ])
    shape("text", { x, y }).textContent = name;
  $("city").onchange = (e) => choose(e.target.value);
  choose("STARI GRAD SARAJEVO");
}
init().catch(() => {
  $("tip").textContent =
    "Karta se nije učitala. Osvježi stranicu ili otvori sačuvani uzorak.";
});
