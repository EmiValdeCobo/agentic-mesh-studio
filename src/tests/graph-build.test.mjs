import { test } from "node:test";
import assert from "node:assert/strict";
import { buildGraph } from "../js/panel-left.js";

test("agents used as tools of another agent appear once", () => {
  const agents = [
    { name: "mesh_coordinator", tools: ["audit_url", "cors_auditor", "config_fixer"] },
    { name: "cors_auditor", tools: ["audit_url", "get_studio_state"] },
    { name: "config_fixer", tools: ["generate_config_fix"] },
  ];
  const { nodes, edges } = buildGraph(agents);
  const ids = nodes.map(n => n.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(nodes.filter(n => n.id === "config_fixer").length, 1);
  assert.equal(nodes.find(n => n.id === "cors_auditor").type, "agent");
  assert.equal(nodes.find(n => n.id === "audit_url").type, "action");
  assert.equal(edges.length, 6);
});

test("duplicate tool entries do not duplicate edges", () => {
  const { edges } = buildGraph([{ name: "a", tools: ["t", "t"] }]);
  assert.equal(edges.length, 1);
});

test("external URLs are typed external and missing tools are ok", () => {
  const { nodes } = buildGraph([{ name: "a", tools: ["https://x.dev/agent"] }, { name: "b" }]);
  assert.equal(nodes.find(n => n.id === "https://x.dev/agent").type, "external");
  assert.equal(nodes.length, 3);
});

import { graphFromAudit } from "../js/graph-build.js";

test("a failed audit clears the graph and explains why", () => {
  const g = graphFromAudit({ url: "https://viree.ai/x", manifest: { status: "fail" } });
  assert.equal(g.nodes.length, 0);
  assert.match(g.emptyReason, /viree\.ai/);
});

test("a good audit gives nodes and no reason", () => {
  const g = graphFromAudit({ url: "http://a", network: { agents: [{ name: "a", tools: ["t"] }] } });
  assert.equal(g.nodes.length, 2);
  assert.equal(g.emptyReason, "");
});
