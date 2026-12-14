export function forceDirectedLayout(nodes, edges, iterations = 120) {
  if (nodes.length === 0) return;

  const k = 100;
  const repulsion = 8000;
  let temperature = 200;
  const cooling = temperature / (iterations + 1);

  for (const node of nodes) {
    if (node.x === undefined) node.x = Math.random() * 600 - 300;
    if (node.y === undefined) node.y = Math.random() * 400 - 200;
    node.vx = 0;
    node.vy = 0;
  }

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  for (let iter = 0; iter < iterations; iter++) {
    for (const a of nodes) {
      a.vx = 0;
      a.vy = 0;
      for (const b of nodes) {
        if (a === b) continue;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; dist = 1; }
        const force = repulsion / (dist * dist);
        a.vx += (dx / dist) * force;
        a.vy += (dy / dist) * force;
      }
    }

    for (const edge of edges) {
      const a = nodeMap.get(edge.source);
      const b = nodeMap.get(edge.target);
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 1) continue;
      const force = (dist - k) / k;
      const fx = (dx / dist) * force * 2;
      const fy = (dy / dist) * force * 2;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    for (const node of nodes) {
      const disp = Math.sqrt(node.vx * node.vx + node.vy * node.vy);
      if (disp > 0) {
        const capped = Math.min(disp, temperature);
        node.x += (node.vx / disp) * capped;
        node.y += (node.vy / disp) * capped;
      }
    }

    temperature -= cooling;
    if (temperature < 0.5) break;
  }
}

export function hierarchicalLayout(nodes, edges, rootId) {
  if (nodes.length === 0) return;

  const children = new Map();
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  for (const n of nodes) children.set(n.id, []);

  for (const e of edges) {
    if (children.has(e.source)) {
      children.get(e.source).push(e.target);
    }
  }

  const root = rootId && nodeMap.has(rootId)
    ? rootId
    : (nodes.find(n => n.type === "agent")?.id || nodes[0].id);

  const levels = new Map();
  const visited = new Set();
  const queue = [{ id: root, level: 0 }];
  visited.add(root);

  while (queue.length > 0) {
    const { id, level } = queue.shift();
    if (!levels.has(level)) levels.set(level, []);
    levels.get(level).push(id);
    for (const child of (children.get(id) || [])) {
      if (!visited.has(child)) {
        visited.add(child);
        queue.push({ id: child, level: level + 1 });
      }
    }
  }

  for (const node of nodes) {
    if (!visited.has(node.id)) {
      const maxLevel = Math.max(...levels.keys(), 0) + 1;
      if (!levels.has(maxLevel)) levels.set(maxLevel, []);
      levels.get(maxLevel).push(node.id);
    }
  }

  const layerHeight = 120;
  const nodeSpacing = 140;

  for (const [level, ids] of levels) {
    const totalWidth = (ids.length - 1) * nodeSpacing;
    for (let i = 0; i < ids.length; i++) {
      const node = nodeMap.get(ids[i]);
      if (node) {
        node.x = -totalWidth / 2 + i * nodeSpacing;
        node.y = level * layerHeight;
      }
    }
  }
}
