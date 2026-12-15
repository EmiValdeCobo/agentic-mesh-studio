import { forceDirectedLayout, hierarchicalLayout } from "./graph-layout.js";
import { bus } from "./event-bus.js";

const NODE_COLORS = {
  agent:    { fill: "#1d4ed8", stroke: "#3b82f6", text: "#ffffff" },
  action:   { fill: "#15803d", stroke: "#22c55e", text: "#ffffff" },
  external: { fill: "#b91c1c", stroke: "#ef4444", text: "#ffffff" },
  default:  { fill: "#4b5563", stroke: "#9ca3af", text: "#ffffff" },
};

const NODE_W = 140;
const NODE_H = 40;
const NODE_R = 8;
const FRONT_SCALE = 1.15;

export class GraphRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.nodes = [];
    this.edges = [];
    this.frontManId = null;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.dragging = null;
    this.panning = false;
    this.panStart = null;
    this.selectedId = null;
    this.layoutMode = "force";
    this.animFrame = null;

    this.onMouseDown = this.onMouseDown.bind(this);
    this.onMouseMove = this.onMouseMove.bind(this);
    this.onMouseUp = this.onMouseUp.bind(this);
    this.onWheel = this.onWheel.bind(this);
    this.onResize = this.onResize.bind(this);

    canvas.addEventListener("mousedown", this.onMouseDown);
    canvas.addEventListener("mousemove", this.onMouseMove);
    canvas.addEventListener("mouseup", this.onMouseUp);
    canvas.addEventListener("mouseleave", this.onMouseUp);
    canvas.addEventListener("wheel", this.onWheel, { passive: false });
    window.addEventListener("resize", this.onResize);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas.parentElement);
    this.resize();
  }

  destroy() {
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    this.canvas.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("mouseup", this.onMouseUp);
    this.canvas.removeEventListener("mouseleave", this.onMouseUp);
    this.canvas.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("resize", this.onResize);
    this.resizeObserver?.disconnect();
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
  }

  resize() {
    // Size to the space left under the toolbar, not the whole panel,
    // so the canvas never overflows and causes scrollbars.
    const parent = this.canvas.parentElement;
    const rect = {
      width: parent.clientWidth,
      height: Math.max(0, parent.clientHeight - this.canvas.offsetTop),
    };
    const dpr = window.devicePixelRatio || 1;
    // Fitted while hidden (e.g. a mobile tab not on screen): fit again now it has a size.
    const wasHidden = this.canvas.width === 0 || this.canvas.height === 0;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = rect.width + "px";
    this.canvas.style.height = rect.height + "px";
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (wasHidden && rect.width > 0 && rect.height > 0 && this.nodes.length > 0) this.fitToView();
    this.render();
  }

  onResize() { this.resize(); }

  setData(nodes, edges, frontManId) {
    this.nodes = nodes.map(n => ({ ...n }));
    this.edges = edges.map(e => ({ ...e }));
    this.frontManId = frontManId || null;
    this.applyLayout();
    this.fitToView();
    this.render();
  }

  applyLayout() {
    if (this.layoutMode === "hierarchical") {
      hierarchicalLayout(this.nodes, this.edges, this.frontManId);
    } else {
      forceDirectedLayout(this.nodes, this.edges);
    }
  }

  toggleLayout() {
    this.layoutMode = this.layoutMode === "force" ? "hierarchical" : "force";
    this.applyLayout();
    this.fitToView();
    this.render();
    return this.layoutMode;
  }

  fitToView() {
    if (this.nodes.length === 0) return;
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const n of this.nodes) {
      minX = Math.min(minX, n.x - NODE_W / 2);
      minY = Math.min(minY, n.y - NODE_H / 2);
      maxX = Math.max(maxX, n.x + NODE_W / 2);
      maxY = Math.max(maxY, n.y + NODE_H / 2);
    }
    const graphW = maxX - minX + 80;
    const graphH = maxY - minY + 80;
    this.scale = Math.min(w / graphW, h / graphH, 2);
    this.offsetX = w / 2 - ((minX + maxX) / 2) * this.scale;
    this.offsetY = h / 2 - ((minY + maxY) / 2) * this.scale;
    this.render();
  }

  zoomIn() { this.zoomBy(1.25); }
  zoomOut() { this.zoomBy(0.8); }

  zoomBy(factor) {
    const dpr = window.devicePixelRatio || 1;
    const cx = (this.canvas.width / dpr) / 2;
    const cy = (this.canvas.height / dpr) / 2;
    this.offsetX = cx - (cx - this.offsetX) * factor;
    this.offsetY = cy - (cy - this.offsetY) * factor;
    this.scale *= factor;
    this.scale = Math.max(0.1, Math.min(this.scale, 5));
    this.render();
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale,
    };
  }

  hitTest(sx, sy) {
    const { x, y } = this.screenToWorld(sx, sy);
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      const hw = NODE_W / 2;
      const hh = NODE_H / 2;
      if (x >= n.x - hw && x <= n.x + hw && y >= n.y - hh && y <= n.y + hh) {
        return n;
      }
    }
    return null;
  }

  onMouseDown(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const hit = this.hitTest(sx, sy);
    if (hit) {
      this.dragging = hit;
      this.dragOffsetX = hit.x - this.screenToWorld(sx, sy).x;
      this.dragOffsetY = hit.y - this.screenToWorld(sx, sy).y;
      this.selectedId = hit.id;
      bus.emit("node:select", hit.id);
      this.canvas.style.cursor = "grabbing";
    } else {
      this.panning = true;
      this.panStart = { x: sx, y: sy, ox: this.offsetX, oy: this.offsetY };
      this.canvas.style.cursor = "grabbing";
    }
    this.render();
  }

  onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (this.dragging) {
      const world = this.screenToWorld(sx, sy);
      this.dragging.x = world.x + this.dragOffsetX;
      this.dragging.y = world.y + this.dragOffsetY;
      this.render();
    } else if (this.panning && this.panStart) {
      this.offsetX = this.panStart.ox + (sx - this.panStart.x);
      this.offsetY = this.panStart.oy + (sy - this.panStart.y);
      this.render();
    } else {
      const hit = this.hitTest(sx, sy);
      this.canvas.style.cursor = hit ? "pointer" : "default";
    }
  }

  onMouseUp() {
    this.dragging = null;
    this.panning = false;
    this.panStart = null;
    this.canvas.style.cursor = "default";
  }

  onWheel(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    this.offsetX = sx - (sx - this.offsetX) * factor;
    this.offsetY = sy - (sy - this.offsetY) * factor;
    this.scale *= factor;
    this.scale = Math.max(0.1, Math.min(this.scale, 5));
    this.render();
  }

  render() {
    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.width / dpr;
    const h = this.canvas.height / dpr;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    for (const edge of this.edges) {
      this.drawEdge(edge);
    }
    for (const node of this.nodes) {
      this.drawNode(node);
    }

    ctx.restore();
  }

  drawEdge(edge) {
    const ctx = this.ctx;
    const src = this.nodes.find(n => n.id === edge.source);
    const tgt = this.nodes.find(n => n.id === edge.target);
    if (!src || !tgt) return;

    const dx = tgt.x - src.x;
    const dy = tgt.y - src.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1) return;

    const nx = dx / dist;
    const ny = dy / dist;
    const startX = src.x + nx * NODE_W * 0.4;
    const startY = src.y + ny * NODE_H * 0.6;
    const endX = tgt.x - nx * NODE_W * 0.4;
    const endY = tgt.y - ny * NODE_H * 0.6;

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = "#4b5563";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const arrowSize = 8;
    const ax = endX - nx * arrowSize;
    const ay = endY - ny * arrowSize;
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(ax - ny * arrowSize * 0.4, ay + nx * arrowSize * 0.4);
    ctx.lineTo(ax + ny * arrowSize * 0.4, ay - nx * arrowSize * 0.4);
    ctx.closePath();
    ctx.fillStyle = "#4b5563";
    ctx.fill();
  }

  drawNode(node) {
    const ctx = this.ctx;
    const colors = NODE_COLORS[node.type] || NODE_COLORS.default;
    const isFront = node.id === this.frontManId;
    const isSelected = node.id === this.selectedId;
    const s = isFront ? FRONT_SCALE : 1;
    const w = NODE_W * s;
    const h = NODE_H * s;
    const x = node.x - w / 2;
    const y = node.y - h / 2;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, NODE_R);
    ctx.fillStyle = colors.fill;
    ctx.fill();

    if (isSelected) {
      // Selection ring follows the theme's text colour so it shows on light and dark.
      ctx.strokeStyle = getComputedStyle(this.canvas).getPropertyValue("--fg").trim() || "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    const label = this.truncateLabel(node.label, w - 16);
    ctx.fillStyle = colors.text;
    ctx.font = `${isFront ? "600" : "500"} 12px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, node.x, node.y);

    if (node.type && node.type !== "default") {
      const badge = node.type === "agent" ? "A" : node.type === "action" ? "T" : "E";
      const bx = x + w - 10;
      const by = y + 10;
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fillStyle = colors.stroke;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 8px system-ui, sans-serif";
      ctx.fillText(badge, bx, by);
    }
  }

  truncateLabel(text, maxWidth) {
    if (!text) return "";
    const clean = text.replace(/^website_/, "").replace(/^https?:\/\//, "");
    if (clean.length <= 18) return clean;
    return clean.slice(0, 16) + "…";
  }

  toDataURL() {
    return this.canvas.toDataURL("image/png");
  }
}
