// Vẽ kiến trúc SVG sạch: lưới chấm kỹ thuật, khối biểu tượng 20×20, dây mũi tên dày theo tải,
// chấm lưu lượng chạy theo luồng, và chỉ làm mờ nhánh không liên quan khi rê chuột.
import { TYPES, alive, num, short } from './sim.js';
import { t } from './i18n.js';

export const W = 1120, H = 500;
const NW = 148, NH = 64;
const calm = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let gridSeq = 0;

/* ===== Hình 20×20 cho từng loại khối, nét 1.6, dùng chung cho thanh khối và bảng vẽ ===== */
export const GLYPH = {
  client: '<circle cx="7.5" cy="7" r="3"/><path d="M2 17c0-3.2 2.4-5 5.5-5s5.5 1.8 5.5 5M13 4.300a3 3 0 0 1 0 5.400M15 12.600c1.8.7 3 2.2 3 4.4"/>',
  cdn: '<circle cx="10" cy="10" r="7.5"/><path d="M2.5 10h15M10 2.500c2.6 2.2 3.6 4.7 3.6 7.500s-1 5.3-3.6 7.500c-2.6-2.2-3.6-4.7-3.6-7.500s1-5.3 3.6-7.500z"/>',
  gateway: '<path d="M10 2.5 16.5 5v4.700c0 3.9-2.6 6.5-6.5 7.8-3.9-1.3-6.5-3.9-6.5-7.800V5z"/><path d="m7.2 9.9 2 2 3.7-3.9"/>',
  lb: '<path d="M2 10h5M7 10c3 0 3-6 6-6h4M7 10h10M7 10c3 0 3 6 6 6h4"/><path d="m15 2 2.5 2L15 6M15 8l2.5 2-2.5 2M15 14l2.5 2-2.5 2"/>',
  app: '<rect x="2.5" y="3" width="15" height="6" rx="1.5"/><rect x="2.5" y="11" width="15" height="6" rx="1.5"/><path d="M5.5 6h.01M5.5 14h.01M9 6h5.500M9 14h5.5"/>',
  cache: '<path d="M11 2 4.5 11.300H10L9 18l6.5-9.300H10z"/>',
  queue: '<path d="M2.5 5.500v9M6.5 5.500v9M10.5 5.500v9M13 10h5M15.5 7.5 18 10l-2.5 2.5"/>',
  worker: '<circle cx="10" cy="10" r="2.8"/><path d="M10 2.500v2.700M10 14.800v2.700M2.5 10h2.700M14.8 10h2.700M4.7 4.700l1.9 1.900M13.4 13.400l1.9 1.900M4.7 15.300l1.9-1.900M13.4 6.600l1.9-1.9"/>',
  db: '<ellipse cx="10" cy="5" rx="6.5" ry="2.5"/><path d="M3.5 5v10c0 1.4 2.9 2.5 6.5 2.500s6.5-1.1 6.5-2.500V5M3.5 10c0 1.4 2.9 2.5 6.5 2.500s6.5-1.1 6.5-2.5"/>',
  replica: '<ellipse cx="12" cy="4.5" rx="5.5" ry="2"/><path d="M6.5 4.500v7c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2v-7M3 8v7c0 1.4 2.7 2.5 6 2.5 1.3 0 2.5-.2 3.5-.5"/>',
  storage: '<path d="M2.5 6.500h15v9.300c0 .7-.5 1.2-1.2 1.200H3.700c-.7 0-1.2-.5-1.2-1.200zM3.5 3h13l1 3.500h-15zM8 10h4"/>',
};

export const glyph = type => `<svg class="ico" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPH[type] ?? ''}</svg>`;

// Chỉ ghi lại khi có thay đổi, để chấm request không giật về đầu đường mỗi lần kéo thanh tải.
function paint(el, html) {
  if (el.painted === html) return;
  el.innerHTML = html;
  el.painted = html;
}

export const stateOf = (n, s) => (!alive(n) ? 'dead' : !s || n.type === 'client' ? '' : s.util > 1.0001 ? 'over' : s.util > 0.8 ? 'busy' : 'ok');

/* ===== Dây nối bám mép khối, không chạy dưới bụng khối ===== */
function roadGeom(p, q) {
  const dx = q.x - p.x, dy = q.y - p.y, gap = 9; // chừa chỗ cho đầu mũi tên
  if (dx <= -(NW + 16) && dy) { // dây chạy ngược (Worker về Kho file): đi thẳng để không đè lên Hàng đợi
    const x1 = p.x - NW / 2, y1 = p.y + Math.sign(dy) * 20, x2 = q.x + NW / 2 + gap;
    return { d: `M${x1} ${y1}L${x2} ${q.y}`, length: Math.hypot(x2 - x1, q.y - y1) };
  }
  if (Math.abs(dx) >= NW + 16) {
    const s = Math.sign(dx), x1 = p.x + s * NW / 2, x2 = q.x - s * (NW / 2 + gap), c = Math.max(24, Math.abs(x2 - x1) * 0.5) * s;
    return { d: dy ? `M${x1} ${p.y}C${x1 + c} ${p.y} ${x2 - c} ${q.y} ${x2} ${q.y}` : `M${x1} ${p.y}L${x2} ${q.y}`, length: Math.hypot(x2 - x1, dy) * 1.06 };
  }
  const s = Math.sign(dy) || 1, y1 = p.y + s * NH / 2, y2 = q.y - s * (NH / 2 + gap), c = Math.max(20, Math.abs(y2 - y1) * 0.5) * s;
  return { d: dx ? `M${p.x} ${y1}C${p.x} ${y1 + c} ${q.x} ${y2 - c} ${q.x} ${y2}` : `M${p.x} ${y1}L${q.x} ${y2}`, length: Math.hypot(dx, y2 - y1) * 1.06 };
}

// Tải lớn thì dây dày hơn; làm tròn về số nguyên để lúc chạy không vẽ lại từng khung hình.
const wide = n => Math.round(n >= 1 ? Math.min(6, 2 + Math.log10(n) * 0.9) : 2);

function nodeHtml(n, s, selected, editable, parts) {
  const T = TYPES[n.type];
  const live = alive(n);
  const cap = T.cap && T.cap * (live || n.count);
  const state = stateOf(n, s);
  const line = state === 'dead'
    ? t('sdNodeDead')
    : !s
      ? (cap ? t('sdNodeCap', { cap: short(cap) }) : t('sdNodeIdle'))
      : state === 'over'
        ? (n.type === 'worker' ? t('sdNodeBacklog', { n: short(Math.max(0, s.load - s.cap)) }) : t('sdNodeDrop', { n: short(Math.max(0, s.load - s.cap)) }))
        : cap
          ? `${short(s.load)} / ${short(cap)}`
          : `${num(s.load)}/${t('sdUnitSec')}`;
  const x = -NW / 2, y = -NH / 2, bw = NW - 20;
  const hasPort = editable && T.to.length > 0 && (!parts || T.to.some(tk => parts.includes(tk)));
  const say = `${T.name}${T.many ? `, ${n.count} ${T.unit ?? t('sdUnitMachine')}` : ''}. ${cap ? `${t('sdNodeCap', { cap: num(cap) })}. ` : ''}${s ? `${line}. ` : ''}`;
  return `<g class="node ${state}${selected ? ' selected' : ''}${n.type === 'client' ? ' source' : ''}" data-id="${n.id}" transform="translate(${n.x} ${n.y})" ${editable ? `tabindex="0" role="button" aria-pressed="${selected}" aria-label="${say}"` : ''}>
    ${n.count > 2 ? `<rect class="stack" x="${x + 8}" y="${y - 8}" width="${NW - 16}" height="${NH}" rx="8"/>` : ''}${n.count > 1 ? `<rect class="stack" x="${x + 4}" y="${y - 4}" width="${NW - 8}" height="${NH}" rx="8"/>` : ''}
    <g class="card"><rect class="plate" x="${x}" y="${y}" width="${NW}" height="${NH}" rx="8"/><rect class="tint" x="${x}" y="${y}" width="${NW}" height="${NH}" rx="8" fill="none"/>
      <g class="ico" transform="translate(${x + 11} -17)">${GLYPH[n.type] ?? ''}</g>
      <text class="name" x="${x + 40}" y="-6">${T.name}</text><text class="load" x="${x + 40}" y="12">${line}</text>
      ${cap ? `<rect class="track" x="${x + 10}" y="21" width="${bw}" height="4" rx="2"/>` : ''}${s && cap && live ? `<rect class="bar" x="${x + 10}" y="21" width="${bw * clamp(s.util, 0, 1)}" height="4" rx="2"/>` : ''}
    </g>
    <rect class="ring" x="${x - 4}" y="${y - 4}" width="${NW + 8}" height="${NH + 8}" rx="11"/>
    ${T.many && n.count > 1 ? `<g class="count" transform="translate(${NW / 2 - 18} ${y - (n.count > 2 ? 8 : 4)})"><rect x="-17" y="-9" width="34" height="18" rx="5"/><text y="4.5">${n.down ? `${live}/${n.count}` : `×${n.count}`}</text></g>` : ''}
    ${hasPort ? `<g class="port" data-port="${n.id}"><circle cx="${NW / 2}" r="16" class="port-hit"/><circle cx="${NW / 2}" r="5.5"/></g>` : ''}
  </g>`;
}

export function mount(svg, viewBox = `0 0 ${W} ${H}`) {
  const seq = ++gridSeq;
  const pid = `ql-grid-${seq}`;
  const mid = `ql-arrow-${seq}`;
  const [vx, vy, vw, vh] = viewBox.split(' ').map(Number);
  svg.dataset.arrow = mid;
  svg.setAttribute('viewBox', viewBox);
  svg.innerHTML = `<defs>
      <pattern id="${pid}" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.1" class="grid-dot"/></pattern>
      <marker id="${mid}" viewBox="0 0 8 8" refX="1" refY="4" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 8 4 0 8z"/></marker>
    </defs>
    <rect class="grid-bg" x="${vx - vw}" y="${vy - vh}" width="${vw * 3}" height="${vh * 3}" fill="url(#${pid})"/>
    <g class="roads"></g><g class="dots"></g><path class="draft" d=""/><g class="nodes"></g>`;
}

/* ---------- Chỉ làm mờ nhánh không liên quan khi rê chuột ---------- */
export function applyRelated(svg, g, activeId) {
  if (!activeId || !g) {
    svg.querySelectorAll('.rel-on, .rel-dim').forEach(el => el.classList.remove('rel-on', 'rel-dim'));
    return;
  }
  const nodes = new Set();
  const links = new Set();
  if (activeId.includes('>')) {
    const [a, b] = activeId.split('>');
    nodes.add(a);
    nodes.add(b);
    links.add(activeId);
  } else {
    nodes.add(activeId);
    const up = [activeId], down = [activeId];
    while (up.length) {
      const cur = up.pop();
      for (const [a, b] of g.links) {
        if (b === cur && !links.has(`${a}>${b}`)) {
          links.add(`${a}>${b}`);
          if (!nodes.has(a)) { nodes.add(a); up.push(a); }
        }
      }
    }
    while (down.length) {
      const cur = down.pop();
      for (const [a, b] of g.links) {
        if (a === cur && !links.has(`${a}>${b}`)) {
          links.add(`${a}>${b}`);
          if (!nodes.has(b)) { nodes.add(b); down.push(b); }
        }
      }
    }
  }
  svg.querySelectorAll('.node').forEach(el => {
    const on = nodes.has(el.dataset.id);
    el.classList.toggle('rel-on', on);
    el.classList.toggle('rel-dim', !on);
  });
  svg.querySelectorAll('.road').forEach(el => {
    const on = links.has(el.dataset.link);
    el.classList.toggle('rel-on', on);
    el.classList.toggle('rel-dim', !on);
  });
}

export function wireHover(svg, getGraph, _getSelected = () => null) {
  let hovered = null;
  const sync = () => applyRelated(svg, getGraph(), hovered);
  svg.addEventListener('pointerover', e => {
    const id = e.target.closest('.node')?.dataset.id ?? e.target.closest('.road')?.dataset.link ?? null;
    if (id !== hovered) { hovered = id; sync(); }
  });
  svg.addEventListener('pointerleave', () => {
    if (hovered !== null) { hovered = null; sync(); }
  });
}

export function draw(svg, g, result, { selected = null, editable = false, parts = null } = {}) {
  const at = new Map(g.nodes.map(n => [n.id, n]));
  const mid = svg.dataset.arrow || 'ql-arrow-1';
  const lines = g.links.map(([a, b]) => {
    const p = at.get(a), q = at.get(b), id = `${a}>${b}`, geom = roadGeom(p, q);
    return { id, d: geom.d, length: geom.length, n: result?.flow[id] ?? 0, copy: p.type === 'db' };
  });
  paint(svg.querySelector('.roads'), lines.map(l => `<g class="road${l.copy ? ' copy' : ''}${selected === l.id ? ' selected' : ''}" data-link="${l.id}"><path class="road-hit" d="${l.d}"/><path class="wire" d="${l.d}" stroke-width="${wide(l.n)}" marker-end="url(#${mid})"/></g>`).join(''));
  paint(svg.querySelector('.dots'), calm() ? '' : lines.filter(l => l.n >= 1).map(l => {
    const k = Math.min(1 + Math.floor(Math.log10(l.n)), Math.max(1, Math.floor(l.length / 34)));
    const dur = Math.max(0.55, l.length / 170);
    return Array.from({ length: k }, (_, i) => `<circle r="4"><animateMotion dur="${dur.toFixed(2)}s" begin="${(-i * dur / k).toFixed(2)}s" repeatCount="indefinite" path="${l.d}"/></circle>`).join('');
  }).join(''));
  const focused = svg.contains(document.activeElement) && document.activeElement.dataset.id;
  paint(svg.querySelector('.nodes'), g.nodes.map(n => nodeHtml(n, result?.nodes[n.id], selected === n.id, editable, parts)).join('')
    + (editable && g.nodes.length === 1 ? `<text class="empty" x="620" y="262">${t('sdEmptyTitle')}<tspan x="620" dy="28">${t('sdEmptySub')}</tspan></text>` : ''));
  if (focused) svg.querySelector(`.node[data-id="${focused}"]`)?.focus({ preventScroll: true });
}

// Dàn đều các cột đang dùng cho sơ đồ chỉ để xem, và tính khung vừa mọi phiên bản của nó.
export function spread(graphs, tall = false) {
  const rank = (list, v) => [...new Set(list)].sort((a, b) => a - b).indexOf(v);
  const last = list => new Set(list).size - 1;
  const rows = Math.max(...graphs.map(g => last(g.nodes.map(n => (tall ? n.x : n.y)))));
  const placed = graphs.map(g => {
    const xs = g.nodes.map(n => n.x), ys = g.nodes.map(n => n.y);
    const across = (list, v, size) => (last(list) ? 90 + (rank(list, v) * (size - 180)) / last(list) : size / 2);
    return { ...g, nodes: g.nodes.map(n => (tall
      ? { ...n, x: across(ys, n.y, 470), y: rank(xs, n.x) * 116 }
      : { ...n, x: across(xs, n.x, W), y: (rank(ys, n.y) + (rows - last(ys)) / 2) * 120 })) };
  });
  return { graphs: placed, viewBox: `0 -62 ${tall ? 470 : W} ${rows * (tall ? 116 : 120) + 124}` };
}

// Chỗ trống gần vị trí mặc định của loại khối này.
export function freeSpot(g, type) {
  let { x, y } = TYPES[type];
  const taken = () => g.nodes.some(n => Math.abs(n.x - x) < NW + 6 && Math.abs(n.y - y) < NH + 14);
  for (let i = 0; i < 60 && taken(); i++) { y += NH + 18; if (y > H - NH / 2) { y = 50; x = 90 + ((x + 60) % (W - 180)); } }
  return { x, y };
}

// on: { select(id), move(), link(a, b), remove(id) }
export function edit(svg, getGraph, on) {
  const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  const node = id => getGraph().nodes.find(n => n.id === id);
  const draft = svg.querySelector('.draft');
  let act = null;

  svg.addEventListener('pointerdown', e => {
    if (e.button) return;
    const port = e.target.closest('[data-port]'), box = e.target.closest('.node'), road = e.target.closest('.road');
    if (port) { act = { link: port.dataset.port }; e.preventDefault(); }
    else if (box) {
      const n = node(box.dataset.id), p = point(e);
      act = { move: n, dx: n.x - p.x, dy: n.y - p.y, sx: e.clientX, sy: e.clientY };
      on.select(n.id);
    } else return on.select(road?.dataset.link ?? null);
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', e => {
    if (!act) return;
    const p = point(e);
    if (act.link) { const n = node(act.link); draft.setAttribute('d', `M${n.x + NW / 2} ${n.y}L${p.x} ${p.y}`); return; }
    if (!act.moved && Math.hypot(e.clientX - act.sx, e.clientY - act.sy) < 4) return;
    act.moved = true;
    act.move.x = Math.round(clamp(p.x + act.dx, NW / 2 + 4, W - NW / 2 - 10));
    act.move.y = Math.round(clamp(p.y + act.dy, NH / 2 + 12, H - NH / 2 - 4));
    on.move();
  });
  const end = e => {
    if (act?.link && e.type === 'pointerup') {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.node')?.dataset.id;
      if (target && target !== act.link) on.link(act.link, target);
      else if (!target || target === act.link) on.select(act.link);
    }
    draft.setAttribute('d', '');
    act = null;
  };
  svg.addEventListener('pointerup', end);
  svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', e => {
    const id = e.target.closest('.node')?.dataset.id;
    if (!id) return;
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') on.select(id);
    else if (e.key === 'Delete' || e.key === 'Backspace') on.remove(id);
    else if (step) {
      const n = node(id);
      n.x = clamp(n.x + step[0], NW / 2 + 4, W - NW / 2 - 10);
      n.y = clamp(n.y + step[1], NH / 2 + 12, H - NH / 2 - 4);
      on.move();
    } else return;
    e.preventDefault();
  });
}
