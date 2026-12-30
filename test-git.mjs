// Kiểm bộ đề Git trên Git thật, rồi bắt git-sim.js phải cho kết quả giống hệt Git thật sau từng bước.
//   node test-git.mjs                 kiểm tất cả
//   node test-git.mjs hoan-tac        chỉ kiểm bài hoan-tac, nhanh hơn khi đang viết git-sim.js
//   node test-git.mjs xem hoan-tac/3  in ra Git thật trả lời gì ở từng bước của đề thứ 3, bài hoan-tac
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GIT_LABS, URL_KHO } from './mon/git-de.js';

const root = mkdtempSync(join(tmpdir(), 'git-lab-'));
process.on('exit', () => rmSync(root, { recursive: true, force: true, maxRetries: 5 }));

/* ---------- Kho Git thật ---------- */
const words = line => [...line.matchAll(/(?:[^\s"']|"[^"]*"|'[^']*')+/g)].map(m => m[0].replace(/"([^"]*)"|'([^']*)'/g, '$1$2'));
let serial = 0;

export function realRepo() {
  const dir = join(root, String(++serial)).replace(/\\/g, '/');
  const server = `${dir}/server`, cache = {};
  let clock = 1767200000;
  for (const d of ['ban', 'lan']) mkdirSync(`${dir}/${d}`, { recursive: true });
  writeFileSync(`${dir}/config`, `[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n\tquotepath = false\n[url "${server}.git"]\n\tinsteadOf = ${URL_KHO}\n`);
  const git = (who, args, input) => {
    const date = `${clock} +0700`;
    return spawnSync('git', args, {
      cwd: `${dir}/${who}`, encoding: 'utf8', input,
      env: { ...process.env, GIT_CONFIG_GLOBAL: `${dir}/config`, GIT_CONFIG_NOSYSTEM: '1', GIT_CEILING_DIRECTORIES: dir, GIT_EDITOR: 'true', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date,
        GIT_AUTHOR_NAME: who, GIT_AUTHOR_EMAIL: `${who}@quan.example`, GIT_COMMITTER_NAME: who, GIT_COMMITTER_EMAIL: `${who}@quan.example` },
    });
  };
  git('.', ['init', '--bare', 'server.git']);
  const out = (...args) => git('ban', args).stdout.trim();
  const lines = (...args) => out(...args).split('\n').filter(Boolean);

  const run = (step, who = 'ban') => {
    clock += 60;
    if (step.lan) { for (const x of step.lan) { const r = run(x, 'lan'); assert.equal(r.code, 0, `Lan: ${JSON.stringify(x)}\n${r.out}`); } return { code: 0, out: '' }; }
    if (step.write) {
      const file = `${dir}/${who}/${step.write}`;
      if (step.text === null) rmSync(file); else { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, step.text); }
      return { code: 0, out: '' };
    }
    const args = words(step.fails ?? step);
    assert.equal(args.shift(), 'git', `chỉ chạy lệnh git: ${step}`);
    // Trong phòng lab, git clone tự mở thư mục vừa tải về.
    if (args[0] === 'clone' && args.length === 2) args.push('.');
    const r = git(who, args);
    return { code: r.status, out: (r.stdout + r.stderr).replaceAll(`${server}.git`, URL_KHO).replaceAll(server, URL_KHO.replace(/\.git$/, '')).trimEnd() };
  };

  const readTree = () => {
    const files = {};
    const walk = (at, pre) => { for (const e of readdirSync(at, { withFileTypes: true })) { if (e.name === '.git') continue; if (e.isDirectory()) walk(`${at}/${e.name}`, `${pre}${e.name}/`); else files[pre + e.name] = readFileSync(`${at}/${e.name}`, 'utf8'); } };
    walk(`${dir}/ban`, '');
    return files;
  };
  const blob = (where, id) => (cache[id] ??= git(where, ['cat-file', 'blob', id]).stdout);
  const readCommits = (where, revs, commits) => {
    if (!revs.length) return;
    for (const row of git(where, ['log', '--format=%H%x09%P%x09%s', ...revs]).stdout.split('\n').filter(Boolean)) {
      const [id, parents, msg] = row.split('\t');
      commits[id] ??= (cache[id] ??= {
        msg: msg.replaceAll(server, URL_KHO.replace(/\.git$/, '')), parents: parents ? parents.split(' ') : [],
        files: Object.fromEntries(git(where, ['ls-tree', '-r', id]).stdout.split('\n').filter(Boolean).map(l => { const [meta, path] = l.split('\t'); return [path, blob(where, meta.split(' ')[2])]; })),
      });
    }
  };
  const snapshot = () => {
    const s = { repo: existsSync(`${dir}/ban/.git`), head: '', at: '', branches: {}, remotes: {}, tags: {}, upstream: {}, commits: {}, index: {}, work: readTree(), untracked: [], conflicts: [], doing: '', stash: 0, server: {} };
    for (const row of git('server.git', ['for-each-ref', '--format=%(refname:lstrip=2) %(objectname)', 'refs/heads']).stdout.split('\n').filter(Boolean)) { const [n, id] = row.split(' '); s.server[n] = id; }
    readCommits('server.git', Object.values(s.server), s.commits);
    if (!s.repo) return s;
    s.head = out('symbolic-ref', '-q', '--short', 'HEAD');
    s.at = out('rev-parse', '-q', '--verify', 'HEAD');
    for (const row of lines('for-each-ref', '--format=%(refname)%09%(objectname)%09%(upstream:short)')) {
      const [ref, id, up] = row.split('\t'), name = ref.split('/').slice(2).join('/');
      if (ref.startsWith('refs/heads/')) { s.branches[name] = id; if (up) s.upstream[name] = up; }
      else if (ref.startsWith('refs/remotes/') && !name.endsWith('/HEAD')) s.remotes[name] = id;
      else if (ref.startsWith('refs/tags/')) s.tags[name] = id;
    }
    readCommits('ban', [...new Set([s.at, ...Object.values(s.branches), ...Object.values(s.remotes), ...Object.values(s.tags)].filter(Boolean))], s.commits);
    for (const row of lines('ls-files', '-s')) { const [meta, path] = row.split('\t'), [, id, stage] = meta.split(' '); if (stage === '0') s.index[path] = blob('ban', id); else if (!s.conflicts.includes(path)) s.conflicts.push(path); }
    s.untracked = lines('ls-files', '-o', '--exclude-standard');
    s.stash = lines('stash', 'list').length;
    const doing = { MERGE_HEAD: 'merge', CHERRY_PICK_HEAD: 'cherry-pick', REVERT_HEAD: 'revert', 'rebase-merge': 'rebase', 'rebase-apply': 'rebase' };
    for (const [f, name] of Object.entries(doing)) if (existsSync(`${dir}/ban/.git/${f}`)) s.doing = name;
    return s;
  };
  return { run, snapshot };
}

/* ---------- So hai ảnh chụp: mã commit của bộ mô phỏng khác Git thật nên thay bằng mã tính từ nội dung ---------- */
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));
// Dấu >>>>>>> cũng ghi mã commit, nên bỏ mã đi trước khi so.
const texts = o => sorted(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.replace(/^(>{7}) [0-9a-f]{7,40}\b/gm, '$1 mã')])));
function canon(s) {
  const memo = {};
  const id = x => (!x ? '' : memo[x] ??= `${s.commits[x].msg} ${createHash('sha1').update(JSON.stringify([s.commits[x].msg, texts(s.commits[x].files), s.commits[x].parents.map(id)])).digest('hex').slice(0, 7)}`);
  const refs = o => sorted(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, id(v)])));
  return { repo: s.repo, head: s.head, at: id(s.at), branches: refs(s.branches), remotes: refs(s.remotes), tags: refs(s.tags), upstream: sorted(s.upstream), index: texts(s.index), work: texts(s.work), untracked: [...s.untracked].sort(), conflicts: [...s.conflicts].sort(), doing: s.doing, stash: s.stash, server: refs(s.server) };
}

/* ---------- Chạy ---------- */
const label = x => (typeof x === 'string' ? x : x.fails ?? (x.write ? `(sửa tệp ${x.write})` : `(Lan: ${x.lan.map(label).join(' ; ')})`));
const [, , mode, which, only] = process.argv;

if (mode === 'xem') {
  const [lesson, n] = String(which).split('/'), c = GIT_LABS[lesson]?.[n - 1];
  assert.ok(c, `không có đề ${which}. Có: ${Object.entries(GIT_LABS).map(([k, v]) => `${k}/1-${v.length}`).join(', ')}`);
  for (const [name, steps] of [['lời giải', c.answer], ...(c.other ?? []).map((x, i) => [`cách khác ${i + 1}`, x]), ...c.wrong.map((x, i) => [`cách sai ${i + 1}`, x])]) {
    const real = realRepo();
    c.setup.forEach(x => real.run(x));
    console.log(`\n===== ${c.title}: ${name} =====`);
    for (const x of steps) { const r = real.run(x); console.log(`$ ${label(x)}\n${r.out ? `${r.out}\n` : ''}(mã trả về ${r.code})`); }
    const s = real.snapshot();
    for (const g of c.goals) console.log(`${g.ok(s) ? 'đạt  ' : 'chưa '} ${g.t}`);
  }
  process.exit();
}

const sim = existsSync(new URL('./git-sim.js', import.meta.url)) ? await import('./git-sim.js') : null;
const lesson = mode === '--phan' ? only : mode;
assert.ok(!lesson || GIT_LABS[lesson], `không có bài ${lesson}`);
const tries = Object.entries(GIT_LABS).flatMap(([lesson, list]) => list.flatMap((c, i) => [['lời giải', c.answer, true], ...(c.other ?? []).map((x, k) => [`cách khác ${k + 1}`, x, true]), ...c.wrong.map((x, k) => [`cách sai ${k + 1}`, x, false])]
  .map(([name, list2, want], t) => ({ c, where: `${lesson}/${i + 1} ${c.title}`, name, list2, want, first: t === 0 }))))
  .filter(x => !lesson || x.where.startsWith(`${lesson}/`));

function check({ c, where, name, list2, want, first }) {
  const real = realRepo(), fake = sim?.createRepo(), here = `${where} / ${name}`;
  if (first && !(c.title && c.level && c.ask && c.hint && c.answer.length && c.wrong.length && c.goals.length)) return `${where}: thiếu trường`;
  for (const [k, x] of [...c.setup, ...list2].entries()) {
    const inSetup = k < c.setup.length, r = real.run(x);
    // Lệnh phải chạy trót lọt, trừ khi đề ghi rõ fails; ở cách sai thì sao cũng được.
    if (x.fails ? r.code === 0 : (inSetup || want) && r.code !== 0) return `${here}: "${label(x)}" trả về ${r.code}\n${r.out}`;
    if (first && k === c.setup.length - 1) { const s = real.snapshot(); if (c.goals.every(g => g.ok(s))) return `${where}: chưa làm gì đã đạt`; }
    if (!fake) continue;
    const f = sim.run(fake, x);
    if (inSetup && !first) continue; // phần chuẩn bị giống nhau ở mọi cách làm, so một lần là đủ
    try {
      assert.equal(f.code === 0, r.code === 0, `mã trả về: Git thật ${r.code}, mô phỏng ${f.code}`);
      assert.deepEqual(canon(sim.snapshot(fake)), canon(real.snapshot()));
    } catch (e) { return `${here}: mô phỏng khác Git thật sau bước ${k + 1} "${label(x)}" (dấu - là Git thật, dấu + là mô phỏng)\n${e.message}`; }
  }
  const s = real.snapshot(), miss = c.goals.filter(g => !g.ok(s)).map(g => g.t);
  if (want && miss.length) return `${here}: chưa đạt "${miss.join('", "')}"`;
  if (!want && !miss.length) return `${here}: làm sai mà vẫn đạt`;
  return '';
}

if (mode === '--phan') {
  const [i, n] = which.split('/').map(Number);
  console.log(JSON.stringify(tries.filter((_, k) => k % n === i).map(check).filter(Boolean)));
  process.exit();
}

// Mỗi bước phải gọi git thật nên chia cho nhiều tiến trình chạy cùng lúc.
const n = Math.max(1, Math.min(8, availableParallelism() - 2));
const parts = await Promise.all(Array.from({ length: n }, (_, i) => new Promise((done, fail) => {
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--phan', `${i}/${n}`, lesson ?? ''], { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  p.stdout.on('data', d => { out += d; });
  p.on('close', code => (code ? fail(Error(`phần ${i + 1} dừng với mã ${code}`)) : done(JSON.parse(out))));
})));
const bad = parts.flat();
if (bad.length) { console.error(`${bad.join('\n\n')}\n\nHỏng ${bad.length} chỗ.`); process.exit(1); }
console.log(`Đạt: ${tries.filter(x => x.first).length} đề Git, ${tries.length} cách làm, trên ${spawnSync('git', ['--version'], { encoding: 'utf8' }).stdout.trim()}${sim ? ', git-sim.js khớp Git thật từng bước' : ' (chưa có git-sim.js để so)'}.`);
