import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { validateA2ACard, validateMCPCard, validateCard } from "../js/card-validator.js";

describe("validateA2ACard", () => {
  it("passes a valid A2A card", () => {
    const card = {
      name: "Test Agent",
      description: "A test A2A agent.",
      url: "https://agent.example",
      version: "1.0",
      capabilities: { streaming: true },
      skills: [{ id: "chat", name: "Chat" }],
      provider: { organization: "Acme" },
    };
    const result = validateA2ACard(card);
    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);
  });

  it("fails on missing required fields", () => {
    const result = validateA2ACard({});
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.includes("name")));
    assert.ok(result.errors.some(e => e.includes("description")));
    assert.ok(result.errors.some(e => e.includes("url")));
  });

  it("fails on non-object input", () => {
    const result = validateA2ACard(null);
    assert.equal(result.valid, false);
    assert.ok(result.errors[0].includes("not an object"));
  });

  it("warns on missing optional fields", () => {
    const card = { name: "A", description: "B", url: "C" };
    const result = validateA2ACard(card);
    assert.equal(result.valid, true);
    assert.ok(result.warnings.some(w => w.includes("capabilities")));
    assert.ok(result.warnings.some(w => w.includes("version")));
  });

  it("validates skill entries", () => {
    const card = {
      name: "A", description: "B", url: "C",
      skills: [{ id: "s1" }, {}],
    };
    const result = validateA2ACard(card);
    assert.ok(result.warnings.some(w => w.includes("skills[0]") && w.includes("name")));
    assert.ok(result.warnings.some(w => w.includes("skills[1]") && w.includes("id")));
  });

  it("errors if skills is not an array", () => {
    const card = { name: "A", description: "B", url: "C", skills: "not-array" };
    const result = validateA2ACard(card);
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.includes("array")));
  });
});

describe("validateMCPCard", () => {
  it("passes a valid MCP card", () => {
    const card = {
      name: "Test Server",
      description: "A test MCP server.",
      url: "https://mcp.example",
      version: "1.0",
      transport: "sse",
      tools: [{ name: "search", description: "Search documents" }],
    };
    const result = validateMCPCard(card);
    assert.equal(result.valid, true);
    assert.equal(result.errors.length, 0);
  });

  it("fails on missing required fields", () => {
    const result = validateMCPCard({});
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(e => e.includes("name")));
    assert.ok(result.errors.some(e => e.includes("description")));
    assert.ok(result.errors.some(e => e.includes("url")));
  });

  it("validates tool entries", () => {
    const card = {
      name: "A", description: "B", url: "C",
      tools: [{ name: "t1" }, {}],
    };
    const result = validateMCPCard(card);
    assert.ok(result.warnings.some(w => w.includes("tools[0]") && w.includes("description")));
    assert.ok(result.warnings.some(w => w.includes("tools[1]") && w.includes("name")));
  });
});

describe("validateCard", () => {
  it("dispatches to A2A validator", () => {
    const card = { name: "A", description: "B", url: "C" };
    const result = validateCard(card, "a2a");
    assert.equal(result.valid, true);
  });

  it("dispatches to MCP validator", () => {
    const card = { name: "A", description: "B", url: "C" };
    const result = validateCard(card, "mcp");
    assert.equal(result.valid, true);
  });

  it("fails on unknown type", () => {
    const result = validateCard({}, "unknown");
    assert.equal(result.valid, false);
  });
});
