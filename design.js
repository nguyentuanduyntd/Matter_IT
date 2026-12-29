// Môn System design: sơ đồ chạy thử trong bài học, bảng vẽ Pipeline và đồng hồ đo tải Instrument Dial.
import { GOOD, MAX_COUNT, TYPES, diagnose, grade, graph, limitOf, num, short, simulate } from './sim.js';
import { H, W, draw, edit, freeSpot, mount, spread, wireHover } from './board.js';
import { t } from './i18n.js';
import { syncSegs, wireSegs } from './ui.js';

const $ = (sel, root) => root.querySelector(sel);
const $$ = (sel, root) => [...root.querySelectorAll(sel)];
const sum = t => (t.read ?? 0) + (t.write ?? 0) + (t.file ?? 0) + (t.bot ?? 0);
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* ---------- Đồng hồ đo tải kiểu Instrument Dial (S2 clean-room) ---------- */
function dialHtml(limit, need, passed, okSuccess) {
  const cx = 56, cy = 54, R = 38, sweep = 240, startDeg = 150;
  const arcLen = (sweep / 360) * 2 * Math.PI * R;
  const maxVal = Math.max(need * 1.45, limit * 1.08, 100);
  const frac = clamp(limit / maxVal, 0, 1);
  const tFrac = clamp(need / maxVal, 0.06, 0.94);
  const pt = (deg, r) => {
    const a = (deg * Math.PI) / 180;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  const [sx, sy] = pt(startDeg, R);
  const [ex, ey] = pt(startDeg + sweep, R);
  const arcPath = `M${sx.toFixed(1)} ${sy.toFixed(1)}A${R} ${R} 0 1 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  const ticks = Array.from({ length: 13 }, (_, i) => {
    const d = startDeg + (i / 12) * sweep;
    const [x1, y1] = pt(d, R - 8);
    const [x2, y2] = pt(d, R - 4.5);
    return `<line class="dial-tick" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  }).join('');
  const [tx1, ty1] = pt(startDeg + tFrac * sweep, R - 5.5);
  const [tx2, ty2] = pt(startDeg + tFrac * sweep, R + 5.5);
  const [nx1, ny1] = pt(startDeg + frac * sweep, R - 13);
  const [nx2, ny2] = pt(startDeg + frac * sweep, R - 2);
  const warn = !passed && okSuccess;
  return `<svg class="dial${warn ? ' is-warn' : ''}" viewBox="0 0 112 94" aria-hidden="true">
    ${ticks}
    <path class="dial-track" d="${arcPath}"/>
    <path class="dial-arc" d="${arcPath}" stroke-dasharray="${arcLen.toFixed(1)}" stroke-dashoffset="${(arcLen * (1 - frac)).toFixed(1)}"/>
    <line class="dial-target" x1="${tx1.toFixed(1)}" y1="${ty1.toFixed(1)}" x2="${tx2.toFixed(1)}" y2="${ty2.toFixed(1)}"/>
    <line class="dial-needle" x1="${nx1.toFixed(1)}" y1="${ny1.toFixed(1)}" x2="${nx2.toFixed(1)}" y2="${ny2.toFixed(1)}"/>
    <text class="dial-val" x="${cx}" y="${cy + 3}" text-anchor="middle">${limit ? short(limit) : '0'}</text>
    <text class="dial-unit" x="${cx}" y="${cy + 17}" text-anchor="middle">req/s</text>
  </svg>`;
}

/* ---------- Sơ đồ chạy thử ---------- */
export function demoHtml(d) {
  return `<section class="demo" aria-label="${t('sdLoad')}">
    <p class="ask">${d.ask}</p>
    <div class="screen"><svg aria-hidden="true"></svg></div>
    <div class="controls">
      <div class="seg" role="group">${d.variants.map((v, i) => `<button type="button" data-variant="${i}" aria-pressed="${i === 0}">${v.label}</button>`).join('')}</div>
      <label class="slider"><span>${t('sdLoad')} <b data-out="load"></b></span><input type="range" min="1" max="100"></label>
      <dl class="readings" aria-live="polite"><div><dt>${t('sdServed')}</dt><dd data-out="ok"></dd></div><div><dt>${t('sdLatency')}</dt><dd data-out="ms"></dd></div><div><dt>${t('sdBreaks')}</dt><dd data-out="limit"></dd></div></dl>
    </div>
  </section>`;
}
export function wireDemo(root, d) {
  const svg = $('svg', root), range = $('input', root);
  const { graphs, viewBox } = spread(d.variants.map(v => v.graph), matchMedia('(max-width: 640px)').matches);
  let current = 0;
  mount(svg, viewBox);
  wireHover(svg, () => graphs[current]);
  range.value = d.start * 100;
  const show = () => {
    const traffic = d.variants[current].traffic ?? d.traffic, scale = range.value / 100;
    const r = simulate(graphs[current], traffic, scale), limit = limitOf(graphs[current], traffic);
    draw(svg, graphs[current], r);
    const load = `${num(sum(traffic) * scale)} ${t('sdReqSec')}`;
    $('[data-out=load]', root).textContent = load;
    range.setAttribute('aria-valuetext', load);
    $('[data-out=ok]', root).textContent = `${Math.floor(r.success * 100)}%`;
    $('[data-out=ok]', root).className = r.success < GOOD ? 'bad' : '';
    $('[data-out=ms]', root).textContent = r.served ? `${num(r.latency)} ms` : t('sdNone');
    $('[data-out=limit]', root).textContent = limit ? `${num(limit)}/s` : t('sdCantRun');
    $$('[data-variant]', root).forEach((b, i) => b.setAttribute('aria-pressed', String(i === current)));
    syncSegs(root);
  };
  range.oninput = show;
  $$('[data-variant]', root).forEach((b, i) => { b.onclick = () => { current = i; show(); }; });
  wireSegs(root);
  show();
}

/* ---------- Máy tính ước lượng ---------- */
export function calcHtml() {
  return `<section class="calc" aria-label="${t('calcNeed')}">
    <label>${t('calcUsers')}<input type="number" name="users" min="0" value="1000000"></label>
    <label>${t('calcActs')}<input type="number" name="acts" min="0" value="20"></label>
    <label>${t('calcPeak')}<input type="number" name="peak" min="1" value="5"></label>
    <dl class="readings" aria-live="polite"><div><dt>${t('calcAvg')}</dt><dd data-out="avg"></dd></div><div><dt>${t('calcTop')}</dt><dd data-out="top"></dd></div><div><dt>${t('calcNeed')}</dt><dd data-out="need"></dd></div></dl>
    <p class="small">${t('calcNote', { cap: TYPES.app.cap })}</p>
  </section>`;
}
export function wireCalc(root) {
  const show = () => {
    const v = n => Math.max(0, +$(`[name=${n}]`, root).value || 0);
    const avg = v('users') * v('acts') / 86400, top = avg * Math.max(1, v('peak'));
    $('[data-out=avg]', root).textContent = `${num(avg)}/s`;
    $('[data-out=top]', root).textContent = `${num(top)}/s`;
    $('[data-out=need]', root).textContent = t('calcMachines', { n: num(Math.ceil(top / (TYPES.app.cap * 0.65))) });
  };
  root.oninput = show;
  show();
}

/* ---------- Đề thực hành ---------- */
const kindsList = () => [['read', t('sdKindRead')], ['write', t('sdKindWrite')], ['file', t('sdKindFile')], ['bot', t('sdKindBot')]];
const blank = () => graph('client', '').nodes;
const label = n => TYPES[n.type].name + (n.id === n.type ? '' : ` ${n.id.split('-')[1]}`);

function load(g) {
  if (!Array.isArray(g?.nodes) || !Array.isArray(g.links)) return { nodes: blank(), links: [] };
  const nodes = g.nodes.filter(n => TYPES[n?.type] && /^[a-z]+(-\d+)?$/.test(n.id) && [n.x, n.y, n.count].every(Number.isFinite));
  if (!nodes.some(n => n.type === 'client')) nodes.unshift(...blank());
  const type = i => nodes.find(n => n.id === i)?.type;
  return { nodes, links: g.links.filter(l => Array.isArray(l) && type(l[1]) && TYPES[type(l[0])]?.to.includes(type(l[1]))) };
}

export function challenge(app, c, ctx) {
  let g = load(ctx.saved), selected = null, result = null, timer = 0, hints = 0, showGrid = true;
  app.innerHTML = `<div class="work wrap">
    <aside class="brief">
      ${ctx.back}
      <h1 tabindex="-1">${ctx.title ?? c.title}</h1>
      <p>${ctx.brief ?? c.brief}</p>
      <table><caption>${t('sdPeakTable')}</caption><tbody>${kindsList().filter(([k]) => c.traffic[k]).map(([k, name]) => `<tr><th scope="row">${name}</th><td>${num(c.traffic[k])}</td></tr>`).join('')}</tbody></table>
      <ul>${c.notes.map(n => `<li>${n}</li>`).join('')}</ul>
      <ol class="hints" aria-live="polite"></ol>
      <button type="button" class="btn ghost" data-do="hint">${t('sdHint')}</button>
    </aside>
    <section class="bench" aria-label="Architecture canvas">
      <div class="tools">
        <div class="parts" role="group">${c.parts.map(tKey => `<button type="button" data-add="${tKey}" title="${TYPES[tKey].info}">${TYPES[tKey].name}<small>$${TYPES[tKey].cost}</small></button>`).join('')}</div>
        <div class="run">
          <button type="button" class="btn ghost active-toggle" data-do="grid" aria-pressed="true">${t('sdGrid')}</button>
          <button type="button" class="btn ghost" data-do="clear">${t('sdClear')}</button>
          <button type="button" class="btn" data-do="run">${t('sdRun')}</button>
        </div>
      </div>
      <div class="screen editor"><svg role="group" aria-label="Sơ đồ kiến trúc của bạn"></svg></div>
      <div class="inspector"></div>
      <div class="verdict" aria-live="polite"></div>
      <div class="answer"></div>
    </section>
  </div>`;
  const svg = $('svg', app);
  mount(svg, `0 0 ${W} ${H}`);

  const paint = () => draw(svg, g, result, { selected, editable: true });
  const goals = list => `<ul class="goals">${list.map(x => `<li class="${x.ok === undefined ? '' : x.ok ? 'pass' : 'fail'}"><span>${x.label}</span><b>${x.got ?? x.want}</b><small>${x.ok === undefined ? 'mục tiêu' : `${x.ok ? 'Đạt' : 'Chưa đạt'}, cần ${x.want}`}</small></li>`).join('')}</ul>`;
  const target = () => goals(grade(g, c).list.map(x => ({ label: x.label, want: x.want })));

  function answer(passed) {
    $('.answer', app).innerHTML = `<details ${passed ? 'open' : ''}><summary>${passed ? t('sdWhySol') : t('sdShowSol')}</summary><p>${c.why}</p><button type="button" class="btn ghost" data-do="solve">${t('sdLoadSol')}</button></details>
      ${passed ? `<h2>Follow-up</h2>${c.followups.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}<div class="end is-done"><p><b>${t('sdPassedBanner')}</b></p>${ctx.next}</div>` : ''}`;
  }
  function changed() {
    clearInterval(timer);
    result = null;
    ctx.keep(g);
    $('.verdict', app).innerHTML = target();
    paint();
    inspect();
  }
  function inspect() {
    const box = $('.inspector', app), n = g.nodes.find(x => x.id === selected), road = g.links.find(l => l.join('>') === selected);
    const keep = box.contains(document.activeElement) ? document.activeElement.dataset : null;
    if (road) {
      const [a, b] = road.map(i => label(g.nodes.find(x => x.id === i)));
      box.innerHTML = `<p><b>${a} tới ${b}</b></p><button type="button" class="btn ghost" data-cut="${selected}">Bỏ đường này</button>`;
    } else if (!n) box.innerHTML = '<p>Bấm một khối ở hàng trên để thêm. Kéo từ chấm tròn bên phải khối này sang khối khác để nối. Rê chuột lên một khối để xem luồng vào/ra.</p>';
    else {
      const T = TYPES[n.type], targets = g.nodes.filter(x => T.to.includes(x.type));
      const linked = x => g.links.some(([a, b]) => a === n.id && b === x.id);
      box.innerHTML = `<p><b>${label(n)}</b> ${T.info}</p>
        ${T.many ? `<div class="stepper"><button type="button" data-step="-1" aria-label="Bớt một máy">−</button><input type="number" min="1" max="${MAX_COUNT}" value="${n.count}" aria-label="Số lượng"><button type="button" data-step="1" aria-label="Thêm một máy">+</button><span>${T.unit ?? 'máy'}</span></div>` : ''}
        ${T.to.length ? `<div class="links" role="group" aria-label="Nối tới"><span>Nối tới</span>${targets.length ? targets.map(x => `<button type="button" data-link="${x.id}" aria-pressed="${linked(x)}">${label(x)}</button>`).join('') : `<em>chưa có khối phù hợp trên bảng (${T.to.filter(t => c.parts.includes(t)).map(t => TYPES[t].name).join(', ')})</em>`}</div>` : ''}
        ${n.type === 'client' ? '' : '<button type="button" class="btn ghost" data-do="remove">Bỏ khối</button>'}`;
    }
    if (keep) {
      const key = Object.keys(keep)[0];
      if (key) $(`[data-${key}="${keep[key]}"]`, box)?.focus();
    }
  }
  const select = s => { selected = s; paint(); inspect(); };
  function remove(i) {
    if (i === 'client') return;
    g = { nodes: g.nodes.filter(n => n.id !== i), links: g.links.filter(l => !l.includes(i)) };
    if (selected === i) selected = null;
    changed();
  }
  function say(text) { $('.inspector', app).innerHTML = `<p class="note" role="status">${text}</p>`; }
  function link(a, b) {
    const type = i => g.nodes.find(n => n.id === i).type;
    if (!TYPES[type(a)].to.includes(type(b))) {
      if (!TYPES[type(b)].to.includes(type(a))) return say(`${TYPES[type(a)].name} không nối với ${TYPES[type(b)].name}. ${TYPES[type(a)].name} nối tới được: ${TYPES[type(a)].to.map(t => TYPES[t].name).join(', ') || 'không khối nào, vì đây là điểm cuối'}.`);
      [a, b] = [b, a];
    }
    if (!g.links.some(l => l[0] === a && l[1] === b)) g.links = [...g.links, [a, b]];
    changed();
  }
  function setCount(n, v) { n.count = Math.max(1, Math.min(MAX_COUNT, Math.round(v) || 1)); changed(); }

  function verdict() {
    const { result: r, list, passed } = grade(g, c), limit = limitOf(g, c.traffic), need = sum(c.traffic);
    result = r;
    paint();
    const notes = diagnose(g, r), weak = list.find(x => x.key === 'survive' && !x.ok);
    if (weak && r.success >= GOOD && weak.node) notes.unshift(`Hỏng một ${label(weak.node)} thì chỉ còn phục vụ được ${weak.got}.`);
    if (passed) ctx.pass();
    $('.verdict', app).innerHTML = `<div class="outcome ${passed ? 'pass' : 'fail'}">
        ${dialHtml(limit, need, passed, r.success >= GOOD)}
        <div><h2>${passed ? 'Đạt. Kiến trúc này chịu được đề.' : r.success >= GOOD ? 'Đứng vững, nhưng chưa đạt hết mục tiêu.' : 'Sập rồi.'}</h2>
        <p>${limit ? `Chịu được tới ${num(limit)} request/giây, đề cần ${num(need)}.` : 'Chưa phục vụ được request nào trọn vẹn.'}</p>
        ${notes.length ? `<ul>${notes.slice(0, 4).map(n => `<li>${n}</li>`).join('')}</ul>` : ''}</div></div>${goals(list)}`;
    answer(passed);
    $('.verdict', app).scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }
  function run() {
    clearInterval(timer);
    if (calm()) return verdict();
    const start = performance.now(), T = 2400;
    timer = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / T);
      if (t === 1) { clearInterval(timer); return verdict(); }
      result = simulate(g, c.traffic, Math.max(0.01, t));
      paint();
    }, 40);
  }

  edit(svg, () => g, { select, link, remove, move: () => { paint(); ctx.keep(g); } });
  wireHover(svg, () => g, () => selected);
  $('.work', app).onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, n = g.nodes.find(x => x.id === selected);
    if (d.add) {
      let k = 1, nid = d.add;
      while (g.nodes.some(x => x.id === nid)) nid = `${d.add}-${++k}`;
      g.nodes = [...g.nodes, { id: nid, type: d.add, count: 1, ...freeSpot(g, d.add) }];
      selected = nid;
      changed();
    } else if (d.link) {
      if (g.links.some(l => l[0] === selected && l[1] === d.link)) { g.links = g.links.filter(l => !(l[0] === selected && l[1] === d.link)); changed(); } else link(selected, d.link);
    } else if (d.cut) { g.links = g.links.filter(l => l.join('>') !== d.cut); selected = null; changed(); }
    else if (d.step) setCount(n, n.count + +d.step);
    else if (d.do === 'remove') remove(selected);
    else if (d.do === 'run') run();
    else if (d.do === 'grid') {
      showGrid = !showGrid;
      svg.classList.toggle('no-grid', !showGrid);
      b.setAttribute('aria-pressed', String(showGrid));
      b.classList.toggle('active-toggle', showGrid);
    } else if (d.do === 'clear' || d.do === 'solve') {
      if (g.nodes.length > 1 && !confirm(d.do === 'clear' ? 'Xóa hết khối trên bảng?' : 'Thay sơ đồ của bạn bằng lời giải mẫu?')) return;
      g = d.do === 'clear' ? { nodes: blank(), links: [] } : structuredClone(c.solution);
      selected = null;
      changed();
      if (d.do === 'solve') svg.scrollIntoView({ block: 'center' });
    } else if (d.do === 'hint') {
      hints++;
      $('.hints', app).innerHTML = c.hints.slice(0, hints).map(h => `<li>${h}</li>`).join('');
      b.textContent = 'Gợi ý thêm';
      b.hidden = hints >= c.hints.length;
    }
  };
  $('.inspector', app).onchange = e => { if (e.target.type === 'number') setCount(g.nodes.find(x => x.id === selected), +e.target.value); };
  $('.verdict', app).innerHTML = target();
  paint();
  inspect();
  answer(false);
  return () => clearInterval(timer);
}
