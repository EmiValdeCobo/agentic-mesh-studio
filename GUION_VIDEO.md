# Guion de narración — `demo-video-sin-audio.mp4` (2:23)

Narración en inglés, sincronizada con el video ya grabado. Los tiempos son de inicio de cada bloque; *en cursiva*, lo que se ve en pantalla.

---

**0:00 – 0:20 · Hook** — *Carga la Studio y aparece el tour de bienvenida.*
> "The Open Agentic Web lets any website publish an agent network as plain JSON that runs right in the browser. But it's easy to get wrong: one missing CORS header or a broken manifest, and your site becomes invisible to every other agent. So I built **Agentic Mesh Studio** — a tool to audit, explore and visualize agentic websites. And it's an agentic website itself."

**0:20 – 0:30 · Qué es** — *Se cierra el tour; el cursor recorre panel izquierdo, centro y derecho.*
> "It's 100% static — vanilla JavaScript, no backend, deployed on Vercel. Left: audit and discovery. Center: a live graph of the agent network. Right: an inspector and a multi-agent assistant."

**0:30 – 0:55 · Grafo** — *"Try it on this studio": aparece la red propia; zoom, cambio Force ↔ Tree, arrastre.*
> "Here's the Studio auditing its own network. Every agent is a node and every tool is an edge — the front-man, mesh_coordinator, sits at the center with its two specialists and their tools. I can zoom, drag nodes, and switch between force-directed and tree layouts."

**0:55 – 1:15 · Auditoría de un sitio real** — *Escribe la URL de Agent Atlas → Audit; checks en verde y un warning.*
> "Now a real site from the community. The Studio fetches its agent-manifest, checks CORS on every public file, validates the .well-known discovery files and the action bridge, and parses the network. This one is almost ready — and instead of just flagging the warning, it tells you exactly how to fix it."

**1:15 – 1:30 · Sitio que falla** — *Audita example.com; resultado "Not agent-ready yet".*
> "And here's a site that fails. The request is blocked by CORS, and the Studio reports that as a real finding — because it's exactly what any other agent runtime would hit."

**1:30 – 1:47 · NANDA Index** — *Busca "pizza", clic en "Nanda Pizza" → se rellena y audita.*
> "Discovery matters too. The Studio searches the public NANDA Index for registered agents, and one click fills in the audit — from 'found it' to 'is it actually compliant?' in seconds."

**1:47 – 2:03 · Asistente multi-agente** — *Pestaña Chat; vista Developer con el árbol de agentes.*
> "On the right is the Studio's own agent network running on the nsDeploy browser runtime. A coordinator routes requests to two specialists: a CORS auditor for deep analysis, and a config fixer that writes ready-to-paste vercel.json headers and manifest patches. It drives the page through five website actions."

**2:03 – 2:14 · BYOK** — *Ajustes del modelo: proveedores y "Connect with OpenRouter".*
> "It's bring-your-own-key: the visitor picks the provider and model — even a free one — so the site host never pays for LLM calls."

**2:14 – 2:23 · Cierre** — *Vuelve al Inspector y al grafo.*
> "Agentic Mesh Studio: make your agents visible, compliant and connected on the open agentic web. Thanks for watching!"

---

Notas
- ~330 palabras ≈ 2:20 a ritmo tranquilo. Si te quedas corto de tiempo, recorta la segunda frase del bloque de grafo.
- El video **no muestra una respuesta real del chat** (no hay key cargada). Si quieres esa escena, ver la respuesta en el mensaje del asistente.
