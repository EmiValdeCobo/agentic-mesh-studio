/**
 * Agentic Inspector — zero-dependency embeddable debug overlay.
 *
 * Drop this script tag into any agentic website:
 *   <script src="https://your-cdn/agentic-inspector.js" defer></script>
 *
 * It intercepts fetch and postMessage to log agentic traffic,
 * then shows a floating badge + slide-out panel.
 */
(function agenticInspector() {
  "use strict";

  if (typeof window === "undefined") return;
  if (window.__agenticInspector) return;
  window.__agenticInspector = true;

  // ── State ──────────────────────────────────────────────────────
  const logs = { requests: [], bridge: [], errors: [] };
  let panelOpen = false;
  let activeTab = "requests";

  const AGENTIC_PATTERNS = [
    "agent-manifest.json",
    ".network.json",
    "agent-mcp.json",
    ".well-known/nsdeploy",
    "links.json",
    "bridge/",
  ];

  function isAgenticUrl(url) {
    const s = String(url);
    return AGENTIC_PATTERNS.some(function (p) { return s.includes(p); });
  }

  function ts() {
    return new Date().toISOString().slice(11, 23);
  }

  // ── Fetch interceptor ─────────────────────────────────────────
  var origFetch = window.fetch;
  window.fetch = function agenticFetch(input, init) {
    var url = typeof input === "string" ? input : (input && input.url ? input.url : String(input));
    if (isAgenticUrl(url)) {
      var entry = { time: ts(), url: url, method: (init && init.method) || "GET", status: null, cors: null, error: null };
      logs.requests.push(entry);
      return origFetch.apply(this, arguments).then(function (resp) {
        entry.status = resp.status;
        entry.cors = resp.headers.get("access-control-allow-origin") || "(none)";
        updateBadge();
        return resp;
      }).catch(function (err) {
        entry.error = err.message || "Network error";
        entry.status = "blocked";
        logs.errors.push({ time: ts(), type: "fetch", message: entry.error, url: url });
        updateBadge();
        throw err;
      });
    }
    return origFetch.apply(this, arguments);
  };

  // ── Bridge message listener ───────────────────────────────────
  window.addEventListener("message", function (ev) {
    if (!ev.data || typeof ev.data !== "object") return;
    var d = ev.data;
    if (d.type === "nsDeploy" || d.nsAction || d.action || (d.jsonrpc && d.method)) {
      logs.bridge.push({
        time: ts(),
        origin: ev.origin,
        type: d.type || d.method || "message",
        action: d.nsAction || d.action || d.method || null,
        direction: ev.source === window ? "out" : "in",
        preview: JSON.stringify(d).slice(0, 200),
      });
      updateBadge();
    }
  });

  // ── Error listener ────────────────────────────────────────────
  window.addEventListener("error", function (ev) {
    if (ev.filename && isAgenticUrl(ev.filename)) {
      logs.errors.push({ time: ts(), type: "runtime", message: ev.message, url: ev.filename });
      updateBadge();
    }
  });

  // ── Inject CSS ────────────────────────────────────────────────
  var style = document.createElement("style");
  style.textContent = [
    ".agi-badge{position:fixed;bottom:16px;right:16px;z-index:99999;width:40px;height:40px;border-radius:50%;background:#1d4ed8;color:#fff;border:2px solid #3b82f6;cursor:pointer;display:flex;align-items:center;justify-content:center;font:bold 14px system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);transition:transform .15s}",
    ".agi-badge:hover{transform:scale(1.1)}",
    ".agi-badge .agi-count{font-size:11px}",
    ".agi-badge.agi-has-errors{background:#b91c1c;border-color:#ef4444}",
    ".agi-panel{position:fixed;bottom:16px;right:68px;z-index:99998;width:420px;max-height:70vh;background:#161822;color:#e1e4ed;border:1px solid #2a2d3e;border-radius:10px;box-shadow:0 4px 24px rgba(0,0,0,.5);font:13px/1.5 system-ui,sans-serif;display:none;flex-direction:column;overflow:hidden}",
    ".agi-panel.agi-open{display:flex}",
    ".agi-panel-header{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #2a2d3e;background:#1c1f2e}",
    ".agi-panel-header h3{font-size:13px;font-weight:600;margin:0}",
    ".agi-tabs{display:flex;gap:2px;padding:4px 14px 0;background:#1c1f2e;border-bottom:1px solid #2a2d3e}",
    ".agi-tab{padding:6px 10px;font-size:12px;font-weight:500;color:#8b8fa3;background:transparent;border:none;border-bottom:2px solid transparent;cursor:pointer;font-family:inherit}",
    ".agi-tab:hover{color:#e1e4ed}",
    ".agi-tab.agi-active{color:#3b82f6;border-bottom-color:#3b82f6}",
    ".agi-tab .agi-tab-count{background:#2a2d3e;padding:1px 5px;border-radius:8px;font-size:10px;margin-left:4px}",
    ".agi-body{flex:1;overflow-y:auto;padding:8px 14px;max-height:calc(70vh - 100px)}",
    ".agi-entry{padding:6px 0;border-bottom:1px solid #1c1f2e;font-size:12px;word-break:break-all}",
    ".agi-entry:last-child{border-bottom:none}",
    ".agi-time{color:#8b8fa3;margin-right:6px;font-size:11px}",
    ".agi-status{display:inline-block;padding:1px 5px;border-radius:3px;font-size:10px;font-weight:600}",
    ".agi-status-ok{background:#15803d;color:#fff}",
    ".agi-status-err{background:#b91c1c;color:#fff}",
    ".agi-status-warn{background:#a16207;color:#fff}",
    ".agi-dir-in{color:#22c55e}",
    ".agi-dir-out{color:#3b82f6}",
    ".agi-preview{color:#8b8fa3;font-size:11px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".agi-empty{color:#8b8fa3;text-align:center;padding:24px 0}",
    ".agi-clear{background:transparent;border:1px solid #2a2d3e;color:#8b8fa3;padding:3px 8px;border-radius:4px;font-size:11px;cursor:pointer;font-family:inherit}",
    ".agi-clear:hover{color:#e1e4ed;border-color:#8b8fa3}",
  ].join("\n");
  document.head.appendChild(style);

  // ── Badge ─────────────────────────────────────────────────────
  var badge = document.createElement("div");
  badge.className = "agi-badge";
  badge.title = "Agentic Inspector";
  badge.innerHTML = '<span class="agi-count">0</span>';
  badge.addEventListener("click", togglePanel);
  document.body.appendChild(badge);

  function updateBadge() {
    var total = logs.requests.length + logs.bridge.length;
    badge.querySelector(".agi-count").textContent = total > 99 ? "99+" : total;
    badge.classList.toggle("agi-has-errors", logs.errors.length > 0);
    if (panelOpen) renderBody();
  }

  // ── Panel ─────────────────────────────────────────────────────
  var panel = document.createElement("div");
  panel.className = "agi-panel";
  panel.innerHTML = [
    '<div class="agi-panel-header"><h3>Agentic Inspector</h3><button class="agi-clear" id="agi-clear-btn">Clear</button></div>',
    '<div class="agi-tabs">',
    '  <button class="agi-tab agi-active" data-agi-tab="requests">Requests <span class="agi-tab-count" id="agi-req-count">0</span></button>',
    '  <button class="agi-tab" data-agi-tab="bridge">Bridge <span class="agi-tab-count" id="agi-br-count">0</span></button>',
    '  <button class="agi-tab" data-agi-tab="errors">Errors <span class="agi-tab-count" id="agi-err-count">0</span></button>',
    '</div>',
    '<div class="agi-body" id="agi-body"></div>',
  ].join("");
  document.body.appendChild(panel);

  panel.querySelector("#agi-clear-btn").addEventListener("click", function () {
    logs.requests.length = 0;
    logs.bridge.length = 0;
    logs.errors.length = 0;
    updateBadge();
    renderBody();
  });

  panel.querySelectorAll(".agi-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      activeTab = tab.dataset.agiTab;
      panel.querySelectorAll(".agi-tab").forEach(function (t) { t.classList.remove("agi-active"); });
      tab.classList.add("agi-active");
      renderBody();
    });
  });

  function togglePanel() {
    panelOpen = !panelOpen;
    panel.classList.toggle("agi-open", panelOpen);
    if (panelOpen) renderBody();
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderBody() {
    var body = panel.querySelector("#agi-body");
    panel.querySelector("#agi-req-count").textContent = logs.requests.length;
    panel.querySelector("#agi-br-count").textContent = logs.bridge.length;
    panel.querySelector("#agi-err-count").textContent = logs.errors.length;

    var items;
    if (activeTab === "requests") items = logs.requests;
    else if (activeTab === "bridge") items = logs.bridge;
    else items = logs.errors;

    if (items.length === 0) {
      body.innerHTML = '<div class="agi-empty">No ' + activeTab + ' recorded yet.</div>';
      return;
    }

    var html = "";
    for (var i = items.length - 1; i >= 0; i--) {
      var e = items[i];
      html += '<div class="agi-entry">';
      html += '<span class="agi-time">' + esc(e.time) + '</span>';

      if (activeTab === "requests") {
        var statusCls = e.status === "blocked" ? "agi-status-err" : (e.status >= 200 && e.status < 400 ? "agi-status-ok" : "agi-status-warn");
        html += '<span class="agi-status ' + statusCls + '">' + esc(e.status || "pending") + '</span> ';
        html += esc(e.method) + " " + esc(e.url);
        if (e.cors) html += '<div class="agi-preview">CORS: ' + esc(e.cors) + '</div>';
        if (e.error) html += '<div class="agi-preview" style="color:#ef4444">' + esc(e.error) + '</div>';
      } else if (activeTab === "bridge") {
        var dirCls = e.direction === "in" ? "agi-dir-in" : "agi-dir-out";
        html += '<span class="' + dirCls + '">' + esc(e.direction) + '</span> ';
        html += esc(e.type);
        if (e.action) html += ' &rarr; ' + esc(e.action);
        html += ' <span style="color:#8b8fa3">(' + esc(e.origin) + ')</span>';
        if (e.preview) html += '<div class="agi-preview">' + esc(e.preview) + '</div>';
      } else {
        html += '<span class="agi-status agi-status-err">' + esc(e.type) + '</span> ';
        html += esc(e.message);
        if (e.url) html += '<div class="agi-preview">' + esc(e.url) + '</div>';
      }
      html += '</div>';
    }
    body.innerHTML = html;
  }
})();
