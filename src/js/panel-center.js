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

  bus.on("graph:update", ({ nodes, edges }) => {
    if (emptyMsg) emptyMsg.style.display = nodes.length > 0 ? "none" : "";
    renderer.setData(nodes, edges, currentFrontMan);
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
      renderer.setData(state.graphNodes, state.graphEdges, currentFrontMan);
    }
  });
}

export function getRenderer() {
  return renderer;
}
