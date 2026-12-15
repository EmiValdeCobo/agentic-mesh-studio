// Desktop panel layout: drag the dividers to resize the side panels, and
// hide/show them from the graph toolbar (or Ctrl+[ / Ctrl+], or double-click
// a divider). Sizes persist in localStorage. On small screens the mobile tab
// bar owns the layout, so all of this is inert there.
const layout = document.getElementById("studio");
const KEY = "mesh-studio-panels";
const LIMITS = { left: [220, 560], right: [320, 720] };
const DEFAULTS = { left: 320, right: 400, leftOpen: true, rightOpen: true };
const CENTER_MIN = 300;

let state = { ...DEFAULTS };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch {}

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

function apply() {
  layout.style.setProperty("--left-w", state.leftOpen ? `${state.left}px` : "0px");
  layout.style.setProperty("--right-w", state.rightOpen ? `${state.right}px` : "0px");
  layout.classList.toggle("left-collapsed", !state.leftOpen);
  layout.classList.toggle("right-collapsed", !state.rightOpen);
  for (const side of ["left", "right"]) {
    const open = state[`${side}Open`];
    const btn = document.getElementById(`toggle-${side}`);
    const name = side === "left" ? "audit panel" : "inspector and chat";
    if (btn) {
      btn.setAttribute("aria-pressed", String(open));
      btn.setAttribute("aria-label", `${open ? "Hide" : "Show"} ${name}`);
      btn.title = `${open ? "Hide" : "Show"} ${name} (Ctrl+${side === "left" ? "[" : "]"})`;
    }
    document.getElementById(`panel-${side}`)?.toggleAttribute("inert", !open);
  }
}

function toggle(side) {
  state[`${side}Open`] = !state[`${side}Open`];
  apply(); save();
}

function makeHandle(side, before) {
  const h = document.createElement("div");
  h.className = `panel-resizer panel-resizer-${side}`;
  h.setAttribute("role", "separator");
  h.setAttribute("aria-orientation", "vertical");
  h.setAttribute("aria-label", `Resize ${side} panel. Double-click to hide or show.`);
  h.tabIndex = 0;
  before.before(h);

  h.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    h.setPointerCapture(e.pointerId);
    const rect = layout.getBoundingClientRect();
    layout.classList.add("is-resizing");
    const other = side === "left" ? (state.rightOpen ? state.right : 0) : (state.leftOpen ? state.left : 0);
    const move = ev => {
      let w = side === "left" ? ev.clientX - rect.left : rect.right - ev.clientX;
      // Drag far enough past the minimum and the panel snaps shut, like Claude's sidebar.
      if (w < LIMITS[side][0] - 80) { state[`${side}Open`] = false; apply(); return; }
      state[`${side}Open`] = true;
      const max = Math.min(LIMITS[side][1], rect.width - other - CENTER_MIN);
      state[side] = clamp(w, [LIMITS[side][0], max]);
      apply();
    };
    const up = () => {
      layout.classList.remove("is-resizing");
      h.removeEventListener("pointermove", move);
      save();
    };
    h.addEventListener("pointermove", move);
    h.addEventListener("pointerup", up, { once: true });
    h.addEventListener("pointercancel", up, { once: true });
  });
  h.addEventListener("dblclick", () => toggle(side));
  h.addEventListener("keydown", e => {
    const step = e.shiftKey ? 48 : 16;
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (dir) {
      e.preventDefault();
      state[`${side}Open`] = true;
      state[side] = clamp(state[side] + (side === "left" ? dir : -dir) * step, LIMITS[side]);
      apply(); save();
    } else if (e.key === "Enter") { e.preventDefault(); toggle(side); }
  });
}

if (layout) {
  makeHandle("left", document.getElementById("panel-center"));
  makeHandle("right", document.getElementById("panel-right"));
  document.getElementById("toggle-left")?.addEventListener("click", () => toggle("left"));
  document.getElementById("toggle-right")?.addEventListener("click", () => toggle("right"));
  document.addEventListener("keydown", e => {
    if (!(e.ctrlKey || e.metaKey) || window.matchMedia("(max-width: 1024px)").matches) return;
    if (e.key === "[") { e.preventDefault(); toggle("left"); }
    else if (e.key === "]") { e.preventDefault(); toggle("right"); }
  });
  apply();
}
