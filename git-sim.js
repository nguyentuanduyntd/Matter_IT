// Bộ mô phỏng Git thu nhỏ chạy thuần JavaScript (Node + trình duyệt, không đụng DOM).
// Hỗ trợ đủ lệnh Git cơ bản đến nâng cao để đối chiếu từng bước với Git thật.

/* ---------- SHA-1 thuần JS (tạo mã commit 40 ký tự hex xác định) ---------- */
function sha1Hex(str) {
  const bytes = new TextEncoder().encode(str);
  const len = bytes.length;
  const totalLen = ((len + 9 + 63) & ~63);
  const buf = new Uint8Array(totalLen);
  buf.set(bytes);
  buf[len] = 0x80;
  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  const dv = new DataView(buf.buffer);
  dv.setUint32(totalLen - 8, bitLenHi, false);
  dv.setUint32(totalLen - 4, bitLenLo, false);

  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  const rotl = (n, s) => ((n << s) | (n >>> (32 - s))) >>> 0;

  for (let i = 0; i < totalLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4, false);
    for (let j = 16; j < 80; j++) w[j] = rotl(w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16], 1);
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let j = 0; j < 80; j++) {
      let f, k;
      if (j < 20) { f = (b & c) | ((~b) & d); k = 0x5a827999; }
      else if (j < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (j < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const temp = (rotl(a, 5) + f + e + k + w[j]) >>> 0;
      e = d; d = c; c = rotl(b, 30); b = a; a = temp;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  return [h0, h1, h2, h3, h4].map(x => x.toString(16).padStart(8, '0')).join('');
}

/* ---------- Tiện ích chung ---------- */
const cloneObj = o => ({ ...o });
const firstLine = s => String(s ?? '').split(/\r?\n/)[0];
const sameFiles = (a, b) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
};
const cleanPath = p => String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
const stripGitSuffix = url => String(url ?? '').replace(/\.git$/, '');

function normalizeLine(raw) {
  return String(raw ?? '')
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2014/g, '--')
    .trim();
}

function tokenize(line) {
  const s = normalizeLine(line);
  const out = [];
  let i = 0;
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    let tok = '', quoted = false;
    while (i < s.length && !/\s/.test(s[i])) {
      const ch = s[i];
      if (ch === '"' || ch === "'") {
        quoted = true;
        const q = ch;
        i++;
        while (i < s.length && s[i] !== q) {
          if (q === '"' && s[i] === '\\' && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === '\\')) {
            tok += s[i + 1];
            i += 2;
          } else {
            tok += s[i++];
          }
        }
        if (i >= s.length) return { error: 'fatal: unclosed quote in command' };
        i++;
      } else {
        tok += ch;
        i++;
      }
    }
    if (tok.length > 0 || quoted) out.push(tok);
  }
  return { tokens: out };
}

/* ---------- .gitignore matcher (chuẩn Git) ---------- */
function globToRegex(pat) {
  let re = '';
  for (let i = 0; i < pat.length; i++) {
    const ch = pat[i];
    if (ch === '*' && pat[i + 1] === '*') {
      if (pat[i + 2] === '/') { re += '(?:.*/)?'; i += 2; }
      else { re += '.*'; i += 1; }
    } else if (ch === '*') re += '[^/]*';
    else if (ch === '?') re += '[^/]';
    else if (/[.+^${}()|[\]\\]/.test(ch)) re += `\\${ch}`;
    else re += ch;
  }
  return new RegExp(`^${re}$`);
}

function parseIgnoreRules(text) {
  const rules = [];
  for (const rawLine of String(text ?? '').split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line || line.startsWith('#')) continue;
    let pat = line;
    let neg = false;
    if (pat.startsWith('!')) { neg = true; pat = pat.slice(1); }
    if (!pat) continue;
    const dirOnly = pat.endsWith('/');
    if (dirOnly) pat = pat.slice(0, -1);
    const anchored = pat.startsWith('/') || pat.includes('/');
    if (pat.startsWith('/')) pat = pat.slice(1);
    rules.push({ neg, dirOnly, anchored, re: globToRegex(pat) });
  }
  return rules;
}

function isPathIgnored(m, path) {
  const ignoreText = m.work['.gitignore'];
  if (!ignoreText) return false;
  const rules = parseIgnoreRules(ignoreText);
  if (!rules.length) return false;
  const segs = path.split('/');

  // Kiểm tra từng thư mục cha trước: nếu thư mục cha bị bỏ qua, Git không đi vào bên trong nữa.
  for (let d = 0; d < segs.length - 1; d++) {
    const dirPath = segs.slice(0, d + 1).join('/');
    const dirName = segs[d];
    let dirIgnored = false;
    for (const r of rules) {
      const hit = r.anchored ? r.re.test(dirPath) : r.re.test(dirName);
      if (hit) dirIgnored = !r.neg;
    }
    if (dirIgnored) return true;
  }

  let ignored = false;
  const base = segs[segs.length - 1];
  for (const r of rules) {
    if (r.dirOnly) continue;
    const hit = r.anchored ? r.re.test(path) : r.re.test(base);
    if (hit) ignored = !r.neg;
  }
  return ignored;
}

function getUntracked(m) {
  const res = [];
  for (const p of Object.keys(m.work).sort()) {
    if (p in m.index || p in m.conflicts) continue;
    if (isPathIgnored(m, p)) continue;
    res.push(p);
  }
  return res;
}

/* ---------- Đồ thị commit, tổ tiên, LCA & Diff / Merge 3 bản ---------- */
function getAncestors(commits, id) {
  const seen = new Set();
  const stack = id ? [id] : [];
  while (stack.length) {
    const x = stack.pop();
    if (!x || seen.has(x) || !commits[x]) continue;
    seen.add(x);
    for (const p of commits[x].parents) stack.push(p);
  }
  return seen;
}

function isAncestor(commits, anc, desc) {
  if (!anc || !desc) return false;
  if (anc === desc) return true;
  return getAncestors(commits, desc).has(anc);
}

function findMergeBase(commits, a, b) {
  if (!a || !b) return '';
  if (a === b) return a;
  const ancB = getAncestors(commits, b);
  // BFS từ a để tìm tổ tiên chung gần nhất.
  const q = [a];
  const seen = new Set([a]);
  while (q.length) {
    const x = q.shift();
    if (ancB.has(x)) return x;
    const c = commits[x];
    if (!c) continue;
    for (const p of c.parents) {
      if (!seen.has(p)) { seen.add(p); q.push(p); }
    }
  }
  return '';
}

function splitLines(text) {
  if (text == null || text === '') return { lines: [], eol: false };
  const eol = text.endsWith('\n');
  const body = eol ? text.slice(0, -1) : text;
  return { lines: body.split('\n'), eol };
}

function joinLines(lines, eol) {
  if (!lines.length) return '';
  return lines.join('\n') + (eol ? '\n' : '');
}

// LCS dựa trên quy hoạch động để tạo diff theo dòng.
function diffOps(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push({ t: '=', line: a[i], ai: i, bi: j }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ t: '-', line: a[i], ai: i }); i++; }
    else { ops.push({ t: '+', line: b[j], bi: j }); j++; }
  }
  while (i < n) ops.push({ t: '-', line: a[i], ai: i++ });
  while (j < m) ops.push({ t: '+', line: b[j], bi: j++ });
  return ops;
}

function diffToHunks(baseLines, targetLines) {
  const ops = diffOps(baseLines, targetLines);
  const hunks = [];
  let i = 0, bPos = 0;
  while (i < ops.length) {
    if (ops[i].t === '=') { bPos++; i++; continue; }
    const start = bPos;
    const add = [];
    while (i < ops.length && ops[i].t !== '=') {
      if (ops[i].t === '-') bPos++;
      else add.push(ops[i].line);
      i++;
    }
    hunks.push({ start, end: bPos, lines: add });
  }
  return hunks;
}

function arraysEq(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function merge3Text(base, ours, theirs, labelOurs, labelTheirs) {
  if (ours === theirs) return { text: ours, conflict: false };
  if (ours === base) return { text: theirs, conflict: false };
  if (theirs === base) return { text: ours, conflict: false };
  if (ours == null || theirs == null) {
    const oLines = splitLines(ours ?? '').lines;
    const tLines = splitLines(theirs ?? '').lines;
    const out = [`<<<<<<< ${labelOurs}`, ...oLines, '=======', ...tLines, `>>>>>>> ${labelTheirs}`];
    return { text: out.join('\n') + '\n', conflict: true };
  }

  const bInfo = splitLines(base ?? '');
  const oInfo = splitLines(ours);
  const tInfo = splitLines(theirs);
  const bLines = bInfo.lines;
  const oHunks = diffToHunks(bLines, oInfo.lines);
  const tHunks = diffToHunks(bLines, tInfo.lines);

  const out = [];
  let conflict = false;
  let bPos = 0, oi = 0, ti = 0;

  const overlaps = (h1, h2) => {
    if (h1.start === h1.end && h2.start === h2.end) return h1.start === h2.start;
    return h1.start < h2.end && h2.start < h1.end;
  };

  while (oi < oHunks.length || ti < tHunks.length) {
    const oh = oi < oHunks.length ? oHunks[oi] : null;
    const th = ti < tHunks.length ? tHunks[ti] : null;

    if (oh && (!th || (oh.end < th.start) || (oh.end === th.start && !overlaps(oh, th)))) {
      while (bPos < oh.start) out.push(bLines[bPos++]);
      out.push(...oh.lines);
      bPos = oh.end;
      oi++;
    } else if (th && (!oh || (th.end < oh.start) || (th.end === oh.start && !overlaps(oh, th)))) {
      while (bPos < th.start) out.push(bLines[bPos++]);
      out.push(...th.lines);
      bPos = th.end;
      ti++;
    } else {
      // Hai hunk đụng nhau hoặc cùng chèn tại 1 điểm: gom vùng xung đột.
      let cStart = Math.min(oh.start, th.start);
      let cEnd = Math.max(oh.end, th.end);
      const oGroup = [oh]; oi++;
      const tGroup = [th]; ti++;
      let grew = true;
      while (grew) {
        grew = false;
        while (oi < oHunks.length && oHunks[oi].start <= cEnd && (oHunks[oi].start < cEnd || oHunks[oi].start === oHunks[oi].end)) {
          cEnd = Math.max(cEnd, oHunks[oi].end);
          oGroup.push(oHunks[oi++]);
          grew = true;
        }
        while (ti < tHunks.length && tHunks[ti].start <= cEnd && (tHunks[ti].start < cEnd || tHunks[ti].start === tHunks[ti].end)) {
          cEnd = Math.max(cEnd, tHunks[ti].end);
          tGroup.push(tHunks[ti++]);
          grew = true;
        }
      }

      while (bPos < cStart) out.push(bLines[bPos++]);

      const buildSide = group => {
        const res = [];
        let p = cStart;
        for (const h of group) {
          while (p < h.start) res.push(bLines[p++]);
          res.push(...h.lines);
          p = h.end;
        }
        while (p < cEnd) res.push(bLines[p++]);
        return res;
      };
      const oSide = buildSide(oGroup);
      const tSide = buildSide(tGroup);
      if (arraysEq(oSide, tSide)) {
        out.push(...oSide);
      } else {
        conflict = true;
        out.push(`<<<<<<< ${labelOurs}`, ...oSide, '=======', ...tSide, `>>>>>>> ${labelTheirs}`);
      }
      bPos = cEnd;
    }
  }
  while (bPos < bLines.length) out.push(bLines[bPos++]);
  const eol = oInfo.eol || tInfo.eol || bInfo.eol;
  return { text: joinLines(out, eol), conflict };
}

function mergeTrees(baseFiles, oursFiles, theirsFiles, labelOurs, labelTheirs) {
  const paths = new Set([...Object.keys(baseFiles), ...Object.keys(oursFiles), ...Object.keys(theirsFiles)]);
  const merged = {};
  const conflicts = {};
  const notices = [];
  for (const p of [...paths].sort()) {
    const b = p in baseFiles ? baseFiles[p] : null;
    const o = p in oursFiles ? oursFiles[p] : null;
    const t = p in theirsFiles ? theirsFiles[p] : null;
    if (o === t) {
      if (o !== null) merged[p] = o;
      continue;
    }
    if (o === b) {
      if (t !== null) merged[p] = t;
      continue;
    }
    if (t === b) {
      if (o !== null) merged[p] = o;
      continue;
    }
    notices.push(`Auto-merging ${p}`);
    const r = merge3Text(b, o, t, labelOurs, labelTheirs);
    if (r.text !== null) merged[p] = r.text;
    if (r.conflict) {
      conflicts[p] = { base: b, ours: o, theirs: t };
      notices.push(`CONFLICT (content): Merge conflict in ${p}`);
    }
  }
  return { merged, conflicts, notices };
}

function formatUnifiedDiff(path, oldText, newText) {
  if (oldText === newText) return '';
  const aInfo = splitLines(oldText ?? '');
  const bInfo = splitLines(newText ?? '');
  const a = aInfo.lines, b = bInfo.lines;
  const ops = diffOps(a, b);
  if (!ops.some(o => o.t !== '=')) return '';
  const lines = [
    `diff --git a/${path} b/${path}`,
    `--- ${oldText == null ? '/dev/null' : `a/${path}`}`,
    `+++ ${newText == null ? '/dev/null' : `b/${path}`}`,
  ];
  // Nhóm thành các hunk có 3 dòng ngữ cảnh.
  const changeIdx = [];
  ops.forEach((o, i) => { if (o.t !== '=') changeIdx.push(i); });
  let k = 0;
  while (k < changeIdx.length) {
    let start = Math.max(0, changeIdx[k] - 3);
    let end = Math.min(ops.length - 1, changeIdx[k] + 3);
    while (k + 1 < changeIdx.length && changeIdx[k + 1] - 3 <= end) {
      k++;
      end = Math.min(ops.length - 1, changeIdx[k] + 3);
    }
    k++;
    const slice = ops.slice(start, end + 1);
    const aStart = (slice.find(x => x.ai !== undefined)?.ai ?? 0) + 1;
    const bStart = (slice.find(x => x.bi !== undefined)?.bi ?? 0) + 1;
    const aCount = slice.filter(x => x.t !== '+').length;
    const bCount = slice.filter(x => x.t !== '-').length;
    lines.push(`@@ -${aCount ? aStart : 0},${aCount} +${bCount ? bStart : 0},${bCount} @@`);
    for (const op of slice) lines.push(`${op.t === '=' ? ' ' : op.t}${op.line}`);
  }
  return lines.join('\n');
}

function diffTrees(aFiles, bFiles, filterPaths = null) {
  const paths = [...new Set([...Object.keys(aFiles), ...Object.keys(bFiles)])].sort();
  const out = [];
  for (const p of paths) {
    if (filterPaths && !filterPaths.includes(p)) continue;
    const d = formatUnifiedDiff(p, p in aFiles ? aFiles[p] : null, p in bFiles ? bFiles[p] : null);
    if (d) out.push(d);
  }
  return out.join('\n');
}

/* ---------- Khởi tạo thế giới & máy ---------- */
function createMachine(who) {
  return {
    who,
    repo: false,
    head: '',
    at: '',
    branches: {},
    remotes: {},
    remoteUrls: {},
    tags: {},
    upstream: {},
    commits: {},
    index: {},
    work: {},
    conflicts: {},
    doing: '',
    mergeState: null,
    cherryState: null,
    revertState: null,
    rebaseState: null,
    stashes: [],
    reflog: [],
    origHead: '',
  };
}

export function createRepo() {
  return {
    clock: 1767200000,
    ban: createMachine('ban'),
    lan: createMachine('lan'),
    server: { branches: {}, commits: {} },
  };
}

/* ---------- Thao tác lõi trên một máy ---------- */
function headFiles(m) {
  return m.at && m.commits[m.at] ? m.commits[m.at].files : {};
}

function pushReflog(m, id, action, msg) {
  if (!id) return;
  m.reflog.unshift({ id, action, msg });
}

function createCommit(world, m, { msg, parents, files }) {
  const cleanMsg = firstLine(msg);
  const fullMsg = String(msg ?? '');
  const sortedFiles = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1)));
  const id = sha1Hex(JSON.stringify({ msg: fullMsg, parents, files: sortedFiles, author: m.who, time: world.clock }));
  m.commits[id] = { id, msg: cleanMsg, fullMsg, parents: [...parents], files: sortedFiles, author: m.who, time: world.clock };
  return id;
}

function copyReachableCommits(fromCommits, toCommits, startIds) {
  const stack = [...startIds].filter(Boolean);
  const seen = new Set();
  while (stack.length) {
    const id = stack.pop();
    if (!id || seen.has(id) || !fromCommits[id]) continue;
    seen.add(id);
    if (!toCommits[id]) {
      const c = fromCommits[id];
      toCommits[id] = { id: c.id, msg: c.msg, fullMsg: c.fullMsg ?? c.msg, parents: [...c.parents], files: cloneObj(c.files), author: c.author, time: c.time };
    }
    for (const p of fromCommits[id].parents) stack.push(p);
  }
}

function resolveRev(m, spec) {
  if (!spec) return null;
  // Tách phần gốc và chuỗi hậu tố ~n / ^n / @{n}
  const match = String(spec).match(/^([^~^@]+|@)(.*)$/);
  if (!match) return null;
  let [, base, rest] = match;
  let id = null;

  // Xử lý HEAD@{n} hoặc @{n}
  const reflogMatch = rest.match(/^@\{(\d+)\}(.*)$/);
  if (reflogMatch && (base === 'HEAD' || base === '@')) {
    const idx = Number(reflogMatch[1]);
    id = m.reflog[idx]?.id ?? null;
    rest = reflogMatch[2];
  } else {
    if (base === 'HEAD' || base === '@') id = m.at || null;
    else if (base === 'ORIG_HEAD') id = m.origHead || null;
    else if (base === 'MERGE_HEAD') id = m.mergeState?.otherId || null;
    else if (base === 'CHERRY_PICK_HEAD') id = m.cherryState?.commitId || null;
    else if (base === 'REVERT_HEAD') id = m.revertState?.commitId || null;
    else if (base in m.tags) id = m.tags[base];
    else if (base in m.branches) id = m.branches[base];
    else if (base in m.remotes) id = m.remotes[base];
    else if (/^[0-9a-f]{4,40}$/i.test(base)) {
      const low = base.toLowerCase();
      if (m.commits[low]) id = low;
      else {
        const hits = Object.keys(m.commits).filter(k => k.startsWith(low));
        if (hits.length === 1) id = hits[0];
      }
    }
  }
  if (!id) return null;

  let pos = 0;
  while (pos < rest.length) {
    const ch = rest[pos];
    if (ch === '~') {
      pos++;
      let numStr = '';
      while (pos < rest.length && /\d/.test(rest[pos])) numStr += rest[pos++];
      const n = numStr === '' ? 1 : Number(numStr);
      for (let k = 0; k < n; k++) {
        const c = m.commits[id];
        if (!c || !c.parents.length) return null;
        id = c.parents[0];
      }
    } else if (ch === '^') {
      pos++;
      let numStr = '';
      while (pos < rest.length && /\d/.test(rest[pos])) numStr += rest[pos++];
      const n = numStr === '' ? 1 : Number(numStr);
      if (n === 0) continue;
      const c = m.commits[id];
      if (!c || n > c.parents.length) return null;
      id = c.parents[n - 1];
    } else {
      return null;
    }
  }
  return id;
}

// Kiểm tra an toàn khi chuyển cây tệp từ curFiles -> nextFiles (giữ phần sửa dở nếu tệp không đổi giữa hai commit).
function checkCheckoutSafety(m, curFiles, nextFiles) {
  const dirty = [];
  const untrackedOverwrite = [];
  const all = new Set([...Object.keys(curFiles), ...Object.keys(nextFiles)]);
  for (const f of [...all].sort()) {
    const cVal = f in curFiles ? curFiles[f] : null;
    const nVal = f in nextFiles ? nextFiles[f] : null;
    if (cVal === nVal) continue;
    const iVal = f in m.index ? m.index[f] : null;
    const wVal = f in m.work ? m.work[f] : null;
    if (cVal === null && wVal !== null && iVal === null) {
      untrackedOverwrite.push(f);
    } else if (wVal !== cVal || iVal !== cVal) {
      dirty.push(f);
    }
  }
  if (dirty.length) {
    return `error: Your local changes to the following files would be overwritten by checkout:\n\t${dirty.join('\n\t')}\nPlease commit your changes or stash them before you switch branches.\nAborting`;
  }
  if (untrackedOverwrite.length) {
    return `error: The following untracked working tree files would be overwritten by checkout:\n\t${untrackedOverwrite.join('\n\t')}\nPlease move or remove them before you switch branches.\nAborting`;
  }
  return null;
}

function applyTreeTransition(m, curFiles, nextFiles) {
  const all = new Set([...Object.keys(curFiles), ...Object.keys(nextFiles)]);
  for (const f of all) {
    const cVal = f in curFiles ? curFiles[f] : null;
    const nVal = f in nextFiles ? nextFiles[f] : null;
    if (cVal === nVal) continue;
    if (nVal === null) {
      delete m.index[f];
      delete m.work[f];
    } else {
      m.index[f] = nVal;
      m.work[f] = nVal;
    }
  }
}

function clearDoing(m) {
  m.doing = '';
  m.mergeState = null;
  m.cherryState = null;
  m.revertState = null;
  m.rebaseState = null;
}

/* ---------- Các lệnh Git cụ thể ---------- */
function cmdInit(m, args) {
  for (const a of args) {
    if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git init ${a}` };
  }
  const existed = m.repo;
  m.repo = true;
  if (!existed) {
    m.head = 'main';
    m.at = '';
  }
  return { code: 0, out: existed ? 'Reinitialized existing Git repository in .git/' : 'Initialized empty Git repository in .git/' };
}

function cmdStatus(m, args) {
  let short = false;
  for (const a of args) {
    if (a === '-s' || a === '--short') short = true;
    else return { code: 1, out: `Phòng lab chưa có lệnh này: git status ${a}` };
  }
  const hFiles = headFiles(m);
  const staged = [];
  const unstaged = [];
  const conflictList = Object.keys(m.conflicts).sort();
  const untracked = getUntracked(m);

  const trackedPaths = new Set([...Object.keys(hFiles), ...Object.keys(m.index)]);
  for (const p of [...trackedPaths].sort()) {
    if (p in m.conflicts) continue;
    const h = p in hFiles ? hFiles[p] : null;
    const idx = p in m.index ? m.index[p] : null;
    const w = p in m.work ? m.work[p] : null;
    if (h === null && idx !== null) staged.push(['new file', 'A', p]);
    else if (h !== null && idx === null) staged.push(['deleted', 'D', p]);
    else if (h !== idx) staged.push(['modified', 'M', p]);

    if (idx !== null) {
      if (w === null) unstaged.push(['deleted', 'D', p]);
      else if (w !== idx) unstaged.push(['modified', 'M', p]);
    }
  }

  if (short) {
    const lines = [];
    const all = new Set([...conflictList, ...staged.map(x => x[2]), ...unstaged.map(x => x[2]), ...untracked]);
    const stMap = Object.fromEntries(staged.map(x => [x[2], x[1]]));
    const unMap = Object.fromEntries(unstaged.map(x => [x[2], x[1]]));
    for (const p of [...all].sort()) {
      if (p in m.conflicts) lines.push(`UU ${p}`);
      else if (untracked.includes(p)) lines.push(`?? ${p}`);
      else lines.push(`${stMap[p] ?? ' '}${unMap[p] ?? ' '} ${p}`);
    }
    return { code: 0, out: lines.join('\n') };
  }

  const out = [];
  if (m.head) out.push(`On branch ${m.head}`);
  else out.push(`HEAD detached at ${m.at.slice(0, 7)}`);

  if (m.head && m.upstream[m.head]) {
    const upName = m.upstream[m.head];
    const upId = m.remotes[upName];
    if (upId && m.at) {
      if (upId === m.at) out.push(`Your branch is up to date with '${upName}'.`);
      else if (isAncestor(m.commits, upId, m.at)) out.push(`Your branch is ahead of '${upName}'.\n  (use "git push" to publish your local commits)`);
      else if (isAncestor(m.commits, m.at, upId)) out.push(`Your branch is behind '${upName}', and can be fast-forwarded.\n  (use "git pull" to update your local branch)`);
      else out.push(`Your branch and '${upName}' have diverged.`);
    }
  }

  if (m.doing === 'merge') {
    out.push(conflictList.length ? 'You have unmerged paths.\n  (fix conflicts and run "git commit")\n  (use "git merge --abort" to abort the merge)' : 'All conflicts fixed but you are still merging.\n  (use "git commit" to conclude merge)');
  } else if (m.doing === 'rebase') {
    out.push(`interactive rebase in progress; onto ${m.rebaseState?.onto?.slice(0, 7) ?? ''}`);
    out.push('  (fix conflicts and then run "git rebase --continue")\n  (use "git rebase --abort" to check out the original branch)');
  } else if (m.doing === 'cherry-pick') {
    out.push('You are currently cherry-picking.\n  (fix conflicts and run "git commit")\n  (use "git cherry-pick --abort" to cancel)');
  } else if (m.doing === 'revert') {
    out.push('You are currently reverting a commit.\n  (fix conflicts and run "git commit")\n  (use "git revert --abort" to cancel)');
  }

  if (!m.at) out.push('\nNo commits yet');

  if (staged.length) {
    out.push('\nChanges to be committed:\n  (use "git restore --staged <file>..." to unstage)');
    for (const [label, , p] of staged) out.push(`\t${(label + ':').padEnd(12)}${p}`);
  }
  if (conflictList.length) {
    out.push('\nUnmerged paths:\n  (use "git add <file>..." to mark resolution)');
    for (const p of conflictList) out.push(`\tboth modified:   ${p}`);
  }
  if (unstaged.length) {
    out.push('\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)');
    for (const [label, , p] of unstaged) out.push(`\t${(label + ':').padEnd(12)}${p}`);
  }
  if (untracked.length) {
    out.push('\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)');
    for (const p of untracked) out.push(`\t${p}`);
  }
  if (!staged.length && !conflictList.length && !unstaged.length && !untracked.length) {
    out.push('\nnothing to commit, working tree clean');
  } else if (!staged.length && !conflictList.length) {
    if (!unstaged.length && untracked.length) out.push('\nnothing added to commit but untracked files present (use "git add" to track)');
    else if (unstaged.length) out.push('\nno changes added to commit (use "git add" and/or "git commit -a")');
  }
  return { code: 0, out: out.join('\n') };
}

function cmdAdd(m, args) {
  let all = false;
  const paths = [];
  for (const a of args) {
    if (a === '-A' || a === '--all') all = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git add ${a}` };
    else paths.push(a);
  }
  if (!all && !paths.length) return { code: 1, out: 'Nothing specified, nothing added.' };

  const stageAll = () => {
    for (const p of Object.keys(m.conflicts)) {
      delete m.conflicts[p];
      if (p in m.work) m.index[p] = m.work[p];
      else delete m.index[p];
    }
    for (const p of Object.keys(m.index)) {
      if (!(p in m.work)) delete m.index[p];
      else m.index[p] = m.work[p];
    }
    for (const p of Object.keys(m.work)) {
      if (!(p in m.index) && !isPathIgnored(m, p)) m.index[p] = m.work[p];
    }
  };

  if (all) { stageAll(); return { code: 0, out: '' }; }

  for (const raw of paths) {
    if (raw === '.' || raw === './') { stageAll(); continue; }
    const p = cleanPath(raw);
    const matchesWork = Object.keys(m.work).filter(k => k === p || k.startsWith(`${p}/`));
    const matchesIdx = Object.keys(m.index).filter(k => k === p || k.startsWith(`${p}/`));
    const matchesConf = Object.keys(m.conflicts).filter(k => k === p || k.startsWith(`${p}/`));
    const matched = new Set([...matchesWork, ...matchesIdx, ...matchesConf]);
    if (!matched.size) return { code: 128, out: `fatal: pathspec '${raw}' did not match any files` };

    for (const f of matched) {
      if (f in m.conflicts) {
        delete m.conflicts[f];
        if (f in m.work) m.index[f] = m.work[f];
        else delete m.index[f];
      } else if (f in m.index) {
        if (f in m.work) m.index[f] = m.work[f];
        else delete m.index[f];
      } else if (f in m.work) {
        if (isPathIgnored(m, f)) {
          if (f === p) {
            return { code: 1, out: `The following paths are ignored by one of your .gitignore files:\n${f}` };
          }
          continue;
        }
        m.index[f] = m.work[f];
      }
    }
  }
  return { code: 0, out: '' };
}

function cmdRm(m, args) {
  let cached = false;
  const paths = [];
  for (const a of args) {
    if (a === '--cached') cached = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git rm ${a}` };
    else paths.push(a);
  }
  if (!paths.length) return { code: 129, out: 'usage: git rm [--cached] <file>...' };
  const removed = [];
  for (const raw of paths) {
    const p = cleanPath(raw);
    if (!(p in m.index) && !(p in m.conflicts)) {
      return { code: 128, out: `fatal: pathspec '${raw}' did not match any files` };
    }
    delete m.index[p];
    delete m.conflicts[p];
    if (!cached) delete m.work[p];
    removed.push(`rm '${p}'`);
  }
  return { code: 0, out: removed.join('\n') };
}

function cmdCommit(world, m, args) {
  let msg = null, all = false, amend = false, noEdit = false, allowEmpty = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-m') {
      if (i + 1 >= args.length) return { code: 129, out: "error: switch `m' requires a value" };
      msg = msg == null ? args[++i] : `${msg}\n\n${args[++i]}`;
    } else if (a.startsWith('-m') && a.length > 2) {
      const v = a.slice(2);
      msg = msg == null ? v : `${msg}\n\n${v}`;
    } else if (a === '-a' || a === '--all') all = true;
    else if (a === '-am' || a === '-ma') {
      all = true;
      if (i + 1 >= args.length) return { code: 129, out: "error: switch `m' requires a value" };
      msg = args[++i];
    } else if (a === '--amend') amend = true;
    else if (a === '--no-edit') noEdit = true;
    else if (a === '--allow-empty') allowEmpty = true;
    else return { code: 1, out: `Phòng lab chưa có lệnh này: git commit ${a}` };
  }

  if (amend && !m.at) return { code: 128, out: 'fatal: You have nothing to amend.' };
  if (amend && m.doing === 'merge') return { code: 128, out: 'fatal: You are in the middle of a merge -- cannot amend.' };

  if (all) {
    // Git thật: -a cập nhật tất cả tệp đang theo dõi, kể cả tệp đang xung đột (kể cả còn dấu xung đột!).
    for (const p of Object.keys(m.conflicts)) {
      delete m.conflicts[p];
      if (p in m.work) m.index[p] = m.work[p];
      else delete m.index[p];
    }
    for (const p of Object.keys(m.index)) {
      if (p in m.work) m.index[p] = m.work[p];
      else delete m.index[p];
    }
  }

  if (Object.keys(m.conflicts).length > 0) {
    return { code: 128, out: 'error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use \'git add/rm <file>\'\nhint: as appropriate to mark resolution and make a commit.\nfatal: Exiting because of an unresolved conflict.' };
  }

  const hFiles = headFiles(m);
  let parents = m.at ? [m.at] : [];
  let commitMsg = msg;
  let reflogAction = m.at ? 'commit' : 'commit (initial)';

  if (amend) {
    const cur = m.commits[m.at];
    parents = [...cur.parents];
    if (commitMsg == null) commitMsg = cur.fullMsg;
    m.origHead = m.at;
    reflogAction = 'commit (amend)';
  } else if (m.doing === 'merge' && m.mergeState) {
    parents = [m.at, m.mergeState.otherId];
    if (commitMsg == null) commitMsg = m.mergeState.msg;
    reflogAction = 'commit (merge)';
  } else if (m.doing === 'cherry-pick' && m.cherryState) {
    if (commitMsg == null) commitMsg = m.cherryState.msg;
  } else if (m.doing === 'revert' && m.revertState) {
    if (commitMsg == null) commitMsg = m.revertState.msg;
  } else {
    if (!allowEmpty) {
      if (!m.at && Object.keys(m.index).length === 0) {
        const st = cmdStatus(m, []);
        return { code: 1, out: st.out };
      }
      if (m.at && sameFiles(m.index, hFiles)) {
        const st = cmdStatus(m, []);
        return { code: 1, out: st.out };
      }
    }
  }

  if (commitMsg == null) {
    if (noEdit && m.at) commitMsg = m.commits[m.at].fullMsg;
    else return { code: 1, out: 'Aborting commit due to empty commit message.' };
  }
  if (!String(commitMsg).trim()) return { code: 1, out: 'Aborting commit due to empty commit message.' };

  const id = createCommit(world, m, { msg: commitMsg, parents, files: m.index });
  m.at = id;
  if (m.head) m.branches[m.head] = id;
  clearDoing(m);
  pushReflog(m, id, reflogAction, firstLine(commitMsg));

  const label = m.head ? (parents.length === 0 ? `${m.head} (root-commit)` : m.head) : 'detached HEAD';
  return { code: 0, out: `[${label} ${id.slice(0, 7)}] ${firstLine(commitMsg)}` };
}

function cmdLog(m, args) {
  let oneline = false, graph = false, all = false, maxCount = Infinity;
  let rangeA = null, rangeB = null;
  const revs = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--oneline') oneline = true;
    else if (a === '--graph') graph = true;
    else if (a === '--all') all = true;
    else if (a === '-n') {
      if (i + 1 >= args.length || !/^\d+$/.test(args[i + 1])) return { code: 129, out: "error: switch `n' requires a number" };
      maxCount = Number(args[++i]);
    } else if (/^-\d+$/.test(a)) maxCount = Number(a.slice(1));
    else if (a.startsWith('-n') && /^\d+$/.test(a.slice(2))) maxCount = Number(a.slice(2));
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git log ${a}` };
    else if (a.includes('..')) {
      const [left, right] = a.split('..');
      rangeA = left || 'HEAD';
      rangeB = right || 'HEAD';
    } else revs.push(a);
  }

  let startIds = [];
  let exclude = new Set();
  if (rangeA !== null) {
    const idA = resolveRev(m, rangeA);
    const idB = resolveRev(m, rangeB);
    if (!idA) return { code: 128, out: `fatal: bad revision '${rangeA}'` };
    if (!idB) return { code: 128, out: `fatal: bad revision '${rangeB}'` };
    exclude = getAncestors(m.commits, idA);
    startIds = [idB];
  } else if (all) {
    startIds = [...new Set([m.at, ...Object.values(m.branches), ...Object.values(m.remotes), ...Object.values(m.tags)].filter(Boolean))];
  } else if (revs.length) {
    for (const r of revs) {
      const id = resolveRev(m, r);
      if (!id) return { code: 128, out: `fatal: bad revision '${r}'` };
      startIds.push(id);
    }
  } else {
    if (!m.at) return { code: 128, out: `fatal: your current branch '${m.head || 'main'}' does not have any commits yet` };
    startIds = [m.at];
  }

  const visited = new Set();
  const list = [];
  const stack = [...startIds];
  while (stack.length) {
    const id = stack.pop();
    if (!id || visited.has(id) || exclude.has(id) || !m.commits[id]) continue;
    visited.add(id);
    list.push(m.commits[id]);
    for (const p of m.commits[id].parents) stack.push(p);
  }
  list.sort((a, b) => b.time - a.time);
  const shown = list.slice(0, maxCount);

  const decoFor = id => {
    const parts = [];
    if (m.at === id) {
      if (m.head && m.branches[m.head] === id) parts.push(`HEAD -> ${m.head}`);
      else parts.push('HEAD');
    }
    for (const [b, bid] of Object.entries(m.branches).sort()) {
      if (bid === id && !(m.at === id && m.head === b)) parts.push(b);
    }
    for (const [r, rid] of Object.entries(m.remotes).sort()) {
      if (rid === id) parts.push(r);
    }
    for (const [t, tid] of Object.entries(m.tags).sort()) {
      if (tid === id) parts.push(`tag: ${t}`);
    }
    return parts.length ? ` (${parts.join(', ')})` : '';
  };

  if (oneline) {
    return {
      code: 0,
      out: shown.map(c => `${graph ? '* ' : ''}${c.id.slice(0, 7)}${decoFor(c.id)} ${c.msg}`).join('\n'),
    };
  }
  return {
    code: 0,
    out: shown.map(c => `${graph ? '* ' : ''}commit ${c.id}${decoFor(c.id)}\nAuthor: ${c.author} <${c.author}@quan.example>\n\n    ${c.msg}`).join('\n\n'),
  };
}

function cmdShow(m, args) {
  let rev = 'HEAD';
  for (const a of args) {
    if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git show ${a}` };
    rev = a;
  }
  const id = resolveRev(m, rev);
  if (!id) return { code: 128, out: `fatal: bad revision '${rev}'` };
  const c = m.commits[id];
  const parentFiles = c.parents.length && m.commits[c.parents[0]] ? m.commits[c.parents[0]].files : {};
  const diff = diffTrees(parentFiles, c.files);
  return {
    code: 0,
    out: `commit ${c.id}\nAuthor: ${c.author} <${c.author}@quan.example>\n\n    ${c.msg}${diff ? `\n\n${diff}` : ''}`,
  };
}

function cmdDiff(m, args) {
  let staged = false;
  const positional = [];
  for (const a of args) {
    if (a === '--staged' || a === '--cached') staged = true;
    else if (a === '--') continue;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git diff ${a}` };
    else positional.push(a);
  }
  if (staged) {
    const rev = positional[0] ? resolveRev(m, positional[0]) : m.at;
    const base = rev && m.commits[rev] ? m.commits[rev].files : {};
    return { code: 0, out: diffTrees(base, m.index) };
  }
  if (positional.length === 2) {
    const idA = resolveRev(m, positional[0]);
    const idB = resolveRev(m, positional[1]);
    if (idA && idB) return { code: 0, out: diffTrees(m.commits[idA].files, m.commits[idB].files) };
  }
  if (positional.length === 1) {
    const idA = resolveRev(m, positional[0]);
    if (idA) return { code: 0, out: diffTrees(m.commits[idA].files, m.work) };
    // Đường dẫn tệp cụ thể
    const p = cleanPath(positional[0]);
    const wTracked = {};
    for (const k of Object.keys(m.index)) if (k in m.work) wTracked[k] = m.work[k];
    return { code: 0, out: diffTrees(m.index, wTracked, [p]) };
  }
  const wTracked = {};
  for (const k of Object.keys(m.index)) if (k in m.work) wTracked[k] = m.work[k];
  return { code: 0, out: diffTrees(m.index, wTracked) };
}

function cmdReflog(m, args) {
  let maxCount = Infinity;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-n' && i + 1 < args.length) maxCount = Number(args[++i]);
    else if (/^-\d+$/.test(a)) maxCount = Number(a.slice(1));
    else if (a === 'show' || a === 'HEAD') continue;
    else return { code: 1, out: `Phòng lab chưa có lệnh này: git reflog ${a}` };
  }
  return {
    code: 0,
    out: m.reflog.slice(0, maxCount).map((e, i) => `${e.id.slice(0, 7)} HEAD@{${i}}: ${e.action}: ${e.msg}`).join('\n'),
  };
}

function cmdTag(m, args) {
  let del = false;
  const pos = [];
  for (const a of args) {
    if (a === '-d' || a === '--delete') del = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git tag ${a}` };
    else pos.push(a);
  }
  if (!pos.length && !del) return { code: 0, out: Object.keys(m.tags).sort().join('\n') };
  if (del) {
    const out = [];
    for (const name of pos) {
      if (!(name in m.tags)) return { code: 1, out: `error: tag '${name}' not found.` };
      const id = m.tags[name];
      delete m.tags[name];
      out.push(`Deleted tag '${name}' (was ${id.slice(0, 7)})`);
    }
    return { code: 0, out: out.join('\n') };
  }
  const name = pos[0];
  if (name in m.tags) return { code: 128, out: `fatal: tag '${name}' already exists` };
  const target = pos[1] ? resolveRev(m, pos[1]) : m.at;
  if (!target) return { code: 128, out: `fatal: Failed to resolve '${pos[1] ?? 'HEAD'}' as a valid ref.` };
  m.tags[name] = target;
  return { code: 0, out: '' };
}

function cmdRestore(m, args) {
  let staged = false, worktree = false, sourceSpec = null, ours = false, theirs = false;
  const paths = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--staged' || a === '-S') staged = true;
    else if (a === '--worktree' || a === '-W') worktree = true;
    else if (a === '--ours') ours = true;
    else if (a === '--theirs') theirs = true;
    else if (a.startsWith('--source=')) sourceSpec = a.slice(9);
    else if (a === '-s' || a === '--source') {
      if (i + 1 >= args.length) return { code: 129, out: 'error: option requires a value' };
      sourceSpec = args[++i];
    } else if (a === '--') {
      paths.push(...args.slice(i + 1));
      break;
    } else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git restore ${a}` };
    else paths.push(a);
  }
  if (!paths.length) return { code: 128, out: 'fatal: you must specify path(s) to restore' };
  if (ours && theirs) return { code: 128, out: 'fatal: --ours cannot be used with --theirs' };
  if (!staged && !worktree) worktree = true;

  let srcFiles = null;
  if (sourceSpec !== null) {
    const id = resolveRev(m, sourceSpec);
    if (!id) return { code: 128, out: `fatal: could not resolve ${sourceSpec}` };
    srcFiles = m.commits[id].files;
  }

  for (const raw of paths) {
    const targets = raw === '.'
      ? [...new Set([...Object.keys(m.index), ...Object.keys(m.conflicts), ...Object.keys(srcFiles ?? headFiles(m))])]
      : [cleanPath(raw)];

    for (const p of targets) {
      const hFiles = headFiles(m);
      if (ours || theirs) {
        if (!(p in m.conflicts)) return { code: 1, out: `error: path '${p}' does not have ${ours ? 'our' : 'their'} version` };
        const val = ours ? m.conflicts[p].ours : m.conflicts[p].theirs;
        if (val == null) delete m.work[p];
        else m.work[p] = val;
        continue;
      }

      if (staged) {
        const from = srcFiles ?? hFiles;
        const known = (p in from) || (p in m.index) || (p in m.conflicts);
        if (!known) return { code: 1, out: `error: pathspec '${raw}' did not match any file(s) known to git` };
        delete m.conflicts[p];
        if (p in from) m.index[p] = from[p];
        else delete m.index[p];
      }

      if (worktree) {
        if (srcFiles !== null) {
          if (!(p in srcFiles)) return { code: 1, out: `error: pathspec '${raw}' did not match any file(s) known to git` };
          m.work[p] = srcFiles[p];
        } else if (staged) {
          // --staged --worktree lấy cả hai từ HEAD
          if (p in hFiles) m.work[p] = hFiles[p];
          else delete m.work[p];
        } else {
          if (p in m.conflicts) return { code: 1, out: `error: path '${p}' is unmerged` };
          if (!(p in m.index)) return { code: 1, out: `error: pathspec '${raw}' did not match any file(s) known to git` };
          m.work[p] = m.index[p];
        }
      }
    }
  }
  return { code: 0, out: '' };
}

function cmdReset(m, args) {
  let mode = null; // null | 'soft' | 'mixed' | 'hard'
  let dashDash = false;
  const before = [], after = [];
  for (const a of args) {
    if (dashDash) { after.push(a); continue; }
    if (a === '--') { dashDash = true; continue; }
    if (a === '--soft') mode = 'soft';
    else if (a === '--mixed') mode = 'mixed';
    else if (a === '--hard') mode = 'hard';
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git reset ${a}` };
    else before.push(a);
  }

  // Phân biệt dạng đường dẫn (git reset [rev] [--] <file>...) và dạng commit.
  let revSpec = null;
  let paths = [...after];
  if (before.length) {
    const firstIsRev = resolveRev(m, before[0]) !== null;
    if (firstIsRev && !dashDash) {
      revSpec = before[0];
      paths.unshift(...before.slice(1));
    } else if (dashDash && before.length === 1) {
      revSpec = before[0];
    } else {
      paths.unshift(...before);
    }
  }

  if (paths.length) {
    if (mode === 'soft' || mode === 'hard') return { code: 128, out: `fatal: Cannot do ${mode} reset with paths.` };
    const id = revSpec ? resolveRev(m, revSpec) : m.at;
    if (revSpec && !id) return { code: 128, out: `fatal: ambiguous argument '${revSpec}': unknown revision` };
    const from = id && m.commits[id] ? m.commits[id].files : {};
    for (const raw of paths) {
      const p = cleanPath(raw);
      delete m.conflicts[p];
      if (p in from) m.index[p] = from[p];
      else delete m.index[p];
    }
    return { code: 0, out: '' };
  }

  const effMode = mode ?? 'mixed';
  const targetStr = revSpec ?? 'HEAD';
  const targetId = revSpec ? resolveRev(m, revSpec) : m.at;
  if (!targetId) return { code: 128, out: `fatal: ambiguous argument '${targetStr}': unknown revision` };

  const prevTracked = new Set([...Object.keys(m.index), ...Object.keys(m.conflicts), ...Object.keys(headFiles(m))]);
  m.origHead = m.at;
  m.at = targetId;
  if (m.head) m.branches[m.head] = targetId;
  if (m.doing !== 'rebase' || effMode === 'hard') clearDoing(m);
  else clearDoing(m);
  pushReflog(m, targetId, 'reset', `moving to ${targetStr}`);

  const targetFiles = m.commits[targetId].files;
  if (effMode === 'mixed' || effMode === 'hard') {
    m.index = cloneObj(targetFiles);
    m.conflicts = {};
  }
  if (effMode === 'hard') {
    for (const f of prevTracked) {
      if (!(f in targetFiles)) delete m.work[f];
    }
    for (const [f, txt] of Object.entries(targetFiles)) m.work[f] = txt;
    return { code: 0, out: `HEAD is now at ${targetId.slice(0, 7)} ${m.commits[targetId].msg}` };
  }
  return { code: 0, out: '' };
}

function cmdRevert(world, m, args) {
  let noEdit = false, abort = false;
  const pos = [];
  for (const a of args) {
    if (a === '--no-edit') noEdit = true;
    else if (a === '--abort') abort = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git revert ${a}` };
    else pos.push(a);
  }
  if (abort) {
    if (m.doing !== 'revert') return { code: 128, out: 'error: no cherry-pick or revert in progress' };
    const h = headFiles(m);
    for (const f of Object.keys(m.conflicts)) {
      if (f in h) m.work[f] = h[f];
      else delete m.work[f];
    }
    m.index = cloneObj(h);
    m.conflicts = {};
    clearDoing(m);
    return { code: 0, out: '' };
  }
  if (!pos.length) return { code: 129, out: 'usage: git revert [--no-edit] <commit>' };
  const targetId = resolveRev(m, pos[0]);
  if (!targetId) return { code: 128, out: `fatal: bad revision '${pos[0]}'` };
  const c = m.commits[targetId];
  const parentFiles = c.parents.length && m.commits[c.parents[0]] ? m.commits[c.parents[0]].files : {};
  const hFiles = headFiles(m);
  if (!sameFiles(m.index, hFiles)) return { code: 1, out: 'error: your local changes would be overwritten by revert.' };

  const res = mergeTrees(c.files, hFiles, parentFiles, 'HEAD', `parent of ${c.id.slice(0, 7)} (${c.msg})`);
  const revertMsg = `Revert "${c.msg}"`;
  if (Object.keys(res.conflicts).length) {
    applyTreeTransition(m, hFiles, res.merged);
    for (const f of Object.keys(res.conflicts)) delete m.index[f];
    m.conflicts = res.conflicts;
    m.doing = 'revert';
    m.revertState = { commitId: targetId, msg: revertMsg };
    return { code: 1, out: [...res.notices, `error: could not revert ${c.id.slice(0, 7)}... ${c.msg}`].join('\n') };
  }

  applyTreeTransition(m, hFiles, res.merged);
  const newId = createCommit(world, m, { msg: revertMsg, parents: [m.at], files: m.index });
  m.at = newId;
  if (m.head) m.branches[m.head] = newId;
  pushReflog(m, newId, 'revert', revertMsg);
  return { code: 0, out: `[${m.head || 'detached HEAD'} ${newId.slice(0, 7)}] ${revertMsg}` };
}

function cmdBranch(m, args) {
  let del = false, forceDel = false, force = false, move = false, mergedOnly = false, vv = false;
  const pos = [];
  for (const a of args) {
    if (a === '-d' || a === '--delete') del = true;
    else if (a === '-D') { del = true; forceDel = true; }
    else if (a === '-f' || a === '--force') force = true;
    else if (a === '-m' || a === '--move') move = true;
    else if (a === '--merged') mergedOnly = true;
    else if (a === '-vv' || a === '-v') vv = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git branch ${a}` };
    else pos.push(a);
  }

  if (del) {
    if (!pos.length) return { code: 128, out: 'fatal: branch name required' };
    const out = [];
    for (const name of pos) {
      if (name === m.head) return { code: 1, out: `error: cannot delete branch '${name}' used by worktree` };
      if (!(name in m.branches)) return { code: 1, out: `error: branch '${name}' not found` };
      const tip = m.branches[name];
      const upId = m.upstream[name] ? m.remotes[m.upstream[name]] : null;
      if (!forceDel && !isAncestor(m.commits, tip, m.at) && !(upId && isAncestor(m.commits, tip, upId))) {
        return { code: 1, out: `error: the branch '${name}' is not fully merged\nhint: If you are sure you want to delete it, run 'git branch -D ${name}'` };
      }
      delete m.branches[name];
      delete m.upstream[name];
      out.push(`Deleted branch ${name} (was ${tip.slice(0, 7)}).`);
    }
    return { code: 0, out: out.join('\n') };
  }

  if (move) {
    let oldName, newName;
    if (pos.length === 1) { oldName = m.head; newName = pos[0]; }
    else if (pos.length === 2) { [oldName, newName] = pos; }
    else return { code: 128, out: 'fatal: too many arguments for rename' };
    if (!oldName || !(oldName in m.branches)) return { code: 128, out: `fatal: no branch named '${oldName}'` };
    if (newName in m.branches && newName !== oldName) return { code: 128, out: `fatal: a branch named '${newName}' already exists` };
    m.branches[newName] = m.branches[oldName];
    if (newName !== oldName) delete m.branches[oldName];
    if (m.upstream[oldName]) { m.upstream[newName] = m.upstream[oldName]; if (newName !== oldName) delete m.upstream[oldName]; }
    if (m.head === oldName) m.head = newName;
    return { code: 0, out: '' };
  }

  if (!pos.length || mergedOnly) {
    const refId = mergedOnly && pos[0] ? resolveRev(m, pos[0]) : m.at;
    if (mergedOnly && pos[0] && !refId) return { code: 128, out: `fatal: malformed object name ${pos[0]}` };
    const names = Object.keys(m.branches).sort();
    const lines = [];
    for (const b of names) {
      if (mergedOnly && !isAncestor(m.commits, m.branches[b], refId)) continue;
      const star = b === m.head ? '* ' : '  ';
      if (vv) {
        const id = m.branches[b];
        const up = m.upstream[b] ? `[${m.upstream[b]}] ` : '';
        lines.push(`${star}${b.padEnd(14)} ${id.slice(0, 7)} ${up}${m.commits[id]?.msg ?? ''}`);
      } else {
        lines.push(`${star}${b}`);
      }
    }
    return { code: 0, out: lines.join('\n') };
  }

  const name = pos[0];
  const target = pos[1] ? resolveRev(m, pos[1]) : m.at;
  if (!target) return { code: 128, out: `fatal: not a valid object name: '${pos[1] ?? 'HEAD'}'` };
  if (force && name === m.head) return { code: 128, out: `fatal: cannot force update the branch '${name}' used by worktree` };
  if (!force && (name in m.branches)) return { code: 128, out: `fatal: a branch named '${name}' already exists` };
  m.branches[name] = target;
  return { code: 0, out: '' };
}

function switchTo(m, { branch = null, create = false, detach = false, targetSpec = null }) {
  if (Object.keys(m.conflicts).length) {
    return { code: 1, out: 'error: you need to resolve your current index first' };
  }
  const fromLabel = m.head || m.at;

  if (create) {
    if (!branch) return { code: 128, out: 'fatal: missing branch name' };
    if (branch in m.branches) return { code: 128, out: `fatal: a branch named '${branch}' already exists` };
    const targetId = targetSpec ? resolveRev(m, targetSpec) : m.at;
    if (!targetId) return { code: 128, out: `fatal: invalid reference: ${targetSpec ?? 'HEAD'}` };
    const curFiles = headFiles(m);
    const nextFiles = m.commits[targetId].files;
    const err = checkCheckoutSafety(m, curFiles, nextFiles);
    if (err) return { code: 1, out: err };
    applyTreeTransition(m, curFiles, nextFiles);
    m.branches[branch] = targetId;
    m.head = branch;
    m.at = targetId;
    pushReflog(m, targetId, 'checkout', `moving from ${fromLabel} to ${branch}`);
    return { code: 0, out: `Switched to a new branch '${branch}'` };
  }

  if (detach) {
    const targetId = targetSpec ? resolveRev(m, targetSpec) : m.at;
    if (!targetId) return { code: 128, out: `fatal: invalid reference: ${targetSpec ?? 'HEAD'}` };
    const curFiles = headFiles(m);
    const nextFiles = m.commits[targetId].files;
    const err = checkCheckoutSafety(m, curFiles, nextFiles);
    if (err) return { code: 1, out: err };
    applyTreeTransition(m, curFiles, nextFiles);
    m.head = '';
    m.at = targetId;
    pushReflog(m, targetId, 'checkout', `moving from ${fromLabel} to ${targetId}`);
    return { code: 0, out: `HEAD is now at ${targetId.slice(0, 7)} ${m.commits[targetId].msg}` };
  }

  // Chuyển sang nhánh có sẵn
  if (!(branch in m.branches)) return { code: 128, out: `fatal: invalid reference: ${branch}` };
  if (m.head === branch) return { code: 0, out: `Already on '${branch}'` };
  const targetId = m.branches[branch];
  const curFiles = headFiles(m);
  const nextFiles = m.commits[targetId].files;
  const err = checkCheckoutSafety(m, curFiles, nextFiles);
  if (err) return { code: 1, out: err };
  applyTreeTransition(m, curFiles, nextFiles);
  m.head = branch;
  m.at = targetId;
  pushReflog(m, targetId, 'checkout', `moving from ${fromLabel} to ${branch}`);
  return { code: 0, out: `Switched to branch '${branch}'` };
}

function cmdSwitch(m, args) {
  let create = false, detach = false;
  const pos = [];
  for (const a of args) {
    if (a === '-c' || a === '--create') create = true;
    else if (a === '-d' || a === '--detach') detach = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git switch ${a}` };
    else pos.push(a);
  }
  if (create) return switchTo(m, { branch: pos[0], create: true, targetSpec: pos[1] ?? null });
  if (detach) return switchTo(m, { detach: true, targetSpec: pos[0] ?? 'HEAD' });
  if (!pos.length) return { code: 128, out: 'fatal: missing branch or commit argument' };
  return switchTo(m, { branch: pos[0] });
}

function cmdCheckout(m, args) {
  const ddIdx = args.indexOf('--');
  if (ddIdx !== -1) {
    const before = args.slice(0, ddIdx);
    const paths = args.slice(ddIdx + 1);
    if (!paths.length) return { code: 128, out: 'fatal: you must specify path(s)' };
    if (before.length > 1) return { code: 1, out: `Phòng lab chưa có lệnh này: git checkout ${before.join(' ')}` };
    let srcFiles = null;
    if (before.length === 1) {
      const id = resolveRev(m, before[0]);
      if (!id) return { code: 128, out: `fatal: invalid reference: ${before[0]}` };
      srcFiles = m.commits[id].files;
    }
    for (const raw of paths) {
      const p = cleanPath(raw);
      if (srcFiles !== null) {
        if (!(p in srcFiles)) return { code: 1, out: `error: pathspec '${raw}' did not match any file(s) known to git` };
        delete m.conflicts[p];
        m.index[p] = srcFiles[p];
        m.work[p] = srcFiles[p];
      } else {
        if (p in m.conflicts) return { code: 1, out: `error: path '${p}' is unmerged` };
        if (!(p in m.index)) return { code: 1, out: `error: pathspec '${raw}' did not match any file(s) known to git` };
        m.work[p] = m.index[p];
      }
    }
    return { code: 0, out: '' };
  }

  let create = false;
  const pos = [];
  for (const a of args) {
    if (a === '-b') create = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git checkout ${a}` };
    else pos.push(a);
  }
  if (create) return switchTo(m, { branch: pos[0], create: true, targetSpec: pos[1] ?? null });
  if (!pos.length) return { code: 128, out: 'fatal: missing branch or commit' };
  if (pos[0] in m.branches) return switchTo(m, { branch: pos[0] });
  if (resolveRev(m, pos[0])) return switchTo(m, { detach: true, targetSpec: pos[0] });
  return { code: 1, out: `error: pathspec '${pos[0]}' did not match any file(s) known to git` };
}

function performMerge(world, m, { otherId, revLabel, conflictLabel, defaultMsg, noFf = false, customMsg = null }) {
  if (m.doing) return { code: 128, out: `fatal: You have not concluded your ${m.doing}.` };
  if (Object.keys(m.conflicts).length) return { code: 128, out: 'error: Merging is not possible because you have unmerged files.' };

  if (isAncestor(m.commits, otherId, m.at)) {
    return { code: 0, out: 'Already up to date.' };
  }

  const hFiles = headFiles(m);
  const oFiles = m.commits[otherId].files;

  if (!noFf && isAncestor(m.commits, m.at, otherId)) {
    const err = checkCheckoutSafety(m, hFiles, oFiles);
    if (err) return { code: 1, out: err };
    const oldId = m.at;
    applyTreeTransition(m, hFiles, oFiles);
    m.origHead = oldId;
    m.at = otherId;
    if (m.head) m.branches[m.head] = otherId;
    pushReflog(m, otherId, `merge ${revLabel}`, 'Fast-forward');
    return { code: 0, out: `Updating ${oldId.slice(0, 7)}..${otherId.slice(0, 7)}\nFast-forward` };
  }

  const baseId = findMergeBase(m.commits, m.at, otherId);
  const baseFiles = baseId && m.commits[baseId] ? m.commits[baseId].files : {};
  const err = checkCheckoutSafety(m, hFiles, oFiles);
  if (err && !sameFiles(m.index, hFiles)) return { code: 1, out: err };

  const res = mergeTrees(baseFiles, hFiles, oFiles, 'HEAD', conflictLabel);
  const mergeMsg = customMsg ?? defaultMsg;

  if (Object.keys(res.conflicts).length) {
    applyTreeTransition(m, hFiles, res.merged);
    for (const f of Object.keys(res.conflicts)) delete m.index[f];
    m.conflicts = res.conflicts;
    m.doing = 'merge';
    m.mergeState = { otherId, otherLabel: conflictLabel, msg: mergeMsg };
    return { code: 1, out: [...res.notices, 'Automatic merge failed; fix conflicts and then commit the result.'].join('\n') };
  }

  applyTreeTransition(m, hFiles, res.merged);
  m.origHead = m.at;
  const newId = createCommit(world, m, { msg: mergeMsg, parents: [m.at, otherId], files: m.index });
  m.at = newId;
  if (m.head) m.branches[m.head] = newId;
  pushReflog(m, newId, `merge ${revLabel}`, 'Merge made by the \'ort\' strategy.');
  return { code: 0, out: [...res.notices, 'Merge made by the \'ort\' strategy.'].join('\n') };
}

function cmdMerge(world, m, args) {
  let noFf = false, noEdit = false, abort = false, customMsg = null;
  const pos = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--no-ff') noFf = true;
    else if (a === '--no-edit') noEdit = true;
    else if (a === '--abort') abort = true;
    else if (a === '-m') {
      if (i + 1 >= args.length) return { code: 129, out: "error: switch `m' requires a value" };
      customMsg = args[++i];
    } else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git merge ${a}` };
    else pos.push(a);
  }
  if (abort) {
    if (m.doing !== 'merge') return { code: 128, out: 'fatal: There is no merge to abort (MERGE_HEAD missing).' };
    const h = headFiles(m);
    const prevTracked = new Set([...Object.keys(m.index), ...Object.keys(m.conflicts)]);
    for (const f of prevTracked) {
      if (f in h) m.work[f] = h[f];
      else delete m.work[f];
    }
    for (const [f, txt] of Object.entries(h)) m.work[f] = txt;
    m.index = cloneObj(h);
    m.conflicts = {};
    clearDoing(m);
    return { code: 0, out: '' };
  }
  if (!pos.length) return { code: 128, out: 'fatal: specify a branch or commit to merge' };
  const rev = pos[0];
  const otherId = resolveRev(m, rev);
  if (!otherId) return { code: 1, out: `merge: ${rev} - not something we can merge` };

  const into = m.head && m.head !== 'main' && m.head !== 'master' ? ` into ${m.head}` : '';
  const defaultMsg = (rev in m.remotes
    ? `Merge remote-tracking branch '${rev}'`
    : rev in m.branches
      ? `Merge branch '${rev}'`
      : `Merge commit '${otherId}'`) + into;

  return performMerge(world, m, { otherId, revLabel: rev, conflictLabel: rev, defaultMsg, noFf, customMsg });
}

/* ---------- Remote: clone, remote, fetch, pull, push ---------- */
function cmdRemote(m, args) {
  if (!args.length) return { code: 0, out: Object.keys(m.remoteUrls).sort().join('\n') };
  if (args[0] === '-v' || args[0] === '--verbose') {
    const lines = [];
    for (const [name, url] of Object.entries(m.remoteUrls).sort()) {
      lines.push(`${name}\t${url} (fetch)`);
      lines.push(`${name}\t${url} (push)`);
    }
    return { code: 0, out: lines.join('\n') };
  }
  if (args[0] === 'add') {
    if (args.length !== 3) return { code: 129, out: 'usage: git remote add <name> <url>' };
    const [, name, url] = args;
    if (name in m.remoteUrls) return { code: 3, out: `error: remote ${name} already exists.` };
    m.remoteUrls[name] = url;
    return { code: 0, out: '' };
  }
  return { code: 1, out: `Phòng lab chưa có lệnh này: git remote ${args[0]}` };
}

function cmdClone(world, m, args) {
  const pos = [];
  for (const a of args) {
    if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git clone ${a}` };
    else pos.push(a);
  }
  if (!pos.length) return { code: 129, out: 'usage: git clone <url>' };
  if (m.repo) return { code: 128, out: 'fatal: destination path already exists and is not an empty directory.' };
  const url = pos[0];
  m.repo = true;
  m.remoteUrls.origin = url;
  copyReachableCommits(world.server.commits, m.commits, Object.values(world.server.branches));
  for (const [b, id] of Object.entries(world.server.branches)) {
    m.remotes[`origin/${b}`] = id;
  }
  const defBranch = 'main' in world.server.branches ? 'main' : Object.keys(world.server.branches)[0] ?? 'main';
  m.head = defBranch;
  if (defBranch in world.server.branches) {
    const id = world.server.branches[defBranch];
    m.at = id;
    m.branches[defBranch] = id;
    m.upstream[defBranch] = `origin/${defBranch}`;
    const files = m.commits[id].files;
    m.index = cloneObj(files);
    m.work = cloneObj(files);
    pushReflog(m, id, 'clone', `from ${url}`);
  }
  return { code: 0, out: `Cloning into '${stripGitSuffix(url).split('/').pop() || 'repo'}'...\ndone.\n(Phòng lab tự mở thư mục vừa tải về.)` };
}

function doFetch(world, m, { remote = 'origin', prune = false } = {}) {
  if (!(remote in m.remoteUrls)) return { code: 128, out: `fatal: '${remote}' does not appear to be a git repository` };
  const url = stripGitSuffix(m.remoteUrls[remote]);
  copyReachableCommits(world.server.commits, m.commits, Object.values(world.server.branches));
  const lines = [];
  for (const [b, id] of Object.entries(world.server.branches).sort()) {
    const key = `${remote}/${b}`;
    const oldId = m.remotes[key];
    if (oldId !== id) {
      m.remotes[key] = id;
      if (!oldId) lines.push(` * [new branch]      ${b} -> ${key}`);
      else lines.push(`   ${oldId.slice(0, 7)}..${id.slice(0, 7)}  ${b} -> ${key}`);
    }
  }
  if (prune) {
    const prefix = `${remote}/`;
    for (const key of Object.keys(m.remotes)) {
      if (!key.startsWith(prefix)) continue;
      const b = key.slice(prefix.length);
      if (!(b in world.server.branches)) {
        delete m.remotes[key];
        lines.push(` - [deleted]         (none) -> ${key}`);
      }
    }
  }
  return { code: 0, out: lines.length ? `From ${url}\n${lines.join('\n')}` : '' };
}

function cmdFetch(world, m, args) {
  let prune = false, remote = null;
  for (const a of args) {
    if (a === '--prune' || a === '-p') prune = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git fetch ${a}` };
    else if (!remote) remote = a;
    else return { code: 1, out: `Phòng lab chưa có lệnh này: git fetch ${a}` };
  }
  return doFetch(world, m, { remote: remote ?? 'origin', prune });
}

function cmdPush(world, m, args) {
  let setUpstream = false, force = false, forceWithLease = false, del = false;
  const pos = [];
  for (const a of args) {
    if (a === '-u' || a === '--set-upstream') setUpstream = true;
    else if (a === '-f' || a === '--force') force = true;
    else if (a === '--force-with-lease') forceWithLease = true;
    else if (a === '-d' || a === '--delete') del = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git push ${a}` };
    else pos.push(a);
  }

  let remote = pos[0] ?? null;
  let branch = pos[1] ?? null;

  if (del) {
    if (!remote || !branch) return { code: 128, out: 'fatal: specify remote and branch to delete' };
    if (!(remote in m.remoteUrls)) return { code: 128, out: `fatal: '${remote}' does not appear to be a git repository` };
    if (!(branch in world.server.branches)) return { code: 1, out: `error: unable to delete '${branch}': remote ref does not exist` };
    delete world.server.branches[branch];
    delete m.remotes[`${remote}/${branch}`];
    return { code: 0, out: `To ${m.remoteUrls[remote]}\n - [deleted]         ${branch}` };
  }

  if (!remote) {
    if (!m.head) return { code: 128, out: 'fatal: You are not currently on a branch.' };
    const up = m.upstream[m.head];
    if (!up) {
      return { code: 128, out: `fatal: The current branch ${m.head} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${m.head}` };
    }
    const slash = up.indexOf('/');
    remote = up.slice(0, slash);
    branch = m.head;
  } else if (!branch) {
    if (!m.head) return { code: 128, out: 'fatal: You are not currently on a branch.' };
    branch = m.head;
  }

  if (!(remote in m.remoteUrls)) return { code: 128, out: `fatal: '${remote}' does not appear to be a git repository` };

  // Hỗ trợ cú pháp :nhanh để xóa
  if (branch.startsWith(':')) {
    const delName = branch.slice(1);
    if (!(delName in world.server.branches)) return { code: 1, out: `error: unable to delete '${delName}': remote ref does not exist` };
    delete world.server.branches[delName];
    delete m.remotes[`${remote}/${delName}`];
    return { code: 0, out: `To ${m.remoteUrls[remote]}\n - [deleted]         ${delName}` };
  }

  if (!(branch in m.branches)) return { code: 1, out: `error: src refspec ${branch} does not match any` };
  const localId = m.branches[branch];
  const remoteKey = `${remote}/${branch}`;
  const serverId = world.server.branches[branch];
  const url = m.remoteUrls[remote];

  if (serverId === localId) {
    if (setUpstream) m.upstream[branch] = remoteKey;
    return { code: 0, out: 'Everything up-to-date' };
  }

  const allKnown = { ...world.server.commits, ...m.commits };
  const isFf = !serverId || isAncestor(allKnown, serverId, localId);
  if (!isFf) {
    if (force) {
      // Cho đè
    } else if (forceWithLease) {
      if (m.remotes[remoteKey] !== serverId) {
        return { code: 1, out: `To ${url}\n ! [rejected]        ${branch} -> ${branch} (stale info)\nerror: failed to push some refs to '${url}'` };
      }
    } else {
      const reason = m.remotes[remoteKey] === serverId ? 'non-fast-forward' : 'fetch first';
      return { code: 1, out: `To ${url}\n ! [rejected]        ${branch} -> ${branch} (${reason})\nerror: failed to push some refs to '${url}'` };
    }
  }

  copyReachableCommits(m.commits, world.server.commits, [localId]);
  world.server.branches[branch] = localId;
  m.remotes[remoteKey] = localId;
  if (setUpstream) m.upstream[branch] = remoteKey;

  const statusLine = !serverId
    ? ` * [new branch]      ${branch} -> ${branch}`
    : !isFf
      ? ` + ${serverId.slice(0, 7)}...${localId.slice(0, 7)} ${branch} -> ${branch} (forced update)`
      : `   ${serverId.slice(0, 7)}..${localId.slice(0, 7)}  ${branch} -> ${branch}`;
  const trackLine = setUpstream ? `\nbranch '${branch}' set up to track '${remoteKey}'.` : '';
  return { code: 0, out: `To ${url}\n${statusLine}${trackLine}` };
}

function cmdPull(world, m, args) {
  let rebase = false, noRebase = false, noEdit = false, prune = false;
  const pos = [];
  for (const a of args) {
    if (a === '--rebase' || a === '-r') rebase = true;
    else if (a === '--no-rebase') noRebase = true;
    else if (a === '--no-edit') noEdit = true;
    else if (a === '--prune' || a === '-p') prune = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git pull ${a}` };
    else pos.push(a);
  }
  if (!m.head) return { code: 1, out: 'You are not currently on a branch.' };

  let remote = pos[0] ?? null;
  let remoteBranch = pos[1] ?? null;
  if (!remote) {
    const up = m.upstream[m.head];
    if (!up) return { code: 1, out: 'There is no tracking information for the current branch.' };
    const slash = up.indexOf('/');
    remote = up.slice(0, slash);
    remoteBranch = up.slice(slash + 1);
  } else if (!remoteBranch) {
    remoteBranch = m.head;
  }

  const fRes = doFetch(world, m, { remote, prune });
  if (fRes.code !== 0) return fRes;

  const remoteKey = `${remote}/${remoteBranch}`;
  const otherId = m.remotes[remoteKey];
  if (!otherId) return { code: 1, out: `fatal: couldn't find remote ref ${remoteBranch}` };

  if (isAncestor(m.commits, otherId, m.at)) {
    return { code: 0, out: [fRes.out, 'Already up to date.'].filter(Boolean).join('\n') };
  }

  // Tua nhanh không cần hỏi --rebase hay --no-rebase
  if (isAncestor(m.commits, m.at, otherId)) {
    const r = performMerge(world, m, { otherId, revLabel: remoteKey, conflictLabel: otherId, defaultMsg: '', noFf: false });
    return { code: r.code, out: [fRes.out, r.out].filter(Boolean).join('\n') };
  }

  // Hai bên đã lệch nhau
  if (!rebase && !noRebase) {
    return {
      code: 128,
      out: [
        fRes.out,
        'hint: You have divergent branches and need to specify how to reconcile them.',
        'hint: You can do so by running one of the following commands sometime before',
        'hint: your next pull:',
        'hint:   git pull --no-rebase',
        'hint:   git pull --rebase',
        'fatal: Need to specify how to reconcile divergent branches.',
      ].filter(Boolean).join('\n'),
    };
  }

  if (rebase) {
    const r = startRebase(world, m, otherId, remoteKey);
    return { code: r.code, out: [fRes.out, r.out].filter(Boolean).join('\n') };
  }

  const urlNoGit = stripGitSuffix(m.remoteUrls[remote]);
  const into = m.head && m.head !== 'main' && m.head !== 'master' ? ` into ${m.head}` : '';
  const defaultMsg = `Merge branch '${remoteBranch}' of ${urlNoGit}${into}`;
  const r = performMerge(world, m, { otherId, revLabel: remoteKey, conflictLabel: otherId, defaultMsg, noFf: false });
  return { code: r.code, out: [fRes.out, r.out].filter(Boolean).join('\n') };
}

/* ---------- Rebase, Cherry-pick, Stash ---------- */
function continueRebaseLoop(world, m) {
  const st = m.rebaseState;
  while (st.todo.length) {
    const cid = st.todo.shift();
    const c = m.commits[cid];
    const baseFiles = c.parents.length && m.commits[c.parents[0]] ? m.commits[c.parents[0]].files : {};
    const curFiles = headFiles(m);
    const res = mergeTrees(baseFiles, curFiles, c.files, 'HEAD', `${c.id.slice(0, 7)} (${c.msg})`);
    if (Object.keys(res.conflicts).length) {
      applyTreeTransition(m, curFiles, res.merged);
      for (const f of Object.keys(res.conflicts)) delete m.index[f];
      m.conflicts = res.conflicts;
      m.doing = 'rebase';
      st.curId = cid;
      st.curMsg = c.fullMsg;
      return {
        code: 1,
        out: [
          ...res.notices,
          `error: could not apply ${c.id.slice(0, 7)}... ${c.msg}`,
          'hint: Resolve all conflicts manually, mark them as resolved with "git add", then run "git rebase --continue".',
        ].join('\n'),
      };
    }
    applyTreeTransition(m, curFiles, res.merged);
    if (!sameFiles(m.index, curFiles)) {
      const newId = createCommit(world, m, { msg: c.fullMsg, parents: [m.at], files: m.index });
      m.at = newId;
      pushReflog(m, newId, 'rebase (pick)', c.msg);
    }
  }

  const finalId = m.at;
  const origBranch = st.origBranch;
  m.head = origBranch;
  if (origBranch) m.branches[origBranch] = finalId;
  clearDoing(m);
  if (origBranch) pushReflog(m, finalId, 'rebase (finish)', `returning to refs/heads/${origBranch}`);
  return { code: 0, out: `Successfully rebased and updated ${origBranch ? `refs/heads/${origBranch}` : 'HEAD'}.` };
}

function startRebase(world, m, ontoId, ontoLabel) {
  if (m.doing) return { code: 128, out: `fatal: It seems that there is already a ${m.doing} in progress.` };
  const hFiles = headFiles(m);
  if (!sameFiles(m.index, hFiles) || !sameFiles(m.work, m.index)) {
    return { code: 1, out: 'error: cannot rebase: You have unstaged or uncommitted changes.' };
  }
  if (isAncestor(m.commits, ontoId, m.at)) {
    return { code: 0, out: `Current branch ${m.head || 'HEAD'} is up to date.` };
  }
  const origBranch = m.head;
  const origHead = m.at;
  m.origHead = origHead;

  if (isAncestor(m.commits, origHead, ontoId)) {
    applyTreeTransition(m, hFiles, m.commits[ontoId].files);
    m.at = ontoId;
    if (origBranch) m.branches[origBranch] = ontoId;
    pushReflog(m, ontoId, 'rebase (finish)', `Fast-forwarded ${origBranch || 'HEAD'} to ${ontoLabel}`);
    return { code: 0, out: `Fast-forwarded ${origBranch || 'HEAD'} to ${ontoLabel}.` };
  }

  const ontoAnc = getAncestors(m.commits, ontoId);
  const todo = [];
  let cur = origHead;
  while (cur && !ontoAnc.has(cur)) {
    const c = m.commits[cur];
    if (!c) break;
    if (c.parents.length <= 1) todo.push(cur);
    cur = c.parents[0] ?? '';
  }
  todo.reverse();

  // Chuyển tạm sang detached HEAD tại ontoId
  applyTreeTransition(m, hFiles, m.commits[ontoId].files);
  m.head = '';
  m.at = ontoId;
  pushReflog(m, ontoId, 'rebase (start)', `checkout ${ontoLabel}`);
  m.rebaseState = { origBranch, origHead, onto: ontoId, todo, curId: '', curMsg: '' };
  return continueRebaseLoop(world, m);
}

function cmdRebase(world, m, args) {
  let cont = false, abort = false;
  const pos = [];
  for (const a of args) {
    if (a === '--continue') cont = true;
    else if (a === '--abort') abort = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git rebase ${a}` };
    else pos.push(a);
  }
  if (abort) {
    if (m.doing !== 'rebase' || !m.rebaseState) return { code: 128, out: 'fatal: No rebase in progress?' };
    const { origBranch, origHead } = m.rebaseState;
    const targetFiles = m.commits[origHead].files;
    const prevTracked = new Set([...Object.keys(m.index), ...Object.keys(m.conflicts)]);
    for (const f of prevTracked) if (!(f in targetFiles)) delete m.work[f];
    for (const [f, txt] of Object.entries(targetFiles)) m.work[f] = txt;
    m.index = cloneObj(targetFiles);
    m.conflicts = {};
    m.head = origBranch;
    m.at = origHead;
    if (origBranch) m.branches[origBranch] = origHead;
    clearDoing(m);
    pushReflog(m, origHead, 'rebase (abort)', `returning to refs/heads/${origBranch || 'HEAD'}`);
    return { code: 0, out: '' };
  }
  if (cont) {
    if (m.doing !== 'rebase' || !m.rebaseState) return { code: 128, out: 'fatal: No rebase in progress?' };
    if (Object.keys(m.conflicts).length) {
      return { code: 1, out: 'error: Fix all conflicts manually, mark them as resolved with "git add", then run "git rebase --continue".' };
    }
    const st = m.rebaseState;
    const curFiles = headFiles(m);
    let outHead = '';
    if (!sameFiles(m.index, curFiles)) {
      const newId = createCommit(world, m, { msg: st.curMsg, parents: [m.at], files: m.index });
      m.at = newId;
      pushReflog(m, newId, 'rebase (pick)', firstLine(st.curMsg));
      outHead = `[detached HEAD ${newId.slice(0, 7)}] ${firstLine(st.curMsg)}`;
    }
    const rest = continueRebaseLoop(world, m);
    return { code: rest.code, out: [outHead, rest.out].filter(Boolean).join('\n') };
  }

  if (!pos.length) return { code: 128, out: 'fatal: specify upstream branch for rebase' };
  const ontoSpec = pos[0];
  const ontoId = resolveRev(m, ontoSpec);
  if (!ontoId) return { code: 128, out: `fatal: invalid upstream '${ontoSpec}'` };

  if (pos[1]) {
    const sw = switchTo(m, { branch: pos[1] });
    if (sw.code !== 0) return sw;
  }
  return startRebase(world, m, ontoId, ontoSpec);
}

function cmdCherryPick(world, m, args) {
  let abort = false;
  const pos = [];
  for (const a of args) {
    if (a === '--abort') abort = true;
    else if (a.startsWith('-')) return { code: 1, out: `Phòng lab chưa có lệnh này: git cherry-pick ${a}` };
    else pos.push(a);
  }
  if (abort) {
    if (m.doing !== 'cherry-pick') return { code: 128, out: 'error: no cherry-pick or revert in progress' };
    const h = headFiles(m);
    const prevTracked = new Set([...Object.keys(m.index), ...Object.keys(m.conflicts)]);
    for (const f of prevTracked) if (!(f in h)) delete m.work[f];
    for (const [f, txt] of Object.entries(h)) m.work[f] = txt;
    m.index = cloneObj(h);
    m.conflicts = {};
    clearDoing(m);
    return { code: 0, out: '' };
  }
  if (!pos.length) return { code: 129, out: 'usage: git cherry-pick <commit>' };
  const targetId = resolveRev(m, pos[0]);
  if (!targetId) return { code: 128, out: `fatal: bad revision '${pos[0]}'` };
  const c = m.commits[targetId];
  const baseFiles = c.parents.length && m.commits[c.parents[0]] ? m.commits[c.parents[0]].files : {};
  const hFiles = headFiles(m);
  if (!sameFiles(m.index, hFiles)) return { code: 1, out: 'error: your local changes would be overwritten by cherry-pick.' };

  const res = mergeTrees(baseFiles, hFiles, c.files, 'HEAD', `${c.id.slice(0, 7)} (${c.msg})`);
  if (Object.keys(res.conflicts).length) {
    applyTreeTransition(m, hFiles, res.merged);
    for (const f of Object.keys(res.conflicts)) delete m.index[f];
    m.conflicts = res.conflicts;
    m.doing = 'cherry-pick';
    m.cherryState = { commitId: targetId, msg: c.fullMsg };
    return { code: 1, out: [...res.notices, `error: could not apply ${c.id.slice(0, 7)}... ${c.msg}`].join('\n') };
  }
  applyTreeTransition(m, hFiles, res.merged);
  const newId = createCommit(world, m, { msg: c.fullMsg, parents: [m.at], files: m.index });
  m.at = newId;
  if (m.head) m.branches[m.head] = newId;
  pushReflog(m, newId, 'cherry-pick', c.msg);
  return { code: 0, out: `[${m.head || 'detached HEAD'} ${newId.slice(0, 7)}] ${c.msg}` };
}

function cmdStash(m, args) {
  let sub = 'push';
  let includeUntracked = false;
  const rest = [...args];
  if (rest[0] && !rest[0].startsWith('-')) sub = rest.shift();
  for (const a of rest) {
    if (a === '-u' || a === '--include-untracked') includeUntracked = true;
    else return { code: 1, out: `Phòng lab chưa có lệnh này: git stash ${a}` };
  }

  if (sub === 'list') {
    return { code: 0, out: m.stashes.map((s, i) => `stash@{${i}}: ${s.msg}`).join('\n') };
  }

  if (sub === 'push') {
    if (!m.at) return { code: 128, out: 'fatal: You do not have the initial commit yet' };
    const hFiles = headFiles(m);
    const untrackedList = includeUntracked ? getUntracked(m) : [];
    const trackedWork = {};
    for (const k of Object.keys(m.index)) if (k in m.work) trackedWork[k] = m.work[k];
    const hasTrackedChanges = !sameFiles(m.index, hFiles) || !sameFiles(trackedWork, m.index);
    if (!hasTrackedChanges && !untrackedList.length) {
      return { code: 0, out: 'No local changes to save' };
    }
    const untrackedFiles = {};
    for (const u of untrackedList) {
      untrackedFiles[u] = m.work[u];
      delete m.work[u];
    }
    const stEntry = {
      msg: `WIP on ${m.head || '(no branch)'}: ${m.at.slice(0, 7)} ${m.commits[m.at].msg}`,
      headFiles: cloneObj(hFiles),
      index: cloneObj(m.index),
      work: cloneObj(trackedWork),
      untracked: untrackedFiles,
    };
    m.stashes.unshift(stEntry);
    // Trả index và work của các tệp theo dõi về HEAD
    for (const k of Object.keys(m.index)) if (!(k in hFiles)) delete m.work[k];
    for (const [k, txt] of Object.entries(hFiles)) m.work[k] = txt;
    m.index = cloneObj(hFiles);
    return { code: 0, out: `Saved working directory and index state ${stEntry.msg}` };
  }

  if (sub === 'pop') {
    if (!m.stashes.length) return { code: 1, out: 'error: No stash entries found.' };
    const st = m.stashes[0];
    const curWorkTracked = {};
    for (const k of Object.keys(m.index)) if (k in m.work) curWorkTracked[k] = m.work[k];
    const res = mergeTrees(st.headFiles, curWorkTracked, st.work, 'Updated upstream', 'Stashed changes');
    for (const [k, txt] of Object.entries(res.merged)) m.work[k] = txt;
    for (const k of Object.keys(st.headFiles)) if (!(k in res.merged)) delete m.work[k];
    for (const [u, txt] of Object.entries(st.untracked)) m.work[u] = txt;
    if (Object.keys(res.conflicts).length) {
      for (const f of Object.keys(res.conflicts)) delete m.index[f];
      m.conflicts = res.conflicts;
      return { code: 1, out: [...res.notices, 'The stash entry is kept in case you need it again.'].join('\n') };
    }
    m.stashes.shift();
    return { code: 0, out: `${cmdStatus(m, []).out}\nDropped refs/stash@{0}` };
  }

  return { code: 1, out: `Phòng lab chưa có lệnh này: git stash ${sub}` };
}

/* ---------- Điều phối chạy một bước ---------- */
function execOnMachine(world, m, step) {
  world.clock += 60;
  if (step && typeof step === 'object') {
    if (step.lan) {
      for (const sub of step.lan) {
        const r = execOnMachine(world, world.lan, sub);
        if (r.code !== 0) return r;
      }
      return { code: 0, out: '' };
    }
    if ('write' in step) {
      const p = cleanPath(step.write);
      if (step.text === null) delete m.work[p];
      else m.work[p] = String(step.text);
      return { code: 0, out: '' };
    }
    if ('fails' in step) return execCommand(world, m, step.fails);
  }
  return execCommand(world, m, String(step ?? ''));
}

function execCommand(world, m, rawLine) {
  const parsed = tokenize(rawLine);
  if (parsed.error) return { code: 1, out: parsed.error };
  const tokens = parsed.tokens;
  if (!tokens.length) return { code: 0, out: '' };

  const cmd = tokens[0];
  if (cmd === 'clear') return { code: 0, out: '' };
  if (cmd === 'ls') {
    const files = Object.keys(m.work).sort();
    return { code: 0, out: files.join('  ') };
  }
  if (cmd === 'cat') {
    if (!tokens[1]) return { code: 1, out: 'cat: missing file operand' };
    const p = cleanPath(tokens[1]);
    if (!(p in m.work)) return { code: 1, out: `cat: ${tokens[1]}: No such file or directory` };
    return { code: 0, out: m.work[p].replace(/\n$/, '') };
  }

  if (cmd !== 'git') {
    return { code: 1, out: `Phòng lab chưa có lệnh này: ${tokens.join(' ')}` };
  }

  const sub = tokens[1];
  const args = tokens.slice(2);
  if (!sub) return { code: 1, out: 'usage: git <command> [<args>]' };

  if (sub === 'init') return cmdInit(m, args);
  if (sub === 'clone') return cmdClone(world, m, args);

  if (!m.repo) {
    return { code: 128, out: 'fatal: not a git repository (or any of the parent directories): .git' };
  }

  switch (sub) {
    case 'status': return cmdStatus(m, args);
    case 'add': return cmdAdd(m, args);
    case 'rm': return cmdRm(m, args);
    case 'commit': return cmdCommit(world, m, args);
    case 'log': return cmdLog(m, args);
    case 'show': return cmdShow(m, args);
    case 'diff': return cmdDiff(m, args);
    case 'reflog': return cmdReflog(m, args);
    case 'tag': return cmdTag(m, args);
    case 'restore': return cmdRestore(m, args);
    case 'reset': return cmdReset(m, args);
    case 'revert': return cmdRevert(world, m, args);
    case 'branch': return cmdBranch(m, args);
    case 'switch': return cmdSwitch(m, args);
    case 'checkout': return cmdCheckout(m, args);
    case 'merge': return cmdMerge(world, m, args);
    case 'remote': return cmdRemote(m, args);
    case 'fetch': return cmdFetch(world, m, args);
    case 'pull': return cmdPull(world, m, args);
    case 'push': return cmdPush(world, m, args);
    case 'rebase': return cmdRebase(world, m, args);
    case 'cherry-pick': return cmdCherryPick(world, m, args);
    case 'stash': return cmdStash(m, args);
    default: return { code: 1, out: `Phòng lab chưa có lệnh này: git ${sub}` };
  }
}

export function run(repo, step) {
  return execOnMachine(repo, repo.ban, step);
}

/* ---------- Ảnh chụp kho & danh sách toàn bộ commit ---------- */
export function snapshot(repo) {
  const m = repo.ban;
  const commits = {};
  const addReachable = (store, ids) => {
    const stack = [...ids].filter(Boolean);
    const seen = new Set();
    while (stack.length) {
      const id = stack.pop();
      if (!id || seen.has(id) || !store[id]) continue;
      seen.add(id);
      const c = store[id];
      if (!commits[id]) commits[id] = { msg: c.msg, parents: [...c.parents], files: cloneObj(c.files) };
      for (const p of c.parents) stack.push(p);
    }
  };

  const server = cloneObj(repo.server.branches);
  addReachable(repo.server.commits, Object.values(server));

  if (!m.repo) {
    return {
      repo: false, head: '', at: '',
      branches: {}, remotes: {}, tags: {}, upstream: {},
      commits, index: {}, work: cloneObj(m.work),
      untracked: [], conflicts: [], doing: '', stash: 0, server,
    };
  }

  addReachable(m.commits, [m.at, ...Object.values(m.branches), ...Object.values(m.remotes), ...Object.values(m.tags)]);

  return {
    repo: true,
    head: m.head,
    at: m.at,
    branches: cloneObj(m.branches),
    remotes: cloneObj(m.remotes),
    tags: cloneObj(m.tags),
    upstream: cloneObj(m.upstream),
    commits,
    index: cloneObj(m.index),
    work: cloneObj(m.work),
    untracked: getUntracked(m),
    conflicts: Object.keys(m.conflicts).sort(),
    doing: m.doing,
    stash: m.stashes.length,
    server,
  };
}

export function allCommits(repo) {
  const out = {};
  for (const [id, c] of Object.entries(repo.ban.commits)) {
    out[id] = { msg: c.msg, parents: [...c.parents], files: cloneObj(c.files), time: c.time };
  }
  return out;
}
