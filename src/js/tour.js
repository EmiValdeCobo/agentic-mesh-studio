// First-visit product tour. Spotlights one part of the studio per step.
// Shown once automatically (remembered in localStorage) and again from the
// "Tour" button in the header. On small screens each step first switches to
// the section it talks about.
import { isMobile, showView } from "./mobile-nav.js";

const KEY = "ams-tour-done";

const STEPS = [
  {
    title: "Welcome to Agentic Mesh Studio",
    text: "This studio checks whether a website is ready for AI agents, shows how its agents connect, and helps you fix what's missing. Here's a 30-second look around.",
  },
  {
    target: "#audit-section", view: "audit",
    title: "1. Audit a website",
    text: "Paste a site's address and select Audit. You get a plain-language checklist: what passed, what's missing, and how to fix it.",
  },
  {
    target: "#nanda-section", view: "audit",
    title: "2. Find agents in the NANDA Index",
    text: "Search the public NANDA Index for agents and services. Pick one to audit it instantly.",
  },
  {
    target: "#panel-center", view: "graph",
    title: "3. See the agent network",
    text: "After an audit, the site's agents and their links appear here as a graph. Drag to move, pinch or use + and − to zoom, and tap an agent to inspect it.",
  },
  {
    target: "#inspector-tab", view: "details", tab: "inspector-tab",
    title: "4. Inspect the details",
    text: "Audit results and whatever you select in the graph are explained here.",
  },
  {
    target: '.tab[data-tab="chat-tab"]', view: "details",
    title: "5. Ask the assistant",
    text: "Stuck? Open Chat and ask in your own words, like \"Why did this audit fail?\". The assistant needs an AI provider first; that's the next step.",
  },
  {
    target: '#agent-app [data-ns-slot="settings"]', view: "details", tab: "chat-tab", openSettings: true,
    title: "6. Connect your AI provider",
    text: "In \"AI model settings\" you put your API key. The quickest option is \"Connect with OpenRouter\" (free tier, one click). Or pick a provider, paste your key and select \"Save and start\". Your messages go only to the provider you choose.",
  },
  {
    target: "#graph-try-example", view: "graph",
    title: "You're ready",
    text: "Not sure where to start? Use \"Try it on this studio\" in the graph to audit this site. You can replay this tour any time from the Tour button at the top.",
    mobileText: "Not sure where to start? Use \"Try it on this studio\" in the Graph tab to audit this site. Use the tabs at the bottom to move around, and replay this tour from the ? button at the top.",
  },
];

let i = 0, els = null, lastFocus = null;

function done() { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } }
function markDone() { try { localStorage.setItem(KEY, "1"); } catch {} }

export function startTour() {
  if (els) return;
  lastFocus = document.activeElement;
  i = 0;
  const scrim = document.createElement("div");
  scrim.className = "tour-scrim";
  const spot = document.createElement("div");
  spot.className = "tour-spot";
  const card = document.createElement("div");
  card.className = "tour-card";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "tour-title");
  card.tabIndex = -1;
  card.innerHTML = `
    <div class="tour-step"></div>
    <h2 id="tour-title"></h2>
    <p></p>
    <div class="tour-dots">${STEPS.map(() => "<i></i>").join("")}</div>
    <div class="tour-actions">
      <button type="button" class="tour-skip">Skip tour</button>
      <button type="button" class="btn tour-back">Back</button>
      <button type="button" class="btn btn-primary tour-next">Next</button>
    </div>`;
  document.body.append(scrim, spot, card);
  els = { scrim, spot, card };
  card.querySelector(".tour-skip").onclick = end;
  card.querySelector(".tour-back").onclick = () => go(i - 1);
  card.querySelector(".tour-next").onclick = () => (i === STEPS.length - 1 ? end() : go(i + 1));
  scrim.onclick = () => {}; // block clicks on the page behind
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", place);
  go(0);
}

function end() {
  if (!els) return;
  markDone();
  Object.values(els).forEach(e => e.remove());
  els = null;
  document.removeEventListener("keydown", onKey, true);
  window.removeEventListener("resize", place);
  if (isMobile()) showView("audit");
  lastFocus?.focus?.();
}

function onKey(e) {
  if (!els) return;
  if (e.key === "Escape") { e.preventDefault(); end(); }
  else if (e.key === "ArrowRight") go(Math.min(i + 1, STEPS.length - 1));
  else if (e.key === "ArrowLeft") go(Math.max(i - 1, 0));
  else if (e.key === "Tab") { // keep focus inside the card
    const f = [...els.card.querySelectorAll("button:not([hidden])")];
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}

function go(n) {
  if (n < 0 || n >= STEPS.length) return;
  i = n;
  const s = STEPS[i];
  if (isMobile() && s.view) showView(s.view);
  if (s.tab) document.querySelector(`.tab[data-tab="${s.tab}"]`)?.click();
  const target = s.target && document.querySelector(s.target);
  if (s.openSettings) target?.querySelectorAll("details.ns-settings").forEach(d => (d.open = true));
  target?.scrollIntoView({ block: "center" });
  const { card } = els;
  card.querySelector(".tour-step").textContent = `Step ${i + 1} of ${STEPS.length}`;
  card.querySelector("h2").textContent = s.title;
  card.querySelector("p").textContent = (isMobile() && s.mobileText) || s.text;
  card.querySelector(".tour-back").hidden = i === 0;
  card.querySelector(".tour-next").textContent = i === 0 ? "Show me" : i === STEPS.length - 1 ? "Get started" : "Next";
  card.querySelectorAll(".tour-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
  // Wait a frame so a newly shown section has its size.
  requestAnimationFrame(() => { place(); card.querySelector(".tour-next").focus(); });
}

function place() {
  if (!els) return;
  const { spot, card } = els;
  const s = STEPS[i];
  const el = s.target && document.querySelector(s.target);
  const vw = window.innerWidth, vh = window.innerHeight, pad = 6, gap = 12;
  const cw = card.offsetWidth, ch = card.offsetHeight;
  const r = el?.getBoundingClientRect();
  if (!r || r.width === 0) {
    spot.classList.add("centered");
    Object.assign(spot.style, { left: vw / 2 + "px", top: vh / 2 + "px", width: "0px", height: "0px" });
    Object.assign(card.style, { left: (vw - cw) / 2 + "px", top: Math.max(12, (vh - ch) / 2) + "px" });
    return;
  }
  spot.classList.remove("centered");
  const top = Math.max(r.top - pad, 4), left = Math.max(r.left - pad, 4);
  const w = Math.min(r.width + pad * 2, vw - left - 4), h = Math.min(r.height + pad * 2, vh - top - 4);
  Object.assign(spot.style, { top: top + "px", left: left + "px", width: w + "px", height: h + "px" });

  // Card: right of the target, else below, else above, else floating at the bottom.
  let cx, cy;
  if (left + w + gap + cw <= vw - 12) { cx = left + w + gap; cy = top; }
  else if (top + h + gap + ch <= vh - 12) { cx = left; cy = top + h + gap; }
  else if (top - gap - ch >= 12) { cx = left; cy = top - gap - ch; }
  else { cx = (vw - cw) / 2; cy = vh - ch - 76; }
  cx = Math.min(Math.max(cx, 12), vw - cw - 12);
  cy = Math.min(Math.max(cy, 12), vh - ch - 12);
  Object.assign(card.style, { left: cx + "px", top: cy + "px" });
}

function init() {
  document.getElementById("tour-start")?.addEventListener("click", startTour);
  if (!done()) setTimeout(startTour, 400);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
