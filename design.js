// Môn System design: sơ đồ chạy thử trong bài học, khung dựng kiến trúc một khối và đấu trường thực hành nhiều đề.
import { GOOD, MAX_COUNT, TYPES, alive, breakOne, costOf, diagnose, drainMinutes, grade, graph, limitOf, num, simulate, worstBreak } from './sim.js';
import { H, W, draw, edit, freeSpot, glyph, mount, spread, wireHover } from './board.js';
import { t } from './i18n.js';
import { askConfirm, syncSegs, wireSegs } from './ui.js';

const $ = (sel, root) => root.querySelector(sel);
const $$ = (sel, root) => [...root.querySelectorAll(sel)];
const sum = tr => (tr.read ?? 0) + (tr.write ?? 0) + (tr.file ?? 0) + (tr.bot ?? 0);
const calm = () => (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)').matches : false);
const isMobile = () => (typeof matchMedia === 'function' ? matchMedia('(max-width: 820px)').matches : false);

/* ---------- Sơ đồ chạy thử trong bài học & trang chủ ---------- */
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

/* ---------- Đề thực hành dựng kiến trúc ---------- */
const kindsList = () => [['read', t('sdKindRead')], ['write', t('sdKindWrite')], ['file', t('sdKindFile')], ['bot', t('sdKindBot')]];
const blank = () => graph('client', '').nodes;
const label = n => TYPES[n.type].name + (n.id === n.type ? '' : ` ${n.id.split('-')[1]}`);
const pctStr = v => `${(Math.floor(v * 1000) / 10).toLocaleString('vi-VN')}%`;

function load(g, fallback = null) {
  if (!Array.isArray(g?.nodes) || !Array.isArray(g.links)) {
    return fallback ? structuredClone(fallback) : { nodes: blank(), links: [] };
  }
  const nodes = g.nodes.filter(n => TYPES[n?.type] && /^[a-z]+(-\d+)?$/.test(n.id) && [n.x, n.y, n.count].every(Number.isFinite));
  if (!nodes.some(n => n.type === 'client')) nodes.unshift(...blank());
  const type = i => nodes.find(n => n.id === i)?.type;
  return { nodes, links: g.links.filter(l => Array.isArray(l) && type(l[1]) && TYPES[type(l[0])]?.to.includes(type(l[1]))) };
}

function capBar(limit, need) {
  const max = Math.max(limit, need, 1) * 1.15;
  const suc = Math.min(100, (limit / max) * 100);
  const can = need > 0 ? Math.min(100, (need / max) * 100) : 0;
  return `<div class="cap" aria-hidden="true"><i style="width:${suc.toFixed(1)}%"></i>${can ? `<em style="left:${can.toFixed(1)}%"></em>` : ''}</div>`;
}

function chaosGoals(broken, br, c) {
  const { goals, peakMin } = c;
  const list = [
    { key: 'success', label: 'Phục vụ được', want: '99%', got: pctStr(br.success), ok: br.success >= GOOD },
    { key: 'latency', label: 'Độ trễ trung bình', want: `≤ ${goals.latency} ms`, got: br.served ? `${num(br.latency)} ms` : t('sdNone'), ok: br.served > 0 && Math.round(br.latency) <= goals.latency },
    { key: 'cost', label: 'Chi phí mỗi tháng', want: `≤ $${num(goals.cost)}`, got: `$${num(costOf(broken))}`, ok: costOf(broken) <= goals.cost },
  ];
  if (goals.drain) {
    const m = drainMinutes(br, peakMin);
    list.push({ key: 'drain', label: 'Làm hết việc tồn', want: `≤ ${goals.drain} phút`, got: m === Infinity ? 'không bao giờ' : `${num(m)} phút`, ok: m <= goals.drain });
  }
  if (goals.survive) {
    list.push({ key: 'survive', label: 'Khi hỏng một máy', want: '99%', got: pctStr(br.success), ok: br.success >= GOOD });
  }
  return list;
}

export function challenge(root, c, ctx) {
  const embedded = !!ctx.embedded;
  let g = load(ctx.saved, c.starter), selected = null, result = null, chaosGraph = null, timer = 0, hints = 0, showGrid = true;
  const need = sum(c.traffic);
  const noteText = Array.isArray(c.notes) ? c.notes.join(' ') : '';
  const heading = embedded
    ? `<div class="sd-brief-top">${c.level ? `<span class="sd-diff">${c.level}</span>` : ''}${c.source ? `<span class="sd-src">${c.source}</span>` : ''}</div><h2>${ctx.title ?? c.title}</h2>`
    : `<h1 tabindex="-1">${ctx.title ?? c.title}</h1>`;

  root.innerHTML = `<div class="work${embedded ? ' is-embedded' : ' wrap'}">
    ${embedded ? '' : (ctx.back ?? '')}
    <header class="brief">
      <div>
        ${heading}
        <p>${ctx.brief ?? c.brief}${noteText ? ` ${noteText}` : ''} <button type="button" data-do="hint">${t('sdShowHint')}</button></p>
        <ol class="hints" aria-live="polite" hidden></ol>
      </div>
      <dl class="loads" aria-label="${t('sdPeakTable')}">${kindsList().filter(([k]) => c.traffic[k]).map(([k, name]) => `<div><dt>${name}</dt><dd>${num(c.traffic[k])}<small>/${t('sdUnitSec')}</small></dd></div>`).join('')}</dl>
    </header>
    <section class="bench" aria-label="${t('sdCanvasAria')}">
      <div class="tools">
        <div class="parts" role="group">${c.parts.map(tKey => `<button type="button" data-add="${tKey}" title="${TYPES[tKey].info}">${glyph(tKey)}<b>${TYPES[tKey].name}</b><small>$${TYPES[tKey].cost}</small></button>`).join('')}</div>
        <div class="run">
          <button type="button" class="btn" data-do="chaos" title="${t('sdChaosTip')}">${t('sdChaos')}</button>
          <button type="button" class="btn go" data-do="run">${t('sdRun')}</button>
        </div>
      </div>
      <div class="editor">
        <div class="cuon"><svg role="group" aria-label="${t('sdCanvasAria')}"></svg></div>
        <div class="corner">
          <button type="button" data-do="grid" aria-pressed="true">${t('sdGrid')}</button>
          ${c.starter ? `<button type="button" data-do="starter">${t('sdResetStarter')}</button>` : ''}
          <button type="button" data-do="clear">${t('sdClear')}</button>
        </div>
      </div>
      <div class="dock">
        <div class="inspector"></div>
        <div class="verdict" aria-live="polite"></div>
      </div>
    </section>
    <ul class="diag-more" hidden></ul>
    <section class="answer"></section>
    <div class="sd-done-slot"></div>
  </div>`;

  const svg = $('.cuon > svg', root);
  const cuon = $('.cuon', root);
  const verdictEl = $('.verdict', root);
  const diagEl = $('.diag-more', root);
  mount(svg, `0 0 ${W} ${H}`);

  const paint = () => draw(svg, chaosGraph ?? g, result, { selected, editable: true, parts: c.parts });

  function scrollToNode(id) {
    if (!cuon || cuon.scrollWidth <= cuon.clientWidth + 2) return;
    const n = g.nodes.find(x => x.id === id);
    if (!n) return;
    const cx = (n.x / W) * svg.clientWidth;
    cuon.scrollTo({ left: Math.max(0, cx - cuon.clientWidth / 2), behavior: calm() ? 'auto' : 'smooth' });
  }

  function renderDiag(notes) {
    if (!notes || !notes.length) {
      diagEl.hidden = true;
      diagEl.innerHTML = '';
      return;
    }
    diagEl.hidden = false;
    diagEl.innerHTML = notes.slice(0, 4).map(n => `<li>${n}</li>`).join('');
  }

  function renderVerdict({ cls = '', title, sub, limit = 0, showMark = false, list, extraNotes = [] }) {
    verdictEl.removeAttribute('aria-busy');
    verdictEl.className = `verdict${cls ? ` ${cls}` : ''}`;
    verdictEl.style.setProperty('--n', String(list.length));
    verdictEl.innerHTML = `<div><h2>${title}</h2><p>${sub}</p>${showMark ? capBar(limit, need) : '<div class="cap" aria-hidden="true"><i style="width:0%"></i></div>'}</div>
      ${list.map(x => {
        const state = x.ok === undefined ? '' : x.ok ? 'pass' : 'fail';
        const small = x.ok === undefined ? t('sdTarget') : `${x.ok ? t('edPass') : t('sdFailLabel')}, ${t('sdNeedLabel')} ${x.want}`;
        return `<div class="goal${state ? ` ${state}` : ''}"><span>${x.label}</span><b>${x.got ?? x.want}</b><small>${small}</small></div>`;
      }).join('')}`;
    renderDiag(extraNotes);
  }

  function renderIdleVerdict() {
    const base = grade(g, c).list.map(x => ({ label: x.label, want: x.want }));
    renderVerdict({
      title: t('sdNotRun'),
      sub: t('sdNeedCapLine', { need: num(need) }),
      list: base,
    });
  }

  function answer(passed) {
    const ansEl = $('.answer', root);
    const doneEl = $('.sd-done-slot', root);
    const hasFu = Array.isArray(c.followups) && c.followups.length > 0;
    if (passed) {
      ansEl.classList.toggle('is-single', !hasFu);
      ansEl.innerHTML = `<div><h2>${t('sdWhySol')}</h2><p>${c.why}</p><p class="answer-act"><button type="button" class="btn" data-do="solve">${t('sdLoadSol')}</button></p></div>
        ${hasFu ? `<div><h2>${t('sdFollowup')}</h2>${c.followups.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>` : ''}`;
    } else {
      ansEl.classList.add('is-single');
      ansEl.innerHTML = `<div class="answer-peek"><details><summary>${t('sdShowSol')}</summary><p>${c.why}</p><p class="answer-act"><button type="button" class="btn" data-do="solve">${t('sdLoadSol')}</button></p></details></div>`;
    }
    doneEl.innerHTML = passed && !embedded
      ? `<div class="end is-done"><p><b>${t('sdPassedBanner')}</b></p>${ctx.next ?? ''}</div>`
      : '';
  }

  function changed() {
    clearInterval(timer);
    result = null;
    chaosGraph = null;
    ctx.keep(g);
    renderIdleVerdict();
    paint();
    inspect();
  }

  function inspect() {
    const box = $('.inspector', root), n = g.nodes.find(x => x.id === selected), road = g.links.find(l => l.join('>') === selected);
    const keep = box.contains(document.activeElement) ? document.activeElement.dataset : null;
    if (road) {
      const [a, b] = road.map(i => label(g.nodes.find(x => x.id === i)));
      box.innerHTML = `<p><b>${a} ${t('sdToWord')} ${b}</b></p><button type="button" class="bo" data-cut="${selected}">${t('sdCutLink')}</button>`;
    } else if (!n) {
      box.innerHTML = `<p>${t('sdInspectHint')}</p>`;
    } else {
      const T = TYPES[n.type];
      const allowedTo = T.to.filter(tk => c.parts.includes(tk));
      const targets = g.nodes.filter(x => allowedTo.includes(x.type));
      const linked = x => g.links.some(([a, b]) => a === n.id && b === x.id);
      box.innerHTML = `<p><b>${label(n)}</b>${T.info}</p>
        ${T.many ? `<div class="stepper"><button type="button" data-step="-1" aria-label="${t('sdLessMachine')}">−</button><input type="number" min="1" max="${MAX_COUNT}" value="${n.count}" aria-label="${t('sdCountAria')}"><button type="button" data-step="1" aria-label="${t('sdMoreMachine')}">+</button></div><span>${T.unit ?? t('sdUnitMachine')}</span>` : ''}
        ${allowedTo.length ? `<div class="links" role="group" aria-label="${t('sdLinkTo')}"><span>${t('sdLinkTo')}</span>${targets.length ? targets.map(x => `<button type="button" data-link="${x.id}" aria-pressed="${linked(x)}">${label(x)}</button>`).join('') : `<em>${t('sdNoTargetYet', { list: allowedTo.map(tk => TYPES[tk].name).join(', ') })}</em>`}</div>` : ''}
        ${n.type === 'client' ? '' : `<button type="button" class="bo" data-do="remove">${t('sdRemove')}</button>`}`;
    }
    if (keep) {
      const key = Object.keys(keep)[0];
      if (key) $(`[data-${key}="${keep[key]}"]`, box)?.focus();
    }
  }

  const select = s => {
    selected = s;
    paint();
    inspect();
    if (s && !s.includes('>')) scrollToNode(s);
  };

  function remove(i) {
    if (i === 'client') return;
    g = { nodes: g.nodes.filter(n => n.id !== i), links: g.links.filter(l => !l.includes(i)) };
    if (selected === i) selected = null;
    changed();
  }

  function say(text) { $('.inspector', root).innerHTML = `<p class="note" role="status">${text}</p>`; }

  function link(a, b) {
    const type = i => g.nodes.find(n => n.id === i).type;
    if (!TYPES[type(a)].to.includes(type(b))) {
      if (!TYPES[type(b)].to.includes(type(a))) return say(`${TYPES[type(a)].name} không nối với ${TYPES[type(b)].name}. ${TYPES[type(a)].name} nối tới được: ${TYPES[type(a)].to.map(tk => TYPES[tk].name).join(', ') || 'không khối nào, vì đây là điểm cuối'}.`);
      [a, b] = [b, a];
    }
    if (!g.links.some(l => l[0] === a && l[1] === b)) g.links = [...g.links, [a, b]];
    changed();
  }

  function setCount(n, v) { n.count = Math.max(1, Math.min(MAX_COUNT, Math.round(v) || 1)); changed(); }

  function verdict() {
    chaosGraph = null;
    const { result: r, list, passed } = grade(g, c), limit = limitOf(g, c.traffic);
    result = r;
    paint();
    const notes = diagnose(g, r), weak = list.find(x => x.key === 'survive' && !x.ok);
    if (weak && r.success >= GOOD && weak.node) notes.unshift(`Hỏng một ${label(weak.node)} thì chỉ còn phục vụ được ${weak.got}.`);
    if (passed) ctx.pass();

    const title = passed ? t('sdVerdictPass') : r.success >= GOOD ? t('sdVerdictWarn') : t('sdVerdictCrash');
    const sub = passed
      ? t('sdOutcomeCap', { limit: num(limit), need: num(need) })
      : (notes[0] || (limit ? t('sdOutcomeCap', { limit: num(limit), need: num(need) }) : t('sdOutcomeZero')));
    const extraNotes = passed ? notes : notes.slice(1);

    renderVerdict({
      cls: passed ? 'is-pass' : 'is-fail',
      title,
      sub,
      limit,
      showMark: true,
      list,
      extraNotes,
    });
    answer(passed);
    if (isMobile()) verdictEl.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }

  function runChaos() {
    clearInterval(timer);
    const w = worstBreak(g, c.traffic);
    if (!w.node) {
      say(t('sdChaosNoNode'));
      return;
    }
    const broken = breakOne(g, w.node.id);
    const br = simulate(broken, c.traffic);
    const limit = limitOf(broken, c.traffic);
    const ok = br.success >= GOOD;
    const hitNode = broken.nodes.find(x => (x.down ?? 0) > (g.nodes.find(y => y.id === x.id)?.down ?? 0));
    const singleDead = !!(hitNode && alive(hitNode) === 0);

    chaosGraph = broken;
    result = br;
    paint();

    let title, sub, extraNotes = [];
    if (singleDead) {
      title = t('sdChaosCrashTitle', { node: label(w.node) });
      sub = t('sdChaosSingleMachine');
    } else if (ok) {
      title = t('sdChaosAliveTitle', { node: label(w.node) });
      sub = t('sdOutcomeCap', { limit: num(limit), need: num(need) });
      extraNotes = diagnose(broken, br);
    } else {
      const cNotes = diagnose(broken, br);
      title = t('sdChaosCrashTitle', { node: label(w.node) });
      sub = cNotes[0] || t('sdOutcomeCap', { limit: num(limit), need: num(need) });
      extraNotes = cNotes.slice(1);
    }

    renderVerdict({
      cls: ok ? 'is-pass' : 'is-fail',
      title,
      sub,
      limit,
      showMark: true,
      list: chaosGoals(broken, br, c),
      extraNotes,
    });
    if (isMobile()) verdictEl.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }

  function run() {
    clearInterval(timer);
    chaosGraph = null;
    if (calm()) return verdict();
    verdictEl.setAttribute('aria-busy', 'true');
    const h2 = $('h2', verdictEl);
    const start = performance.now(), T = 1800;
    timer = setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / T);
      if (p === 1) { clearInterval(timer); return verdict(); }
      if (h2) h2.textContent = t('sdRamping', { pct: Math.round(p * 100) });
      result = simulate(g, c.traffic, Math.max(0.01, p));
      paint();
    }, 40);
  }

  edit(svg, () => g, { select, link, remove, move: () => { chaosGraph = null; paint(); ctx.keep(g); } });
  wireHover(svg, () => chaosGraph ?? g);
  $('.work', root).onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset, n = g.nodes.find(x => x.id === selected);
    if (d.add) {
      let k = 1, nid = d.add;
      while (g.nodes.some(x => x.id === nid)) nid = `${d.add}-${++k}`;
      g.nodes = [...g.nodes, { id: nid, type: d.add, count: 1, ...freeSpot(g, d.add) }];
      selected = nid;
      changed();
      scrollToNode(nid);
    } else if (d.link) {
      if (g.links.some(l => l[0] === selected && l[1] === d.link)) { g.links = g.links.filter(l => !(l[0] === selected && l[1] === d.link)); changed(); } else link(selected, d.link);
    } else if (d.cut) { g.links = g.links.filter(l => l.join('>') !== d.cut); selected = null; changed(); }
    else if (d.step) setCount(n, n.count + +d.step);
    else if (d.do === 'remove') remove(selected);
    else if (d.do === 'run') run();
    else if (d.do === 'chaos') runChaos();
    else if (d.do === 'grid') {
      showGrid = !showGrid;
      svg.classList.toggle('no-grid', !showGrid);
      b.setAttribute('aria-pressed', String(showGrid));
    } else if (d.do === 'starter' && c.starter) {
      g = structuredClone(c.starter);
      selected = null;
      changed();
    } else if (d.do === 'clear' || d.do === 'solve') {
      const isClear = d.do === 'clear';
      if (g.nodes.length > 1) {
        const ok = await askConfirm({
          title: isClear ? t('sdConfirmClear') : t('sdConfirmSolve'),
          message: isClear ? t('sdConfirmClearDesc') : t('sdConfirmSolveDesc'),
          confirmText: isClear ? t('sdClear') : t('sdConfirmSolveBtn'),
          cancelText: t('sdCancel'),
          danger: isClear,
        });
        if (!ok || !svg.isConnected) return;
      }
      g = isClear ? { nodes: blank(), links: [] } : structuredClone(c.solution);
      selected = null;
      changed();
      if (!isClear) svg.scrollIntoView({ block: 'center' });
    } else if (d.do === 'hint') {
      hints++;
      const listEl = $('.hints', root);
      listEl.hidden = false;
      listEl.innerHTML = c.hints.slice(0, hints).map(h => `<li>${h}</li>`).join('');
      b.textContent = t('sdHintMore');
      b.hidden = hints >= c.hints.length;
    }
  };
  $('.inspector', root).onchange = e => { if (e.target.type === 'number') setCount(g.nodes.find(x => x.id === selected), +e.target.value); };
  renderIdleVerdict();
  paint();
  inspect();
  answer(!!ctx.alreadyPassed);
  return () => clearInterval(timer);
}

/* ---------- Đấu trường thực hành System Design (nhúng cuối mỗi bài học, không khung lồng khung) ---------- */
export function arenaHtml(builds, isDoneFn) {
  const solved = builds.filter((_, i) => isDoneFn(i)).length;
  return `<section class="sd-arena" data-sd-arena aria-label="${t('sdArenaTitle')}">
    <div class="sd-arena-head">
      <div>
        <h2>${t('sdArenaTitle')}</h2>
        <p>${t('sdArenaSub')}</p>
      </div>
      <div class="sd-arena-prog" data-sd-prog>${t('sdArenaProgress', { done: solved, total: builds.length })}</div>
    </div>
    <div class="sd-tabs" role="tablist" aria-label="${t('sdArenaTitle')}">
      ${builds.map((b, i) => {
        const done = isDoneFn(i);
        return `<button type="button" class="sd-tab${done ? ' is-done' : ''}" role="tab" data-sd-tab="${i}" aria-selected="${i === 0}">
          <span class="sd-tab-body">
            <b>${b.title}</b>
            <small>${b.level ?? ''}</small>
          </span>
          <span class="sd-tab-check" aria-hidden="true">${done ? '✓' : ''}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="sd-stage" data-sd-stage></div>
  </section>`;
}

export function wireArena(root, builds, ctx) {
  const stage = $('[data-sd-stage]', root);
  const progEl = $('[data-sd-prog]', root);
  let active = 0;
  let leaveStage = null;

  const refreshTabs = () => {
    let solved = 0;
    $$('[data-sd-tab]', root).forEach((btn, idx) => {
      const done = !!ctx.isDone(idx);
      if (done) solved++;
      btn.classList.toggle('is-done', done);
      btn.setAttribute('aria-selected', String(idx === active));
      const checkEl = $('.sd-tab-check', btn);
      if (checkEl) checkEl.textContent = done ? '✓' : '';
    });
    if (progEl) progEl.textContent = t('sdArenaProgress', { done: solved, total: builds.length });
  };

  const open = idx => {
    active = idx;
    leaveStage?.();
    leaveStage = challenge(stage, builds[idx], {
      embedded: true,
      saved: ctx.getSaved(idx),
      alreadyPassed: ctx.isDone(idx),
      keep: g => ctx.keep(idx, g),
      pass: () => {
        ctx.pass(idx);
        refreshTabs();
      },
    });
    refreshTabs();
  };

  root.addEventListener('click', e => {
    const tab = e.target.closest('[data-sd-tab]');
    if (!tab) return;
    const idx = +tab.dataset.sdTab;
    if (Number.isInteger(idx) && idx !== active && builds[idx]) open(idx);
  });

  open(0);
  return () => leaveStage?.();
}
