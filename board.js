// Vẽ kiến trúc kiểu Pipeline SVG: lưới chấm kỹ thuật, đường nối mượt, request chạy theo luồng,
// và tự làm sáng nhánh upstream/downstream khi rê hoặc chọn khối.
import { TYPES, alive, num, short } from './sim.js';

export const W = 1120, H = 500;
const NW = 148, NH = 58;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let gridSeq = 0;

// Chỉ ghi lại khi có thay đổi, để chấm request không giật về đầu đường mỗi lần kéo thanh tải.
function paint(el, html) {
  if (el.painted === html) return;
  el.innerHTML = html;
  el.painted = html;
}

export const stateOf = (n, s) => (!alive(n) ? 'dead' : !s || n.type === 'client' ? '' : s.util > 1.0001 ? 'over' : s.util > 0.8 ? 'busy' : 'ok');

function roadGeom(p, q) {
  const dx = q.x - p.x, dy = q.y - p.y, straight = Math.hypot(dx, dy);
  if (Math.abs(dx) < 2 || Math.abs(dy) < 2) {
    return { d: `M${p.x} ${p.y}L${q.x} ${q.y}`, length: straight };
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    const c = Math.max(40, Math.abs(dx) * 0.44) * Math.sign(dx);
    return { d: `M${p.x} ${p.y}C${(p.x + c).toFixed(1)} ${p.y} ${(q.x - c).toFixed(1)} ${q.y} ${q.x} ${q.y}`, length: straight * 1.06 };
  }
  const c = Math.max(36, Math.abs(dy) * 0.44) * Math.sign(dy);
  return { d: `M${p.x} ${p.y}C${p.x} ${(p.y + c).toFixed(1)} ${q.x} ${(q.y - c).toFixed(1)} ${q.x} ${q.y}`, length: straight * 1.06 };
}

function nodeHtml(n, s, selected, editable) {
  const T = TYPES[n.type];
  const state = stateOf(n, s);
  const status = state === 'dead' ? 'Đã hỏng'
    : !s ? (n.type === 'client' ? 'Chưa có tải' : `$${num(T.cost * n.count)}`)
      : state === 'over' && n.type === 'worker' ? `Tồn ${short(s.load - s.cap)}/s`
        : state === 'over' ? `Rớt ${short(s.dropped)}/s` : `${num(s.load)}/s`;
  const cap = T.cap && T.cap * (alive(n) || n.count);
  const say = `${T.name}${T.many ? `, ${n.count} máy` : ''}. ${cap ? `Chịu ${num(cap)} mỗi giây. ` : ''}${s ? `Đang nhận ${num(s.load)} mỗi giây. ` : ''}${state === 'over' ? 'Quá tải.' : ''}`;
  return `<g class="node ${state}${selected ? ' selected' : ''}${n.type === 'client' ? ' source' : ''}" data-id="${n.id}" transform="translate(${n.x} ${n.y})" ${editable ? `tabindex="0" role="button" aria-pressed="${selected}" aria-label="${say}"` : ''}>
    <g class="card">
      <rect class="plate" x="${-NW / 2}" y="${-NH / 2}" width="${NW}" height="${NH}" rx="9"/>
      ${cap ? `<circle class="limit" cx="-48" r="18"/><text class="limit-text" x="-48" y="4.5">${short(cap)}</text>` : ''}
      <text class="name" x="${cap ? -23 : 0}" y="-4" ${cap ? '' : 'text-anchor="middle"'}>${T.name}</text>
      <text class="load" x="${cap ? -23 : 0}" y="14" ${cap ? '' : 'text-anchor="middle"'}>${status}</text>
      ${s && cap ? `<rect class="bar" x="${-NW / 2 + 8}" y="${NH / 2 - 6}" width="${(NW - 16) * clamp(s.util, 0, 1)}" height="3" rx="1.5"/>` : ''}
    </g>
    ${T.many && (n.count > 1 || n.down) ? `<g class="count" transform="translate(${NW / 2 - 14} ${-NH / 2})"><rect x="-20" y="-10" width="40" height="20" rx="5"/><text y="4.5">${n.down ? `${alive(n)}/${n.count}` : `×${n.count}`}</text></g>` : ''}
    ${editable && T.to.length ? `<g class="port" data-port="${n.id}"><circle cx="${NW / 2}" r="16" class="port-hit"/><circle cx="${NW / 2}" r="6"/></g>` : ''}
  </g>`;
}

export function mount(svg, viewBox = `0 0 ${W} ${H}`) {
  const pid = `ql-grid-${++gridSeq}`;
  const [vx, vy, vw, vh] = viewBox.split(' ').map(Number);
  svg.setAttribute('viewBox', viewBox);
  svg.innerHTML = `<defs><pattern id="${pid}" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.15" class="grid-dot"/></pattern></defs>
    <rect class="grid-bg" x="${vx - 40}" y="${vy - 40}" width="${vw + 80}" height="${vh + 80}" fill="url(#${pid})"/>
    <g class="roads"></g><g class="dots"></g><path class="draft" d=""/><g class="nodes"></g>`;
}

/* ---------- Làm sáng luồng upstream/downstream không làm giật hạt chấm ---------- */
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

export function wireHover(svg, getGraph, getSelected = () => null) {
  let hovered = null;
  const sync = () => applyRelated(svg, getGraph(), hovered ?? getSelected());
  svg.addEventListener('pointerover', e => {
    const id = e.target.closest('.node')?.dataset.id ?? e.target.closest('.road')?.dataset.link ?? null;
    if (id !== hovered) { hovered = id; sync(); }
  });
  svg.addEventListener('pointerleave', () => {
    if (hovered !== null) { hovered = null; sync(); }
  });
}

export function draw(svg, g, result, { selected = null, editable = false } = {}) {
  const at = new Map(g.nodes.map(n => [n.id, n]));
  const lines = g.links.map(([a, b]) => {
    const p = at.get(a), q = at.get(b), id = `${a}>${b}`, geom = roadGeom(p, q);
    return { id, d: geom.d, length: geom.length, n: result?.flow[id] ?? 0, copy: p.type === 'db' };
  });
  paint(svg.querySelector('.roads'), lines.map(l => `<g class="road${l.copy ? ' copy' : ''}${selected === l.id ? ' selected' : ''}" data-link="${l.id}"><path class="road-hit" d="${l.d}"/><path class="road-bed" d="${l.d}"/><path class="road-lane" d="${l.d}"/></g>`).join(''));
  paint(svg.querySelector('.dots'), calm.matches ? '' : lines.filter(l => l.n >= 1).map(l => {
    const count = 1 + Math.floor(Math.log10(l.n)), time = Math.max(0.55, l.length / 170);
    return Array.from({ length: count }, (_, i) => `<circle r="3.5"><animateMotion dur="${time.toFixed(2)}s" begin="${(-i * time / count).toFixed(2)}s" repeatCount="indefinite" path="${l.d}"/></circle>`).join('');
  }).join(''));
  const focused = svg.contains(document.activeElement) && document.activeElement.dataset.id;
  paint(svg.querySelector('.nodes'), g.nodes.map(n => nodeHtml(n, result?.nodes[n.id], selected === n.id, editable)).join('')
    + (editable && g.nodes.length === 1 ? `<text class="empty" x="${W / 2 + 60}" y="${H / 2 - 20}">Bảng đang trống<tspan x="${W / 2 + 60}" dy="30">Bấm khối ở hàng trên để thêm, rồi kéo từ chấm tròn để nối.</tspan></text>` : ''));
  applyRelated(svg, g, selected);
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
      ? { ...n, x: across(ys, n.y, 470), y: rank(xs, n.x) * 104 }
      : { ...n, x: across(xs, n.x, W), y: (rank(ys, n.y) + (rows - last(ys)) / 2) * 110 })) };
  });
  return { graphs: placed, viewBox: `0 -55 ${tall ? 470 : W} ${rows * (tall ? 104 : 110) + 110}` };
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
