# Agentic Mesh Studio — Guion del video de submission (~3 min)

> Narración en inglés (Devpost la juzga en inglés). Las indicaciones de pantalla van en *cursiva* y en español.
> Antes de grabar: build de la red, `serve_site.mjs` en el puerto 8090 (o la URL de Vercel), una API key de OpenRouter lista, y una URL de un sitio agentic que funcione (p. ej. uno de `docs/agentic_websites.md`) más una que falle por CORS.

---

## 0:00 – 0:20 · Hook / problema

*Pantalla: landing del Open Agentic Web o el README del reto. Corte rápido a la Studio cargada.*

> "The Open Agentic Web lets any website publish an agent network as plain JSON that runs in the browser. But building one is easy to get wrong — a missing CORS header, a broken `.well-known` file, a bad manifest — and the site silently becomes invisible to every other agent.
> So I built **Agentic Mesh Studio**: a tool to audit, explore and visualize agentic websites — and it's an agentic website itself."

## 0:20 – 0:35 · Qué es

*Pantalla: la UI de 3 paneles completa. Señala izquierda, centro, derecha.*

> "It's 100% static — vanilla JavaScript, no backend, no build step, deployed on Vercel. Left: audit and discovery. Center: a live graph of the agent network. Right: an inspector and a multi-agent assistant."

## 0:35 – 1:10 · Auditoría CORS y del spec

*Pantalla: pega la URL del sitio que funciona → Audit. Muestra los checks en verde.*

> "Let's audit a real agentic site. The Studio fetches its `agent-manifest.json`, checks CORS headers on every public file, validates the `.well-known` discovery endpoints and the action bridge, and parses the network — all from the browser."

*Pantalla: ahora la URL que falla. Muestra el hallazgo en lenguaje claro.*

> "And here's a site that fails. CORS blocks the request — and the Studio reports that as a real finding, because it's exactly the failure any other agent runtime would hit. Results are in plain language, so you know what to fix, not just that something broke."

## 1:10 – 1:35 · Grafo de agentes

*Pantalla: vuelve al sitio bueno. Arrastra nodos, zoom, cambia Force ↔ Tree, haz clic en un nodo.*

> "The audit populates an interactive graph. Every agent is a node, every tool is an edge, and the front-man agent stands out. I can drag, zoom, switch between force-directed and tree layouts, and click any node to inspect it."

## 1:35 – 1:55 · NANDA Index

*Pantalla: busca una palabra (p. ej. "pizza" o "travel") en el explorador NANDA; clic en un resultado → se autocompleta la auditoría.*

> "Discovery matters too. The Studio searches the public **NANDA Index** for registered agents. One click on a result fills in the audit, so you can go from 'found it' to 'is it actually compliant?' in seconds."

## 1:55 – 2:35 · Asistente multi-agente (BYOK)

*Pantalla: pestaña Chat → abre settings, muestra que la key es del usuario y el modelo gratuito. Escribe: "Audit <URL que falla> and give me the vercel.json fix".*

> "On the right is the Studio's own agent network, defined in HOCON and running on the nsDeploy browser runtime. A coordinator routes requests to two specialists: a **CORS auditor** for section-by-section analysis, and a **config fixer** that writes ready-to-paste `vercel.json` headers and manifest patches.
> It's bring-your-own-key: the user picks the provider and model — the default is a free OpenRouter model — so the site host never pays for LLM calls."

*Pantalla: muestra la respuesta con el bloque `vercel.json`; cópialo.*

## 2:35 – 2:50 · Inspector embebible

*Pantalla: un sitio con `<script src=".../agentic-inspector.js">` y el overlay abierto en las pestañas Requests / Bridge / Errors.*

> "And for the community: **Agentic Inspector**, a zero-dependency script you add with one tag. It shows a floating debug overlay of every agentic fetch, every bridge message, and every error."

## 2:50 – 3:00 · Cierre

*Pantalla: terminal con `check_partner.mjs` pasando y los tests en verde; termina en la UI con la URL pública.*

> "The Studio passes its own partner check, so other agentic sites can call it — and it's covered by 49 tests. Agentic Mesh Studio: make your agents visible, compliant and connected on the open agentic web. Thanks for watching!"

---

### Checklist de grabación
- [ ] Resolución 1080p, zoom del navegador ~110 % para que el texto se lea.
- [ ] Ten la key ya pegada (no la muestres en cámara; difumínala si aparece).
- [ ] Pre-carga ambas URLs para no esperar en vivo.
- [ ] Si la respuesta del modelo tarda, corta en edición.
- [ ] Duración objetivo: menos de 3 min (revisa el límite exacto en las reglas de Devpost).
