import { bus } from "./event-bus.js";
import { CorsAuditor } from "./cors-audit.js";
import { NandaClient } from "./nanda-client.js";
import { App } from "./app.js";

const auditor = new CorsAuditor();
const nanda = new NandaClient();

let searchTimer = null;

export function initPanelLeft() {
  const auditInput = document.getElementById("audit-url-input");
  const auditBtn = document.getElementById("audit-btn");
  const auditResults = document.getElementById("audit-results");
  const nandaInput = document.getElementById("nanda-search-input");
  const nandaResults = document.getElementById("nanda-results");

  if (!auditBtn) return;

  auditBtn.addEventListener("click", () => runAudit(auditInput, auditResults));
  auditInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") runAudit(auditInput, auditResults);
  });

  nandaInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runNandaSearch(nandaInput, nandaResults), 350);
  });

  bus.on("audit:complete", ({ url, result }) => {
    renderAuditResults(auditResults, result);
  });

  bus.on("nanda:results", (results) => {
    renderNandaResults(nandaResults, results);
  });
}

async function runAudit(input, container) {
  const url = input.value.trim();
  if (!url) return;

  container.innerHTML = '<div class="audit-check"><span class="status-dot pending"></span> Auditing&hellip;</div>';
  try {
    const result = await auditor.auditUrl(url);
    App.page.addAudit(result.url, result);

    if (result.network?.agents) {
      const nodes = [];
      const edges = [];
      const frontMan = result.manifest?.data?.networks?.[0]?.front_man;
      for (const agent of result.network.agents) {
        nodes.push({ id: agent.name, label: agent.name, type: "agent", data: agent });
        for (const tool of agent.tools) {
          if (!nodes.find(n => n.id === tool)) {
            const isExternal = tool.startsWith("http://") || tool.startsWith("https://");
            const isAgent = result.network.agents.some(a => a.name === tool);
            nodes.push({
              id: tool,
              label: tool,
              type: isExternal ? "external" : (isAgent ? "agent" : "action"),
              data: { name: tool },
            });
          }
          edges.push({ source: agent.name, target: tool });
        }
      }
      App.page.setGraph(nodes, edges);
      bus.emit("graph:setFrontMan", frontMan);
    }
  } catch (err) {
    container.innerHTML = `<div class="audit-check"><span class="status-dot fail"></span> Error: ${escapeHtml(err.message)}</div>`;
  }
}

async function runNandaSearch(input, container) {
  const query = input.value.trim();
  if (query.length < 2) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = '<div class="audit-check"><span class="status-dot pending"></span> Searching&hellip;</div>';
  const result = await nanda.search(query);

  if (result.ok && result.data) {
    const list = result.data.results || result.data;
    App.page.setNandaResults(Array.isArray(list) ? list : []);
  } else {
    container.innerHTML = `<div class="audit-check"><span class="status-dot warn"></span> ${escapeHtml(result.detail || result.error || "Search failed.")}</div>`;
  }
}

function renderAuditResults(container, result) {
  const checks = [
    { label: "Manifest", ...result.manifest },
    { label: ".well-known", ...result.wellKnown },
    { label: "Bridge", ...result.bridge },
    { label: "Network", ...result.network },
    { label: "Structure", ...result.cards },
  ];

  let html = `<div class="audit-summary">`;
  html += `<span class="summary-stat pass">${result.summary.passed} passed</span> `;
  html += `<span class="summary-stat warn">${result.summary.warned} warn</span> `;
  html += `<span class="summary-stat fail">${result.summary.failed} failed</span>`;
  html += `</div>`;

  for (const check of checks) {
    const dot = check.status || "pending";
    html += `<div class="audit-check"><span class="status-dot ${dot}"></span> <strong>${escapeHtml(check.label)}</strong>: ${escapeHtml(check.message || check.status || "")}</div>`;
    if (check.corsWarning) {
      html += `<div class="audit-check sub"><span class="status-dot warn"></span> ${escapeHtml(check.corsWarning)}</div>`;
    }
  }
  container.innerHTML = html;
}

function renderNandaResults(container, results) {
  if (!results || results.length === 0) {
    container.innerHTML = '<div class="nanda-empty">No results found.</div>';
    return;
  }

  let html = "";
  for (const entry of results.slice(0, 50)) {
    const name = entry.display_name || entry.displayName || entry.org_id || entry.identifier || "Unknown";
    const desc = entry.description || entry.registry_url || "";
    const url = entry.registry_url || entry.url || "";
    html += `<div class="nanda-entry" data-url="${escapeAttr(url)}" data-name="${escapeAttr(name)}">`;
    html += `<div class="nanda-name">${escapeHtml(name)}</div>`;
    if (desc) html += `<div class="nanda-desc">${escapeHtml(desc.slice(0, 120))}</div>`;
    html += `</div>`;
  }
  container.innerHTML = html;

  container.querySelectorAll(".nanda-entry").forEach(el => {
    el.addEventListener("click", () => {
      const url = el.dataset.url;
      const name = el.dataset.name;
      if (url) {
        document.getElementById("audit-url-input").value = url;
        bus.emit("nanda:select", { url, name });
      }
    });
  });
}

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
