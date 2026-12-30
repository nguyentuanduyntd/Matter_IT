import { SUBJECTS, TOTAL, itemsOf } from './mon/index.js';
import { mountAdminView, sanitizeAdminHtml } from './admin.js';
import { editorHtml, esc, tableHtml, wireEditor } from './code.js';
import { arenaHtml, calcHtml, challenge, demoHtml, wireArena, wireCalc, wireDemo } from './design.js';
import { drillHtml, labHtml, wireDrill, wireLab } from './lab.js';
import { LANGS, localize, parsePack } from './langs.js';
import {
  ICONS, applyTheme, bindThemeSystem, foldText, mountCommandMenu,
  syncSegs, wireFloatingHeader, wireSegs, wireSpotlight,
} from './ui.js';
import {
  SUPABASE_CALLBACK_URL, SUPABASE_PROVIDERS_DASHBOARD, SUPABASE_WS_URL,
  broadcastActivity, fetchCatalogOverrides, fetchLeaderboard, getAuthProvider, getCloudState, getRealtimeState, getUserAvatar, initCloud,
  pushCode, pushGraph, pushProfile, pushProgress, reconnectRealtime,
  sendRealtimeChat, sendRealtimePing, signIn, signInWithGoogle, signOut, signUp,
  subscribeLeaderboardChanges, subscribeRealtime, syncAll, updateAccountSettings, updateRealtimePresence,
} from './supabase.js';
import {
  mountStageCanvas, wireCountUp, wireScrollReveal, wireTilt,
} from './templates.js';
import {
  LOCALES, getLocale, searchHayExtra, setLocale, t, tGroup, tLesson, tSubject,
} from './i18n.js';

const app = document.getElementById('app');
const $ = (sel, root = app) => root.querySelector(sel);
const $$ = (sel, root = app) => [...root.querySelectorAll(sel)];

/* ---------- Lưu trên máy + đồng bộ Supabase (local-first) ---------- */
const KEY = 'quoc-lo-it';
// dirty: code và sơ đồ đã sửa mà chưa gửi lên tài khoản (khóa -> lúc sửa); owner: tài khoản đang giữ dữ liệu trên máy này
const me = { ok: {}, code: {}, graphs: {}, dirty: {}, owner: '', last: '', lang: 'py', theme: 'dark', view: 'road', locale: 'vi' };
function read(text) {
  try {
    const saved = JSON.parse(text);
    for (const k of ['ok', 'code', 'graphs']) me[k] = { ...saved?.[k] };
    // Bản cũ chưa có dirty và chưa từng gửi được phần sửa, nên coi như mọi thứ đều chưa gửi
    me.dirty = { ...(saved?.dirty ?? Object.fromEntries(Object.keys({ ...me.code, ...me.graphs }).map(k => [k, 1]))) };
    me.owner = saved?.owner || '';
    if (typeof saved?.last === 'string') me.last = saved.last;
    if (Object.hasOwn(LANGS, saved?.lang)) me.lang = saved.lang;
    if (['system', 'light', 'dark'].includes(saved?.theme)) me.theme = saved.theme;
    if (['road', 'bento'].includes(saved?.view)) me.view = saved.view;
    if (Object.hasOwn(LOCALES, saved?.locale)) me.locale = saved.locale;
  } catch { /* chưa có hoặc hỏng: coi như người mới */ }
}
try { read(localStorage.getItem(KEY)); } catch { /* trình duyệt chặn lưu */ }
setLocale(me.locale);
addEventListener('storage', e => {
  if (e.key === KEY && e.newValue) {
    read(e.newValue);
    setLocale(me.locale);
    syncChromeI18n();
    applyTheme(me.theme);
    header();
    route(true);
  }
});
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(me)); } catch { /* trình duyệt chặn lưu: vẫn học được phiên này */ }
}

/* ---------- Ngôn ngữ lập trình ---------- */
let lang = 'py', picked;
const packs = {};
async function load(l) {
  if (l === 'py' || packs[l]) return;
  const r = await fetch(`mon/ngon-ngu/${l}.txt`);
  if (!r.ok) throw Error(r.status);
  packs[l] = parsePack(await r.text());
}
const codes = s => s.lang === 'Python';
const langOf = s => (codes(s) ? LANGS[lang] : tSubject(s).langLabel);
const langRow = () => `<div class="langs"><div class="seg" role="group" aria-label="Programming language">${Object.entries(LANGS).map(([id, name]) => `<button type="button" data-lang="${id}" aria-pressed="${id === lang}">${name}</button>`).join('')}</div>
  <p class="small" aria-live="polite">${lang === 'cpp' ? t('langNoteCpp') : ''}${lang === 'py' || lang === 'js' ? '' : t('langNoteRemote', { lang: LANGS[lang] })}</p></div>`;

app.addEventListener('click', async e => {
  const anchor = e.target.closest('a[href="#/cac-mon"]');
  if (anchor && $('#cac-mon')) {
    e.preventDefault();
    $('#cac-mon').scrollIntoView({ behavior: 'smooth' });
    return;
  }
  const viewBtn = e.target.closest('[data-view]');
  if (viewBtn) {
    const next = viewBtn.dataset.view;
    if (next === me.view) return;
    me.view = next;
    save();
    pushProfile({ view_mode: next });
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === next)));
    $('ol.road')?.classList.toggle('is-bento', next === 'bento');
    syncSegs(app);
    return;
  }
  const to = e.target.closest('[data-lang]')?.dataset.lang;
  if (!to || to === lang) return;
  picked = to;
  try { await load(to); } catch { const p = $('.langs p'); if (p) p.textContent = t('langLoadErr', { lang: LANGS[to] }); return; }
  if (picked !== to) return;
  lang = me.lang = to;
  save();
  pushProfile({ preferred_lang: to });
  const y = scrollY;
  route(true);
  scrollTo(0, y);
  $(`[data-lang="${to}"]`)?.focus({ preventScroll: true });
});

/* ---------- Cấu hình khóa học/bài học trực tiếp từ Supabase (Admin overrides) ---------- */
const catalog = { courses: {}, lessons: {} };
const courseRule = s => {
  const ov = catalog.courses[s.id];
  const idx = SUBJECTS.indexOf(s);
  return {
    published: ov ? ov.published !== false : true,
    lockSeq: ov ? ov.lock_sequential !== false : true,
    lockLab: ov ? ov.lock_lab_until_theory !== false : true,
    sortOrder: ov?.sort_order ?? idx,
    title: ov?.title || '',
    description: ov?.description || '',
    needNote: ov?.need_note || '',
  };
};
const subjectInfo = s => {
  const base = tSubject(s);
  const ov = catalog.courses[s.id];
  if (!ov) return base;
  return {
    ...base,
    title: ov.title || base.title,
    text: ov.description || base.text,
    need: ov.need_note || base.need,
  };
};
const lessonInfo = (key, l) => {
  const base = tLesson(key, l);
  const ov = catalog.lessons[key];
  if (!ov) return base;
  return {
    title: ov.title || base.title,
    lead: ov.lead || base.lead,
  };
};
const visibleSubjects = () => {
  const admin = getCloudState().isAdmin;
  return [...SUBJECTS]
    .filter(s => admin || courseRule(s).published)
    .sort((a, b) => courseRule(a).sortOrder - courseRule(b).sortOrder);
};
const lessonVisible = (s, l) => {
  if (getCloudState().isAdmin) return true;
  const ov = catalog.lessons[`${s.id}/${l.id}`];
  return ov ? ov.published !== false : true;
};

/* ---------- Lộ trình, tiến độ & khóa tuần tự (Bài 1 mở → Bài 2..N khóa; Lý thuyết → Mở Bài tập/Lab) ---------- */
let PATH = [];
function rebuildPath() {
  PATH = SUBJECTS.flatMap(s => {
    const base = s.lessons.map(l => ({ s, l, key: `${s.id}/${l.id}`, href: `#/mon/${s.id}/${l.id}` }));
    const baseKeys = new Set(base.map(x => x.key));
    const custom = Object.values(catalog.lessons)
      .filter(r => r.subject_id === s.id && r.is_custom && !baseKeys.has(r.lesson_key))
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999))
      .map(r => ({
        s,
        l: {
          id: r.lesson_id,
          title: r.title,
          lead: r.lead || '',
          body: [sanitizeAdminHtml(r.body_html) || `<p>${esc(r.lead || r.title)}</p>`],
          isCustom: true,
        },
        key: r.lesson_key,
        href: `#/mon/${s.id}/${r.lesson_id}`,
      }));
    return [...base, ...custom].map((item, idx) => ({ ...item, idx }));
  });
}
rebuildPath();

const hasTheory = l => !l.design;
const itemsOfEntry = l => (l.isCustom ? ['theory'] : itemsOf(l));
const isDone = p => itemsOfEntry(p.l).every(i => me.ok[`${p.key}#${i}`]);
const doneItemsOf = p => itemsOfEntry(p.l).filter(i => me.ok[`${p.key}#${i}`]).length;
const isTheoryRead = p => !hasTheory(p.l) || !!me.ok[`${p.key}#theory`] || doneItemsOf(p) > 0;
const prevOf = p => (p.idx > 0 ? PATH.find(x => x.s === p.s && x.idx === p.idx - 1) : null);
const isUnlocked = p => !courseRule(p.s).lockSeq || !!catalog.lessons[p.key]?.free_unlock || p.idx === 0 || isDone(p) || (prevOf(p) ? isDone(prevOf(p)) : true);
const isLabUnlocked = p => isUnlocked(p) && (!courseRule(p.s).lockLab || isTheoryRead(p));
const lessonsOf = s => PATH.filter(p => p.s === s && lessonVisible(s, p.l));
const doneIn = s => lessonsOf(s).filter(isDone).length;
const unlockedIn = s => lessonsOf(s).filter(isUnlocked).length;
const theoryReadIn = s => lessonsOf(s).filter(p => hasTheory(p.l) && isUnlocked(p) && isTheoryRead(p)).length;
const theoryTotalIn = s => lessonsOf(s).filter(p => hasTheory(p.l)).length;
const firstOpenIn = s => lessonsOf(s).find(p => isUnlocked(p) && !isDone(p)) ?? lessonsOf(s)[0];
const countStats = () => ({
  lessons: PATH.filter(isDone).length,
  items: Object.entries(me.ok).filter(([k, v]) => v && !k.endsWith('#theory')).length,
});
const TOTAL_TASKS = SUBJECTS.reduce((sum, s) => sum + s.lessons.reduce((a, l) => a + (l.tasks?.length ?? 0) + (l.drills?.length ?? 0) + (l.builds?.length ?? 0) + (l.lab?.challenges?.length ?? 0), 0), 0);
const TOTAL_DESIGNS = PATH.filter(p => p.l.design).length;
const TOTAL_SD_LABS = TOTAL_DESIGNS + SUBJECTS.reduce((sum, s) => sum + s.lessons.reduce((a, l) => a + (l.builds?.length ?? 0), 0), 0);
const DB_SUBJECT = SUBJECTS.find(s => s.id === 'database');
const CACHE_DEMO = SUBJECTS.find(s => s.id === 'system-design')?.lessons.find(l => l.id === 'cache')?.demo;

function resume() {
  const active = PATH.filter(p => courseRule(p.s).published && lessonVisible(p.s, p.l));
  const from = Math.max(0, active.findIndex(p => p.key === me.last));
  return active.slice(from).find(p => isUnlocked(p) && !isDone(p)) ?? active.find(p => isUnlocked(p) && !isDone(p));
}
let currentCrumb = '';
function header(crumbText = currentCrumb) {
  currentCrumb = crumbText;
  const n = PATH.filter(isDone).length;
  const pct = TOTAL ? Math.round((n / TOTAL) * 100) : 0;
  const prog = document.querySelector('.progress');
  if (prog) {
    prog.innerHTML = `<span class="prog-bar" aria-hidden="true"><i style="width:${pct}%"></i></span><span>${n ? esc(t('progressCount', { done: n, total: TOTAL })) : esc(t('allSubjects'))}</span>`;
  }
  const crumb = document.querySelector('.crumb');
  if (crumb) crumb.textContent = crumbText;
  const lbLink = document.querySelector('.nav-pill[href="#/bang-xep-hang"]');
  if (lbLink) {
    lbLink.title = t('leaderboardTitle');
    if (location.hash === '#/bang-xep-hang') lbLink.setAttribute('aria-current', 'page');
    else lbLink.removeAttribute('aria-current');
  }
  const admLink = document.querySelector('[data-admin-nav]');
  if (admLink) {
    admLink.title = t('adminTitle');
    if (location.hash.startsWith('#/admin')) admLink.setAttribute('aria-current', 'page');
    else admLink.removeAttribute('aria-current');
  }
}
const nameOf = p => {
  const lt = lessonInfo(p.key, p.l).title;
  return p.l.design ? t('designPrefix', { title: lt }) : lt;
};
function nextLink(p) {
  const n = PATH[PATH.indexOf(p) + 1];
  if (!n) return `<a class="btn" href="#/">${esc(t('backHome'))}${ICONS.arrow}</a>`;
  return `<a class="btn" href="${n.href}">${esc(n.s === p.s ? t('nextLesson', { title: nameOf(n) }) : t('nextSubject', { title: subjectInfo(n.s).title }))}${ICONS.arrow}</a>`;
}

/* ---------- Hiển thị trạng thái WebSocket Realtime trên thanh trên & trang đầu ---------- */
const peerLabel = p => (p?.name ? p.name : `${t('wsGuest')} #${p?.guestTag || '0000'}`);
function fmtClock(ts) {
  const d = new Date(ts || Date.now());
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function wsDotClass(status) {
  return status === 'connected' ? 'is-on' : status === 'offline' ? 'is-off' : 'is-wait';
}
function syncRealtimeChrome(snap = getRealtimeState()) {
  const navPill = document.querySelector('[data-ws-nav]');
  const navCount = document.querySelector('[data-ws-nav-count]');
  if (navPill && navCount) {
    navPill.hidden = snap.status !== 'connected';
    navCount.textContent = String(snap.onlineCount);
  }
  const strip = document.querySelector('[data-ws-strip]');
  if (strip) {
    const label = snap.status === 'connected'
      ? `${t('wsConnected')} · ${t('wsOnlineShort', { n: snap.onlineCount })}${snap.rttMs != null ? ` · ${snap.rttMs} ms` : ''}`
      : snap.status === 'offline' ? t('wsOffline') : t('wsConnecting');
    strip.innerHTML = `<i class="ws-dot ${wsDotClass(snap.status)}" aria-hidden="true"></i><span>${esc(label)}</span>`;
  }
  const ide = document.querySelector('[data-ws-ide]');
  if (ide) {
    ide.classList.toggle('is-live', snap.status === 'connected');
    ide.classList.toggle('is-off', snap.status === 'offline');
    ide.textContent = snap.status === 'connected'
      ? `● WS${snap.rttMs != null ? ` ${snap.rttMs}ms` : ' LIVE'}`
      : snap.status === 'offline' ? '○ WS OFF' : '◌ WS...';
  }
  const bento = document.querySelector('[data-ws-bento]');
  if (bento) {
    bento.textContent = snap.status === 'connected'
      ? `${t('wsConnected')} · ${t('wsOnlineShort', { n: snap.onlineCount })} ●`
      : snap.status === 'offline' ? t('wsOffline') : t('wsConnecting');
  }
}

/* ---------- Trang đầu (Clean-room Pro Template Stage + Live Studio + Bento + Journey + CTA) ---------- */
const HELLO = { lead: '', body: { run: 'ten = "bạn"\nfor km in range(1, 4):\n    print("Km", km, "- chào", ten)' } };
const HERO_SQL = 'SELECT ten, loai, gia\nFROM mon\nORDER BY gia DESC;';
const MORPH_SNIPPETS = [
  ['py', 'Python', 'def hai_so(ds, dich):\n    da_gap = set()\n    for x in ds:\n        if dich - x in da_gap: return True\n        da_gap.add(x)\n    return False'],
  ['js', 'JavaScript', 'function haiSo(ds, dich) {\n    const daGap = new Set();\n    for (const x of ds) {\n        if (daGap.has(dich - x)) return true;\n        daGap.add(x);\n    }\n    return false;\n}'],
  ['cpp', 'C++', 'bool hai_so(vector<int>& ds, int dich) {\n    unordered_set<int> da_gap;\n    for (int x : ds) {\n        if (da_gap.count(dich - x)) return true;\n        da_gap.insert(x);\n    }\n    return false;\n}'],
  ['cs', 'C#', 'bool HaiSo(int[] ds, int dich) {\n    HashSet<int> daGap = [];\n    foreach (int x in ds) {\n        if (daGap.Contains(dich - x)) return true;\n        daGap.Add(x);\n    }\n    return false;\n}'],
  ['java', 'Java', 'static boolean haiSo(int[] ds, int dich) {\n    Set<Integer> daGap = new HashSet<>();\n    for (int x : ds) {\n        if (daGap.contains(dich - x)) return true;\n        daGap.add(x);\n    }\n    return false;\n}'],
];
const stone = km => `<span class="stone" aria-hidden="true"><small>Km</small>${km}</span>`;
function highlightCode(src) {
  return esc(src)
    .replace(/\b(def|return|for|in|if|function|const|let|new|bool|int|static|boolean|foreach|var|true|false|True|False)\b/g, '<span class="tok-kw">$1</span>')
    .replace(/\b(hai_so|haiSo|HaiSo|set|Set|unordered_set|HashSet|any)\b/g, '<span class="tok-fn">$1</span>');
}

function home() {
  const next = resume();
  const hello = lang === 'py' ? HELLO.body.run : localize(HELLO, packs[lang].hello, lang).body[0].run;
  const bento = me.view === 'bento';
  const ctaLabel = !next ? t('heroCtaDone') : me.last ? t('heroCtaResume', { title: nameOf(next) }) : t('heroCtaStart');
  const sumBy = ids => SUBJECTS.filter(s => ids.includes(s.id)).reduce((a, s) => a + s.lessons.length, 0);
  const c1 = sumBy(['co-so', 'ky-thuat', 'git', 'huong-doi-tuong', 'giai-thuat']);
  const c2 = sumBy(['database', 'mang', 'he-dieu-hanh']);
  const c3 = sumBy(['design-patterns', 'system-design']) - TOTAL_DESIGNS;

  app.innerHTML = `
    <section class="hero-stage">
      <canvas class="stage-canvas" data-stage="hero" aria-hidden="true"></canvas>
      <div class="wrap">
        <div class="sys-strip">
          <span><i class="sys-led" aria-hidden="true"></i>${esc(t('sysStrip1'))}</span>
          <span class="sys-sep">|</span>
          <span>${esc(t('sysStrip2', { subjects: SUBJECTS.length, total: TOTAL }))}</span>
          <span class="sys-sep">|</span>
          <a class="sys-ws" href="#/bang-xep-hang" data-ws-strip><i class="ws-dot is-wait" aria-hidden="true"></i><span>${esc(t('wsConnecting'))}</span></a>
        </div>

        <div class="hero-center">
          <a class="cmd-eyebrow" href="#/bang-xep-hang">
            <span class="cmd-prompt">&gt;_</span>
            <span>quoc-lo-it <span class="cmd-flag">--track=fullstack-systems</span> <span class="cmd-flag">--mode=interactive</span></span>
            <span class="cmd-cursor" aria-hidden="true"></span>
          </a>
          <h1 class="hero-title" tabindex="-1">${esc(t('heroTitlePre'))}<span class="hero-accent">${esc(t('heroTitleAccent'))}</span></h1>
          <p class="hero-sub">${esc(t('heroSub'))}</p>
          <div class="hero-ctas">
            <a class="btn" href="${next?.href ?? '#/'}">${esc(ctaLabel)}${ICONS.arrow}</a>
            <a class="btn ghost" href="#/cac-mon">${esc(t('heroCtaList'))}</a>
          </div>
        </div>

        <div class="studio-outer" data-spot>
          <div class="studio-shell">
            <div class="ide-bar">
              <div class="ide-left">
                <span class="ide-dots" aria-hidden="true"><i></i><i></i><i></i></span>
                <span class="ide-path">quoc-lo-it / workspace / <b>live-studio</b></span>
              </div>
              <div class="ide-right">
                <span class="ide-badge is-ws" data-ws-ide>◌ WS...</span>
                <span class="ide-badge is-live">● WASM READY</span>
                <span class="ide-badge">ZERO-BUILD</span>
                <span class="ide-badge">Ctrl+K</span>
              </div>
            </div>
            <div class="studio-win">
              <div class="studio-rail" role="tablist">
                <div class="studio-rail-title">MODULES // LIVE</div>
                <button type="button" class="studio-tab" role="tab" data-studio-tab="code" aria-selected="true">
                  <span class="studio-tab-num">01</span>
                  <span class="studio-tab-meta"><span>${esc(t('studioTab1'))}</span><small>${esc(t('studioTab1Sub'))}</small></span>
                </button>
                <button type="button" class="studio-tab" role="tab" data-studio-tab="sql" aria-selected="false">
                  <span class="studio-tab-num">02</span>
                  <span class="studio-tab-meta"><span>${esc(t('studioTab2'))}</span><small>${esc(t('studioTab2Sub'))}</small></span>
                </button>
                <button type="button" class="studio-tab" role="tab" data-studio-tab="design" aria-selected="false">
                  <span class="studio-tab-num">03</span>
                  <span class="studio-tab-meta"><span>${esc(t('studioTab3'))}</span><small>${esc(t('studioTab3Sub'))}</small></span>
                </button>
                <button type="button" class="studio-tab" role="tab" data-studio-tab="rank" aria-selected="false">
                  <span class="studio-tab-num">04</span>
                  <span class="studio-tab-meta"><span>${esc(t('studioTab4'))}</span><small>${esc(t('studioTab4SubWs'))}</small></span>
                </button>
                <div class="studio-rail-foot"><span>Km 0 → Km ${TOTAL}</span><span>60FPS</span></div>
              </div>

              <div class="studio-pane" data-studio-pane="code" role="tabpanel">
                <div class="studio-pane-head">
                  <div><h2>${esc(t('studioCodeH2'))}</h2><p>${esc(t('studioCodeP'))}</p></div>
                </div>
                ${langRow()}
                <div data-hero-code>${editorHtml({ code: hello, lang: LANGS[lang] })}</div>
              </div>

              <div class="studio-pane" data-studio-pane="sql" role="tabpanel" hidden>
                <div class="studio-pane-head">
                  <div><h2>${esc(t('studioSqlH2'))}</h2><p>${t('studioSqlP')}</p></div>
                  <a class="back" href="#/mon/database" style="margin:0">${esc(t('studioSqlBack'))}</a>
                </div>
                <div data-hero-sql>${editorHtml({ code: HERO_SQL, lang: 'SQL' })}</div>
              </div>

              <div class="studio-pane" data-studio-pane="design" role="tabpanel" hidden>
                <div class="studio-pane-head">
                  <div><h2>${esc(t('studioDesignH2'))}</h2><p>${esc(t('studioDesignP'))}</p></div>
                  <a class="back" href="#/mon/system-design" style="margin:0">${esc(t('studioDesignBack'))}</a>
                </div>
                <div data-hero-demo>${CACHE_DEMO ? demoHtml(CACHE_DEMO) : ''}</div>
              </div>

              <div class="studio-pane" data-studio-pane="rank" role="tabpanel" hidden>
                <div class="studio-pane-head">
                  <div><h2>${esc(t('studioRankH2'))}</h2><p>${esc(t('studioRankP'))}</p></div>
                  <a class="back" href="#/bang-xep-hang" style="margin:0">${esc(t('studioRankBack'))}</a>
                </div>
                <div class="lb-card" style="margin-top:0" data-hero-lb><div class="lb-empty"><p>${esc(t('studioRankTap'))}</p></div></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="metrics-band wrap" data-reveal>
      <div class="metrics-grid">
        <span class="crosshair tl" aria-hidden="true">+</span><span class="crosshair tr" aria-hidden="true">+</span>
        <span class="crosshair bl" aria-hidden="true">+</span><span class="crosshair br" aria-hidden="true">+</span>
        <div class="metric-cell"><span class="metric-code">SYS.01</span><b data-count="${SUBJECTS.length}">${SUBJECTS.length}</b><span class="metric-name">${esc(t('m1Name'))}</span><small>${esc(t('m1Sub'))}</small></div>
        <div class="metric-cell"><span class="metric-code">SYS.02</span><b data-count="${TOTAL}">${TOTAL}</b><span class="metric-name">${esc(t('m2Name'))}</span><small>${esc(t('m2Sub', { n: TOTAL_TASKS }))}</small></div>
        <div class="metric-cell"><span class="metric-code">SYS.03</span><b data-count="${TOTAL_SD_LABS}">${TOTAL_SD_LABS}</b><span class="metric-name">${esc(t('m3Name'))}</span><small>${esc(t('m3Sub'))}</small></div>
        <div class="metric-cell"><span class="metric-code">SYS.04</span><b data-count="5" data-suffix="+1">5+1</b><span class="metric-name">${esc(t('m4Name'))}</span><small>${esc(t('m4Sub'))}</small></div>
      </div>
    </section>

    <section class="bento-band wrap" data-reveal>
      <span class="band-eyebrow">${esc(t('bentoEyebrow'))}</span>
      <h2>${esc(t('bentoTitle'))}</h2>
      <div class="bento-grid">
        <article class="bento-tile is-wide" data-spot data-tilt>
          <div class="micro-stage">
            <div class="micro-chips" data-morph-chips>${MORPH_SNIPPETS.map(([id, name], idx) => `<button type="button" class="micro-chip${idx === 0 ? ' on' : ''}" data-morph="${idx}">${name}</button>`).join('')}</div>
            <pre class="micro-code" data-morph-code>${highlightCode(MORPH_SNIPPETS[0][2])}</pre>
          </div>
          <div>
            <h3>${esc(t('b1Title'))}</h3>
            <p>${esc(t('b1Desc'))}</p>
          </div>
        </article>

        <article class="bento-tile" data-spot data-tilt>
          <div class="micro-stage">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.65rem"><span class="term-pill ok">PASS 5/5 · 14 ms</span><span style="color:#8292a8;font-size:.7rem">WASM WORKER</span></div>
            <div class="micro-pills"><span class="micro-pill">#1 ✓</span><span class="micro-pill">#2 ✓</span><span class="micro-pill">#3 ✓</span><span class="micro-pill">#4 ✓</span><span class="micro-pill">#5 ✓</span></div>
            <div style="color:#94a3b8;font-size:.74rem;margin-top:.65rem">$ grader --verify --lang=auto</div>
          </div>
          <div>
            <h3>${esc(t('b2Title'))}</h3>
            <p>${esc(t('b2Desc'))}</p>
          </div>
        </article>

        <article class="bento-tile" data-spot data-tilt>
          <div class="micro-stage">
            <svg class="micro-svg" viewBox="0 0 320 84" aria-hidden="true">
              <path d="M56 42 C 95 42, 105 24, 148 24" fill="none" stroke="#0ea5e9" stroke-width="3.5" stroke-opacity=".55" stroke-linecap="round"/>
              <path d="M56 42 C 95 42, 105 60, 148 60" fill="none" stroke="#64748b" stroke-width="3.5" stroke-opacity=".45" stroke-linecap="round"/>
              <path d="M212 24 C 242 24, 245 42, 264 42" fill="none" stroke="#10b981" stroke-width="3.5" stroke-opacity=".65" stroke-linecap="round"/>
              <path d="M212 60 C 242 60, 245 42, 264 42" fill="none" stroke="#64748b" stroke-width="3.5" stroke-opacity=".45" stroke-linecap="round"/>
              <circle r="3.2" fill="#38bdf8"><animateMotion dur="1.5s" repeatCount="indefinite" path="M56 42 C 95 42, 105 24, 148 24"/></circle>
              <circle r="3.2" fill="#34d399"><animateMotion dur="1.8s" repeatCount="indefinite" path="M212 24 C 242 24, 245 42, 264 42"/></circle>
              <circle r="2.8" fill="#ff6b35"><animateMotion dur="2.2s" repeatCount="indefinite" path="M56 42 C 95 42, 105 60, 148 60"/></circle>
              <rect x="6" y="26" width="52" height="32" rx="6" fill="#0f172a" stroke="#38bdf8"/><text x="32" y="46" text-anchor="middle" fill="#e2e8f0" font-size="10" font-family="JetBrains Mono,monospace">Client</text>
              <rect x="148" y="8" width="64" height="30" rx="6" fill="#0f172a" stroke="#10b981"/><text x="180" y="27" text-anchor="middle" fill="#6ee7b7" font-size="10" font-family="JetBrains Mono,monospace">Cache</text>
              <rect x="148" y="46" width="64" height="30" rx="6" fill="#0f172a" stroke="#ff6b35"/><text x="180" y="65" text-anchor="middle" fill="#fdba74" font-size="10" font-family="JetBrains Mono,monospace">Queue</text>
              <rect x="264" y="26" width="50" height="32" rx="6" fill="#0f172a" stroke="#f43f5e"/><text x="289" y="46" text-anchor="middle" fill="#fda4af" font-size="10" font-family="JetBrains Mono,monospace">DB ×2</text>
            </svg>
          </div>
          <div>
            <h3>${esc(t('b3Title'))}</h3>
            <p>${esc(t('b3Desc'))}</p>
          </div>
        </article>

        <article class="bento-tile" data-spot data-tilt>
          <div class="micro-stage">
            <div style="color:#38bdf8;margin-bottom:.32rem">CIDR 192.168.1.130/26 · BFS · DFS</div>
            <div style="color:#f1f5f9">NET 192.168.1.128 · 62 hosts</div>
            <div style="color:#6ee7b7;margin-top:.32rem">SQLite EXPLAIN: SEARCH USING INDEX</div>
          </div>
          <div>
            <h3>${esc(t('b4Title'))}</h3>
            <p>${esc(t('b4Desc'))}</p>
          </div>
        </article>

        <article class="bento-tile is-wide" data-spot data-tilt>
          <div class="micro-stage">
            <div class="micro-sync"><b>PostgreSQL 17 · profiles · user_progress · user_graphs</b><span>RLS ACTIVE ●</span></div>
            <div class="micro-sync"><b>${esc(t('wsBentoSub'))}</b><span data-ws-bento>${esc(t('wsConnecting'))}</span></div>
          </div>
          <div>
            <h3>${esc(t('b5Title'))}</h3>
            <p>${esc(t('b5Desc'))}</p>
          </div>
        </article>
      </div>
    </section>

    <section class="journey-band wrap" data-reveal>
      <span class="band-eyebrow">${esc(t('journeyEyebrow'))}</span>
      <h2>${esc(t('journeyTitle'))}</h2>
      <div class="journey-grid">
        <div class="journey-step" data-spot>
          <span class="step-badge">01</span>
          <h3>${esc(t('j1Title'))}</h3>
          <p>${esc(t('j1Desc'))}</p>
          <div class="journey-km">${esc(t('j1Meta', { n: c1, c1 }))}</div>
        </div>
        <div class="journey-step" data-spot>
          <span class="step-badge">02</span>
          <h3>${esc(t('j2Title'))}</h3>
          <p>${esc(t('j2Desc'))}</p>
          <div class="journey-km">${esc(t('j2Meta', { n: c2, c1, c12: c1 + c2 }))}</div>
        </div>
        <div class="journey-step" data-spot>
          <span class="step-badge">03</span>
          <h3>${esc(t('j3Title'))}</h3>
          <p>${esc(t('j3Desc'))}</p>
          <div class="journey-km">${esc(t('j3Meta', { n: c3, d: TOTAL_DESIGNS, c12: c1 + c2, total: TOTAL }))}</div>
        </div>
      </div>
    </section>

    <section class="road-section wrap" id="cac-mon">
      <div class="section-bar" data-reveal>
        <div>
          <span class="band-eyebrow">${esc(t('subjectsEyebrow'))}</span>
          <h2>${esc(t('subjectsTitle'))}</h2>
          <p>${esc(t('subjectsSub'))}</p>
        </div>
        <div class="seg seg-sm seg-neutral" role="group">
          <button type="button" data-view="road" aria-pressed="${!bento}">${ICONS.road}${esc(t('viewRoad'))}</button>
          <button type="button" data-view="bento" aria-pressed="${bento}">${ICONS.grid}${esc(t('viewBento'))}</button>
        </div>
      </div>
      <ol class="road${bento ? ' is-bento' : ''}">${visibleSubjects().map((s, idx) => {
        const ts = subjectInfo(s);
        const list = lessonsOf(s);
        const n = doneIn(s), total = list.length || s.lessons.length, pct = total ? Math.round((n / total) * 100) : 0;
        const hiddenTag = !courseRule(s).published ? ` · ${t('adminHidden')}` : '';
        return `<li><a class="road-card${n === total ? ' is-done' : ''}" data-spot href="#/mon/${s.id}">
          ${stone(s.km)}
          <div class="bento-top"><span class="stone-chip">Km ${s.km}</span><span class="lang-chip">${esc(langOf(s))}${esc(hiddenTag)}</span></div>
          <span class="what"><span class="mod-code">MOD-${String(idx + 1).padStart(2, '0')}</span><b>${esc(ts.title)}</b><span>${esc(ts.text)}</span></span>
          <span class="meta">
            <span class="meta-row"><span>${esc(n ? t('doneOf', { done: n, total }) : t('countLessons', { n: total }))}</span><span class="lang-chip">${esc(langOf(s))}</span></span>
            <span class="mini-meter" aria-hidden="true"><i style="width:${pct}%"></i></span>
          </span>
        </a></li>`;
      }).join('')}</ol>
    </section>

    <section class="cta-band wrap" data-reveal>
      <div class="cta-banner">
        <canvas class="stage-canvas" data-stage="cta" aria-hidden="true"></canvas>
        <div class="cta-banner-inner">
          <span class="band-eyebrow" style="margin:0">${esc(t('ctaEyebrow'))}</span>
          <h2>${esc(t('ctaTitle'))}</h2>
          <p>${esc(t('ctaDesc'))}</p>
          <div class="hero-ctas" style="margin-top:.5rem">
            <a class="btn" href="${next?.href ?? '#/'}">${esc(ctaLabel)}${ICONS.arrow}</a>
            <a class="btn ghost" href="#/bang-xep-hang">${ICONS.trophy}${esc(t('ctaSecondary'))}</a>
          </div>
        </div>
      </div>
    </section>`;

  // Wire các thành phần tương tác trong Hero Studio
  wireEditor($('[data-hero-code] .code'), { start: hello, lang });
  let sqlWired = false, demoWired = false, rankLoaded = false;

  async function loadMiniRank() {
    const box = $('[data-hero-lb]');
    if (!box) return;
    box.innerHTML = `<div class="lb-empty"><p>${esc(t('studioRankLoading'))}</p></div>`;
    const res = await fetchLeaderboard(5);
    if (!box.isConnected) return;
    if (!res.ok) { box.innerHTML = `<div class="lb-empty"><p>${esc(res.error)}</p></div>`; return; }
    if (!res.rows.length) {
      box.innerHTML = `<div class="lb-empty"><p>${esc(t('studioRankEmpty'))}</p><button type="button" class="btn" data-auth>${esc(t('lbSignInCta'))}</button></div>`;
      return;
    }
    box.innerHTML = `<ol class="lb-list">${res.rows.map((row, idx) => `<li class="lb-row${res.currentUserId && row.user_id === res.currentUserId ? ' is-me' : ''}">
      <span class="lb-rank${idx < 3 ? ` r${idx + 1}` : ''}">${idx + 1}</span>
      <span class="lb-who"><b>${esc(row.display_name)}</b></span>
      <span class="lang-chip">${esc(LANGS[row.preferred_lang] ?? 'Python')}</span>
      <span class="lb-score"><b>${esc(t('progressCount', { done: row.completed_lessons, total: TOTAL }))}</b><small>${esc(t('lbItems', { n: row.completed_items }))}</small></span>
    </li>`).join('')}</ol>`;
  }

  $$('[data-studio-tab]').forEach(tab => {
    tab.onclick = () => {
      const target = tab.dataset.studioTab;
      $$('[data-studio-tab]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      $$('[data-studio-pane]').forEach(p => { p.hidden = p.dataset.studioPane !== target; });
      if (target === 'sql' && !sqlWired && DB_SUBJECT) {
        sqlWired = true;
        wireEditor($('[data-hero-sql] .code'), { start: HERO_SQL, schema: DB_SUBJECT.schema, lang: 'py' });
      }
      if (target === 'design' && !demoWired && CACHE_DEMO) {
        demoWired = true;
        wireDemo($('[data-hero-demo] .demo'), CACHE_DEMO);
      }
      if (target === 'rank' && !rankLoaded) {
        rankLoaded = true;
        loadMiniRank();
      }
      syncSegs(app);
    };
  });

  // Wire Bento 5-language morph preview
  let morphIdx = 0;
  const setMorph = idx => {
    morphIdx = idx % MORPH_SNIPPETS.length;
    const codeEl = $('[data-morph-code]');
    if (!codeEl) return;
    codeEl.innerHTML = highlightCode(MORPH_SNIPPETS[morphIdx][2]);
    $$('[data-morph]').forEach(b => b.classList.toggle('on', +b.dataset.morph === morphIdx));
  };
  $('[data-morph-chips]')?.addEventListener('click', e => {
    const b = e.target.closest('[data-morph]');
    if (b) setMorph(+b.dataset.morph);
  });
  const morphTimer = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : setInterval(() => setMorph(morphIdx + 1), 3000);

  // Wire 2 Canvas nền ánh sáng + count-up + scroll-reveal + 3D tilt + WebSocket telemetry
  syncRealtimeChrome();
  const offMiniLb = subscribeLeaderboardChanges(() => { if (rankLoaded) loadMiniRank(); });
  const stopHero = mountStageCanvas($('[data-stage="hero"]'), 'hero');
  const stopCta = mountStageCanvas($('[data-stage="cta"]'), 'cta');
  wireCountUp(app);
  const stopReveal = wireScrollReveal(app);
  wireTilt(app);

  return () => {
    offMiniLb();
    stopHero();
    stopCta();
    stopReveal();
    clearInterval(morphTimer);
  };
}

/* ---------- Trang môn học (2 hướng riêng: Lý thuyết · Bài tập & Lab + khóa từ Bài 2) ---------- */
function practiceSummary(l) {
  if (l.design) return t('trackCapstoneTag');
  const parts = [];
  if (l.lab?.challenges?.length) parts.push(t(l.lab.kind === 'git' ? 'trackGitLabs' : 'trackSqlLabs', { n: l.lab.challenges.length }));
  else if (l.lab) parts.push(t('trackOneLab'));
  if (l.builds?.length) parts.push(t('trackSdBuilds', { n: l.builds.length }));
  if (l.tasks?.length) parts.push(t('trackTasks', { n: l.tasks.length }));
  if (l.drills?.length) parts.push(t('trackDrills', { n: l.drills.length }));
  return parts.join(' · ');
}

function subject(s, track = 'ly-thuyet') {
  const ts = subjectInfo(s);
  const allEntries = lessonsOf(s);
  const n = doneIn(s), total = allEntries.length || s.lessons.length, pct = total ? Math.round((n / total) * 100) : 0;
  const unlocked = unlockedIn(s), tRead = theoryReadIn(s), tTotal = theoryTotalIn(s);
  const isLabTrack = track === 'bai-tap';

  const row = l => {
    const p = PATH.find(x => x.s === s && x.l.id === l.id);
    if (!p || !lessonVisible(s, p.l)) return '';
    const ok = isDone(p), open = isUnlocked(p), read = isTheoryRead(p), labOpen = isLabUnlocked(p);
    const num = String(p.idx + 1).padStart(2, '0');
    const itemsTotal = itemsOfEntry(p.l).length, itemsDone = doneItemsOf(p);

    if (!isLabTrack) {
      const targetHref = p.href;
      const badge = !open
        ? `<span class="lock-pill">${ICONS.lock}<span>${esc(t('lockedNeedPrev', { n: p.idx }))}</span></span>`
        : ok
          ? `<span class="tick">${esc(t('doneBadge'))}</span>`
          : p.l.design
            ? `<span class="open-pill">${esc(t('trackCapstoneTag'))}</span>`
            : read
              ? `<span class="read-pill">${esc(t('theoryDoneShort'))}</span>`
              : `<span class="open-pill">${esc(t('theoryOpenShort'))}</span>`;
      return `<li class="${ok ? 'done' : ''} ${!open ? 'is-locked' : ''} ${p.l.design ? 'practice' : ''}">
        <a href="${targetHref}" ${!open ? 'aria-disabled="true"' : ''}>
          <span class="row-main"><span class="row-idx">${open ? num : ICONS.lock}</span><span class="row-title">${esc(nameOf(p))}</span></span>
          ${badge}
        </a>
      </li>`;
    }

    const targetHref = p.l.design || p.l.isCustom ? p.href : `${p.href}/bai-tap`;
    const sub = p.l.isCustom ? t('adminCustomTag') : practiceSummary(p.l);
    const badge = !open
      ? `<span class="lock-pill">${ICONS.lock}<span>${esc(t('lockedNeedPrev', { n: p.idx }))}</span></span>`
      : !labOpen
        ? `<span class="lock-pill is-theory">${ICONS.lock}<span>${esc(t('lockedNeedTheory'))}</span></span>`
        : ok
          ? `<span class="tick">${esc(t('doneBadge'))}</span>`
          : `<span class="open-pill">${esc(t('labProgressShort', { done: itemsDone, total: itemsTotal }))}</span>`;
    return `<li class="${ok ? 'done' : ''} ${!labOpen ? 'is-locked' : ''} ${open && !labOpen ? 'is-need-theory' : ''} ${p.l.design ? 'practice' : ''}">
      <a href="${targetHref}" ${!labOpen ? 'aria-disabled="true"' : ''}>
        <span class="row-main">
          <span class="row-idx">${labOpen ? num : ICONS.lock}</span>
          <span class="row-stack">
            <span class="row-title">${esc(nameOf(p))}</span>
            ${sub ? `<small class="row-sub">${esc(sub)}</small>` : ''}
          </span>
        </span>
        ${badge}
      </a>
    </li>`;
  };

  const baseGroups = s.groups
    ? s.groups.map((g, idx) => ({ ...tGroup(s.id, idx, g), lessons: g.lessons }))
    : [{ title: t('stageDefaultTitle'), text: t('stageDefaultText', { total, lang: langOf(s) }), lessons: s.lessons }];
  const customEntries = allEntries.filter(p => p.l.isCustom).map(p => p.l);
  const groups = customEntries.length
    ? [...baseGroups, { title: t('adminCustomGroupTitle'), text: t('adminCustomGroupText'), lessons: customEntries }]
    : baseGroups;

  const nextLocked = allEntries.find(p => !isUnlocked(p));
  const lockMsg = nextLocked
    ? t('lockStripProgress', { open: unlocked, total, prev: nextLocked.idx, next: nextLocked.idx + 1 })
    : t('lockStripAllOpen', { total });

  app.innerHTML = `<section class="subject wrap">
    <a class="back" href="#/">${esc(t('allSubjects'))}</a>
    <div class="subject-card" data-spot>
      <div class="subject-head">${stone(s.km)}<div>
        <span class="mod-code">MODULE // ${s.id.toUpperCase()} · ${esc(langOf(s).toUpperCase())}</span>
        <h1 tabindex="-1">${esc(ts.title)}</h1>
        <p class="lead">${esc(ts.text)}</p>
        <div class="subject-meta">
          <span class="need-pill">${esc(ts.need)}</span>
          <span class="subject-prog"><span class="mini-meter" style="width:88px" aria-hidden="true"><i style="width:${pct}%"></i></span>${esc(t('progressCount', { done: n, total }))}</span>
        </div>
        ${codes(s) ? langRow() : ''}
      </div></div>
    </div>

    <div class="track-grid" role="tablist" aria-label="${esc(t('trackSwitchAria'))}">
      <a class="track-card${!isLabTrack ? ' is-active' : ''}" role="tab" aria-selected="${!isLabTrack}" href="#/mon/${s.id}/ly-thuyet">
        <div class="track-top">
          <span class="track-ico">${ICONS.book}</span>
          <span class="track-kicker">${esc(t('trackStep1'))}</span>
          <span class="track-stat">${esc(t('trackTheoryStat', { done: tRead, total: tTotal }))}</span>
        </div>
        <h2>${esc(t('trackTheoryTitle'))}</h2>
        <p>${esc(t('trackTheoryDesc'))}</p>
      </a>
      <a class="track-card${isLabTrack ? ' is-active' : ''}" role="tab" aria-selected="${isLabTrack}" href="#/mon/${s.id}/bai-tap">
        <div class="track-top">
          <span class="track-ico">${ICONS.code}</span>
          <span class="track-kicker">${esc(t('trackStep2'))}</span>
          <span class="track-stat">${esc(t('trackLabStat', { done: n, total }))}</span>
        </div>
        <h2>${esc(t('trackLabTitle'))}</h2>
        <p>${esc(t('trackLabDesc'))}</p>
      </a>
    </div>

    <div class="lock-strip${!nextLocked ? ' is-clear' : ''}">
      ${nextLocked ? ICONS.lock : ICONS.unlock}
      <span>${esc(lockMsg)}</span>
    </div>

    ${groups.map(g => `<div class="stage"><div class="stage-head"><h2>${esc(g.title)}</h2><p>${esc(g.text)}</p></div><ul>${g.lessons.map(row).join('')}</ul></div>`).join('')}
  </section>`;
}

/* ---------- Cổng chặn khi truy cập bài đang khóa ---------- */
function lockedLesson(p) {
  const ts = tSubject(p.s), tl = tLesson(p.key, p.l);
  const openTarget = firstOpenIn(p.s);
  const prev = prevOf(p);
  app.innerHTML = `<section class="lesson wrap">
    <a class="back" href="#/mon/${p.s.id}">${esc(ts.title)}</a>
    <div class="lock-gate">
      <div class="lock-gate-ico" aria-hidden="true">${ICONS.lock}</div>
      <span class="mod-code">LOCKED // ${esc(t('lessonNumLabel', { n: p.idx + 1, total: p.s.lessons.length }))}</span>
      <h1 tabindex="-1">${esc(tl.title)}</h1>
      <p class="lead">${esc(t('lockedPageDesc', { n: p.idx + 1, prev: prev ? nameOf(prev) : '' }))}</p>
      <div class="lock-gate-actions">
        ${openTarget ? `<a class="btn" href="${openTarget.href}">${esc(t('lockedGoCurrent', { n: openTarget.idx + 1, title: nameOf(openTarget) }))}${ICONS.arrow}</a>` : ''}
        <a class="btn ghost" href="#/mon/${p.s.id}">${esc(t('backToSubject', { title: ts.title }))}</a>
      </div>
    </div>
  </section>`;
}

/* ---------- Bài học (tách riêng 2 tab: 1. Lý thuyết · 2. Bài tập & Lab) ---------- */
function lesson(p, mode = 'ly-thuyet') {
  const { s, key } = p, sql = s.lang === 'SQL', own = codes(s) && lang !== 'py' && !p.l.isCustom;
  const l = own ? localize(p.l, packs[lang][key], lang) : p.l, blocks = [l.body].flat();
  const ts = subjectInfo(s), tl = lessonInfo(key, l);
  const slot = i => `${key}#t${i}${own ? `@${lang}` : ''}`;
  const ok = i => me.ok[`${key}#${i}`];
  const sample = tTask => (tTask.tests?.[0]?.call
    ? `<ul class="samples">${tTask.tests.filter(x => !x.do && x.call?.length < 90).slice(0, 2).map(x => `<li><code>${esc(x.call)}</code> ${esc(t('sampleCall'))} <code>${esc(x.want)}</code></li>`).join('')}</ul>`
    : tTask.tests?.[0]?.in ? `<p class="samples">${esc(t('sampleIn'))} <code>${esc(tTask.tests[0].in).replace(/\n/g, '</code> <code>')}</code> ${esc(t('sampleOut'))} <code>${esc(tTask.tests[0].out).replace(/\n/g, '</code> <code>')}</code></p>` : '');
  const sDone = doneIn(s), sTotal = lessonsOf(s).length || s.lessons.length;
  const note = t('i18nLessonNote');
  const isLabView = mode === 'bai-tap' && !l.isCustom;
  const theoryDone = isTheoryRead(p);
  const labLocked = !isLabUnlocked(p);
  const itemsTotal = itemsOfEntry(l).length;
  const itemsDone = doneItemsOf(p);

  const renderBesideList = () => lessonsOf(s).map(x => {
    const done = isDone(x), open = isUnlocked(x);
    const cur = x === p;
    const href = isLabView && !x.l.design && !x.l.isCustom && isLabUnlocked(x) ? `${x.href}/bai-tap` : x.href;
    return `<li class="${done ? 'done' : ''} ${!open ? 'is-locked' : ''}">
      <a href="${href}" ${cur ? 'aria-current="page"' : ''} ${!open ? 'aria-disabled="true"' : ''}>
        <span class="beside-lbl">${!open ? `${ICONS.lock} ` : ''}${esc(nameOf(x))}</span>
      </a>
    </li>`;
  }).join('');

  const modeBar = l.isCustom ? '' : `<nav class="lesson-tabs" aria-label="${esc(t('trackSwitchAria'))}">
    <a class="lesson-tab${!isLabView ? ' is-on' : ''}${theoryDone ? ' is-pass' : ''}" href="${p.href}" ${!isLabView ? 'aria-current="page"' : ''}>
      ${ICONS.book}
      <span>${esc(t('lessonTabTheory'))}</span>
      ${theoryDone ? `<span class="tab-state is-ok">${ICONS.check}</span>` : ''}
    </a>
    <a class="lesson-tab${isLabView ? ' is-on' : ''}${labLocked ? ' is-locked' : ''}${isDone(p) ? ' is-pass' : ''}" href="${p.href}/bai-tap" ${isLabView ? 'aria-current="page"' : ''}>
      ${labLocked ? ICONS.lock : ICONS.code}
      <span>${esc(t('lessonTabLab'))}</span>
      <span class="tab-state${isDone(p) ? ' is-ok' : ''}" data-tab-lab-count>${labLocked ? esc(t('lockedShort')) : `${itemsDone}/${itemsTotal}`}</span>
    </a>
  </nav>`;

  const theoryMain = `
    ${l.demo ? demoHtml(l.demo) : ''}${l.calc ? calcHtml() : ''}
    ${s.tables ? `<details class="tables" open><summary>${esc(t('sqlTablesSummary'))}</summary><div>${s.tables.map(tb => `<figure><figcaption>${tb.name}</figcaption>${tableHtml(tb)}</figure>`).join('')}</div></details>` : ''}
    <div class="columns"><div class="prose">
      ${blocks.map((b, i) => (typeof b === 'string' ? b : `<div data-run="${i}">${editorHtml({ code: b.run, stdin: b.in, lang: langOf(s) })}</div>`)).join('')}
      <section class="theory-gate${theoryDone ? ' is-done' : ''}" data-theory-gate>
        <div class="theory-gate-copy">
          <span class="mod-code">${theoryDone ? 'UNLOCKED // LAB READY' : 'STEP 1 → STEP 2'}</span>
          <h2>${esc(theoryDone ? t('theoryGateDoneTitle') : t('theoryGateTitle'))}</h2>
          <p>${esc(theoryDone ? t('theoryGateDoneDesc', { done: itemsDone, total: itemsTotal }) : t('theoryGateDesc', { summary: practiceSummary(l) }))}</p>
        </div>
        <div class="theory-gate-act">
          ${l.isCustom
            ? (theoryDone
              ? nextLink(p)
              : `<button type="button" class="btn" data-unlock-lab>${ICONS.check}<span>${esc(t('adminCustomDoneBtn'))}</span>${ICONS.arrow}</button>`)
            : theoryDone
              ? `<a class="btn" href="${p.href}/bai-tap">${esc(t('theoryGoLabBtn'))}${ICONS.arrow}</a>`
              : `<button type="button" class="btn" data-unlock-lab>${ICONS.unlock}<span>${esc(t('theoryUnlockBtn'))}</span>${ICONS.arrow}</button>`}
        </div>
      </section>
    </div>
    <nav class="beside" aria-label="${esc(ts.title)}">
      <div class="beside-head">
        <div class="beside-top"><b>${esc(ts.title)}</b><span data-beside-count>${esc(t('progressCount', { done: sDone, total: sTotal }))}</span></div>
        <span class="mini-meter" style="max-width:none" aria-hidden="true"><i data-beside-bar style="width:${Math.round((sDone / sTotal) * 100)}%"></i></span>
      </div>
      <ol data-beside-list>${renderBesideList()}</ol>
    </nav></div>`;

  const labLockedMain = `
    <div class="columns"><div class="prose">
      <div class="lock-gate is-inline">
        <div class="lock-gate-ico" aria-hidden="true">${ICONS.lock}</div>
        <span class="mod-code">LOCKED // PRACTICE &amp; LAB</span>
        <h2>${esc(t('labLockedTitle'))}</h2>
        <p>${esc(t('labLockedDesc'))}</p>
        <div class="lock-gate-actions">
          <a class="btn" href="${p.href}">${ICONS.book}<span>${esc(t('labLockedGoTheory'))}</span>${ICONS.arrow}</a>
        </div>
      </div>
    </div>
    <nav class="beside" aria-label="${esc(ts.title)}">
      <div class="beside-head">
        <div class="beside-top"><b>${esc(ts.title)}</b><span data-beside-count>${esc(t('progressCount', { done: sDone, total: sTotal }))}</span></div>
        <span class="mini-meter" style="max-width:none" aria-hidden="true"><i data-beside-bar style="width:${Math.round((sDone / sTotal) * 100)}%"></i></span>
      </div>
      <ol data-beside-list>${renderBesideList()}</ol>
    </nav></div>`;

  const exItems = [
    ...(l.tasks ?? []).map((tk, i) => ({ kind: 'task', idx: i, itemKey: `t${i}`, label: t('taskLabel', { n: i + 1 }), data: tk })),
    ...(l.drills ?? []).map((d, i) => ({ kind: 'drill', idx: i, itemKey: `d${i}`, label: t('drillLabel', { n: i + 1 }), data: d })),
  ];
  const exUnlocked = stepIdx => {
    if (stepIdx <= 0) return true;
    if (ok(exItems[stepIdx].itemKey)) return true;
    for (let j = 0; j < stepIdx; j++) if (!ok(exItems[j].itemKey)) return false;
    return true;
  };
  let activeEx = exItems.findIndex(x => !ok(x.itemKey));
  if (activeEx < 0) activeEx = 0;
  const exDoneCount = () => exItems.filter(x => ok(x.itemKey)).length;
  const exDeckTitle = l.tasks?.length ? t('secTasks') : t('secDrills');
  const renderExSteps = (justUnlocked = -1) => exItems.map((item, idx) => {
    const done = !!ok(item.itemKey);
    const unlocked = exUnlocked(idx);
    const active = idx === activeEx;
    const prevLbl = idx > 0 ? exItems[idx - 1].label : '';
    const numStr = String(idx + 1).padStart(2, '0');
    const cls = [
      'ex-step',
      active ? 'is-active' : '',
      done ? 'is-done' : '',
      !unlocked ? 'is-locked' : '',
      idx === justUnlocked ? 'is-just-unlocked' : '',
    ].filter(Boolean).join(' ');
    const icon = !unlocked ? ICONS.lock : done ? ICONS.check : `<span class="ex-step-dot" aria-hidden="true"></span>`;
    const sub = !unlocked ? t('exLockedShort') : item.label;
    const conn = idx > 0 ? `<span class="ex-conn${ok(exItems[idx - 1].itemKey) ? ' is-done' : ''}" aria-hidden="true"></span>` : '';
    return `${conn}<button type="button" class="${cls}" data-ex-step="${idx}" ${!unlocked ? 'disabled aria-disabled="true"' : ''} aria-current="${active ? 'step' : 'false'}" title="${esc(!unlocked ? t('exLockedHint', { prev: prevLbl }) : item.label)}">
      <span class="ex-step-ico" aria-hidden="true">${icon}</span>
      <span class="ex-step-num">${numStr}</span>
      <span class="ex-step-lbl">${esc(sub)}</span>
    </button>`;
  }).join('');

  const renderExFoot = (idx, { autoNext = false } = {}) => {
    const item = exItems[idx];
    const done = !!ok(item.itemKey);
    const prev = idx > 0 ? exItems[idx - 1] : null;
    const next = idx + 1 < exItems.length ? exItems[idx + 1] : null;
    if (done && next) {
      return `<div class="ex-unlock-banner${autoNext ? ' is-auto' : ''}" data-ex-banner>
        <div class="ex-unlock-copy">
          <span class="ex-unlock-ico" aria-hidden="true">${ICONS.unlock}</span>
          <div>
            <strong>${esc(t('exUnlockedTitle', { next: next.label }))}</strong>
            <span>${esc(autoNext ? t('exAutoNext', { next: next.label }) : t('exReadyNext'))}</span>
          </div>
        </div>
        <div class="ex-unlock-actions">
          ${autoNext ? `<button type="button" class="btn btn-soft btn-sm" data-ex-stay>${esc(t('exStayBtn'))}</button>` : ''}
          ${prev ? `<button type="button" class="btn btn-soft btn-sm" data-ex-goto="${idx - 1}">${esc(t('exGoPrevBtn', { prev: prev.label }))}</button>` : ''}
          <button type="button" class="btn btn-sm" data-ex-goto="${idx + 1}"><span>${esc(t('exGoNextBtn', { next: next.label }))}</span>${ICONS.arrow}</button>
        </div>
        ${autoNext ? '<span class="ex-auto-bar" aria-hidden="true"><i></i></span>' : ''}
      </div>`;
    }
    if (!prev && !next) return '';
    return `<div class="ex-foot-row">
      <div>${prev ? `<button type="button" class="btn btn-soft btn-sm" data-ex-goto="${idx - 1}">${esc(t('exGoPrevBtn', { prev: prev.label }))}</button>` : ''}</div>
      ${next ? `<div class="ex-foot-lock">${ICONS.lock}<span>${esc(t('exNextLockedNote', { next: next.label }))}</span></div>` : done ? `<div class="ex-foot-done">${ICONS.check}<span>${esc(t('exAllDoneNote', { total: exItems.length }))}</span></div>` : ''}
    </div>`;
  };

  const hasProsePractice = exItems.length > 0;
  const exDoneInit = exDoneCount();
  const exPctInit = exItems.length ? Math.round((exDoneInit / exItems.length) * 100) : 0;
  const labOpenMain = `
    ${l.lab ? labHtml(l.lab) : ''}
    ${s.tables ? `<details class="tables"><summary>${esc(t('sqlTablesSummary'))}</summary><div>${s.tables.map(tb => `<figure><figcaption>${tb.name}</figcaption>${tableHtml(tb)}</figure>`).join('')}</div></details>` : ''}
    ${hasProsePractice ? `<div class="columns"><div class="prose">
      <section class="ex-deck" data-ex-deck aria-label="${esc(exDeckTitle)}">
        <header class="ex-deck-head">
          <div class="ex-deck-top">
            <div class="ex-deck-title">
              <span class="ex-deck-kicker" data-ex-kicker>${esc(t('exStepOf', { n: activeEx + 1, total: exItems.length }))}</span>
              <h2>${esc(exDeckTitle)}</h2>
            </div>
            <span class="ex-deck-stat${exDoneInit === exItems.length ? ' is-all' : ''}" data-ex-stat>${esc(t('exProgress', { done: exDoneInit, total: exItems.length }))}</span>
          </div>
          <div class="ex-meter" aria-hidden="true"><i data-ex-bar style="width:${exPctInit}%"></i></div>
          ${exItems.length > 1 ? `<div class="ex-steps" role="tablist" data-ex-steps>${renderExSteps()}</div>` : ''}
        </header>
        <div class="ex-stage" data-ex-stage>
          ${exItems.map((item, stepIdx) => {
            const passed = !!ok(item.itemKey);
            const inner = item.kind === 'task'
              ? (() => {
                const tk = item.data, i = item.idx;
                return `<section class="task ${passed ? 'done' : ''}" data-task="${i}" aria-label="${esc(item.label)}">
                  <div class="task-head">
                    <div class="task-head-l"><span class="task-step-chip">${String(stepIdx + 1).padStart(2, '0')} / ${String(exItems.length).padStart(2, '0')}</span><span class="task-num">${esc(item.label)}</span></div>
                    <span class="task-badge">${esc(passed ? t('passedBadge') : t('pendingBadge'))}</span>
                  </div>
                  <p class="task-ask">${tk.ask}</p>${sample(tk)}
                  ${editorHtml({ code: me.code[slot(i)] ?? tk.start, stdin: tk.tests?.[0]?.in, lang: langOf(s), task: true })}
                  <div class="ex-helpers">
                    <details><summary>${esc(t('hint'))}</summary><p>${tk.hint}</p></details>
                    <details><summary>${esc(t('showSolution'))}</summary><pre class="answer-code">${esc(sql ? tk.answer.replace(/ (?=(FROM|WHERE|JOIN|LEFT JOIN|GROUP BY|HAVING|ORDER BY|LIMIT)\b)/g, '\n').replace(/; /g, ';\n').replace(/\n(LEFT)\n/g, '\n$1 ') : tk.answer)}</pre></details>
                  </div>
                </section>`;
              })()
              : drillHtml(item.data, item.idx, passed);
            return `<div class="ex-pane" data-ex-pane="${stepIdx}" ${stepIdx !== activeEx ? 'hidden' : ''}>
              ${inner}
              <div class="ex-foot" data-ex-foot="${stepIdx}">${renderExFoot(stepIdx)}</div>
            </div>`;
          }).join('')}
        </div>
      </section>
      ${l.builds?.length ? '' : '<div class="end"></div>'}
    </div>
    <nav class="beside" aria-label="${esc(ts.title)}">
      <div class="beside-head">
        <div class="beside-top"><b>${esc(ts.title)}</b><span data-beside-count>${esc(t('progressCount', { done: sDone, total: sTotal }))}</span></div>
        <span class="mini-meter" style="max-width:none" aria-hidden="true"><i data-beside-bar style="width:${Math.round((sDone / sTotal) * 100)}%"></i></span>
      </div>
      <ol data-beside-list>${renderBesideList()}</ol>
    </nav></div>` : ''}
    ${l.builds?.length ? `${arenaHtml(l.builds, i => !!ok(`b${i}`))}<div class="end"></div>` : ''}`;

  app.innerHTML = `<article class="lesson wrap">
    <a class="back" href="#/mon/${s.id}/${isLabView ? 'bai-tap' : 'ly-thuyet'}">${esc(ts.title)}</a>
    <div class="lesson-kicker">${esc(t('lessonNumLabel', { n: p.idx + 1, total: sTotal }))}</div>
    <h1 tabindex="-1">${esc(tl.title)}</h1>
    <p class="lead">${esc(tl.lead)}</p>
    ${note ? `<p class="i18n-note">${esc(note)}</p>` : ''}
    ${modeBar}
    ${codes(s) ? langRow() : ''}
    ${!isLabView ? theoryMain : labLocked ? labLockedMain : labOpenMain}
  </article>`;

  if (!isLabView) {
    if (l.demo) wireDemo($('.demo'), l.demo);
    if (l.calc) wireCalc($('.calc'));
    $$('[data-run]').forEach(box => wireEditor(box, { start: blocks[box.dataset.run].run, schema: s.schema, lang: own ? lang : 'py' }));
    $('[data-unlock-lab]')?.addEventListener('click', () => {
      const k = `${key}#theory`;
      me.ok[k] = 1;
      save();
      pushProgress(k);
      if (l.isCustom) { header(ts.title); route(true); }
      else location.hash = `${p.href}/bai-tap`;
    });
    return null;
  }

  if (labLocked) return null;

  const end = () => {
    const left = itemsOf(l).filter(i => !ok(i));
    const box = $('.end');
    if (!box) return;
    box.classList.toggle('is-done', !left.length);
    box.innerHTML = left.length
      ? `<p>${esc(t('leftTodo', { n: left.length }))}</p>`
      : `<p><b>${esc(t('lessonDone'))}</b></p>${nextLink(p)}`;
  };
  const pass = i => {
    const itemKey = `${key}#${i}`;
    me.ok[itemKey] = 1;
    save();
    pushProgress(itemKey);
    broadcastActivity({ lessonTitle: tl.title, subjectTitle: ts.title, route: p.href });
    header(ts.title);
    end();
    const curDone = doneIn(s);
    const cnt = $('[data-beside-count]');
    const bar = $('[data-beside-bar]');
    const tabCnt = $('[data-tab-lab-count]');
    const listEl = $('[data-beside-list]');
    if (cnt) cnt.textContent = t('progressCount', { done: curDone, total: sTotal });
    if (bar) bar.style.width = `${Math.round((curDone / sTotal) * 100)}%`;
    if (tabCnt) {
      tabCnt.textContent = `${doneItemsOf(p)}/${itemsTotal}`;
      tabCnt.classList.toggle('is-ok', isDone(p));
    }
    if (listEl) listEl.innerHTML = renderBesideList();
  };

  let exAutoTimer = 0;
  let exAnimTimer = 0;
  const deckEl = $('[data-ex-deck]');
  const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const syncExChrome = (justUnlocked = -1) => {
    if (!deckEl) return;
    const done = exDoneCount();
    const pct = exItems.length ? Math.round((done / exItems.length) * 100) : 0;
    const kicker = $('[data-ex-kicker]', deckEl);
    const stat = $('[data-ex-stat]', deckEl);
    const bar = $('[data-ex-bar]', deckEl);
    const stepsEl = $('[data-ex-steps]', deckEl);
    if (kicker) kicker.textContent = t('exStepOf', { n: activeEx + 1, total: exItems.length });
    if (stat) {
      stat.textContent = t('exProgress', { done, total: exItems.length });
      stat.classList.toggle('is-all', done === exItems.length);
    }
    if (bar) bar.style.width = `${pct}%`;
    if (stepsEl) stepsEl.innerHTML = renderExSteps(justUnlocked);
  };

  const refreshExFoot = (stepIdx, opts = {}) => {
    const foot = deckEl?.querySelector(`[data-ex-foot="${stepIdx}"]`);
    if (foot) foot.innerHTML = renderExFoot(stepIdx, opts);
  };

  const switchEx = (nextIdx, { focus = false } = {}) => {
    if (!deckEl || nextIdx === activeEx || nextIdx < 0 || nextIdx >= exItems.length || !exUnlocked(nextIdx)) return;
    clearTimeout(exAutoTimer);
    clearTimeout(exAnimTimer);
    const prevIdx = activeEx;
    const dir = nextIdx > prevIdx ? 1 : -1;
    const prevPane = deckEl.querySelector(`[data-ex-pane="${prevIdx}"]`);
    const nextPane = deckEl.querySelector(`[data-ex-pane="${nextIdx}"]`);
    if (!nextPane) return;
    activeEx = nextIdx;
    syncExChrome();
    refreshExFoot(prevIdx, { autoNext: false });
    refreshExFoot(nextIdx, { autoNext: false });

    const revealNext = () => {
      if (prevPane) {
        prevPane.classList.remove('is-leave-left', 'is-leave-right', 'is-enter-right', 'is-enter-left');
        prevPane.hidden = true;
      }
      nextPane.hidden = false;
      nextPane.classList.remove('is-leave-left', 'is-leave-right', 'is-enter-right', 'is-enter-left');
      if (!reducedMotion) {
        void nextPane.offsetWidth;
        nextPane.classList.add(dir > 0 ? 'is-enter-right' : 'is-enter-left');
      }
      const r = deckEl.getBoundingClientRect();
      if (r.top < 74 || r.top > innerHeight * 0.55) {
        deckEl.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
      if (focus) {
        const target = nextPane.querySelector('.source, input, select');
        if (target) setTimeout(() => target.focus?.({ preventScroll: true }), reducedMotion ? 0 : 180);
      }
    };

    if (reducedMotion || !prevPane) {
      revealNext();
    } else {
      prevPane.classList.remove('is-enter-right', 'is-enter-left');
      prevPane.classList.add(dir > 0 ? 'is-leave-left' : 'is-leave-right');
      exAnimTimer = setTimeout(revealNext, 210);
    }
  };

  const onExPassed = (stepIdx, wasDone) => {
    const hasNext = stepIdx + 1 < exItems.length;
    const freshlyUnlockedNext = !wasDone && hasNext;
    syncExChrome(freshlyUnlockedNext ? stepIdx + 1 : -1);
    const pane = deckEl?.querySelector(`[data-ex-pane="${stepIdx}"]`);
    const card = pane?.querySelector('.task');
    if (card && !reducedMotion) {
      card.classList.remove('is-celebrate');
      void card.offsetWidth;
      card.classList.add('is-celebrate');
    }
    refreshExFoot(stepIdx, { autoNext: freshlyUnlockedNext });
    if (freshlyUnlockedNext) {
      clearTimeout(exAutoTimer);
      exAutoTimer = setTimeout(() => switchEx(stepIdx + 1, { focus: true }), reducedMotion ? 450 : 1200);
    }
  };

  deckEl?.addEventListener('click', e => {
    const target = e.target instanceof Element ? e.target : e.target?.parentElement;
    const stepBtn = target?.closest('[data-ex-step]');
    if (stepBtn && !stepBtn.disabled) {
      switchEx(Number(stepBtn.dataset.exStep));
      return;
    }
    const gotoBtn = target?.closest('[data-ex-goto]');
    if (gotoBtn) {
      switchEx(Number(gotoBtn.dataset.exGoto), { focus: true });
      return;
    }
    if (target?.closest('[data-ex-stay]')) {
      clearTimeout(exAutoTimer);
      refreshExFoot(activeEx, { autoNext: false });
    }
  });

  if (l.lab) wireLab($('.lab'), l.lab, {
    editorHtml,
    wireEditor,
    tableHtml,
    schema: s.schema,
    isDone: i => !!ok(`l${i}`),
    getCode: i => me.code[`${key}#l${i}`],
    keep: (i, code) => { const k = `${key}#l${i}`; me.code[k] = code; me.dirty[k] = Date.now(); save(); pushCode(k, code); },
    pass: i => pass(`l${i}`),
  });
  $$('[data-drill]').forEach(box => {
    const i = Number(box.dataset.drill), d = l.drills[i];
    const stepIdx = exItems.findIndex(x => x.kind === 'drill' && x.idx === i);
    wireDrill(box, d, {
      pass: () => {
        const wasDone = !!ok(`d${i}`);
        box.classList.add('done');
        const badge = $('.task-badge', box);
        if (badge) badge.textContent = t('passedBadge');
        pass(`d${i}`);
        if (stepIdx >= 0) onExPassed(stepIdx, wasDone);
      },
    });
  });
  $$('[data-task]').forEach(box => {
    const i = Number(box.dataset.task), tk = l.tasks[i];
    const stepIdx = exItems.findIndex(x => x.kind === 'task' && x.idx === i);
    wireEditor(box, {
      start: tk.start, task: tk, lang: own ? lang : 'py', schema: s.schema && s.schema + (tk.schema ?? ''),
      keep: code => { const k = slot(i); me.code[k] = code; me.dirty[k] = Date.now(); save(); pushCode(k, code); },
      pass: () => {
        const wasDone = !!ok(`t${i}`);
        box.classList.add('done');
        const badge = $('.task-badge', box);
        if (badge) badge.textContent = t('passedBadge');
        pass(`t${i}`);
        if (stepIdx >= 0) onExPassed(stepIdx, wasDone);
      },
    });
  });
  const stopArena = l.builds?.length
    ? wireArena($('[data-sd-arena]'), l.builds, {
      isDone: i => !!ok(`b${i}`),
      getSaved: i => me.graphs[`${key}#b${i}`],
      keep: (i, g) => { const k = `${key}#b${i}`; me.graphs[k] = g; me.dirty[k] = Date.now(); save(); pushGraph(k, g); },
      pass: i => pass(`b${i}`),
    })
    : null;
  end();
  return () => {
    clearTimeout(exAutoTimer);
    clearTimeout(exAnimTimer);
    stopArena?.();
  };
}

/* ---------- Bảng xếp hạng & Trung tâm WebSocket Realtime (Supabase) ---------- */
function leaderboard() {
  const { user, profile } = getCloudState();
  const hidden = profile && !profile.show_on_leaderboard;
  app.innerHTML = `<section class="lb wrap">
    <a class="back" href="#/">${esc(t('homeCrumb'))}</a>
    <div class="lb-head">
      <div>
        <h1 tabindex="-1">${esc(t('leaderboardTitle'))}</h1>
        <p class="lead">${esc(t('lbLead'))}</p>
      </div>
      ${user ? '' : `<div class="lb-actions"><button type="button" class="btn" data-auth>${ICONS.user}${esc(t('lbSignInCta'))}</button></div>`}
    </div>

    <div class="ws-bar" data-ws-bar>
      <div class="ws-bar-meta">
        <span class="ws-badge is-wait" data-ws-badge><i class="ws-dot is-wait" aria-hidden="true"></i><span>${esc(t('wsConnecting'))}</span></span>
        <span class="ws-chip" data-ws-online>${esc(t('wsOnlineFull', { n: 1 }))}</span>
        <span class="ws-chip" data-ws-rtt>${esc(t('wsRttWait'))}</span>
        <code class="ws-endpoint" title="${esc(SUPABASE_WS_URL)}">${esc(SUPABASE_WS_URL.replace('/realtime/v1/websocket', '/realtime/v1/ws'))}</code>
      </div>
      <div class="ws-bar-actions">
        <button type="button" class="btn ghost ws-ping-btn" data-ws-ping>⚡ ${esc(t('wsPingBtn'))}</button>
        <button type="button" class="btn ghost ws-ping-btn" data-ws-reconnect hidden>${esc(t('wsReconnect'))}</button>
      </div>
    </div>

    ${user ? '' : `<div class="lb-banner"><span>${esc(t('lbGuestBanner'))}</span><button type="button" class="btn ghost" data-auth>${esc(t('lbGuestBtn'))}</button></div>`}
    ${hidden ? `<div class="lb-banner"><span>${esc(t('lbHiddenBanner'))}</span><button type="button" class="btn ghost" data-auth>${esc(t('lbHiddenBtn'))}</button></div>` : ''}

    <div class="lb-card">
      <div class="lb-card-head">
        <span>POSTGRES_CHANGES // public.leaderboard_entries</span>
        <span class="ws-sync-tag" data-ws-sync-tag><i class="ws-dot is-on" aria-hidden="true"></i>${esc(t('wsAutoSync'))}</span>
      </div>
      <div data-lb-body><div class="lb-empty"><p>${esc(t('lbLoading'))}</p></div></div>
    </div>

    <div class="ws-grid">
      <section class="ws-panel" data-spot aria-label="${esc(t('wsPresenceTitle'))}">
        <div class="ws-panel-head">
          <div>
            <span class="mod-code">PRESENCE // LIVE PEERS</span>
            <h2>${esc(t('wsPresenceTitle'))}</h2>
            <p>${esc(t('wsPresenceSub'))}</p>
          </div>
          <span class="ws-count-pill" data-ws-peers-count>0</span>
        </div>
        <ul class="ws-peers" data-ws-peers><li class="ws-feed-empty">${esc(t('wsPresenceEmpty'))}</li></ul>
      </section>

      <section class="ws-panel" data-spot aria-label="${esc(t('wsRoomTitle'))}">
        <div class="ws-panel-head">
          <div>
            <span class="mod-code">BROADCAST // WEBSOCKET STREAM</span>
            <h2>${esc(t('wsRoomTitle'))}</h2>
            <p>${esc(t('wsRoomSub'))}</p>
          </div>
        </div>
        <div class="ws-feed" data-ws-feed aria-live="polite"><p class="ws-feed-empty">${esc(t('wsFeedEmpty'))}</p></div>
        <p class="ws-form-err" data-ws-err role="status"></p>
        <form class="ws-form" data-ws-form>
          <input type="text" name="msg" maxlength="200" autocomplete="off" placeholder="${esc(t('wsInputPlaceholder'))}" required>
          <button type="submit" class="btn">${esc(t('wsSend'))}</button>
        </form>
      </section>
    </div>
  </section>`;

  const body = $('[data-lb-body]');
  const syncTag = $('[data-ws-sync-tag]');
  const badgeEl = $('[data-ws-badge]');
  const onlineEl = $('[data-ws-online]');
  const rttEl = $('[data-ws-rtt]');
  const peersCountEl = $('[data-ws-peers-count]');
  const peersEl = $('[data-ws-peers]');
  const feedEl = $('[data-ws-feed]');
  const errEl = $('[data-ws-err]');
  const pingBtn = $('[data-ws-ping]');
  const reconnectBtn = $('[data-ws-reconnect]');
  const form = $('[data-ws-form]');
  let pulseTimer = 0;

  const loadBoard = async ({ silent = false } = {}) => {
    if (!silent) body.innerHTML = `<div class="lb-empty"><p>${esc(t('lbLoading'))}</p></div>`;
    const res = await fetchLeaderboard(50);
    if (!body.isConnected) return;
    if (!res.ok) {
      if (!silent) body.innerHTML = `<div class="lb-empty"><p>${esc(res.error)}</p><button type="button" class="btn ghost" data-lb-refresh>${esc(t('lbRetry'))}</button></div>`;
      return;
    }
    if (!res.rows.length) {
      body.innerHTML = `<div class="lb-empty">
        <p>${esc(t('lbEmpty'))}</p>
        ${res.currentUserId ? '' : `<button type="button" class="btn" data-auth>${esc(t('lbSignInCta'))}</button>`}
      </div>`;
      return;
    }
    body.innerHTML = `<ol class="lb-list">${res.rows.map((row, idx) => {
      const rank = idx + 1;
      const pct = Math.min(100, Math.round((row.completed_lessons / TOTAL) * 100));
      const isMe = res.currentUserId && row.user_id === res.currentUserId;
      return `<li class="lb-row${isMe ? ' is-me' : ''}">
        <span class="lb-rank${rank <= 3 ? ` r${rank}` : ''}">${rank}</span>
        <span class="lb-who"><b>${esc(row.display_name)}</b>${isMe ? `<span class="lb-me">${esc(t('lbYou'))}</span>` : ''}</span>
        <span class="lang-chip">${esc(LANGS[row.preferred_lang] ?? 'Python')}</span>
        <span class="lb-score">
          <b>${esc(t('progressCount', { done: row.completed_lessons, total: TOTAL }))}</b>
          <span class="mini-meter" style="width:92px" aria-hidden="true"><i style="width:${pct}%"></i></span>
          <small>${esc(t('lbItems', { n: row.completed_items }))}</small>
        </span>
      </li>`;
    }).join('')}</ol>`;
  };

  function renderRealtimeHub(snap) {
    if (!badgeEl?.isConnected) return;
    const dot = wsDotClass(snap.status);
    badgeEl.className = `ws-badge ${dot}`;
    const statusText = snap.status === 'connected' ? t('wsConnected') : snap.status === 'offline' ? t('wsOffline') : t('wsConnecting');
    badgeEl.innerHTML = `<i class="ws-dot ${dot}" aria-hidden="true"></i><span>${esc(statusText)}</span>`;
    if (onlineEl) onlineEl.textContent = t('wsOnlineFull', { n: snap.onlineCount });
    if (rttEl) rttEl.textContent = snap.rttMs != null ? t('wsRtt', { ms: snap.rttMs }) : t('wsRttWait');
    if (reconnectBtn) reconnectBtn.hidden = snap.status !== 'offline';
    if (pingBtn && !pingBtn.dataset.busy) pingBtn.disabled = snap.status !== 'connected';

    const peers = snap.peers || [];
    if (peersCountEl) peersCountEl.textContent = String(snap.onlineCount);
    if (peersEl) {
      peersEl.innerHTML = peers.length
        ? peers.map(peer => {
          const where = peer.routeLabel || peer.route || '#/';
          const locBadge = LOCALES[peer.locale]?.short || 'VI';
          const safeHref = /^#\//.test(peer.route) ? peer.route : '#/';
          return `<li class="ws-peer${peer.isSelf ? ' is-self' : ''}">
            <span class="ws-dot is-on" aria-hidden="true"></span>
            <div class="ws-peer-main">
              <div class="ws-peer-top"><b>${esc(peerLabel(peer))}</b>${peer.isSelf ? `<span class="lb-me">${esc(t('lbYou'))}</span>` : ''}<span class="ws-loc">${esc(locBadge)}</span></div>
              <a class="ws-peer-route" href="${esc(safeHref)}">${esc(t('wsStudying', { where }))}</a>
            </div>
          </li>`;
        }).join('')
        : `<li class="ws-feed-empty">${esc(t('wsPresenceEmpty'))}</li>`;
    }

    if (feedEl) {
      const items = snap.feed || [];
      const atBottom = feedEl.scrollHeight - feedEl.scrollTop - feedEl.clientHeight < 48;
      feedEl.innerHTML = items.length
        ? items.map(ev => {
          const clock = `<span class="ws-ev-time">${fmtClock(ev.ts)}</span>`;
          if (ev.kind === 'chat') {
            return `<div class="ws-ev is-chat${ev.isSelf ? ' is-self' : ''}">
              ${clock}
              <div class="ws-ev-body"><b>${esc(peerLabel(ev))}:</b> <span>${esc(ev.text)}</span></div>
            </div>`;
          }
          if (ev.kind === 'activity') {
            const safeHref = /^#\//.test(ev.route) ? ev.route : '#/';
            return `<div class="ws-ev is-activity">
              ${clock}
              <div class="ws-ev-body"><span class="ws-ev-tag">LIVE</span> <a href="${esc(safeHref)}">${esc(t('wsEvPass', { name: peerLabel(ev), lesson: ev.lessonTitle }))}</a></div>
            </div>`;
          }
          if (ev.kind === 'db') {
            return `<div class="ws-ev is-db">
              ${clock}
              <div class="ws-ev-body"><span class="ws-ev-tag">DB</span> <span>${esc(t('wsEvDb', { event: ev.event }))}</span></div>
            </div>`;
          }
          return `<div class="ws-ev is-ping">
            ${clock}
            <div class="ws-ev-body"><span class="ws-ev-tag">RTT</span> <span>${esc(t('wsEvPing', { ms: ev.ms }))}</span></div>
          </div>`;
        }).join('')
        : `<p class="ws-feed-empty">${esc(t('wsFeedEmpty'))}</p>`;
      if (atBottom) feedEl.scrollTop = feedEl.scrollHeight;
    }
  }

  $('.lb').addEventListener('click', async e => {
    if (e.target.closest('[data-lb-refresh]')) { loadBoard(); return; }
    if (e.target.closest('[data-ws-reconnect]')) { reconnectRealtime(); return; }
    if (e.target.closest('[data-ws-ping]')) {
      if (pingBtn.dataset.busy) return;
      pingBtn.dataset.busy = '1';
      pingBtn.disabled = true;
      pingBtn.textContent = `⚡ ${t('wsPinging')}`;
      if (errEl) errEl.textContent = '';
      const res = await sendRealtimePing({ silent: false });
      if (!pingBtn.isConnected) return;
      delete pingBtn.dataset.busy;
      pingBtn.disabled = getRealtimeState().status !== 'connected';
      pingBtn.textContent = `⚡ ${t('wsPingBtn')}`;
      if (!res.ok && errEl) errEl.textContent = res.error || t('wsSendErr');
    }
  });

  form?.addEventListener('submit', async e => {
    e.preventDefault();
    const input = form.elements.msg;
    const text = String(input?.value ?? '').trim();
    if (!text) return;
    if (errEl) errEl.textContent = '';
    const res = await sendRealtimeChat(text);
    if (!form.isConnected) return;
    if (res.ok) {
      input.value = '';
      input.focus();
    } else if (errEl && res.error) {
      errEl.textContent = res.error;
    }
  });

  const offRt = subscribeRealtime(renderRealtimeHub);
  const offLb = subscribeLeaderboardChanges(() => {
    loadBoard({ silent: true });
    if (syncTag?.isConnected) {
      syncTag.classList.add('is-pulse');
      syncTag.innerHTML = `<i class="ws-dot is-on" aria-hidden="true"></i>${esc(t('wsSyncedPulse'))}`;
      clearTimeout(pulseTimer);
      pulseTimer = setTimeout(() => {
        if (!syncTag.isConnected) return;
        syncTag.classList.remove('is-pulse');
        syncTag.innerHTML = `<i class="ws-dot is-on" aria-hidden="true"></i>${esc(t('wsAutoSync'))}`;
      }, 2600);
    }
  });

  loadBoard();
  return () => {
    offRt();
    offLb();
    clearTimeout(pulseTimer);
  };
}

/* ---------- Modal Đăng nhập & Tài khoản Supabase ---------- */
const GOOGLE_ICON = '<svg class="google-ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.57-5.15 3.57-8.65z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.09A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.09z"/><path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.09C6.23 6.87 8.88 4.76 12 4.76z"/></svg>';

function mountAuthModal() {
  const dialog = document.createElement('dialog');
  dialog.className = 'auth-dialog';
  dialog.setAttribute('aria-label', 'Tài khoản và đồng bộ Supabase');
  document.body.appendChild(dialog);

  let mode = 'signin';
  let busy = false;
  let notice = { kind: '', text: '', needsSetup: false };
  let draft = { name: '', email: '' };
  let leaving = false; // đã báo chưa lưu được bài, bấm Đăng xuất lần nữa thì thoát luôn

  function render() {
    const { user, profile, isAdmin, adminRole } = getCloudState();
    if (!user) {
      const up = mode === 'signup';
      dialog.innerHTML = `<div class="auth-card">
        <div class="auth-top">
          <h2>${esc(up ? t('signUp') : t('signIn'))}</h2>
          <button type="button" class="auth-close" data-close aria-label="${esc(t('authClose'))}">×</button>
        </div>
        <div class="seg seg-sm seg-neutral auth-tabs" role="group">
          <button type="button" data-auth-mode="signin" aria-pressed="${!up}">${esc(t('signIn'))}</button>
          <button type="button" data-auth-mode="signup" aria-pressed="${up}">${esc(t('signUp'))}</button>
        </div>
        <button type="button" class="btn-google" data-google-auth ${busy ? 'disabled' : ''}>
          ${GOOGLE_ICON}<span>${esc(busy ? t('authGoogleBusy') : t('authGoogle'))}</span>
        </button>
        <div class="auth-divider" aria-hidden="true"><span>${esc(t('authOrEmail'))}</span></div>
        <form class="auth-form" data-auth-form>
          ${up ? `<label class="auth-field">${esc(t('authDisplayName'))}<input type="text" name="name" maxlength="40" value="${esc(draft.name)}" placeholder="${esc(t('authDisplayPlaceholder'))}" autocomplete="name" required></label>` : ''}
          <label class="auth-field">${esc(t('authEmail'))}<input type="email" name="email" value="${esc(draft.email)}" placeholder="${esc(t('authEmailPlaceholder'))}" autocomplete="email" required></label>
          <label class="auth-field">${esc(t('authPassword'))}<input type="password" name="password" minlength="6" placeholder="${esc(t('authPasswordPlaceholder'))}" autocomplete="${up ? 'new-password' : 'current-password'}" required></label>
          <p class="auth-msg ${notice.kind}" role="status">${esc(notice.text)}</p>
          ${notice.needsSetup ? `<div class="auth-setup-hint">
            <b>${esc(t('authSetupTitle'))}</b>
            <p>${esc(t('authSetupStep1'))}<br><code>${esc(SUPABASE_CALLBACK_URL)}</code></p>
            <p>${esc(t('authSetupStep2'))} <a href="${esc(SUPABASE_PROVIDERS_DASHBOARD)}" target="_blank" rel="noopener noreferrer">Supabase Auth Providers → Google</a>.</p>
          </div>` : ''}
          <button type="submit" class="btn" ${busy ? 'disabled' : ''}>${esc(busy ? t('authProcessing') : up ? t('signUp') : t('signIn'))}</button>
        </form>
        <p class="auth-note">${esc(t('authLocalNote'))}</p>
      </div>`;
      wireSegs(dialog);
      return;
    }

    const name = profile?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || (user.email ?? '').split('@')[0] || t('accountFallback');
    const avatar = getUserAvatar(user);
    const provider = getAuthProvider(user);
    const stats = countStats();
    dialog.innerHTML = `<div class="auth-card">
      <div class="auth-top">
        <h2>${esc(t('authAccountTitle'))}</h2>
        <button type="button" class="auth-close" data-close aria-label="${esc(t('authClose'))}">×</button>
      </div>
      <div class="auth-user">
        <span class="auth-avatar" aria-hidden="true">${avatar ? `<img src="${esc(avatar)}" alt="" referrerpolicy="no-referrer">` : esc(name[0] || 'U')}</span>
        <div class="auth-user-meta">
          <div class="auth-user-row"><b>${esc(name)}</b><span class="auth-provider-tag">${provider === 'google' ? 'Google' : 'Email'}</span>${isAdmin ? `<span class="auth-admin-tag">${esc(adminRole.toUpperCase())}</span>` : ''}</div>
          <small>${esc(user.email ?? '')}</small>
        </div>
      </div>
      ${profile?.status === 'banned' ? `<div class="adm-banner is-err" style="margin:.2rem 0 .8rem"><span>${esc(t('adminBannedBanner'))}</span></div>` : ''}
      ${isAdmin ? `<a class="btn" href="#/admin" data-close style="width:100%;justify-content:center;margin-bottom:.85rem">${ICONS.shield}<span>${esc(t('adminOpenBtn'))}</span>${ICONS.arrow}</a>` : ''}
      <div class="auth-stats">
        <div class="auth-stat"><b>${stats.lessons}/${TOTAL}</b><span>${esc(t('authStatLessons'))}</span></div>
        <div class="auth-stat"><b>${stats.items}</b><span>${esc(t('authStatItems'))}</span></div>
        <div class="auth-stat"><b>${esc(LANGS[lang])}</b><span>${esc(t('authStatLang'))}</span></div>
      </div>
      <form class="auth-form" data-profile-form>
        <label class="auth-field">${esc(t('authNameLb'))}<input type="text" name="name" maxlength="40" value="${esc(name)}" required></label>
        <label class="auth-check"><input type="checkbox" name="show" ${profile?.show_on_leaderboard !== false ? 'checked' : ''}><span>${esc(t('authShowLb'))}</span></label>
        <p class="auth-msg ${notice.kind}" role="status">${esc(notice.text)}</p>
        <button type="submit" class="btn" ${busy ? 'disabled' : ''}>${esc(busy ? t('authSaving') : t('authSave'))}</button>
      </form>
      <div class="auth-foot">
        <button type="button" class="btn ghost" data-sync-now ${busy ? 'disabled' : ''}>${ICONS.cloud}${esc(t('authSyncNow'))}</button>
        <button type="button" class="btn ghost" data-signout ${busy ? 'disabled' : ''}>${esc(t('signOut'))}</button>
      </div>
      <p class="auth-note">${esc(t('authOutNote'))}</p>
    </div>`;
  }

  function open() {
    notice = { kind: '', text: '', needsSetup: false };
    busy = leaving = false;
    render();
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('input')?.focus();
  }
  function showError(text) {
    notice = { kind: 'err', text, needsSetup: false };
    busy = false;
    render();
    if (!dialog.open) dialog.showModal();
  }
  function close() { if (dialog.open) dialog.close(); }

  dialog.addEventListener('click', async e => {
    if (e.target === dialog || e.target.closest('[data-close]')) return close();
    if (e.target.closest('[data-google-auth]')) {
      if (busy) return;
      busy = true;
      notice = { kind: '', text: '', needsSetup: false };
      render();
      const res = await signInWithGoogle();
      if (!res.ok) {
        busy = false;
        notice = { kind: 'err', text: res.error, needsSetup: !!res.needsSetup };
        render();
      }
      return;
    }
    const modeBtn = e.target.closest('[data-auth-mode]');
    if (modeBtn) {
      mode = modeBtn.dataset.authMode;
      notice = { kind: '', text: '', needsSetup: false };
      render();
      return;
    }
    if (e.target.closest('[data-sync-now]')) {
      busy = true;
      notice = { kind: 'ok', text: t('authSyncingMsg'), needsSetup: false };
      render();
      const res = await syncAll();
      busy = false;
      notice = res.ok ? { kind: 'ok', text: t('authSyncedMsg'), needsSetup: false } : { kind: 'err', text: res.error, needsSetup: false };
      render();
      return;
    }
    if (e.target.closest('[data-signout]')) {
      busy = true;
      render();
      const res = await signOut(leaving);
      busy = false;
      if (!res.ok) {
        leaving = !!res.unsaved;
        notice = { kind: 'err', text: res.error, needsSetup: false };
        render();
        return;
      }
      close();
      route(true);
    }
  });

  dialog.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const form = e.target;
    const fd = new FormData(form);
    busy = true;
    notice = { kind: '', text: '' };
    render();
    if (form.matches('[data-auth-form]')) {
      const email = String(fd.get('email') ?? '');
      const password = String(fd.get('password') ?? '');
      const name = String(fd.get('name') ?? '');
      draft = { name, email };
      const res = mode === 'signup' ? await signUp(email, password, name) : await signIn(email, password);
      busy = false;
      if (!res.ok) { notice = { kind: 'err', text: res.error }; render(); return; }
      if (res.needsConfirm) {
        mode = 'signin';
        notice = { kind: 'ok', text: t('authConfirmMsg', { email }), needsSetup: false };
        render();
        return;
      }
      close();
      route(true);
      return;
    }
    if (form.matches('[data-profile-form]')) {
      const res = await updateAccountSettings({
        displayName: String(fd.get('name') ?? ''),
        showOnLeaderboard: form.querySelector('[name="show"]').checked,
      });
      busy = false;
      notice = res.ok ? { kind: 'ok', text: t('authSavedMsg'), needsSetup: false } : { kind: 'err', text: res.error, needsSetup: false };
      render();
      if (res.ok && location.hash === '#/bang-xep-hang') route(true);
    }
  });

  document.addEventListener('click', e => {
    const target = e.target instanceof Element ? e.target : e.target?.parentElement;
    if (target?.closest('[data-auth]')) open();
  });

  return { open, showError, render };
}

function updateAuthButton({ user, profile, isAdmin, syncing }) {
  const admNav = document.querySelector('[data-admin-nav]');
  if (admNav) admNav.hidden = !isAdmin;
  const btn = document.querySelector('[data-auth]');
  if (!btn) return;
  btn.classList.toggle('is-in', !!user);
  btn.classList.toggle('is-syncing', !!syncing);
  if (!user) {
    btn.innerHTML = `${ICONS.user}<span>${esc(t('signIn'))}</span>`;
    btn.title = t('authTitleOut');
    return;
  }
  const label = syncing ? t('syncing') : (profile?.display_name || user.user_metadata?.full_name || user.user_metadata?.name || (user.email ?? '').split('@')[0] || t('accountFallback'));
  btn.innerHTML = `<span class="sync-dot" aria-hidden="true"></span><span class="auth-name">${esc(label)}</span>`;
  btn.title = t('authTitleIn', { email: user.email ?? label });
}

function syncChromeI18n() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  const cmdBtn = document.querySelector('[data-cmd]');
  if (cmdBtn) cmdBtn.setAttribute('aria-label', t('searchAria'));
  const langCur = document.querySelector('[data-lang-cur]');
  if (langCur) langCur.textContent = LOCALES[getLocale()].short;
  const langOpen = document.querySelector('[data-lang-open]');
  if (langOpen) langOpen.setAttribute('aria-label', t('langSwitchAria'));
  document.querySelectorAll('[data-set-locale]').forEach(b => {
    b.setAttribute('aria-checked', String(b.dataset.setLocale === getLocale()));
  });
  updateAuthButton(getCloudState());
  syncRealtimeChrome();
}

function mountLanguageMenu() {
  const menu = document.querySelector('[data-lang-menu]');
  if (!menu) return;
  const btn = menu.querySelector('[data-lang-open]');
  const pop = menu.querySelector('.lang-pop');
  const setOpen = open => {
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  };
  menu.addEventListener('click', e => {
    if (e.target.closest('[data-lang-open]')) { setOpen(pop.hidden); return; }
    const pick = e.target.closest('[data-set-locale]');
    if (!pick) return;
    const next = pick.dataset.setLocale;
    setOpen(false);
    if (next === getLocale()) return;
    me.locale = setLocale(next);
    save();
    syncChromeI18n();
    applyTheme(me.theme);
    const y = scrollY;
    route(true);
    scrollTo(0, y);
  });
  document.addEventListener('click', e => { if (!pop.hidden && !menu.contains(e.target)) setOpen(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) setOpen(false); });
}

/* ---------- Khởi tạo hệ thống giao diện Cyber Core, i18n & Supabase ---------- */
document.documentElement.dataset.tpl = 'arclight';
syncChromeI18n();
mountLanguageMenu();
bindThemeSystem(() => me.theme, tVal => { me.theme = tVal; save(); pushProfile({ theme: tVal }); });
applyTheme(me.theme);
const syncHeader = wireFloatingHeader();
const authModal = mountAuthModal();

mountCommandMenu(() => [
  ...(getCloudState().isAdmin ? [{
    kind: 'subject', title: t('adminTitle'), titleFold: foldText(t('adminTitle')),
    sub: t('adminLead'), tag: 'ADMIN',
    href: '#/admin', done: false,
    hay: foldText(`${t('adminTitle')} admin quan tri khoa hoc nguoi dung users courses`),
  }] : []),
  {
    kind: 'subject', title: t('leaderboardTitle'), titleFold: foldText(t('leaderboardTitle')),
    sub: t('cmdLeaderboardSub'), tag: 'Supabase',
    href: '#/bang-xep-hang', done: false,
    hay: foldText(`${t('leaderboardTitle')} bang xep hang leaderboard ranking 排行榜 supabase`),
  },
  ...visibleSubjects().map(s => {
    const ts = subjectInfo(s);
    const list = lessonsOf(s);
    return {
      kind: 'subject', title: ts.title, titleFold: foldText(ts.title),
      sub: ts.text, tag: `Km ${s.km}`, href: `#/mon/${s.id}`,
      done: doneIn(s) === (list.length || s.lessons.length),
      hay: foldText(`${ts.title} ${ts.text} ${s.title} ${s.text} ${s.id} ${langOf(s)} ${searchHayExtra(s.id)}`),
    };
  }),
  ...PATH.filter(p => (getCloudState().isAdmin || (courseRule(p.s).published && lessonVisible(p.s, p.l)))).map(p => {
    const title = nameOf(p), ts = subjectInfo(p.s), tl = lessonInfo(p.key, p.l), open = isUnlocked(p);
    return {
      kind: 'lesson', title, titleFold: foldText(title),
      sub: open ? tl.lead : t('lockedNeedPrev', { n: p.idx }),
      tag: open ? ts.title : `${ts.title} · ${t('lockedShort')}`, href: p.href, done: isDone(p),
      hay: foldText(`${title} ${tl.lead} ${ts.title} ${p.l.title} ${p.s.title} ${p.key} ${searchHayExtra(p.s.id, p.key)}`),
    };
  }),
]);

/* ---------- Chuyển trang ---------- */
let leave = null;
function route(first) {
  leave?.();
  leave = null;
  if (location.hash === '#/admin' || location.hash.startsWith('#/admin/')) {
    const [, , admTab] = location.hash.split('/');
    header(t('adminTitle'));
    leave = mountAdminView(app, {
      tab: admTab || 'tong-quan',
      catalog,
      onCatalogChanged: () => { rebuildPath(); header(t('adminTitle')); },
    });
    updateRealtimePresence({ route: '#/admin', routeLabel: t('adminTitle'), locale: getLocale() });
    wireSegs(app);
    wireSpotlight(app);
    document.title = `${t('adminTitle')} - ${t('brand')}`;
    scrollTo(0, 0);
    syncHeader();
    requestAnimationFrame(syncHeader);
    if (first !== true) $('h1')?.focus({ preventScroll: true });
    return;
  }
  if (location.hash === '#/bang-xep-hang') {
    header(t('leaderboardTitle'));
    leave = leaderboard();
    updateRealtimePresence({ route: '#/bang-xep-hang', routeLabel: t('leaderboardTitle'), locale: getLocale() });
    wireSegs(app);
    wireSpotlight(app);
    document.title = `${t('leaderboardTitle')} - ${t('brand')}`;
    scrollTo(0, 0);
    syncHeader();
    requestAnimationFrame(syncHeader);
    if (first !== true) $('h1')?.focus({ preventScroll: true });
    return;
  }
  const [, , sid, seg3, seg4] = location.hash.split('/');
  const s = SUBJECTS.find(x => x.id === sid);
  const subTrack = seg3 === 'bai-tap' ? 'bai-tap' : 'ly-thuyet';
  const p = seg3 && seg3 !== 'ly-thuyet' && seg3 !== 'bai-tap' ? PATH.find(x => x.key === `${sid}/${seg3}`) : null;
  const lessonMode = seg4 === 'bai-tap' ? 'bai-tap' : 'ly-thuyet';
  const open = p ? isUnlocked(p) : false;
  if (p && open) { me.last = p.key; save(); pushProfile({ last_lesson: p.key }); }
  const ts = s ? tSubject(s) : null;
  header(ts ? ts.title : '');
  if (p && !open) {
    lockedLesson(p);
  } else if (p?.l.design) {
    const tl = tLesson(p.key, p.l);
    leave = challenge(app, p.l.design, {
      title: tl.title, brief: tl.lead,
      back: `<a class="back" href="#/mon/${s.id}/bai-tap">${esc(ts.title)}</a>`, saved: me.graphs[p.key], next: nextLink(p),
      keep: g => { me.graphs[p.key] = g; me.dirty[p.key] = Date.now(); save(); pushGraph(p.key, g); },
      pass: () => {
        const k = `${p.key}#de`;
        me.ok[k] = 1;
        save();
        pushProgress(k);
        broadcastActivity({ lessonTitle: tl.title, subjectTitle: ts.title, route: p.href });
        header(ts.title);
      },
    });
  } else if (p) leave = lesson(p, lessonMode);
  else if (s) subject(s, subTrack);
  else leave = home();
  updateRealtimePresence({
    route: p ? p.href : s ? `#/mon/${s.id}` : '#/',
    routeLabel: p ? `${ts.title} · ${nameOf(p)}` : ts ? ts.title : t('homeCrumb'),
    locale: getLocale(),
  });
  wireSegs(app);
  wireSpotlight(app);
  const h1 = $('h1');
  document.title = s ? `${h1.textContent} - ${t('brand')}` : t('siteTitle');
  scrollTo(0, 0);
  syncHeader();
  requestAnimationFrame(syncHeader);
  if (location.hash === '#/cac-mon') $('#cac-mon')?.scrollIntoView();
  else if (first !== true) h1.focus({ preventScroll: true });
}

try { await load(me.lang); lang = me.lang; } catch { /* không tải được thì hiện bản Python, lần sau mở lại vẫn thử ngôn ngữ đã chọn */ }
subscribeRealtime(syncRealtimeChrome);
addEventListener('hashchange', route);
route(true);

// Nối Supabase chạy nền để không bao giờ chặn hiển thị trang đầu.
initCloud({
  getState: () => me,
  countStats,
  saved: sent => {
    for (const k in sent) if (me.dirty[k] === sent[k]) delete me.dirty[k]; // sửa thêm sau khi gửi thì vẫn là chưa gửi
    save();
  },
  reset: () => {
    Object.assign(me, { ok: {}, code: {}, graphs: {}, dirty: {}, owner: '', last: '' });
    save();
  },
  applyRemote: async merged => {
    me.owner = merged.owner;
    me.ok = merged.ok;
    me.code = merged.code;
    me.graphs = merged.graphs;
    me.last = merged.last;
    me.theme = merged.theme;
    me.view = merged.view;
    if (Object.hasOwn(LANGS, merged.lang) && merged.lang !== lang) {
      try { await load(merged.lang); lang = me.lang = merged.lang; } catch { /* giữ ngôn ngữ hiện tại */ }
    }
    save();
    applyTheme(me.theme);
    const y = scrollY;
    route(true);
    scrollTo(0, y);
  },
  onStatus: state => {
    updateAuthButton(state);
    if (state.oauthError) authModal.showError(state.oauthError);
    else if (document.querySelector('.auth-dialog')?.open) authModal.render();
    if (location.hash.startsWith('#/admin')) route(true);
  },
});

// Tải cấu hình khóa học & bài học tùy chỉnh từ Supabase chạy nền
fetchCatalogOverrides().then(res => {
  if (!res?.ok) return;
  const hadData = Object.keys(res.courses).length || Object.keys(res.lessons).length;
  catalog.courses = res.courses;
  catalog.lessons = res.lessons;
  rebuildPath();
  if (hadData && !location.hash.startsWith('#/admin')) {
    const y = scrollY;
    route(true);
    scrollTo(0, y);
  }
});
