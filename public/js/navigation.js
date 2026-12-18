import { openCompany } from "/companies.js";
const $ = (id) => document.getElementById(id);
function display(id) {
  $("analysis").hidden = id !== "ai";
  $("explore").hidden = id === "ai" || id === "firms";
  $("firmPage").hidden = id !== "firms";
  document
    .querySelectorAll("[data-tab]")
    .forEach((n) => n.classList.toggle("on", n.dataset.tab === id));
}
export function tab(id) {
  history.replaceState(null, "", "#" + id);
  display(id);
  $("firmBack").hidden = true;
  if (id === "register") $("registar").scrollIntoView();
  else window.scrollTo(0, 0);
}
function route() {
  const key = location.hash.match(/^#firma\/([ru][1-9]\d*)$/)?.[1];
  if (key) {
    $("detail").close();
    display("firms");
    $("firmBack").hidden = false;
    openCompany(key, history.state?.name || "ID " + key.slice(1));
    window.scrollTo(0, 0);
  } else {
    const id = location.hash.slice(1);
    display(["ai", "firms", "register"].includes(id) ? id : "map");
    $("firmBack").hidden = true;
    if (history.state?.scroll != null)
      requestAnimationFrame(() => window.scrollTo(0, history.state.scroll));
  }
}
export function linkCompany(parent, s, text = s.Name) {
  const key = s.key || "r" + s.Id;
  const a = document.createElement("a");
  a.className = "company-link";
  a.textContent = text + " ↗";
  a.href = "#firma/" + key;
  a.onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.replaceState({ scroll: window.scrollY }, "", location.href);
    history.pushState({ name: s.Name, fromList: true }, "", a.href);
    route();
  };
  parent.append(a);
  return a;
}
$("firmBack").onclick = () =>
  history.state?.fromList ? history.back() : tab("register");
document
  .querySelectorAll("[data-tab]")
  .forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
window.addEventListener("popstate", route);
route();
