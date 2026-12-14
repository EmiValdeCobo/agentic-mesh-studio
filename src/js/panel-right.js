import { bus } from "./event-bus.js";
import { App } from "./app.js";

export function initPanelRight() {
  const inspectorContent = document.getElementById("inspector-content");
  if (!inspectorContent) return;

  bus.on("node:select", (nodeId) => {
    renderNodeDetails(inspectorContent, nodeId);
  });

  bus.on("audit:complete", ({ url, result }) => {
    renderAuditInspector(inspectorContent, url, result);
  });

  initTabs();
}

function initTabs() {
  document.querySelectorAll(".tab-bar .tab").forEach(tab => {
    tab.addEventListener("click", () => {
      const targetId = tab.dataset.tab;
      document.querySelectorAll(".tab-bar .tab").forEach(t => {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      document.querySelectorAll(".tab-content").forEach(tc => tc.classList.remove("active"));
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      document.getElementById(targetId)?.classList.add("active");
    });
  });
}

function renderNodeDetails(container, nodeId) {
  const state = App.page.getState();
  const node = state.graphNodes.find(n => n.id === nodeId);
  if (!node) {
    container.innerHTML = `<p class="inspector-placeholder">Node "${esc(nodeId)}" not found.</p>`;
    return;
  }

  let html = `<div class="inspector-node">`;
  html += `<h3 class="inspector-node-name">${esc(node.label)}</h3>`;
  html += `<span class="inspector-badge type-${esc(node.type)}">${esc(node.type)}</span>`;

  if (node.data) {
    if (node.data.description) {
      html += `<p class="inspector-desc">${esc(node.data.description)}</p>`;
    }
    if (node.data.tools && node.data.tools.length > 0) {
      html += `<div class="inspector-section"><strong>Tools:</strong><ul>`;
      for (const t of node.data.tools) {
        html += `<li><code>${esc(t)}</code></li>`;
      }
      html += `</ul></div>`;
    }
    if (node.data.hasInstructions !== undefined) {
      html += `<div class="inspector-section"><strong>Has instructions:</strong> ${node.data.hasInstructions ? "Yes" : "No"}</div>`;
    }
  }
  html += `</div>`;
  container.innerHTML = html;

  switchToTab("inspector-tab");
}

function renderAuditInspector(container, url, result) {
  let html = `<div class="inspector-audit">`;
  const when = (() => { const d = new Date(result.timestamp); return isNaN(d) ? result.timestamp : d.toLocaleString(); })();
  html += `<h3>${esc(url)}</h3>`;
  html += `<time class="inspector-time" datetime="${esc(result.timestamp)}">Checked ${esc(when)}</time>`;

  html += `<div class="inspector-section">`;
  html += `<span class="pass-text">${result.summary.passed} passed</span> · `;
  html += `<span class="warn-text">${result.summary.warned} warnings</span> · `;
  html += `<span class="fail-text">${result.summary.failed} failed</span>`;
  html += `</div>`;

  if (result.manifest?.data) {
    const m = result.manifest.data;
    html += `<div class="inspector-section">`;
    html += `<strong>Brand:</strong> ${esc(m.brand || "N/A")}<br>`;
    if (m.networks?.[0]) {
      html += `<strong>Network:</strong> ${esc(m.networks[0].name)} (front: ${esc(m.networks[0].front_man)})<br>`;
    }
    if (m.peer_policy) {
      html += `<strong>Peer policy:</strong> ${esc(m.peer_policy.mode)}<br>`;
    }
    if (m.actions?.agentTools) {
      html += `<strong>Agent tools:</strong> ${m.actions.agentTools.map(t => `<code>${esc(t)}</code>`).join(", ")}<br>`;
    }
    html += `</div>`;
  }

  if (result.network?.agents) {
    html += `<div class="inspector-section"><strong>Agents (${result.network.agents.length}):</strong><ul>`;
    for (const a of result.network.agents) {
      html += `<li><code>${esc(a.name)}</code>: ${esc(a.description?.slice(0, 80) || "No description")}</li>`;
    }
    html += `</ul></div>`;
  }

  const sections = [
    ["manifest", "Agent manifest"], ["wellKnown", "Discovery files"], ["bridge", "Action bridge"],
    ["network", "Agent network"], ["cards", "Agent cards"],
  ];
  const label = { pass: "Passed", warn: "Warning", fail: "Failed", skip: "Not checked", pending: "Checking" };
  html += `<div class="inspector-section"><strong>Checks</strong>`;
  for (const [key, title] of sections) {
    const s = result[key];
    if (!s) continue;
    const st = label[s.status] ? s.status : "pending";
    html += `<div class="inspector-detail-row"><span class="${st}-text">${label[st]}</span> · <strong>${esc(title)}</strong>: ${esc(s.message || "")}</div>`;
  }
  html += `</div>`;

  html += `</div>`;
  container.innerHTML = html;
}

function switchToTab(tabId) {
  const tab = document.querySelector(`.tab[data-tab="${tabId}"]`);
  if (tab) tab.click();
}

function esc(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
