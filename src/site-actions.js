import { App } from "./js/app.js";
import { CorsAuditor } from "./js/cors-audit.js";
import { NandaClient } from "./js/nanda-client.js";

const auditor = new CorsAuditor();
const nanda = new NandaClient();

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getStudioStateAction());
    actions.register(SiteActions.auditUrlAction());
    actions.register(SiteActions.searchNandaIndexAction());
    actions.register(SiteActions.resolveNandaLocatorAction());
    actions.register(SiteActions.generateConfigPatchAction());
  }

  static getStudioStateAction() {
    return {
      name: "get_studio_state",
      description: "Read the current state of Agentic Mesh Studio: the latest audit results, NANDA search results, the graph's nodes and edges, and the selected node. Call it before answering about any audit or search result, and again in each turn that needs it.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getStudioState,
    };
  }

  static getStudioState() {
    return App.page.getState();
  }

  static auditUrlAction() {
    return {
      name: "audit_url",
      description: "Audit a URL for agentic web compliance: fetch its agent-manifest.json, check CORS headers, validate .well-known/ discovery files, check the action bridge, and parse the agent network. Returns a structured audit report with pass/warn/fail for each check. Call it when the user asks to audit, inspect, or check a URL.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["url"],
        properties: {
          url: {
            type: "string",
            description: "The base URL of the agentic website to audit (e.g. https://example.com).",
          },
        },
      },
      execute: SiteActions.auditUrl,
    };
  }

  static async auditUrl(args) {
    const result = await auditor.auditUrl(args.url);
    App.page.addAudit(result.url, result);

    if (result.network?.agents) {
      const nodes = [];
      const edges = [];
      for (const agent of result.network.agents) {
        nodes.push({ id: agent.name, label: agent.name, type: "agent", data: agent });
        for (const tool of agent.tools) {
          const toolId = tool;
          if (!nodes.find(n => n.id === toolId)) {
            const isExternal = tool.startsWith("http://") || tool.startsWith("https://");
            nodes.push({ id: toolId, label: toolId, type: isExternal ? "external" : "action", data: { name: toolId } });
          }
          edges.push({ source: agent.name, target: toolId });
        }
      }
      App.page.setGraph(nodes, edges);
    }

    return result;
  }

  static searchNandaIndexAction() {
    return {
      name: "search_nanda_index",
      description: "Search the NANDA Index for registered agentic services. Returns matching entries with names, descriptions, and locators. Call it when the user asks to search for agents, services, or organizations in the NANDA registry.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: {
            type: "string",
            minLength: 1,
            maxLength: 200,
            description: "The search query.",
          },
        },
      },
      execute: SiteActions.searchNandaIndex,
    };
  }

  static async searchNandaIndex(args) {
    const result = await nanda.search(args.query);
    if (result.ok && result.data) {
      const results = result.data.results || result.data;
      App.page.setNandaResults(Array.isArray(results) ? results : []);
      return { ok: true, query: args.query, count: result.data.count || results.length, results };
    }
    return { ok: false, query: args.query, error: result.error, detail: result.detail };
  }

  static resolveNandaLocatorAction() {
    return {
      name: "resolve_nanda_locator",
      description: "Resolve a NANDA locator (such as urn:air:...) to its full record, including endpoints and capabilities. Call it when the user provides a specific NANDA locator to look up.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["locator"],
        properties: {
          locator: {
            type: "string",
            description: "The NANDA locator string (e.g. urn:air:nanda.org::example-agent/1.0).",
          },
        },
      },
      execute: SiteActions.resolveNandaLocator,
    };
  }

  static async resolveNandaLocator(args) {
    const result = await nanda.resolve(args.locator);
    if (result.ok && result.data) {
      return { ok: true, locator: args.locator, entry: result.data };
    }
    return { ok: false, locator: args.locator, error: result.error, detail: result.detail };
  }

  static generateConfigPatchAction() {
    return {
      name: "generate_config_patch",
      description: "Generate a copy-paste configuration patch based on audit findings. Produces a vercel.json with CORS headers or an agent-manifest.json fix, ready for the user to copy into their project. Call it after an audit when the user asks to fix configuration issues.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["audit_url", "fix_type"],
        properties: {
          audit_url: {
            type: "string",
            description: "The URL that was audited.",
          },
          fix_type: {
            type: "string",
            enum: ["vercel_json", "agent_manifest", "both"],
            description: "What configuration to generate: vercel_json for CORS headers, agent_manifest for manifest fixes, or both.",
          },
        },
      },
      execute: SiteActions.generateConfigPatch,
    };
  }

  static generateConfigPatch(args) {
    const state = App.page.getState();
    const audit = state.audits[args.audit_url];
    const patches = {};

    if (args.fix_type === "vercel_json" || args.fix_type === "both") {
      const networkName = audit?.manifest?.data?.networks?.[0]?.hocon?.replace("./", "").replace(".network.json", "") || "*";
      patches.vercel_json = {
        headers: [
          { source: "/agent-manifest.json", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: `/${networkName}.network.json`, headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: "/agent-mcp.json", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: "/links.json", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: "/.well-known/(.*)", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: "/runtime/sandbox-worker.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'" }] },
        ],
      };
    }

    if (args.fix_type === "agent_manifest" || args.fix_type === "both") {
      const issues = [];
      if (audit?.cards?.errors?.length) {
        for (const err of audit.cards.errors) issues.push(`Fix: ${err}`);
      }
      if (audit?.cards?.warnings?.length) {
        for (const warn of audit.cards.warnings) issues.push(`Consider: ${warn}`);
      }
      if (!issues.length) issues.push("No manifest issues detected in the last audit.");
      patches.agent_manifest_suggestions = issues;
    }

    return { ok: true, audit_url: args.audit_url, fix_type: args.fix_type, patches };
  }
}

export const registerActions = SiteActions.registerActions;
