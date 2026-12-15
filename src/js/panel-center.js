import { bus } from "./event-bus.js";
import { GraphRenderer } from "./graph-renderer.js";
import { App } from "./app.js";

let renderer = null;
let currentFrontMan = null;

export function initPanelCenter() {
  const canvas = document.getElementById("graph-canvas");
  const emptyMsg = document.getElementById("graph-empty");
  if (!canvas) return;

  renderer = new GraphRenderer(canvas);

  document.getElementById("graph-zoom-in")?.addEventListener("click", () => renderer.zoomIn());
  document.getElementById("graph-zoom-out")?.addEventListener("click", () => renderer.zoomOut());
  document.getElementById("graph-fit")?.addEventListener("click", () => renderer.fitToView());
  document.getElementById("graph-layout-toggle")?.addEventListener("click", () => {
    const mode = renderer.toggleLayout();
    const btn = document.getElementById("graph-layout-toggle");
    if (btn) btn.textContent = mode === "force" ? "Layout" : "Tree";
  });

  // Nothing to zoom or lay out until there is a graph.
  for (const id of ["graph-zoom-in", "graph-zoom-out", "graph-fit", "graph-layout-toggle"]) {
    const b = document.getElementById(id);
    if (b) b.disabled = true;
  }
  // One-click example: audit this studio, which publishes its own agent network.
  document.getElementById("graph-try-example")?.addEventListener("click", () => {
    const input = document.getElementById("audit-url-input");
    input.value = location.origin;
    document.getElementById("audit-btn").click();
  });

  bus.on("graph:update", ({ nodes, edges, emptyReason }) => {
    if (emptyMsg) {
      emptyMsg.style.display = nodes.length > 0 ? "none" : "";
      if (nodes.length === 0) {
        document.getElementById("graph-empty-title").textContent = emptyReason ? "No agents to show" : "See how a site's agents connect";
        document.getElementById("graph-empty-text").textContent = emptyReason ||
          "Enter a website in Audit URL and select Audit, or pick one from the NANDA Index. Its agents and their links appear here.";
      }
    }
    for (const id of ["graph-zoom-in", "graph-zoom-out", "graph-fit", "graph-layout-toggle"]) {
      const b = document.getElementById(id);
      if (b) b.disabled = nodes.length === 0;
    }
    renderer.setData(nodes, edges, currentFrontMan);
    renderList(nodes);
  });

  bus.on("graph:setFrontMan", (id) => {
    currentFrontMan = id;
    if (renderer.nodes.length > 0) {
      renderer.frontManId = id;
      renderer.render();
    }
  });

  bus.on("audit:complete", () => {
    const state = App.page.getState();
    if (state.graphNodes.length > 0) {
      if (emptyMsg) emptyMsg.style.display = "none";
      for (const id of ["graph-zoom-in", "graph-zoom-out", "graph-fit", "graph-layout-toggle"]) {
        const b = document.getElementById(id);
        if (b) b.disabled = false;
      }
      renderer.setData(state.graphNodes, state.graphEdges, currentFrontMan);
      renderList(state.graphNodes);
    }
  });
}

/**
 * Mirror the canvas graph as a list of buttons, so keyboard and screen reader
 * users can select a node too.
 */
function renderList(nodes) {
  const wrap = document.getElementById("graph-list");
  const list = document.getElementById("graph-list-items");
  if (!wrap || !list) return;
  wrap.hidden = nodes.length === 0;
  document.getElementById("graph-list-count").textContent = String(nodes.length);
  list.replaceChildren(...nodes.map((n) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "graph-list-btn";
    b.textContent = `${n.label} (${n.type})`;
    b.addEventListener("click", () => {
      renderer.selectedId = n.id;
      renderer.render();
      bus.emit("node:select", n.id);
    });
    li.append(b);
    return li;
  }));
}

export function getRenderer() {
  return renderer;
}
