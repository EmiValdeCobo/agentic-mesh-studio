import { bus } from "./event-bus.js";
import { CorsAuditor } from "./cors-audit.js";
import { NandaClient } from "./nanda-client.js";
import { App } from "./app.js";
import { graphFromAudit } from "./graph-build.js";
export { buildGraph } from "./graph-build.js";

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

  container.innerHTML = '<div class="audit-check"><span class="status-dot pending"></span> Checking the site&hellip;</div>';
  try {
    const result = await auditor.auditUrl(url);
    App.page.addAudit(result.url, result);

    const { nodes, edges, emptyReason } = graphFromAudit(result);
    App.page.setGraph(nodes, edges, emptyReason);
    bus.emit("graph:setFrontMan", result.manifest?.data?.networks?.[0]?.front_man);
  } catch (err) {
    container.innerHTML = `<div class="audit-check"><span class="status-dot fail"></span> Error: ${escapeHtml(err.message)}</div>`;
    App.page.setGraph([], [], "The check couldn't run. Make sure the address is right and starts with https://, then try again.");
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

// Plain-language names and purposes for each check, so people who don't
// know the Open Agentic Web spec still understand what was tested.
const CHECKS = [
  { key: "manifest",  title: "Agent manifest", what: "agent-manifest.json at the site root. It tells agents what this site offers." },
  { key: "wellKnown", title: "Discovery files", what: "Files under /.well-known/ that let directories find the site." },
  { key: "bridge",    title: "Action bridge",  what: "The page that lets agents run actions on the site." },
  { key: "network",   title: "Agent network",  what: "The list of agents and how they connect. This is what the graph draws." },
  { key: "cards",     title: "Agent cards",    what: "Each agent's description is complete and valid." },
];

const STATUS = {
  pass:    { icon: "\u2713", label: "Passed" },
  warn:    { icon: "!",       label: "Warning" },
  fail:    { icon: "\u2715", label: "Failed" },
  skip:    { icon: "\u2013", label: "Not checked" },
  pending: { icon: "\u2026", label: "Checking" },
};

function fixHint(key, check) {
  if (check.status !== "fail" && check.status !== "warn") return "";
  const msg = (check.message || "").toLowerCase();
  if (key === "manifest") {
    if (/\b404\b/.test(msg)) return "Publish an agent-manifest.json at the root of the site.";
    if (msg.includes("cors") || msg.includes("cannot fetch")) return "Make sure the site is online and its server sends Access-Control-Allow-Origin: * for agent-manifest.json.";
    if (msg.includes("timeout")) return "The site took too long to answer. Try again, or check that it is online.";
  }
  if (check.corsWarning || msg.includes("cors")) return "Send Access-Control-Allow-Origin: * on this file so other sites can read it.";
  return "";
}

function verdict(result, host) {
  const { passed, warned, failed } = result.summary;
  if (result.manifest?.status === "fail") {
    return { tone: "fail", title: "Not agent-ready yet",
      text: `Agents can't read ${host}: it has no agent manifest this page can open, so the other checks couldn't run.` };
  }
  if (failed > 0) return { tone: "fail", title: "Needs fixes", text: `${failed} of ${passed + warned + failed} checks failed. See what to fix below.` };
  if (warned > 0) return { tone: "warn", title: "Almost ready", text: `Everything required works, with ${warned} warning${warned > 1 ? "s" : ""} worth fixing.` };
  return { tone: "pass", title: "Agent-ready", text: `${host} passes every check. Its agent network is drawn in the graph.` };
}

function renderAuditResults(container, result) {
  const host = (() => { try { return new URL(result.url).host; } catch { return result.url || "This site"; } })();
  const v = verdict(result, host);

  let html = `<div class="audit-verdict ${v.tone}" role="status">`;
  html += `<div class="audit-verdict-title"><span class="status-icon ${v.tone}" aria-hidden="true">${STATUS[v.tone].icon}</span>${escapeHtml(v.title)}</div>`;
  html += `<p>${escapeHtml(v.text)}</p></div>`;

  html += `<ol class="audit-list">`;
  const skipped = [];
  for (const c of CHECKS) {
    const check = result[c.key] || { status: "pending" };
    const status = STATUS[check.status] ? check.status : "pending";
    if (status === "skip") { skipped.push(c.title); continue; }
    const hint = fixHint(c.key, check);
    html += `<li class="audit-item ${status}">`;
    html += `<span class="status-icon ${status}" aria-hidden="true">${STATUS[status].icon}</span>`;
    html += `<div class="audit-item-body">`;
    html += `<div class="audit-item-head"><strong>${escapeHtml(c.title)}</strong><span class="audit-item-status">${STATUS[status].label}</span></div>`;
    html += `<p class="audit-item-what">${escapeHtml(c.what)}</p>`;
    if (check.message) html += `<p class="audit-item-msg">${escapeHtml(check.message)}</p>`;
    if (check.corsWarning) html += `<p class="audit-item-msg">${escapeHtml(check.corsWarning)}</p>`;
    if (hint) html += `<p class="audit-item-fix"><span>How to fix:</span> ${escapeHtml(hint)}</p>`;
    html += `</div></li>`;
  }
  html += `</ol>`;
  if (skipped.length) {
    html += `<p class="audit-skipped"><span class="status-icon skip" aria-hidden="true">${STATUS.skip.icon}</span>Not checked yet: ${escapeHtml(skipped.join(", "))}. They run once the agent manifest is readable.</p>`;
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
