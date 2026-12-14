/**
 * Build graph nodes/edges from network agents. Each id appears once: an agent
 * that is also another agent's tool is a single "agent" node, and repeated
 * edges are dropped.
 */
export function buildGraph(agents) {
  const agentNames = new Set(agents.map(a => a.name));
  const nodeMap = new Map();
  const edgeKeys = new Set();
  const edges = [];
  for (const agent of agents) {
    nodeMap.set(agent.name, { id: agent.name, label: agent.name, type: "agent", data: agent });
  }
  for (const agent of agents) {
    const tools = Array.isArray(agent.tools) ? agent.tools : [];
    for (const tool of tools) {
      if (typeof tool !== "string" || !tool) continue;
      if (!nodeMap.has(tool)) {
        const isExternal = tool.startsWith("http://") || tool.startsWith("https://");
        nodeMap.set(tool, {
          id: tool,
          label: tool,
          type: isExternal ? "external" : (agentNames.has(tool) ? "agent" : "action"),
          data: { name: tool },
        });
      }
      const key = agent.name + "\u0000" + tool;
      if (!edgeKeys.has(key)) {
        edgeKeys.add(key);
        edges.push({ source: agent.name, target: tool });
      }
    }
  }
  return { nodes: [...nodeMap.values()], edges };
}

/**
 * Turn an audit result into graph data. When the audit could not read the
 * agent network, return no nodes and a plain-language reason for the empty
 * graph, so old nodes from a previous audit never linger.
 */
export function graphFromAudit(result) {
  const agents = result?.network?.agents;
  if (Array.isArray(agents) && agents.length > 0) {
    return { ...buildGraph(agents), emptyReason: "" };
  }
  const host = (() => { try { return new URL(result?.url).host; } catch { return result?.url || "this site"; } })();
  const reason = result?.manifest && result.manifest.status !== "pass"
    ? `${host} doesn't publish an agent manifest this page can read, so there are no agents to show. The results on the left say what to fix.`
    : `${host} has an agent manifest but doesn't list an agent network, so there is nothing to draw.`;
  return { nodes: [], edges: [], emptyReason: reason };
}
