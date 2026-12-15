// Small screens show one studio section at a time, switched from a bottom
// tab bar. The view lives on <body data-view>, so CSS decides what shows;
// on wide screens the attribute is ignored and all three panels stay visible.
import { bus } from "./event-bus.js";

const MOBILE = window.matchMedia("(max-width: 1024px)");
const VIEWS = ["audit", "graph", "details"];

export function isMobile() { return MOBILE.matches; }

export function showView(view) {
  if (!VIEWS.includes(view)) return;
  document.body.dataset.view = view;
  document.querySelectorAll(".mobile-nav-btn").forEach(b => {
    if (b.dataset.view === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  if (view === "details") setDot(false);
  // The graph canvas measures its parent; let it re-measure once visible.
  if (view === "graph") requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
}

function setDot(on) {
  const dot = document.querySelector(".mobile-nav-dot");
  if (dot) dot.hidden = !on;
}

function init() {
  showView("audit");
  document.querySelectorAll(".mobile-nav-btn").forEach(b =>
    b.addEventListener("click", () => showView(b.dataset.view)));

  // Take people to the result of what they just did.
  bus.on("audit:complete", () => {
    if (document.body.dataset.view !== "details") setDot(true);
  });
  bus.on("graph:update", ({ nodes }) => {
    if (isMobile() && nodes.length > 0) showView("graph");
  });
  bus.on("node:select", (id) => {
    if (isMobile() && id) showView("details");
  });
  // "Try it" on the empty graph starts an audit; the result comes back here.
  document.getElementById("graph-empty")?.addEventListener("click", (e) => {
    if (e.target.closest("#graph-try-example") && isMobile()) showView("audit");
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
