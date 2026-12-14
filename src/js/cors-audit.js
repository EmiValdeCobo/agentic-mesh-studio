export class CorsAuditor {
  constructor(options = {}) {
    this.timeout = options.timeout || 10000;
  }

  async auditUrl(url) {
    const baseUrl = this.normalizeUrl(url);
    const result = {
      url: baseUrl,
      timestamp: new Date().toISOString(),
      manifest: { status: "pending" },
      wellKnown: { status: "pending" },
      bridge: { status: "pending" },
      network: { status: "pending" },
      cards: { status: "pending" },
      summary: { passed: 0, warned: 0, failed: 0, checks: [] },
    };

    const manifest = await this.fetchManifest(baseUrl);
    result.manifest = manifest;
    this.tally(result.summary, manifest);

    if (manifest.status === "pass" && manifest.data) {
      const wk = await this.fetchWellKnown(baseUrl);
      result.wellKnown = wk;
      this.tally(result.summary, wk);

      if (manifest.data.actions?.bridge) {
        const bridge = await this.fetchBridge(baseUrl, manifest.data.actions.bridge);
        result.bridge = bridge;
        this.tally(result.summary, bridge);
      } else {
        result.bridge = { status: "warn", message: "No bridge path in manifest." };
        this.tally(result.summary, result.bridge);
      }

      const networks = manifest.data.networks || [];
      if (networks.length > 0 && networks[0].hocon) {
        const net = await this.fetchNetworkFile(baseUrl, networks[0].hocon);
        result.network = net;
        this.tally(result.summary, net);
      } else {
        result.network = { status: "warn", message: "No network file referenced in manifest." };
        this.tally(result.summary, result.network);
      }

      const cards = this.validateManifestStructure(manifest.data);
      result.cards = cards;
      this.tally(result.summary, cards);
    } else {
      result.wellKnown = { status: "skip", message: "Skipped: manifest not available." };
      result.bridge = { status: "skip", message: "Skipped: manifest not available." };
      result.network = { status: "skip", message: "Skipped: manifest not available." };
      result.cards = { status: "skip", message: "Skipped: manifest not available." };
    }

    return result;
  }

  normalizeUrl(url) {
    let u = url.trim();
    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
    if (u.endsWith("/agent-manifest.json")) {
      u = u.slice(0, u.length - "/agent-manifest.json".length);
    }
    return u.replace(/\/+$/, "");
  }

  async fetchWithTimeout(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    try {
      const res = await fetch(url, { signal: controller.signal, mode: "cors" });
      clearTimeout(timer);
      return res;
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  async fetchManifest(baseUrl) {
    const url = baseUrl + "/agent-manifest.json";
    try {
      const res = await this.fetchWithTimeout(url);
      const corsHeader = res.headers.get("access-control-allow-origin");
      const corsOk = corsHeader === "*" || !!corsHeader;
      if (!res.ok) {
        return {
          status: "fail",
          message: `agent-manifest.json returned ${res.status}.`,
          cors: corsOk,
          url,
        };
      }
      const data = await res.json();
      return {
        status: "pass",
        message: "agent-manifest.json found and parsed.",
        cors: corsOk,
        corsWarning: !corsOk ? "Missing Access-Control-Allow-Origin header." : null,
        url,
        data,
      };
    } catch (err) {
      if (err.name === "AbortError") {
        return { status: "fail", message: "Timeout fetching agent-manifest.json.", url };
      }
      return {
        status: "fail",
        message: "Cannot fetch agent-manifest.json. Likely blocked by CORS or the server is unreachable.",
        detail: err.message,
        url,
      };
    }
  }

  async fetchWellKnown(baseUrl) {
    const files = ["nsdeploy.json", "nsdeploy-agent.json"];
    const results = [];
    let allPass = true;

    for (const file of files) {
      const url = baseUrl + "/.well-known/" + file;
      try {
        const res = await this.fetchWithTimeout(url);
        const corsHeader = res.headers.get("access-control-allow-origin");
        if (!res.ok) {
          results.push({ file, status: "fail", message: `Returned ${res.status}.`, cors: !!corsHeader });
          allPass = false;
        } else {
          await res.json();
          results.push({ file, status: "pass", cors: !!corsHeader });
          if (!corsHeader) {
            results[results.length - 1].status = "warn";
            results[results.length - 1].message = "Found but missing CORS header.";
            allPass = false;
          }
        }
      } catch (err) {
        results.push({ file, status: "fail", message: "Cannot fetch: " + err.message });
        allPass = false;
      }
    }

    return {
      status: allPass ? "pass" : (results.some(r => r.status === "fail") ? "fail" : "warn"),
      message: allPass ? ".well-known files found with CORS." : "Some .well-known files missing or lack CORS.",
      files: results,
    };
  }

  async fetchBridge(baseUrl, bridgePath) {
    const url = new URL(bridgePath, baseUrl + "/").href;
    try {
      const res = await this.fetchWithTimeout(url);
      if (!res.ok) {
        return { status: "fail", message: `Bridge returned ${res.status}.`, url };
      }
      const text = await res.text();
      const hasScript = text.includes("<script") || text.includes("bridge-actions");
      return {
        status: "pass",
        message: "Bridge page accessible.",
        hasScript,
        url,
      };
    } catch (err) {
      return {
        status: "warn",
        message: "Cannot fetch bridge page (may be CORS-restricted, which is normal for iframes).",
        detail: err.message,
        url,
      };
    }
  }

  async fetchNetworkFile(baseUrl, networkPath) {
    const url = new URL(networkPath, baseUrl + "/").href;
    try {
      const res = await this.fetchWithTimeout(url);
      const corsHeader = res.headers.get("access-control-allow-origin");
      if (!res.ok) {
        return { status: "fail", message: `Network file returned ${res.status}.`, cors: !!corsHeader, url };
      }
      const data = await res.json();
      const agents = this.extractAgents(data);
      return {
        status: "pass",
        message: `Network file parsed. Found ${agents.length} agent(s).`,
        cors: !!corsHeader,
        corsWarning: !corsHeader ? "Missing CORS header on network file." : null,
        agents,
        url,
      };
    } catch (err) {
      return {
        status: "fail",
        message: "Cannot fetch or parse network file: " + err.message,
        url,
      };
    }
  }

  extractAgents(networkData) {
    const agents = [];
    const tools = networkData.tools || networkData.agents || [];
    for (const t of tools) {
      if (t.name && t.function) {
        agents.push({
          name: t.name,
          description: t.function.description || "",
          tools: Array.isArray(t.tools) ? t.tools.filter(x => typeof x === "string") : [],
          hasInstructions: !!t.instructions,
        });
      }
    }
    return agents;
  }

  validateManifestStructure(manifest) {
    const errors = [];
    const warnings = [];

    if (!manifest.brand) warnings.push("Missing 'brand' field.");
    if (!Array.isArray(manifest.networks) || manifest.networks.length === 0) {
      errors.push("Missing or empty 'networks' array.");
    } else {
      const net = manifest.networks[0];
      if (!net.name) errors.push("networks[0].name is missing.");
      if (!net.front_man) errors.push("networks[0].front_man is missing.");
      if (!net.hocon) errors.push("networks[0].hocon is missing.");
    }
    if (!manifest.llm_router) {
      warnings.push("Missing 'llm_router' configuration.");
    }
    if (!manifest.peer_policy) {
      warnings.push("Missing 'peer_policy'.");
    }
    if (!manifest.actions) {
      errors.push("Missing 'actions' section.");
    } else {
      if (!manifest.actions.module) errors.push("actions.module is missing.");
      if (!Array.isArray(manifest.actions.agentTools)) errors.push("actions.agentTools is missing or not an array.");
    }
    if (!manifest.deployment) {
      warnings.push("Missing 'deployment' section.");
    }

    const status = errors.length > 0 ? "fail" : (warnings.length > 0 ? "warn" : "pass");
    return {
      status,
      message: errors.length > 0
        ? `Manifest has ${errors.length} structural error(s).`
        : (warnings.length > 0
          ? `Manifest valid with ${warnings.length} warning(s).`
          : "Manifest structure valid."),
      errors,
      warnings,
    };
  }

  tally(summary, check) {
    if (check.status === "pass") summary.passed++;
    else if (check.status === "warn") summary.warned++;
    else if (check.status === "fail") summary.failed++;
    summary.checks.push({
      status: check.status,
      message: check.message,
    });
  }
}
