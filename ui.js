// Clean-room UI primitives: theme switcher, floating header, sliding segmented pills,
// pointer spotlight rim-light, and Ctrl+K command menu. Vanilla JS, zero dependencies.
import { t } from './i18n.js';

const THEME_PREFS = ['system', 'light', 'dark'];
const DARK_MQ = matchMedia('(prefers-color-scheme: dark)');
const REDUCED_MQ = matchMedia('(prefers-reduced-motion: reduce)');
const FINE_MQ = matchMedia('(hover: hover) and (pointer: fine)');

export const ICONS = {
  search: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  sun: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>',
  moon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>',
  arrow: '<svg class="ico-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
  copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  reset: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
  play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4.5v15l13-7.5z"/></svg>',
  grid: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  road: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20 8 4M20 20 16 4M12 6v3M12 13v4"/></svg>',
  trophy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
  user: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>',
  cloud: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
  lock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/></svg>',
  book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
  code: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9-3 3 3 3M16 9l3 3-3 3M13.5 6l-3 12"/></svg>',
  shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
};

/* ---------- Theme (Theo máy / Sáng / Tối) ---------- */
export function resolveTheme(pref) {
  return pref === 'dark' || pref === 'light' ? pref : DARK_MQ.matches ? 'dark' : 'light';
}

export function applyTheme(pref = 'system') {
  const safe = THEME_PREFS.includes(pref) ? pref : 'system';
  const actual = resolveTheme(safe);
  const root = document.documentElement;
  const changed = root.dataset.theme && root.dataset.theme !== actual;
  if (changed) root.classList.add('theme-switching');
  root.dataset.theme = actual;
  root.dataset.themePref = safe;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', actual === 'dark' ? '#07090e' : '#eef2f7');
  document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
    btn.innerHTML = actual === 'dark' ? ICONS.sun : ICONS.moon;
    btn.setAttribute('aria-pressed', String(actual === 'dark'));
    btn.setAttribute('aria-label', actual === 'dark' ? t('themeToggleLight') : t('themeToggleDark'));
    btn.title = actual === 'dark' ? t('themeLight') : t('themeDark');
  });
  if (changed) {
    getComputedStyle(root).backgroundColor;
    requestAnimationFrame(() => root.classList.remove('theme-switching'));
  }
  return actual;
}

let themeBound = false;
export function bindThemeSystem(getPref, setPref) {
  if (themeBound) return;
  themeBound = true;
  DARK_MQ.addEventListener('change', () => { if (getPref() === 'system') applyTheme('system'); });
  document.addEventListener('click', e => {
    if (e.__themeHandled) return;
    const target = e.target instanceof Element ? e.target : e.target?.parentElement;
    const toggleBtn = target?.closest('[data-theme-toggle]');
    if (toggleBtn) {
      e.__themeHandled = true;
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      setPref(next);
      applyTheme(next);
      return;
    }
    const prefBtn = target?.closest('[data-theme-pref]');
    if (!prefBtn) return;
    e.__themeHandled = true;
    const next = prefBtn.dataset.themePref;
    setPref(next);
    applyTheme(next);
  });
}

/* ---------- Thanh trượt cho Segmented Controls ---------- */
const segObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(entries => {
  for (const entry of entries) positionThumb(entry.target, false);
}) : null;

function positionThumb(seg, animate = true) {
  if (!seg) return;
  const active = seg.querySelector('button[aria-pressed="true"]');
  let thumb = seg.querySelector(':scope > .seg-thumb');
  if (!active) { if (thumb) thumb.style.opacity = '0'; return; }
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'seg-thumb';
    thumb.setAttribute('aria-hidden', 'true');
    seg.prepend(thumb);
    animate = false;
  }
  if (!animate || REDUCED_MQ.matches) thumb.classList.add('no-anim');
  thumb.style.opacity = '1';
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.height = `${active.offsetHeight}px`;
  thumb.style.transform = `translate3d(${active.offsetLeft}px, ${active.offsetTop}px, 0)`;
  if (!animate || REDUCED_MQ.matches) {
    thumb.getBoundingClientRect();
    thumb.classList.remove('no-anim');
  }
}

export function wireSegs(root = document) {
  if (!root) return;
  root.querySelectorAll('.seg').forEach(seg => {
    positionThumb(seg, false);
    if (!seg.dataset.segWired) {
      seg.dataset.segWired = '1';
      segObserver?.observe(seg);
      seg.addEventListener('click', () => requestAnimationFrame(() => positionThumb(seg, true)));
    }
  });
}

export function syncSegs(root = document) {
  if (!root) return;
  root.querySelectorAll('.seg').forEach(seg => positionThumb(seg, true));
}

document.fonts?.ready?.then(() => document.querySelectorAll('.seg').forEach(seg => positionThumb(seg, false)));

/* ---------- Ánh sáng viền theo con trỏ chuột (Spotlight Rim-Light) ---------- */
export function wireSpotlight(root = document) {
  if (!FINE_MQ.matches || REDUCED_MQ.matches || !root) return;
  root.querySelectorAll('[data-spot]').forEach(el => {
    if (el.dataset.spotWired) return;
    el.dataset.spotWired = '1';
    let raf = 0, lastX = 0, lastY = 0;
    const paint = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${lastX - r.left}px`);
      el.style.setProperty('--my', `${lastY - r.top}px`);
    };
    el.addEventListener('pointermove', e => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    }, { passive: true });
    el.addEventListener('pointerleave', () => {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    });
  });
}

/* ---------- Floating Header khi cuộn ---------- */
export function wireFloatingHeader() {
  const top = document.querySelector('.top');
  if (!top) return () => {};
  let last = null;
  const sync = () => {
    const on = scrollY > 20;
    if (on !== last) { last = on; top.classList.toggle('scrolled', on); }
  };
  addEventListener('scroll', sync, { passive: true });
  sync();
  return sync;
}

/* ---------- Hộp tìm bài nhanh Ctrl+K (Command Menu) ---------- */
const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export function mountCommandMenu(getEntries) {
  const dialog = document.createElement('dialog');
  dialog.className = 'cmd-dialog';
  dialog.setAttribute('aria-label', 'Tìm nhanh môn học và bài học');
  dialog.innerHTML = `<div class="cmd-box">
    <div class="cmd-head">
      ${ICONS.search}
      <input type="search" class="cmd-input" placeholder="Tìm môn học, bài học, đề system design..." autocomplete="off" spellcheck="false" aria-label="Từ khóa tìm kiếm">
      <kbd class="kbd">Esc</kbd>
    </div>
    <div class="cmd-list" role="listbox"></div>
    <div class="cmd-foot">
      <span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> chọn</span>
      <span><kbd class="kbd">↵</kbd> mở bài</span>
      <span class="cmd-count"></span>
    </div>
  </div>`;
  document.body.appendChild(dialog);

  const input = dialog.querySelector('.cmd-input');
  const list = dialog.querySelector('.cmd-list');
  const countEl = dialog.querySelector('.cmd-count');
  const foot = dialog.querySelector('.cmd-foot');
  let shown = [], active = 0;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  function syncLabels() {
    dialog.setAttribute('aria-label', t('searchAria'));
    input.placeholder = t('cmdPlaceholder');
    if (foot) {
      foot.innerHTML = `<span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> ${esc(t('cmdSelect'))}</span>
        <span><kbd class="kbd">↵</kbd> ${esc(t('cmdOpen'))}</span>
        <span class="cmd-count"></span>`;
    }
  }

  function render() {
    const q = fold(input.value.trim());
    const all = getEntries();
    shown = q
      ? all.filter(it => it.hay.includes(q)).sort((a, b) => (b.titleFold.startsWith(q) - a.titleFold.startsWith(q)) || (a.kind === 'subject' ? -1 : 1))
      : all;
    active = Math.min(active, Math.max(0, shown.length - 1));
    const cEl = dialog.querySelector('.cmd-count');
    if (cEl) cEl.textContent = t('cmdCount', { n: shown.length });
    if (!shown.length) {
      list.innerHTML = `<p class="cmd-empty">${esc(t('cmdEmpty'))}</p>`;
      return;
    }
    const groups = [
      [t('cmdGroupSubjects'), shown.filter(x => x.kind === 'subject')],
      [t('cmdGroupLessons'), shown.filter(x => x.kind !== 'subject')],
    ].filter(([, arr]) => arr.length);
    let idx = 0;
    list.innerHTML = groups.map(([label, arr]) => `<div class="cmd-group"><p class="cmd-label">${esc(label)}</p>${arr.map(it => {
      const i = idx++;
      return `<a class="cmd-item${i === active ? ' is-active' : ''}${it.done ? ' is-done' : ''}" role="option" aria-selected="${i === active}" data-idx="${i}" href="${it.href}">
        <span class="cmd-dot" aria-hidden="true"></span>
        <span class="cmd-main"><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></span>
        <span class="cmd-tag">${esc(it.tag)}</span>
      </a>`;
    }).join('')}</div>`).join('');
  }

  function highlight(next) {
    if (!shown.length) return;
    active = (next + shown.length) % shown.length;
    list.querySelectorAll('.cmd-item').forEach(el => {
      const on = +el.dataset.idx === active;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-selected', String(on));
      if (on) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function open() {
    if (dialog.open) return;
    syncLabels();
    input.value = '';
    active = 0;
    render();
    dialog.showModal();
    input.focus();
  }

  function close() { if (dialog.open) dialog.close(); }

  input.addEventListener('input', () => { active = 0; render(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(active - 1); }
    else if (e.key === 'Enter' && shown[active]) {
      e.preventDefault();
      const href = shown[active].href;
      close();
      location.hash = href;
    }
  });
  list.addEventListener('mousemove', e => {
    const item = e.target.closest('.cmd-item');
    if (item && +item.dataset.idx !== active) highlight(+item.dataset.idx);
  });
  list.addEventListener('click', e => { if (e.target.closest('.cmd-item')) close(); });
  dialog.addEventListener('click', e => { if (e.target === dialog) close(); });

  document.addEventListener('click', e => { if (e.target.closest('[data-cmd]')) open(); });
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dialog.open ? close() : open(); }
    else if (e.key === '/' && !dialog.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); open(); }
  });

  return { open, close };
}

export function foldText(s) { return fold(s); }

/* ---------- Hộp xác nhận gọn đẹp thay cho window.confirm() mặc định ---------- */
let cfDialog = null;
let cfResolve = null;

export function askConfirm({ title = '', message = '', confirmText = 'OK', cancelText = 'Cancel', danger = false } = {}) {
  if (typeof document === 'undefined') return Promise.resolve(true);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  if (!cfDialog) {
    cfDialog = document.createElement('dialog');
    cfDialog.className = 'cf-dialog';
    document.body.appendChild(cfDialog);
    cfDialog.addEventListener('click', e => {
      if (e.target === cfDialog) finish(false);
      else if (e.target.closest('[data-cf="cancel"]')) finish(false);
      else if (e.target.closest('[data-cf="ok"]')) finish(true);
    });
    cfDialog.addEventListener('cancel', e => {
      e.preventDefault();
      finish(false);
    });
  }
  function finish(val) {
    if (cfDialog.open) cfDialog.close();
    const fn = cfResolve;
    cfResolve = null;
    fn?.(val);
  }
  if (cfResolve) finish(false);

  const ico = danger
    ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>'
    : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';

  cfDialog.setAttribute('aria-label', title);
  cfDialog.innerHTML = `<div class="cf-card">
    <div class="cf-head">
      <span class="cf-ico${danger ? ' is-danger' : ''}" aria-hidden="true">${ico}</span>
      <div class="cf-copy">
        <h2 class="cf-title">${esc(title)}</h2>
        ${message ? `<p class="cf-desc">${esc(message)}</p>` : ''}
      </div>
    </div>
    <div class="cf-actions">
      <button type="button" class="cf-btn" data-cf="cancel">${esc(cancelText)}</button>
      <button type="button" class="cf-btn ${danger ? 'is-danger' : 'is-go'}" data-cf="ok">${esc(confirmText)}</button>
    </div>
  </div>`;

  return new Promise(resolve => {
    cfResolve = resolve;
    cfDialog.showModal();
    cfDialog.querySelector(danger ? '[data-cf="cancel"]' : '[data-cf="ok"]')?.focus();
  });
}
