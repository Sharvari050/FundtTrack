// A Sankey diagram drawn with the HTML Canvas API, without any library.
//
// How it works:
//   1. Each node (box) belongs to a level: institution, department, project, vendor.
//   2. A box is as tall as the money passing through it. One scale (pixels per
//      rupee) is used for the whole diagram, so all heights can be compared.
//   3. Boxes are sorted by where their money comes from, to reduce crossings.
//   4. Links are curved bands, stacked along the sides of the boxes.
import { esc, money, shortMoney } from './format.js';

const NODE_WIDTH = 12;
const FLOW_HEIGHT = 300;   // height of the whole amount, in pixels
const MIN_SLOT = 34;       // least height per box, so that two-line labels never overlap
const GAP = 8;             // vertical space between boxes
const TOP = 34;            // room for the column titles
const LABEL_SPACE = 205;   // room for the labels right of the last column
const LEVELS = ['Institution', 'Departments', 'Projects', 'Vendors'];
const COLORS = ['#12243f', '#2b4d85', '#0b6e70', '#2f9c9d'];

function layout(data, width) {
  const nodes = new Map(data.nodes.map((n) => [n.id, { ...n, incoming: [], outgoing: [] }]));
  const links = data.links.map((l) => ({ ...l, source: nodes.get(l.source), target: nodes.get(l.target) }));
  for (const link of links) {
    link.source.outgoing.push(link);
    link.target.incoming.push(link);
  }
  const sum = (list) => list.reduce((total, l) => total + l.value, 0);
  const levels = LEVELS.map((_, i) => [...nodes.values()].filter((n) => n.level === i));
  for (const node of nodes.values()) node.value = Math.max(sum(node.incoming), sum(node.outgoing));

  const total = sum(levels[0][0].outgoing);
  const scale = FLOW_HEIGHT / total;
  // Small boxes sit in the middle of a slot that is tall enough for their label.
  const slot = (node) => Math.max(node.value * scale, MIN_SLOT);
  const levelHeight = (level) => level.reduce((h, n) => h + slot(n), 0) + GAP * (level.length - 1);
  const height = TOP + Math.max(...levels.map(levelHeight)) + 10;
  const columnStep = (width - NODE_WIDTH - LABEL_SPACE) / (LEVELS.length - 1);

  levels.forEach((level, i) => {
    // Average position of the money coming in, weighted by amount.
    const centre = (n) => n.incoming.reduce((s, l) => s + (l.source.y + l.source.height / 2) * l.value, 0) / (sum(n.incoming) || 1);
    level.sort((a, b) => (i === 0 ? 0 : centre(a) - centre(b) || b.value - a.value));
    // Spread shorter columns over the available height (up to a sensible gap).
    const free = height - TOP - 10 - levelHeight(level);
    const gap = GAP + (level.length > 1 ? Math.min(32, free / (level.length - 1)) : 0);
    let y = TOP + (free - (gap - GAP) * (level.length - 1)) / 2;
    for (const node of level) {
      const boxHeight = Math.max(node.value * scale, 2);
      Object.assign(node, { x: i * columnStep, y: y + (slot(node) - boxHeight) / 2, height: boxHeight });
      y += slot(node) + gap;
    }
  });
  // Decide where each band leaves and enters, in the order of the boxes.
  for (const node of nodes.values()) {
    let out = node.y;
    for (const l of node.outgoing.sort((a, b) => a.target.y - b.target.y)) { l.y0 = out; l.thickness = l.value * scale; out += l.thickness; }
    let into = node.y;
    for (const l of node.incoming.sort((a, b) => a.source.y - b.source.y)) { l.y1 = into; into += l.value * scale; }
  }
  return { nodes: [...nodes.values()], links, height, total, columnStep };
}

function bandPath(link) {
  const x0 = link.source.x + NODE_WIDTH;
  const x1 = link.target.x;
  const middle = (x0 + x1) / 2;
  const t = Math.max(link.thickness, 1);
  const path = new Path2D();
  path.moveTo(x0, link.y0);
  path.bezierCurveTo(middle, link.y0, middle, link.y1, x1, link.y1);
  path.lineTo(x1, link.y1 + t);
  path.bezierCurveTo(middle, link.y1 + t, middle, link.y0 + t, x0, link.y0 + t);
  path.closePath();
  return path;
}

// Everything connected to a node (or link), upstream and downstream.
function connected(item) {
  const found = new Set();
  const walk = (node, direction) => {
    found.add(node);
    for (const link of node[direction]) {
      found.add(link);
      walk(direction === 'outgoing' ? link.target : link.source, direction);
    }
  };
  if (item.source) { found.add(item); walk(item.source, 'incoming'); walk(item.target, 'outgoing'); }
  else { walk(item, 'incoming'); walk(item, 'outgoing'); }
  return found;
}

// Shortens a label with "…" when it is wider than the free space.
function fit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let short = text;
  while (short && ctx.measureText(`${short}…`).width > maxWidth) short = short.slice(0, -1);
  return `${short.trimEnd()}…`;
}

// Draws the diagram inside "container". onSelect(node) runs when a box is clicked.
export function drawSankey(container, data, onSelect) {
  container.innerHTML = '';
  if (!data.links.length) {
    container.innerHTML = '<p class="empty">No paid transactions to show yet.</p>';
    return () => {};
  }
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Sankey diagram of money flowing from the institution to departments, projects and vendors. The same figures are in the table below.');
  const tip = document.createElement('div');
  tip.className = 'sankey-tip';
  tip.hidden = true;
  container.append(canvas, tip);

  const ctx = canvas.getContext('2d');
  const fontFamily = getComputedStyle(document.body).fontFamily;
  let picture;
  let active = null;

  function paint() {
    const { nodes, links, columnStep } = picture;
    const highlighted = active && connected(active);
    const ratio = window.devicePixelRatio || 1; // keeps lines sharp on HiDPI screens
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const link of links) {
      ctx.fillStyle = COLORS[link.target.level];
      ctx.globalAlpha = highlighted ? (highlighted.has(link) ? 0.5 : 0.07) : 0.22;
      ctx.fill(link.path);
    }
    ctx.textBaseline = 'middle';
    for (const node of nodes) {
      ctx.globalAlpha = highlighted && !highlighted.has(node) ? 0.3 : 1;
      ctx.fillStyle = COLORS[node.level];
      ctx.fillRect(node.x, node.y, NODE_WIDTH, node.height);
      const x = node.x + NODE_WIDTH + 7;
      const room = (node.level === 3 ? LABEL_SPACE : columnStep) - NODE_WIDTH - 16;
      const y = node.y + node.height / 2;
      // A white outline keeps labels readable on top of the bands.
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineJoin = 'round';
      const write = (text, font, color, ty) => {
        ctx.font = `${font} ${fontFamily}`;
        const label = fit(ctx, text, room);
        ctx.strokeText(label, x, ty);
        ctx.fillStyle = color;
        ctx.fillText(label, x, ty);
      };
      write(node.name, '600 12.5px', '#1b2737', y - 7);
      write(shortMoney(node.value), '12px', '#4d5a6d', y + 8);
    }
    ctx.globalAlpha = 1;
    ctx.font = `600 13px ${fontFamily}`;
    ctx.fillStyle = '#58667a';
    LEVELS.forEach((title, i) => ctx.fillText(title, i * columnStep, 10));
  }

  function resize() {
    const width = container.clientWidth;
    if (!width) return;
    picture = layout(data, width);
    for (const link of picture.links) link.path = bandPath(link);
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = picture.height * ratio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${picture.height}px`;
    active = null;
    tip.hidden = true;
    paint();
  }

  function itemAt(x, y) {
    const node = picture.nodes.find((n) => x >= n.x - 6 && x <= n.x + NODE_WIDTH + 6 && y >= n.y - 4 && y <= n.y + n.height + 4);
    if (node) return node;
    ctx.setTransform(1, 0, 0, 1, 0, 0); // compare in plain CSS pixels
    return picture.links.findLast((l) => ctx.isPointInPath(l.path, x, y)) ?? null;
  }

  canvas.addEventListener('pointermove', (event) => {
    const { offsetX: x, offsetY: y } = event;
    const item = itemAt(x, y);
    if (item !== active) { active = item; paint(); }
    canvas.style.cursor = item?.recordId ? 'pointer' : '';
    tip.hidden = !item;
    if (!item) return;
    const name = item.source ? `${item.source.name} → ${item.target.name}` : item.name;
    const share = (item.value / picture.total * 100).toFixed(1);
    tip.innerHTML = `<strong>${money(item.value)}</strong>${esc(name)}<br>${share}% of the spending shown`;
    tip.style.left = `${Math.max(0, Math.min(x + 14, container.clientWidth - tip.offsetWidth - 4))}px`;
    tip.style.top = `${Math.max(0, Math.min(y + 14, picture.height - tip.offsetHeight))}px`;
  });
  canvas.addEventListener('pointerleave', () => { active = null; tip.hidden = true; paint(); });
  canvas.addEventListener('click', (event) => {
    const item = itemAt(event.offsetX, event.offsetY);
    if (item?.recordId) onSelect(item);
  });

  // Redraw only when the width changes (drawing itself changes the height).
  let lastWidth = 0;
  const observer = new ResizeObserver(() => {
    if (container.clientWidth !== lastWidth) { lastWidth = container.clientWidth; resize(); }
  });
  observer.observe(container);
  return () => observer.disconnect(); // call before drawing new data
}
