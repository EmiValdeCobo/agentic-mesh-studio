# Agentic Inspector

A zero-dependency, embeddable debug overlay for agentic websites built on the [Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) standard.

## Quick Start

Add the script to any agentic website:

```html
<script src="https://your-host/agentic-inspector.js" defer></script>
```

A floating badge appears in the bottom-right corner. Click it to open the inspector panel.

## What It Captures

**Requests** — Intercepts `fetch()` calls to agentic files:
- `agent-manifest.json`
- `*.network.json`
- `agent-mcp.json`
- `.well-known/nsdeploy*`
- `links.json`
- `bridge/*`

Each request shows HTTP status, CORS header value, and errors.

**Bridge Messages** — Listens for `postMessage` events from the action bridge iframe (nsDeploy protocol, JSON-RPC, action dispatches). Shows direction (in/out), origin, action name, and a payload preview.

**Errors** — Catches runtime errors from agentic script files.

## Features

- Floating badge with live count (turns red on errors)
- Slide-out panel with three tabs: Requests, Bridge, Errors
- Newest entries first
- Clear button to reset all logs
- Dark theme, `.agi-` prefixed CSS (no conflicts)
- Zero external requests — everything stays local
- IIFE — no globals leaked (except `window.__agenticInspector` guard)

## Usage with Agentic Mesh Studio

The inspector is a community tool built as part of [Agentic Mesh Studio](../../src/). When auditing a site that blocks CORS, embed the inspector on that site to see its agentic traffic from the inside.

## License

MIT
