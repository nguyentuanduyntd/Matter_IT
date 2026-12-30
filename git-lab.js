// Phòng thực hành Git trực quan: terminal giả lập, khung sửa tệp, đồ thị commit SVG và bảng ba nơi.
// Thuần HTML/CSS/SVG/JS, dùng lại trạng thái kho từ git-sim.js và cơ chế lưu bài từ ctx.
import { allCommits, createRepo, run, snapshot } from './git-sim.js';
import { t } from './i18n.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MAX_SAVE_CHARS = 60000;

/* ---------- Gợi ý tiếng Việt 1 dòng dưới thông báo lỗi Git thật ---------- */
const ERROR_HINTS = [
  [/not a git repository/i, 'Thư mục này chưa phải kho Git. Tạo kho bằng git init.'],
  [/nothing added to commit but untracked files present/i, 'Vùng chờ đang trống. Đưa tệp vào bằng git add trước.'],
  [/Please commit your changes or stash them before you switch branches/i, 'Chuyển nhánh lúc này sẽ đè mất phần sửa dở. Commit hoặc git stash trước.'],
  [/CONFLICT \(content\)/i, 'Hai bên sửa cùng một chỗ. Mở tệp ở khung bên dưới, sửa cho đúng, rồi git add.'],
  [/\[rejected\].*\(fetch first\)/is, 'Server có commit bạn chưa có. Kéo về trước rồi hãy đẩy.'],
  [/Need to specify how to reconcile divergent branches/i, 'Hai bên lệch nhau, Git chờ bạn chọn: --rebase hoặc --no-rebase.'],
  [/has no upstream branch/i, 'Nhánh này chưa có bạn ghép trên server. Lần đầu đẩy thì thêm -u origin tên-nhánh.'],
  [/is not fully merged/i, 'Nhánh này còn commit chưa gộp. Xóa bằng -D là mất nhãn trỏ tới chúng.'],
];

function vietnameseHintFor(out) {
  const txt = String(out ?? '');
  for (const [re, hint] of ERROR_HINTS) {
    if (re.test(txt)) return hint;
  }
  return '';
}

function parseSavedSteps(raw) {
  if (!raw || typeof raw !== 'string') return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    for (const item of arr) {
      if (typeof item === 'string') continue;
      if (item && typeof item === 'object' && typeof item.write === 'string' && (typeof item.text === 'string' || item.text === null)) continue;
      return [];
    }
    return arr;
  } catch {
    return [];
  }
}

/* ---------- Bố cục đồ thị commit SVG (mới nhất ở trên, main ngoài cùng bên trái) ---------- */
function renderGraph(repo, snap, view, prevIds) {
  const isServer = view === 'server';
  const allMap = isServer ? snap.commits : allCommits(repo);

  // Tập các commit hiển thị
  let ids;
  const reachable = new Set();
  const walk = starts => {
    const st = [...starts].filter(Boolean);
    while (st.length) {
      const id = st.pop();
      if (!id || reachable.has(id) || !allMap[id]) continue;
      reachable.add(id);
      for (const p of allMap[id].parents) st.push(p);
    }
  };

  if (isServer) {
    walk(Object.values(snap.server));
    ids = [...reachable];
  } else {
    walk([snap.at, ...Object.values(snap.branches), ...Object.values(snap.remotes), ...Object.values(snap.tags)]);
    ids = Object.keys(allMap);
  }

  if (!ids.length) {
    const emptyMsg = isServer ? t('gitLabEmptyServer') : snap.repo ? t('gitLabEmptyCommits') : t('gitLabEmptyRepo');
    return {
      html: `<div class="git-graph-empty">${esc(emptyMsg)}</div>`,
      srText: emptyMsg,
      visibleIds: new Set(),
    };
  }

  // Sắp xếp topo + thời gian giảm dần (con luôn ở trên cha)
  const inSet = new Set(ids);
  const childCount = Object.fromEntries(ids.map(id => [id, 0]));
  for (const id of ids) {
    for (const p of allMap[id].parents) {
      if (inSet.has(p)) childCount[p]++;
    }
  }
  const timeOf = id => allMap[id]?.time ?? 0;
  const order = [];
  const ready = ids.filter(id => childCount[id] === 0);
  while (ready.length) {
    ready.sort((a, b) => timeOf(b) - timeOf(a) || (a < b ? -1 : 1));
    const cur = ready.shift();
    order.push(cur);
    for (const p of allMap[cur].parents) {
      if (!inSet.has(p)) continue;
      childCount[p]--;
      if (childCount[p] === 0) ready.push(p);
    }
  }
  for (const id of ids) if (!order.includes(id)) order.push(id);

  // Phân cột: nhánh main luôn ở cột 0; các nhánh/chuỗi khác được gán cột riêng
  const colOf = {};
  let nextCol = 0;
  const assignChain = (startId, col) => {
    let cur = startId;
    while (cur && inSet.has(cur) && colOf[cur] === undefined) {
      colOf[cur] = col;
      cur = allMap[cur].parents[0] ?? '';
    }
  };

  const mainId = isServer ? snap.server.main : (snap.branches.main ?? snap.remotes['origin/main']);
  if (mainId && inSet.has(mainId)) {
    assignChain(mainId, 0);
    nextCol = 1;
  }
  const branchEntries = isServer
    ? Object.entries(snap.server).sort(([a], [b]) => (a < b ? -1 : 1))
    : [
      ...Object.entries(snap.branches).sort(([a], [b]) => (a < b ? -1 : 1)),
      ...Object.entries(snap.remotes).sort(([a], [b]) => (a < b ? -1 : 1)),
    ];
  for (const [name, tip] of branchEntries) {
    if (name === 'main' || name === 'origin/main') continue;
    if (tip && inSet.has(tip) && colOf[tip] === undefined) {
      assignChain(tip, nextCol++);
    }
  }
  for (const id of order) {
    if (colOf[id] === undefined) assignChain(id, nextCol++);
  }

  const maxCol = Math.max(0, ...Object.values(colOf));
  const colGap = 24;
  const padX = 16;
  const rowH = 38;
  const padY = 20;
  const graphW = padX * 2 + maxCol * colGap + 12;
  const svgH = padY * 2 + Math.max(0, order.length - 1) * rowH;
  const rowOf = Object.fromEntries(order.map((id, i) => [id, i]));
  const cx = id => padX + colOf[id] * colGap;
  const cy = id => padY + rowOf[id] * rowH;

  // Vẽ đường nối cha-con
  const edges = [];
  for (const id of order) {
    const x1 = cx(id), y1 = cy(id);
    const isDangling = !isServer && !reachable.has(id);
    for (const p of allMap[id].parents) {
      if (!inSet.has(p)) continue;
      const x2 = cx(p), y2 = cy(p);
      const cls = `git-edge${isDangling ? ' is-orphan' : ''}`;
      if (x1 === x2) {
        edges.push(`<line class="${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
      } else {
        const midY = (y1 + y2) / 2;
        edges.push(`<path class="${cls}" d="M${x1},${y1} C${x1},${midY} ${x2},${midY} ${x2},${y2}"/>`);
      }
    }
  }

  const nodes = [];
  for (const id of order) {
    const x = cx(id), y = cy(id);
    const isDangling = !isServer && !reachable.has(id);
    const isHead = !isServer && snap.at === id;
    const isNew = prevIds && !prevIds.has(id);
    const cls = [
      'git-node',
      isHead ? 'is-head' : '',
      isDangling ? 'is-orphan' : '',
      isNew ? 'is-new' : '',
    ].filter(Boolean).join(' ');
    nodes.push(`<circle class="${cls}" cx="${x}" cy="${y}" r="5.5"/>`);
  }

  // Nhãn nhánh / remote / tag / HEAD theo từng dòng commit
  const refsById = {};
  const addRef = (id, item) => { (refsById[id] ??= []).push(item); };
  if (isServer) {
    for (const [b, id] of Object.entries(snap.server).sort()) {
      addRef(id, { kind: 'branch', text: b, active: false });
    }
  } else {
    for (const [b, id] of Object.entries(snap.branches).sort()) {
      addRef(id, { kind: 'branch', text: b, active: snap.head === b });
    }
    if (!snap.head && snap.at) {
      addRef(snap.at, { kind: 'detached', text: 'HEAD', active: true });
    }
    for (const [r, id] of Object.entries(snap.remotes).sort()) {
      addRef(id, { kind: 'remote', text: r, active: false });
    }
    for (const [tg, id] of Object.entries(snap.tags).sort()) {
      addRef(id, { kind: 'tag', text: tg, active: false });
    }
  }

  const rowsHtml = order.map(id => {
    const c = allMap[id];
    const isDangling = !isServer && !reachable.has(id);
    const isNew = prevIds && !prevIds.has(id);
    const refs = refsById[id] ?? [];
    const pills = refs.map(r => {
      if (r.kind === 'branch') {
        return `<span class="git-ref is-branch${r.active ? ' is-current' : ''}">${esc(r.text)}${r.active ? ` <em>${esc(t('gitLabHeadHere'))}</em>` : ''}</span>`;
      }
      if (r.kind === 'detached') {
        return `<span class="git-ref is-detached is-current">HEAD <em>${esc(t('gitLabHeadHere'))}</em></span>`;
      }
      if (r.kind === 'remote') {
        return `<span class="git-ref is-remote">${esc(r.text)}</span>`;
      }
      return `<span class="git-ref is-tag">tag: ${esc(r.text)}</span>`;
    }).join('');
    const orphanNote = isDangling ? `<span class="git-ref is-orphan-tag">${esc(t('gitLabOrphan'))}</span>` : '';
    return `<div class="git-row${isDangling ? ' is-orphan' : ''}${isNew ? ' is-new' : ''}" style="height:${rowH}px">
      <code class="git-sha">${esc(id.slice(0, 7))}</code>
      <span class="git-msg" title="${esc(c.msg)}">${esc(c.msg)}</span>
      ${pills || orphanNote ? `<span class="git-refs">${pills}${orphanNote}</span>` : ''}
    </div>`;
  }).join('');

  const srLines = order.map(id => {
    const c = allMap[id];
    const refs = (refsById[id] ?? []).map(r => (r.active ? `${r.text} (đang đứng)` : r.kind === 'tag' ? `tag ${r.text}` : r.text));
    if (!isServer && !reachable.has(id)) refs.push('không còn nhánh trỏ tới');
    return `${id.slice(0, 7)} ${c.msg}${refs.length ? ` [${refs.join(', ')}]` : ''}`;
  });

  const html = `<div class="git-graph-wrap">
    <svg class="git-svg" width="${graphW}" height="${svgH}" viewBox="0 0 ${graphW} ${svgH}" aria-hidden="true">
      ${edges.join('')}
      ${nodes.join('')}
    </svg>
    <div class="git-rows" style="padding-top:${padY - rowH / 2}px">${rowsHtml}</div>
  </div>`;

  return { html, srText: srLines.join('; '), visibleIds: new Set(order) };
}

/* ---------- Bảng ba nơi (Thư mục · Vùng chờ · Commit) ---------- */
function renderThreePlaces(snap) {
  const headFiles = snap.at && snap.commits[snap.at] ? snap.commits[snap.at].files : {};
  const conflictSet = new Set(snap.conflicts);
  const untrackedSet = new Set(snap.untracked);
  const allPaths = [...new Set([
    ...Object.keys(headFiles),
    ...Object.keys(snap.index),
    ...snap.conflicts,
    ...snap.untracked,
  ])].sort();

  if (!allPaths.length) {
    return `<p class="git-places-empty">${esc(t('gitLabNoTracked'))}</p>`;
  }

  const rows = allPaths.map(p => {
    const inH = p in headFiles;
    const inI = p in snap.index;
    const inW = p in snap.work;
    const isConf = conflictSet.has(p);

    const commitCell = { text: inH ? t('gitLabStPresent') : '—', diff: false };
    let indexCell;
    let workCell;

    if (isConf) {
      indexCell = { text: t('gitLabStConflict'), diff: true };
      workCell = { text: t('gitLabStConflict'), diff: true };
    } else {
      // So Vùng chờ với Commit
      if (!inH && !inI) indexCell = { text: '—', diff: false };
      else if (!inH && inI) indexCell = { text: t('gitLabStNew'), diff: true };
      else if (inH && !inI) indexCell = { text: t('gitLabStDel'), diff: true };
      else if (snap.index[p] !== headFiles[p]) indexCell = { text: t('gitLabStMod'), diff: true };
      else indexCell = { text: t('gitLabStMatch'), diff: false };

      // So Thư mục với Vùng chờ
      if (untrackedSet.has(p)) workCell = { text: t('gitLabStNew'), diff: true };
      else if (inI && !inW) workCell = { text: t('gitLabStDel'), diff: true };
      else if (!inI && !inW) workCell = { text: '—', diff: false };
      else if (inI && inW && snap.work[p] !== snap.index[p]) workCell = { text: t('gitLabStMod'), diff: true };
      else if (!inI && inW) workCell = { text: t('gitLabStNew'), diff: true };
      else workCell = { text: t('gitLabStMatch'), diff: false };
    }

    return `<tr>
      <td><code>${esc(p)}</code></td>
      <td class="${workCell.diff ? 'is-diff' : ''}">${esc(workCell.text)}</td>
      <td class="${indexCell.diff ? 'is-diff' : ''}">${esc(indexCell.text)}</td>
      <td>${esc(commitCell.text)}</td>
    </tr>`;
  }).join('');

  return `<div class="git-places-scroll"><table class="git-places-tbl">
    <thead><tr><th>${esc(t('gitLabColFile'))}</th><th>${esc(t('gitLabColWork'))}</th><th>${esc(t('gitLabColIndex'))}</th><th>${esc(t('gitLabColCommit'))}</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>`;
}

/* ---------- Định dạng lời giải từ c.answer ---------- */
function renderSolutionHtml(answer) {
  return `<ol class="git-sol-list">${answer.map(step => {
    if (typeof step === 'string') {
      return `<li><code>${esc(step)}</code></li>`;
    }
    if (step.fails) {
      return `<li><code>${esc(step.fails)}</code> <span class="git-sol-note">${esc(t('gitLabSolFailNote'))}</span></li>`;
    }
    if (step.write) {
      if (step.text === null) return `<li>${esc(t('gitLabSolDel'))} <code>${esc(step.write)}</code></li>`;
      return `<li>${esc(t('gitLabSolEdit', { file: step.write }))}<pre class="git-sol-pre">${esc(step.text)}</pre></li>`;
    }
    return '';
  }).join('')}</ol>`;
}

/* ---------- Gắn phòng lab Git vào DOM ---------- */
export function mountGit(el, lab, ctx = {}) {
  const challenges = lab.challenges ?? [];
  if (!challenges.length) {
    el.innerHTML = `<p class="small">${esc(t('gitLabEmpty'))}</p>`;
    return;
  }

  let cur = Math.max(0, challenges.findIndex((_, i) => !ctx.isDone?.(i)));
  let repo = null;
  let steps = [];
  let termLog = []; // [{ kind: 'cmd'|'out'|'err'|'hint'|'info', text }]
  let cmdHistory = [];
  let histPos = -1;
  let activeFile = '';
  let draftText = '';
  let addingFile = false;
  let graphView = 'local'; // 'local' | 'server'
  let prevCommitIds = null;
  let saveOverflow = false;
  let passedThisLoad = false;

  const doneCount = () => challenges.reduce((n, _, i) => n + (ctx.isDone?.(i) ? 1 : 0), 0);

  const challengeHasServer = (c, snap) => {
    if (Object.keys(snap.server).length || Object.keys(snap.remotes).length || Object.keys(repo.ban.remoteUrls).length) return true;
    if (c.setup.some(x => x?.lan || (typeof x === 'string' && /\b(remote|clone|push|pull|fetch)\b/.test(x)))) return true;
    return /server|git\.example/i.test(c.ask ?? '');
  };

  const replayFromSteps = (c, stepList, { resetLog = true } = {}) => {
    repo = createRepo();
    for (const s of c.setup) run(repo, s);
    if (resetLog) {
      termLog = [];
      cmdHistory = [];
      prevCommitIds = new Set(Object.keys(allCommits(repo)));
    }
    for (const s of stepList) {
      if (typeof s === 'string') {
        cmdHistory.push(s);
        if (s.trim() === 'clear') { termLog = []; continue; }
        termLog.push({ kind: 'cmd', text: s });
        const r = run(repo, s);
        if (r.out) termLog.push({ kind: r.code ? 'err' : 'out', text: r.out });
        if (r.code) {
          const hint = vietnameseHintFor(r.out);
          if (hint) termLog.push({ kind: 'hint', text: hint });
        }
      } else if (s && typeof s === 'object' && 'write' in s) {
        run(repo, s);
        termLog.push({ kind: 'info', text: s.text === null ? t('gitLabDeletedLog', { file: s.write }) : t('gitLabSavedLog', { file: s.write }) });
      }
    }
    histPos = cmdHistory.length;
    syncEditorWithSnap();
  };

  const syncEditorWithSnap = () => {
    const snap = snapshot(repo);
    const files = Object.keys(snap.work).sort();
    if (!activeFile || !(activeFile in snap.work)) {
      activeFile = files[0] ?? '';
    }
    draftText = activeFile ? (snap.work[activeFile] ?? '') : '';
  };

  const persistSteps = () => {
    const json = JSON.stringify(steps);
    if (json.length > MAX_SAVE_CHARS) {
      saveOverflow = true;
      return;
    }
    saveOverflow = false;
    ctx.keep?.(cur, steps.length ? json : '');
  };

  const loadChallenge = idx => {
    cur = idx;
    const c = challenges[cur];
    steps = parseSavedSteps(ctx.getCode?.(cur));
    saveOverflow = false;
    addingFile = false;
    graphView = 'local';
    activeFile = '';
    passedThisLoad = !!ctx.isDone?.(cur);
    replayFromSteps(c, steps, { resetLog: true });
    render({ focusInput: false });
  };

  const saveDraftIfDirty = () => {
    if (!activeFile) return false;
    const snap = snapshot(repo);
    const saved = snap.work[activeFile] ?? '';
    if (draftText === saved) return false;
    const step = { write: activeFile, text: draftText };
    steps.push(step);
    run(repo, step);
    termLog.push({ kind: 'info', text: t('gitLabSavedLog', { file: activeFile }) });
    persistSteps();
    return true;
  };

  const executeTerminalLine = raw => {
    const line = String(raw ?? '').trim();
    if (!line) return;
    const snapBefore = snapshot(repo);
    prevCommitIds = new Set(Object.keys(graphView === 'server' ? snapBefore.commits : allCommits(repo)));

    // Nếu khung sửa tệp còn chữ chưa lưu, tự lưu trước rồi mới chạy lệnh Git
    saveDraftIfDirty();

    cmdHistory.push(line);
    histPos = cmdHistory.length;
    if (line === 'clear') {
      steps.push(line);
      termLog = [];
      persistSteps();
      render({ focusInput: true });
      return;
    }

    steps.push(line);
    termLog.push({ kind: 'cmd', text: line });
    const r = run(repo, line);
    if (r.out) termLog.push({ kind: r.code ? 'err' : 'out', text: r.out });
    if (r.code) {
      const hint = vietnameseHintFor(r.out);
      if (hint) termLog.push({ kind: 'hint', text: hint });
    }
    persistSteps();
    syncEditorWithSnap();
    checkPass();
    render({ focusInput: true });
  };

  const checkPass = () => {
    const c = challenges[cur];
    const snap = snapshot(repo);
    const allMet = c.goals.every(g => g.ok(snap));
    if (allMet && !passedThisLoad) {
      passedThisLoad = true;
      ctx.pass?.(cur);
    }
    return allMet;
  };

  const render = ({ focusInput = false, focusEditor = false } = {}) => {
    const c = challenges[cur];
    const snap = snapshot(repo);
    const files = Object.keys(snap.work).sort();
    const goalStates = c.goals.map(g => ({ t: g.t, ok: !!g.ok(snap) }));
    const allMet = goalStates.every(g => g.ok);
    const isPassed = allMet || !!ctx.isDone?.(cur);
    if (allMet && !ctx.isDone?.(cur)) ctx.pass?.(cur);

    const hasServer = challengeHasServer(c, snap);
    if (!hasServer && graphView === 'server') graphView = 'local';

    const graph = renderGraph(repo, snap, graphView, prevCommitIds);
    prevCommitIds = graph.visibleIds;

    const dirty = activeFile ? draftText !== (snap.work[activeFile] ?? '') : false;
    const lvlCls = c.level === 'Nâng cao' ? 'is-err' : c.level === 'Trung bình' ? 'is-warn' : 'is-ok';

    const termHtml = termLog.length
      ? termLog.map(item => {
        if (item.kind === 'cmd') return `<div class="git-line is-cmd"><span class="git-prompt">$</span> ${esc(item.text)}</div>`;
        if (item.kind === 'err') return `<pre class="git-line is-err">${esc(item.text)}</pre>`;
        if (item.kind === 'hint') return `<div class="git-line is-hint">${esc(item.text)}</div>`;
        if (item.kind === 'info') return `<div class="git-line is-info">${esc(item.text)}</div>`;
        return `<pre class="git-line is-out">${esc(item.text)}</pre>`;
      }).join('')
      : `<div class="git-line is-info">${esc(t('gitLabTermWelcome'))}</div>`;

    el.innerHTML = `<div class="git-shell" data-git-shell>
      <div class="git-tabs" role="tablist" aria-label="${esc(t('gitLabPickAria'))}">
        ${challenges.map((ch, i) => {
          const ok = !!ctx.isDone?.(i);
          return `<button type="button" role="tab" aria-selected="${i === cur}" class="git-tab${i === cur ? ' is-on' : ''}${ok ? ' is-done' : ''}" data-gc="${i}">
            ${ok ? '<span class="git-tab-ok" aria-hidden="true">✓</span> ' : ''}${i + 1}. ${esc(ch.title)}
          </button>`;
        }).join('')}
        <span class="git-tabs-stat">${esc(t('sqlLabProgress', { done: doneCount(), total: challenges.length }))}</span>
      </div>

      <div class="git-head-block">
        <div class="git-head-top">
          <div class="git-head-title">
            <h3>${esc(c.title)}</h3>
            <span class="lab-badge ${lvlCls}">${esc(c.level)}</span>
            ${isPassed ? `<span class="git-pass-pill">${esc(t('passedBadge'))}</span>` : ''}
          </div>
          <div class="git-head-acts">
            <button type="button" class="git-btn" data-gundo ${!steps.length ? 'disabled' : ''}>${esc(t('gitLabUndo'))}</button>
            <button type="button" class="git-btn" data-greset ${!steps.length ? 'disabled' : ''}>${esc(t('gitLabReset'))}</button>
          </div>
        </div>
        <p class="git-ask">${c.ask}</p>
        ${saveOverflow ? `<p class="git-warn" role="alert">${esc(t('gitLabSaveCapWarn'))}</p>` : ''}
      </div>

      <div class="git-main">
        <div class="git-left">
          <section class="git-term-pane" aria-label="Terminal Git">
            <div class="git-term-log" role="log" aria-live="polite" data-glog>${termHtml}</div>
            <form class="git-term-form" data-gform>
              <label class="sr-only" for="git-cmd-input">Git command</label>
              <span class="git-prompt" aria-hidden="true">$</span>
              <input id="git-cmd-input" class="git-term-input" type="text" data-ginput
                placeholder="git status"
                autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false">
            </form>
          </section>

          <section class="git-ed-pane" aria-label="File editor">
            <div class="git-file-tabs">
              ${files.map(f => {
                const isAct = f === activeFile;
                const isDirty = isAct && dirty;
                return `<button type="button" class="git-ftab${isAct ? ' is-on' : ''}${isDirty ? ' is-dirty' : ''}" data-gfile="${esc(f)}">${esc(f)}${isDirty ? ' *' : ''}</button>`;
              }).join('')}
              <button type="button" class="git-ftab is-add" data-gnew>${esc(t('gitLabNewFile'))}</button>
            </div>
            ${addingFile ? `<form class="git-new-file" data-gnew-form>
              <label class="sr-only" for="git-new-name">${esc(t('gitLabNewFile'))}</label>
              <input id="git-new-name" type="text" data-gnew-input placeholder="${esc(t('gitLabNewPlaceholder'))}" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" required>
              <button type="submit" class="git-btn is-primary">${esc(t('gitLabCreate'))}</button>
              <button type="button" class="git-btn" data-gnew-cancel>${esc(t('gitLabCancel'))}</button>
            </form>` : ''}
            ${activeFile ? `
              <div class="git-ed-body">
                <label class="sr-only" for="git-file-textarea">${esc(activeFile)}</label>
                <textarea id="git-file-textarea" class="git-textarea" data-gtext spellcheck="false" rows="5">${esc(draftText)}</textarea>
                <div class="git-ed-bar">
                  <span class="git-ed-state" data-gdirty>${esc(dirty ? t('gitLabDirty') : t('gitLabOpenFile', { file: activeFile }))}</span>
                  <div class="git-ed-acts">
                    <button type="button" class="git-btn" data-gdel>${esc(t('gitLabDeleteFile'))}</button>
                    <button type="button" class="git-btn is-primary" data-gsave ${!dirty ? 'disabled' : ''}>${esc(t('gitLabSave'))}</button>
                  </div>
                </div>
              </div>` : `<p class="git-places-empty">${esc(t('gitLabNoFiles'))}</p>`}
          </section>
        </div>

        <div class="git-right">
          <section class="git-graph-pane" aria-label="${esc(t('gitLabHistory'))}">
            <div class="git-pane-head">
              <span class="git-pane-title">${esc(t('gitLabHistory'))}</span>
              ${hasServer ? `<div class="git-view-toggle" role="group" aria-label="${esc(t('gitLabHistory'))}">
                <button type="button" class="git-btn${graphView === 'local' ? ' is-on' : ''}" data-gview="local">${esc(t('gitLabLocal'))}</button>
                <button type="button" class="git-btn${graphView === 'server' ? ' is-on' : ''}" data-gview="server">${esc(t('gitLabServer'))}</button>
              </div>` : ''}
            </div>
            <div class="git-graph-body">${graph.html}</div>
            <div class="sr-only">${esc(graph.srText)}</div>
          </section>

          <section class="git-places-pane" aria-label="${esc(t('gitLabPlaces'))}">
            <div class="git-pane-head"><span class="git-pane-title">${esc(t('gitLabPlaces'))}</span></div>
            ${renderThreePlaces(snap)}
          </section>
        </div>
      </div>

      <div class="git-goals-bar${isPassed ? ' is-passed' : ''}">
        <div class="git-goals-row">
          <span class="git-goals-label">${esc(t('gitLabGoalsLabel'))}</span>
          <ul class="git-goals-list">
            ${goalStates.map(g => `<li class="${g.ok ? 'is-ok' : ''}"><span aria-hidden="true">${g.ok ? '✓' : '○'}</span> ${esc(g.t)}</li>`).join('')}
          </ul>
          ${isPassed && cur + 1 < challenges.length ? `<button type="button" class="git-btn is-next" data-gnext>${esc(t('gitLabNext'))}</button>` : ''}
        </div>
        <div class="git-help-row">
          <details><summary>${esc(t('hint'))}</summary><p>${c.hint}</p></details>
          <details><summary>${esc(t('showSolution'))}</summary>${renderSolutionHtml(c.answer)}</details>
        </div>
      </div>
    </div>`;

    // Cuộn cuối log terminal
    const logEl = el.querySelector('[data-glog]');
    if (logEl) logEl.scrollTop = logEl.scrollHeight;

    // Gắn sự kiện
    el.querySelectorAll('[data-gc]').forEach(b => {
      b.onclick = () => loadChallenge(Number(b.dataset.gc));
    });

    el.querySelector('[data-gundo]').onclick = () => {
      if (!steps.length) return;
      steps.pop();
      persistSteps();
      replayFromSteps(c, steps, { resetLog: true });
      render({ focusInput: true });
    };

    el.querySelector('[data-greset]').onclick = () => {
      steps = [];
      saveOverflow = false;
      persistSteps();
      replayFromSteps(c, steps, { resetLog: true });
      render({ focusInput: true });
    };

    const gnext = el.querySelector('[data-gnext]');
    if (gnext) gnext.onclick = () => loadChallenge(cur + 1);

    el.querySelectorAll('[data-gview]').forEach(b => {
      b.onclick = () => {
        graphView = b.dataset.gview;
        prevCommitIds = null;
        render();
      };
    });

    const form = el.querySelector('[data-gform]');
    const input = el.querySelector('[data-ginput]');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const val = input.value;
      input.value = '';
      executeTerminalLine(val);
    });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp') {
        if (!cmdHistory.length) return;
        e.preventDefault();
        histPos = Math.max(0, histPos - 1);
        input.value = cmdHistory[histPos] ?? '';
      } else if (e.key === 'ArrowDown') {
        if (!cmdHistory.length) return;
        e.preventDefault();
        histPos = Math.min(cmdHistory.length, histPos + 1);
        input.value = cmdHistory[histPos] ?? '';
      }
    });

    el.querySelectorAll('[data-gfile]').forEach(b => {
      b.onclick = () => {
        saveDraftIfDirty();
        activeFile = b.dataset.gfile;
        draftText = snapshot(repo).work[activeFile] ?? '';
        addingFile = false;
        render({ focusEditor: true });
      };
    });

    const newBtn = el.querySelector('[data-gnew]');
    if (newBtn) {
      newBtn.onclick = () => {
        addingFile = !addingFile;
        render();
        if (addingFile) el.querySelector('[data-gnew-input]')?.focus();
      };
    }

    const newForm = el.querySelector('[data-gnew-form]');
    if (newForm) {
      newForm.addEventListener('submit', e => {
        e.preventDefault();
        const rawName = el.querySelector('[data-gnew-input]').value.trim().replace(/\\/g, '/').replace(/^\/+/, '');
        if (!rawName || rawName.includes('..')) return;
        saveDraftIfDirty();
        addingFile = false;
        activeFile = rawName;
        const sNow = snapshot(repo);
        if (!(rawName in sNow.work)) {
          const step = { write: rawName, text: '' };
          steps.push(step);
          run(repo, step);
          termLog.push({ kind: 'info', text: t('gitLabCreatedLog', { file: rawName }) });
          persistSteps();
        }
        draftText = snapshot(repo).work[rawName] ?? '';
        checkPass();
        render({ focusEditor: true });
      });
      el.querySelector('[data-gnew-cancel]').onclick = () => { addingFile = false; render(); };
    }

    const ta = el.querySelector('[data-gtext]');
    const saveBtn = el.querySelector('[data-gsave]');
    const dirtyNote = el.querySelector('[data-gdirty]');
    const delBtn = el.querySelector('[data-gdel]');
    if (ta) {
      ta.addEventListener('input', () => {
        draftText = ta.value;
        const isD = draftText !== (snapshot(repo).work[activeFile] ?? '');
        if (saveBtn) saveBtn.disabled = !isD;
        if (dirtyNote) dirtyNote.textContent = isD ? t('gitLabDirty') : t('gitLabOpenFile', { file: activeFile });
        const curTab = el.querySelector('.git-ftab.is-on');
        if (curTab) {
          curTab.classList.toggle('is-dirty', isD);
          curTab.textContent = `${activeFile}${isD ? ' *' : ''}`;
        }
      });
      ta.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          if (saveDraftIfDirty()) { checkPass(); render({ focusEditor: true }); }
        }
      });
    }
    if (saveBtn) {
      saveBtn.onclick = () => {
        if (saveDraftIfDirty()) { checkPass(); render({ focusEditor: true }); }
      };
    }
    if (delBtn) {
      delBtn.onclick = () => {
        if (!activeFile) return;
        const target = activeFile;
        const step = { write: target, text: null };
        steps.push(step);
        run(repo, step);
        termLog.push({ kind: 'info', text: t('gitLabDeletedLog', { file: target }) });
        persistSteps();
        activeFile = '';
        syncEditorWithSnap();
        checkPass();
        render();
      };
    }

    if (focusInput) input?.focus();
    else if (focusEditor) ta?.focus();
  };

  loadChallenge(cur);
}
