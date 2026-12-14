import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  static CALLERS = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
  }

  static readStateAction() {
    return {
      name: "get_studio_state",
      description: "Read the current state of the studio: latest audit results and NANDA search results. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  static async readState() {
    return {
      info: "Agentic Mesh Studio: audit agentic websites, explore the NANDA Index, and visualize multi-agent networks.",
    };
  }
}

export const registerActions = BridgeActions.registerActions;
