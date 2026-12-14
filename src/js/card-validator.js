export function validateA2ACard(card) {
  const errors = [];
  const warnings = [];

  if (!card || typeof card !== "object") {
    return { valid: false, errors: ["Card is not an object."], warnings: [] };
  }

  if (!card.name || typeof card.name !== "string") errors.push("Missing or invalid 'name' field.");
  if (!card.description || typeof card.description !== "string") errors.push("Missing or invalid 'description' field.");
  if (!card.url || typeof card.url !== "string") errors.push("Missing or invalid 'url' field.");

  if (!card.capabilities || typeof card.capabilities !== "object") {
    warnings.push("Missing 'capabilities' object.");
  }

  if (card.skills !== undefined) {
    if (!Array.isArray(card.skills)) {
      errors.push("'skills' must be an array.");
    } else {
      for (let i = 0; i < card.skills.length; i++) {
        const skill = card.skills[i];
        if (!skill.id) warnings.push(`skills[${i}] missing 'id'.`);
        if (!skill.name) warnings.push(`skills[${i}] missing 'name'.`);
      }
    }
  }

  if (!card.version) warnings.push("Missing 'version' field.");
  if (card.provider && typeof card.provider === "object") {
    if (!card.provider.organization) warnings.push("provider.organization is missing.");
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateMCPCard(card) {
  const errors = [];
  const warnings = [];

  if (!card || typeof card !== "object") {
    return { valid: false, errors: ["Card is not an object."], warnings: [] };
  }

  if (!card.name || typeof card.name !== "string") errors.push("Missing or invalid 'name' field.");
  if (!card.description || typeof card.description !== "string") errors.push("Missing or invalid 'description' field.");
  if (!card.url || typeof card.url !== "string") errors.push("Missing or invalid 'url' field.");

  if (card.tools !== undefined) {
    if (!Array.isArray(card.tools)) {
      errors.push("'tools' must be an array.");
    } else {
      for (let i = 0; i < card.tools.length; i++) {
        const tool = card.tools[i];
        if (!tool.name) warnings.push(`tools[${i}] missing 'name'.`);
        if (!tool.description) warnings.push(`tools[${i}] missing 'description'.`);
      }
    }
  }

  if (!card.version) warnings.push("Missing 'version' field.");
  if (card.transport && typeof card.transport !== "string") {
    warnings.push("'transport' should be a string (e.g., 'sse', 'stdio').");
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function detectCardType(response) {
  const contentType = response.headers?.get?.("content-type") || "";
  if (contentType.includes("a2a-agent-card")) return "a2a";
  if (contentType.includes("mcp-server-card")) return "mcp";
  return null;
}

export function validateCard(card, type) {
  if (type === "a2a") return validateA2ACard(card);
  if (type === "mcp") return validateMCPCard(card);
  return { valid: false, errors: [`Unknown card type: ${type}`], warnings: [] };
}
