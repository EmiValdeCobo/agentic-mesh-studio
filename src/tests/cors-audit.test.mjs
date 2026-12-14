import { describe, it, before, after, mock } from "node:test";
import { strict as assert } from "node:assert";

// Stub globalThis.fetch before importing the module under test.
const fetchMock = mock.fn();
globalThis.fetch = fetchMock;

const { CorsAuditor } = await import("../js/cors-audit.js");

function makeResponse(body, status = 200, headers = {}) {
  const headerMap = new Map(Object.entries(headers));
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k) => headerMap.get(k.toLowerCase()) || null },
    json: async () => (typeof body === "string" ? JSON.parse(body) : body),
    text: async () => (typeof body === "string" ? body : JSON.stringify(body)),
  };
}

function validManifest() {
  return {
    brand: "Test Site",
    networks: [{ name: "test_net", front_man: "test_agent", hocon: "./test_net.network.json" }],
    llm_router: { base_url: "https://api.test.com/v1" },
    peer_policy: { mode: "closed" },
    actions: { version: 1, module: "./site-actions.js", bridge: "./bridge/action-bridge.html", agentTools: ["get_state"] },
    deployment: { mode: "static" },
  };
}

function validNetwork() {
  return {
    tools: [
      { name: "test_agent", function: { description: "Test agent" }, instructions: "You are a test agent.", tools: ["website_get_state"] },
    ],
  };
}

describe("CorsAuditor", () => {
  const auditor = new CorsAuditor({ timeout: 5000 });

  after(() => fetchMock.mock.resetCalls());

  it("normalizes URLs correctly", () => {
    assert.equal(auditor.normalizeUrl("example.com"), "https://example.com");
    assert.equal(auditor.normalizeUrl("https://example.com/"), "https://example.com");
    assert.equal(auditor.normalizeUrl("https://example.com/agent-manifest.json"), "https://example.com");
    assert.equal(auditor.normalizeUrl("http://localhost:8080"), "http://localhost:8080");
  });

  it("audits a fully compliant site", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async (url) => {
      if (url.includes("agent-manifest.json") && !url.includes("bridge")) {
        return makeResponse(validManifest(), 200, { "access-control-allow-origin": "*" });
      }
      if (url.includes(".well-known/")) {
        return makeResponse({}, 200, { "access-control-allow-origin": "*" });
      }
      if (url.includes("action-bridge.html")) {
        return makeResponse("<html><script src='bridge-actions.js'></script></html>", 200);
      }
      if (url.includes(".network.json")) {
        return makeResponse(validNetwork(), 200, { "access-control-allow-origin": "*" });
      }
      return makeResponse("Not found", 404);
    });

    const result = await auditor.auditUrl("https://compliant.example");
    assert.equal(result.manifest.status, "pass");
    assert.equal(result.manifest.cors, true);
    assert.equal(result.wellKnown.status, "pass");
    assert.equal(result.bridge.status, "pass");
    assert.equal(result.network.status, "pass");
    assert.equal(result.network.agents.length, 1);
    assert.equal(result.summary.failed, 0);
  });

  it("reports CORS blocked when fetch throws", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      throw new TypeError("Failed to fetch");
    });

    const result = await auditor.auditUrl("https://nocors.example");
    assert.equal(result.manifest.status, "fail");
    assert.ok(result.manifest.message.includes("CORS") || result.manifest.message.includes("Cannot fetch"));
  });

  it("reports HTTP errors from manifest", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      return makeResponse("", 404, { "access-control-allow-origin": "*" });
    });

    const result = await auditor.auditUrl("https://missing.example");
    assert.equal(result.manifest.status, "fail");
    assert.ok(result.manifest.message.includes("404"));
  });

  it("validates manifest structure and reports missing fields", () => {
    const incomplete = { brand: "Test" };
    const cards = auditor.validateManifestStructure(incomplete);
    assert.equal(cards.status, "fail");
    assert.ok(cards.errors.length > 0);
    assert.ok(cards.errors.some(e => e.includes("networks")));
    assert.ok(cards.errors.some(e => e.includes("actions")));
  });

  it("validates a correct manifest structure", () => {
    const cards = auditor.validateManifestStructure(validManifest());
    assert.equal(cards.status, "pass");
    assert.equal(cards.errors.length, 0);
  });

  it("reports timeout", async () => {
    const slowAuditor = new CorsAuditor({ timeout: 1 });
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async (url, opts) => {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => resolve(makeResponse({}, 200)), 5000);
        opts?.signal?.addEventListener?.("abort", () => {
          clearTimeout(timer);
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
      });
    });

    const result = await slowAuditor.auditUrl("https://slow.example");
    assert.equal(result.manifest.status, "fail");
    assert.ok(result.manifest.message.includes("Timeout") || result.manifest.message.includes("Cannot fetch"));
  });

  it("extracts agents from network data", () => {
    const agents = auditor.extractAgents(validNetwork());
    assert.equal(agents.length, 1);
    assert.equal(agents[0].name, "test_agent");
    assert.deepEqual(agents[0].tools, ["website_get_state"]);
  });
});
