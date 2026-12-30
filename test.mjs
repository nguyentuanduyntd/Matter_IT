import assert from 'node:assert/strict';
import { TYPES, breakOne, diagnose, drainMinutes, grade, graph, limitOf, simulate } from './sim.js';
import { spawnSync } from 'node:child_process';
import { LESSONS } from './mon/system-design-bai.js';
import { CHALLENGES, STAGES } from './mon/system-design-de.js';
import { SUBJECTS, TOTAL, itemsOf } from './mon/index.js';
import { LAB_KINDS, matchAnswer } from './lab.js';
import { createRepo, run as runGit, snapshot } from './git-sim.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= Math.max(1, b * 0.02), `${msg ?? ''} ${a} khác ${b}`);
const pass = (id, g) => grade(g, CHALLENGES[id]).passed;

/* Bộ mô phỏng */
const plain = n => graph(`client lb app*${n} db`, 'client>lb lb>app app>db');
near(limitOf(graph('client app db', 'client>app app>db'), { read: 100 }), 500, 'một app server');
near(limitOf(graph('client app*8 db', 'client>app app>db'), { read: 100 }), 500, 'nhiều máy mà không có load balancer');
near(limitOf(plain(8), { read: 100 }), 2000, 'nghẽn chuyển sang database');
assert.equal(limitOf(graph('client db', ''), { read: 100 }), 0, 'chưa nối gì');
// Không mất, không đẻ thêm request: phục vụ + rớt = gửi vào.
for (const c of Object.values(CHALLENGES)) for (const scale of [0.2, 1, 3]) {
  const r = simulate(c.solution, c.traffic, scale), t = c.traffic;
  near(r.served + r.lost.reduce((s, l) => s + l.n, 0), ((t.read ?? 0) + (t.write ?? 0) + (t.file ?? 0)) * scale, c.title);
}
const withCache = graph('client lb app*20 cache db', 'client>lb lb>app app>cache app>db');
near(simulate(withCache, { read: 5000, hot: 0.9 }).flow['app>db'], 500, 'cache đỡ 90%');
near(simulate(breakOne(withCache, 'cache'), { read: 5000, hot: 0.9 }).flow['app>db'], 5000, 'mất cache');
const copies = n => graph(`client lb app*16 db replica*${n}`, 'client>lb lb>app app>db app>replica db>replica');
assert.ok(limitOf(copies(4), { read: 5000 }) > 3.5 * limitOf(plain(16), { read: 5000 }), 'replica đỡ phần đọc');
near(limitOf(copies(4), { write: 5000 }), limitOf(plain(16), { write: 5000 }), 'replica không đỡ phần ghi');
near(simulate(breakOne(copies(2), 'db'), { read: 1000, write: 100 }).success * 100, 100, 'replica lên thay database hỏng');
const queued = w => simulate(graph(`client lb app*16 queue worker*${w} db`, 'client>lb lb>app app>queue queue>worker worker>db'), { write: 5000 });
assert.equal(queued(3).success, 1);
near(queued(3).backlog, 3500, 'phần dư nằm trong hàng đợi');
near(drainMinutes(queued(3), 10), 23, 'thời gian làm hết');
const noWorker = simulate(graph('client lb app*16 queue', 'client>lb lb>app app>queue'), { write: 5000 });
assert.equal(drainMinutes(noWorker, 10), Infinity, 'không có worker thì không bao giờ xong');

/* Đề: lời giải mẫu phải đạt, các lối tắt sai phải trượt */
for (const [id, c] of Object.entries(CHALLENGES)) {
  assert.ok(pass(id, c.solution), `${c.title}: lời giải mẫu`);
  assert.ok(!pass(id, graph('client', '')), `${c.title}: bảng trống`);
  for (const n of c.solution.nodes) {
    assert.ok(n.type === 'client' || c.parts.includes(n.type), `${c.title}: thiếu ${n.type} ở hàng khối`);
    if (n.type === 'client') continue;
    const without = { nodes: c.solution.nodes.filter(x => x !== n), links: c.solution.links.filter(l => !l.includes(n.id)) };
    assert.ok(!pass(id, without), `${c.title}: bỏ ${n.type} mà vẫn đạt`);
  }
  assert.ok(c.hints.length && c.followups.length === 3);
}
const small = graph('client app db', 'client>app app>db');
for (const id of Object.keys(CHALLENGES).slice(1)) assert.ok(!pass(id, small), `${id}: một máy mà đạt`);
assert.ok(!pass('tra-sua', graph('client lb app*4 db', 'client>lb lb>app app>db')), 'bốn máy quá chậm');
for (let d = 1; d <= 8; d++) for (let a = 16; a <= 30; a++) {
  assert.ok(!pass('san-ve', graph(`client gateway lb app*${a} cache db*${d}`, 'client>gateway gateway>lb lb>app app>cache app>db')), `săn vé không hàng đợi: ${a} app, ${d} shard`);
  assert.ok(!pass('rut-gon-link', graph(`client lb storage app*${a} cache db*${d}`, 'client>storage client>lb lb>app app>cache app>db')), `rút gọn link không CDN: ${a} app, ${d} shard`);
  assert.ok(!pass('chia-se-anh', graph(`client cdn lb storage app*${a} cache db replica*${d}`, 'client>cdn client>lb cdn>storage lb>app app>cache app>db app>replica db>replica')), `chia sẻ ảnh bằng replica: ${a} app, ${d} replica`);
}
assert.match(diagnose(graph('client app*4 db', 'client>app app>db'), simulate(graph('client app*4 db', 'client>app app>db'), { read: 1000 })).join(' '), /không có load balancer/);

/* Bài học: mỗi sơ đồ phải cho thấy khác biệt giữa các cách, và đường nối hợp lệ */
const legal = (g, where) => g.links.forEach(([a, b]) => {
  const type = id => g.nodes.find(n => n.id === id)?.type;
  assert.ok(TYPES[type(a)]?.to.includes(type(b)), `${where}: ${a} không nối được tới ${b}`);
});
for (const c of Object.values(CHALLENGES)) legal(c.solution, c.title);
let sdBuilds = 0;
for (const l of Object.values(LESSONS)) {
  assert.ok(l.builds?.length >= 5 && l.builds.length <= 10, `${l.title}: mỗi bài System Design phải có 5-10 bài thực hành dựng hệ thống (hiện có ${l.builds?.length ?? 0})`);
  for (const [idx, b] of l.builds.entries()) {
    sdBuilds++;
    const tag = `${l.title} / Đề ${idx + 1}: ${b.title}`;
    legal(b.solution, tag);
    if (b.starter) {
      legal(b.starter, `${tag} (starter)`);
      assert.ok(!grade(b.starter, b).passed, `${tag}: sơ đồ lỗi ban đầu không được đạt sẵn`);
    }
    assert.ok(grade(b.solution, b).passed, `${tag}: lời giải mẫu phải đạt`);
    assert.ok(!grade(graph('client', ''), b).passed, `${tag}: bảng trống không được đạt`);
    for (const scale of [0.2, 1, 2.5]) {
      const r = simulate(b.solution, b.traffic, scale), t = b.traffic;
      near(r.served + r.lost.reduce((s, x) => s + x.n, 0), ((t.read ?? 0) + (t.write ?? 0) + (t.file ?? 0)) * scale, tag);
    }
    for (const n of b.solution.nodes) {
      assert.ok(n.type === 'client' || b.parts.includes(n.type), `${tag}: thiếu ${n.type} trong parts`);
      if (n.type === 'client') continue;
      const without = { nodes: b.solution.nodes.filter(x => x !== n), links: b.solution.links.filter(lk => !lk.includes(n.id)) };
      assert.ok(!grade(without, b).passed, `${tag}: bỏ ${n.type} mà vẫn đạt`);
    }
    assert.ok(b.hints?.length >= 2 && b.why && b.brief, `${tag}: thiếu đề bài/gợi ý/giải thích`);
  }
  if (!l.demo) continue;
  const limits = l.demo.variants.map(v => { legal(v.graph, l.title); return Math.round(limitOf(v.graph, v.traffic ?? l.demo.traffic) / 50); });
  assert.ok(new Set(limits).size > 1, `${l.title}: các cách cho kết quả như nhau (${limits})`);
}
const inPath = STAGES.flatMap(s => s.lessons);
assert.deepEqual([...inPath].sort(), Object.keys(LESSONS).sort(), 'bài nào cũng nằm trong lộ trình');
assert.deepEqual(STAGES.map(s => s.challenge).sort(), Object.keys(CHALLENGES).sort());


/* Mọi môn: chạy thật từng đoạn code mẫu, lời giải và code cho sẵn bằng chính bộ chấm của trang */
const jobs = [];
const run = (where, request, expect) => jobs.push({ where, request, expect });
let tasks = 0, drills = 0, sqlLabs = 0, gitLabs = 0;
const checkGit = (where, c) => {
  const play = steps => { const r = createRepo(); [...c.setup, ...steps].forEach(x => runGit(r, x)); return c.goals.every(g => g.ok(snapshot(r))); };
  assert.ok(!play([]), `${where}: chưa làm gì đã đạt`);
  for (const x of [c.answer, ...(c.other ?? [])]) assert.ok(play(x), `${where}: cách đúng phải đạt`);
  for (const x of c.wrong) assert.ok(!play(x), `${where}: cách sai mà đạt`);
};
for (const s of SUBJECTS) {
  assert.equal(new Set(s.lessons.map(l => l.id)).size, s.lessons.length, `${s.title}: trùng mã bài`);
  for (const l of s.lessons) {
    const where = `${s.title} / ${l.title}`;
    assert.ok(itemsOf(l).length, `${where}: không có gì để làm`);
    if (l.lab) {
      assert.ok(LAB_KINDS.has(l.lab.kind) && l.lab.title, `${where}: lab không hợp lệ`);
      for (const [i, c] of (l.lab.challenges ?? []).entries()) {
        if (l.lab.kind === 'git') { gitLabs++; checkGit(`${where}: đề Git ${i + 1}`, c); continue; }
        sqlLabs++;
        assert.ok(c.title && c.ask && c.hint && c.answer && c.start, `${where}: lab đề ${i + 1} thiếu trường`);
        const req = code => ({ kind: 'sqlcheck', schema: (s.schema ?? '') + (c.schema ?? ''), code, answer: c.answer, probe: c.probe });
        run(`${where}: lab SQL đề ${i + 1} (lời giải)`, req(c.answer), r => r.ok);
        run(`${where}: lab SQL đề ${i + 1} (code mẫu không đạt sẵn)`, req(c.start), r => !r.ok);
      }
    }
    for (const [i, d] of (l.drills ?? []).entries()) {
      drills++;
      assert.ok(d.ask && d.hint && d.fields?.length, `${where}: thực hành ${i + 1} thiếu phần`);
      for (const f of d.fields) {
        assert.ok(f.label && f.answer && matchAnswer(f.answer, f) && !matchAnswer('', f), `${where}: thực hành ${i + 1} ô "${f.label}" lỗi đáp án`);
      }
    }
    assert.ok(!l.quiz, `${where}: vẫn còn phần trắc nghiệm quiz`);
    for (const b of [l.body].flat().filter(b => b?.run)) {
      run(`${where}: code mẫu`, s.schema ? { kind: 'sql', schema: s.schema, code: b.run } : { kind: 'run', code: b.run, in: b.in }, r => (b.err ? r.error : !r.error && (s.schema ? r.tables.length || !/select/i.test(b.run) : r.out)));
    }
    for (const [i, t] of (l.tasks ?? []).entries()) {
      tasks++;
      assert.ok(t.ask && t.hint && t.answer, `${where}: bài ${i + 1} thiếu phần`);
      const request = code => (s.schema ? { kind: 'sqlcheck', schema: s.schema + (t.schema ?? ''), code, answer: t.answer, probe: t.probe } : { kind: 'check', code, tests: t.tests });
      const passed = r => (r.results ? r.results.every(x => x.ok) : r.ok);
      run(`${where}: lời giải bài ${i + 1}`, request(t.answer), passed);
      if (!t.slow) run(`${where}: code cho sẵn bài ${i + 1} không được đạt`, request(t.start), r => !passed(r));
    }
  }
}
const py = spawnSync('python', ['grader.py'], { input: JSON.stringify(jobs.map(j => j.request)), encoding: 'utf8', maxBuffer: 1e8 });
assert.equal(py.status, 0, py.stderr);
const bad = JSON.parse(py.stdout).flatMap((r, i) => (jobs[i].expect(r) ? [] : [`${jobs[i].where}\n  ${JSON.stringify(r)}`]));
assert.deepEqual(bad, [], bad.join('\n'));

console.log(`Đạt: ${SUBJECTS.length} môn, ${TOTAL} bài, ${tasks} bài tập code, ${sqlLabs} đề lab SQL, ${gitLabs} đề lab Git, ${drills} bài thực hành chuyên ngành, ${STAGES.length} đề tổng hợp + ${sdBuilds} bài dựng & bắn tải System Design, ${jobs.length} lần chạy thử.`);
