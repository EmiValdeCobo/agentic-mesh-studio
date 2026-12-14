# Agentic Mesh Studio

**Audit, explore & visualize the Open Agentic Web.**

A 100% static (client-side) developer tool built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) hackathon. It uses the [Cognizant `agentic-web` standard](https://github.com/cognizant-ai-labs/agentic-web) to create a 3-agent multi-agent network that helps developers audit agentic websites for spec compliance, search the [NANDA Index](https://nandaindex.org/) for registered agents, and generate ready-to-copy configuration fixes.

---

## What It Does

### 1. CORS & Spec Compliance Auditor
Paste any URL and the studio fetches its `agent-manifest.json`, checks CORS headers on every public file, validates `.well-known/` discovery endpoints, verifies the action bridge, and parses the agent network — all from the browser. If CORS blocks the request, the studio reports it as a real finding (the same failure any agent runtime would hit).

### 2. NANDA Index Explorer
Search the NANDA Index API for registered agentic services by keyword. Results show agent names, descriptions, and registry URLs. Click any result to auto-fill the audit input and inspect that service.

### 3. Interactive Agent Graph
Audit results populate an interactive Canvas graph. Each agent is a node, each tool is an edge. The front-man agent is visually larger. Drag nodes, pan, zoom, switch between force-directed and hierarchical tree layouts. Click any node to inspect its details.

### 4. Multi-Agent Chat Assistant
A 3-agent network powered by the `nsDeploy` browser runtime:
- **mesh_coordinator** (front-man): routes requests, delegates deep audits and config fixes
- **cors_auditor** (specialist): performs section-by-section CORS analysis
- **config_fixer** (specialist): generates `vercel.json` headers and manifest patches

The assistant runs BYOK (Bring Your Own Key) with a default free model (`meta-llama/llama-4-scout:free` on OpenRouter, $0 cost). Users can switch models via the built-in settings panel.

### 5. Embeddable Agentic Inspector
A community tool (`packages/agentic-inspector/agentic-inspector.js`) — a zero-dependency IIFE script you can embed on any agentic website with a single `<script>` tag. It intercepts `fetch` calls to agentic files and `postMessage` bridge traffic, then shows a floating debug overlay with Requests, Bridge, and Errors tabs.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        index.html (3-Panel UI)                  │
│  ┌──────────┐  ┌────────────────────┐  ┌────────────────────┐  │
│  │ Left     │  │ Center             │  │ Right              │  │
│  │ • Audit  │  │ • Canvas Graph     │  │ • Inspector tab    │  │
│  │ • NANDA  │  │ • Force / Tree     │  │ • Chat tab         │  │
│  │   Search │  │   layout           │  │   (nsDeploy        │  │
│  └──────────┘  └────────────────────┘  │    runtime)        │  │
│                                        └────────────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│  js/cors-audit.js    js/nanda-client.js    js/card-validator.js │
│  js/graph-renderer.js    js/graph-layout.js    js/event-bus.js  │
│  js/panel-left.js    js/panel-center.js    js/panel-right.js   │
│  js/app.js (state management + EventBus pub/sub)                │
├─────────────────────────────────────────────────────────────────┤
│  site-actions.js (5 website_* tools registered with runtime)    │
│  mesh_studio.hocon → mesh_studio.network.json (3 agents)       │
│  agent-manifest.json (peer_policy: open)                        │
├─────────────────────────────────────────────────────────────────┤
│  runtime/ (nsDeploy browser runtime, copied from skill)         │
│  bridge/ (action-bridge sharing get_studio_state read-only)     │
│  .well-known/ (nsdeploy.json, nsdeploy-agent.json)              │
└─────────────────────────────────────────────────────────────────┘
```

**Zero npm dependencies.** All code is vanilla JavaScript ES modules. No build step, no frameworks.

---

## How to Run

```bash
# Clone the repo
git clone https://github.com/EmiValdeCobo/agentic-mesh-studio.git
cd agentic-mesh-studio

# Build the agent network
node skills/agentify-website/scripts/build_network.mjs src/mesh_studio.hocon \
  --manifest src/agent-manifest.json

# Serve locally
node skills/agentify-website/scripts/serve_site.mjs src/ --port 8090

# Open http://127.0.0.1:8090/
```

### Validate

```bash
# Check build is up to date
node skills/agentify-website/scripts/build_network.mjs src/mesh_studio.hocon \
  --manifest src/agent-manifest.json --check

# Run all 49 tests
node --test src/tests/cors-audit.test.mjs src/tests/nanda-client.test.mjs \
  src/tests/card-validator.test.mjs src/tests/agentified.test.mjs

# Check the site can be called by other agentic sites
node skills/agentify-website/scripts/check_partner.mjs http://localhost:8090/mesh_studio
```

### Deploy to Vercel

The `vercel.json` at the repo root sets `outputDirectory: "src"` and configures CORS headers on all public agentic files. Push to a Vercel-connected repo or run `vercel` to deploy.

---

## Project Structure

```
src/                          Application code
├── index.html                3-panel layout
├── styles.css                Dark theme CSS
├── js/                       9 ES modules (app, panels, graph, audit, NANDA, validators)
├── site-actions.js           5 website_* tools
├── site.js                   Runtime mount
├── mesh_studio.hocon         3-agent network definition (source of truth)
├── agent-manifest.json       Agentic site manifest
├── runtime/                  nsDeploy browser runtime
├── bridge/                   Action bridge (read-only state sharing)
├── .well-known/              Discovery endpoints
└── tests/                    49 tests (20 integration + 29 unit)

packages/agentic-inspector/   Community embeddable debug script
├── agentic-inspector.js      Zero-dependency IIFE overlay
└── README.md

vercel.json                   Deployment config with CORS headers
```

---

## Credits & Acknowledgments

This project is built on top of the **Open Agentic Web** framework by [Cognizant AI Labs](https://github.com/cognizant-ai-labs):

- **[agentic-web](https://github.com/cognizant-ai-labs/agentic-web)** — The Open Agentic Web standard, `agentify-website` skill, nsDeploy browser runtime, build scripts (`build_network.mjs`, `serve_site.mjs`, `check_partner.mjs`), and all template/example code that this project builds upon. Licensed under **Apache License 2.0**.
- **[Neuro SAN](https://github.com/cognizant-ai-lab/neuro-san-studio)** — The multi-agent framework powering the HOCON agent network definitions.
- **[NANDA Index](https://nandaindex.org/)** — The public registry for agentic services, whose API this studio integrates with.

The `src/runtime/` directory is a verbatim copy of `skills/agentify-website/runtime/` from the upstream repository, following the established pattern used by all example sites. The test stubs (`scripted_model.mjs`, `stub_document.mjs`, `stub_element.mjs`, `stub_dialog.mjs`, `stub_option.mjs`) are also from the upstream templates.

All new application code in `src/js/`, `src/site-actions.js`, `src/site.js`, `src/index.html`, `src/styles.css`, `src/mesh_studio.hocon`, `src/agent-manifest.json`, `packages/agentic-inspector/`, and `vercel.json` is original work by **EmiValdeCobo**.

---

## License

New application code is released under the **MIT License** (see `LICENSE-MIT`).

The upstream `agentic-web` framework, runtime, scripts, and templates retain their original **Apache License 2.0** (see `LICENSE`).
