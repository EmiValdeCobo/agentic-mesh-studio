import { bus } from "./event-bus.js";
import { initPanelLeft } from "./panel-left.js";
import { initPanelCenter } from "./panel-center.js";
import { initPanelRight } from "./panel-right.js";

class StudioState {
  constructor() {
    this.audits = new Map();
    this.nandaResults = [];
    this.graphNodes = [];
    this.graphEdges = [];
    this.selectedNode = null;
    this.version = 0;
  }

  getState() {
    const audits = {};
    for (const [url, result] of this.audits) {
      audits[url] = result;
    }
    return {
      audits,
      nandaResults: this.nandaResults,
      graphNodes: this.graphNodes,
      graphEdges: this.graphEdges,
      selectedNode: this.selectedNode,
      version: this.version,
    };
  }

  addAudit(url, result) {
    this.audits.set(url, result);
    this.version++;
    bus.emit("audit:complete", { url, result });
  }

  setNandaResults(results) {
    this.nandaResults = results;
    this.version++;
    bus.emit("nanda:results", results);
  }

  setGraph(nodes, edges, emptyReason = "") {
    this.graphNodes = nodes;
    this.graphEdges = edges;
    this.version++;
    bus.emit("graph:update", { nodes, edges, emptyReason });
  }

  selectNode(nodeId) {
    this.selectedNode = nodeId;
    bus.emit("node:select", nodeId);
  }
}

export class App {
  static page = new StudioState();
}

if (typeof window !== "undefined") {
  window.App = App;

  document.addEventListener("DOMContentLoaded", () => {
    initPanelLeft();
    initPanelCenter();
    initPanelRight();
  });
}
