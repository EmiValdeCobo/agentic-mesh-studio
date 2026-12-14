import { describe, it, after, mock } from "node:test";
import { strict as assert } from "node:assert";

const fetchMock = mock.fn();
globalThis.fetch = fetchMock;

const { NandaClient } = await import("../js/nanda-client.js");

function makeResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("NandaClient", () => {
  it("rejects short queries", async () => {
    const client = new NandaClient();
    const result = await client.search("a");
    assert.equal(result.ok, false);
    assert.equal(result.error, "query_too_short");
  });

  it("rejects empty locator", async () => {
    const client = new NandaClient();
    const result = await client.resolve("");
    assert.equal(result.ok, false);
    assert.equal(result.error, "invalid_locator");
  });

  it("searches and returns results", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      return makeResponse({ query: "travel", count: 2, results: [
        { org_id: "acme", display_name: "Acme Travel" },
        { org_id: "globex", display_name: "Globex Tours" },
      ]});
    });

    const client = new NandaClient("https://api.test.nanda");
    const result = await client.search("travel");
    assert.equal(result.ok, true);
    assert.equal(result.data.count, 2);
    assert.equal(result.data.results.length, 2);
  });

  it("resolves a locator", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      return makeResponse({
        locator: "urn:air:nanda.org::acme/1.0",
        identifier: "acme",
        match: "exact",
        entry: { identifier: "acme", displayName: "Acme", type: "agent", url: "https://acme.example" },
      });
    });

    const client = new NandaClient("https://api.test.nanda");
    const result = await client.resolve("urn:air:nanda.org::acme/1.0");
    assert.equal(result.ok, true);
    assert.equal(result.data.match, "exact");
    assert.equal(result.data.entry.identifier, "acme");
  });

  it("lists the index", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      return makeResponse([
        { identifier: "a", displayName: "A" },
        { identifier: "b", displayName: "B" },
      ]);
    });

    const client = new NandaClient("https://api.test.nanda");
    const result = await client.listIndex({ limit: 10, offset: 0 });
    assert.equal(result.ok, true);
    assert.equal(result.data.length, 2);
  });

  it("handles network errors gracefully", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      throw new TypeError("Failed to fetch");
    });

    const client = new NandaClient("https://api.test.nanda");
    const result = await client.search("test");
    assert.equal(result.ok, false);
    assert.equal(result.error, "network_error");
  });

  it("handles HTTP errors", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => {
      return makeResponse({ error: "query_too_short", detail: "Query must be at least 2 characters." }, 422);
    });

    const client = new NandaClient("https://api.test.nanda");
    const result = await client.search("ab");
    assert.equal(result.ok, false);
    assert.equal(result.error, "query_too_short");
  });

  it("caches repeated requests", async () => {
    fetchMock.mock.resetCalls();
    let callCount = 0;
    fetchMock.mock.mockImplementation(async () => {
      callCount++;
      return makeResponse({ query: "cache", count: 1, results: [{ org_id: "x" }] });
    });

    const client = new NandaClient("https://api.test.nanda");
    await client.search("cache");
    await client.search("cache");
    assert.equal(callCount, 1);
  });

  it("enforces client-side rate limit", async () => {
    fetchMock.mock.resetCalls();
    fetchMock.mock.mockImplementation(async () => makeResponse([]));

    const client = new NandaClient("https://api.test.nanda");
    client.rateLimit = 3;
    client.cache.clear();

    const results = [];
    for (let i = 0; i < 5; i++) {
      results.push(await client.listIndex({ limit: 1, offset: i }));
    }
    const limited = results.filter(r => !r.ok && r.error === "rate_limited");
    assert.ok(limited.length > 0, "Should have rate-limited at least one request.");
  });
});
