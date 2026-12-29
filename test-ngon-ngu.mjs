// Kiểm tra bản JavaScript, C++, C#, Java của các môn lập trình.
//   node test-ngon-ngu.mjs               JavaScript, chạy trên máy, vài giây
//   node test-ngon-ngu.mjs cpp cs java   gửi thật tới Compiler Explorer, mỗi ngôn ngữ khoảng 100 lượt. Chỉ chạy khi sửa bài.
//   node test-ngon-ngu.mjs cpp "co-so/|mang/" xem   chỉ những bài có mã khớp, in luôn kết quả code mẫu
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { askLang } from './compile.js';
import { JS_SHIFT, LANGS, explain, localize, parsePack } from './langs.js';
import { SUBJECTS } from './mon/index.js';

const args = process.argv.slice(2), show = args.includes('xem'), only = RegExp(args.find(a => a.includes('/')) ?? '');
const langs = args.filter(a => LANGS[a]);
if (!langs.length) langs.push('js');

// Thay cho Worker của trình duyệt.
function onNode(source, code) {
  let result;
  const box = vm.createContext({ postMessage: r => { result ??= r; }, addEventListener() {} });
  box.self = box;
  try { vm.runInContext(source, box, { timeout: 6000 }); } catch (e) {
    if (e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return { stopped: 'quá giờ' };
    const line = +(e.stack.match(/evalmachine\.<anonymous>:(\d+)/)?.[1] ?? 0) - JS_SHIFT, text = `${e.name}: ${e.message}`;
    if (!box.__xong) return { out: '', error: explain(text, line, code), broken: true };
    box.__xong({ line, text });
  }
  return { out: result.out, error: result.error && explain(result.error.text, result.error.line, code) };
}

// Chữ chỉ có trong Python mà còn sót lại nghĩa là đoạn đó quên viết riêng.
const LEFTOVER = /\b(def|elif|self|(?<!-)None(?!-)|True|False|len|range|enumerate|append|(?<!out\.)print|input|ValueError|RecursionError|IndexError|KeyError|except|raise|deque|popleft|sorted|isinstance|isdigit|__\w+__|heapq|yield|Python|GIL|capitalize)\b/;
const code = SUBJECTS.filter(s => s.lang === 'Python');
let ran = 0;
const bad = [];

for (const lang of ['js', 'cpp', 'cs', 'java']) { // tệp nào cũng soát chữ và mục thiếu, chỉ chạy code của ngôn ngữ được chọn
  const pack = parsePack(readFileSync(new URL(`mon/ngon-ngu/${lang}.txt`, import.meta.url), 'utf8')), jobs = [];
  const known = new Set(['hello', ...code.flatMap(s => s.lessons.map(l => `${s.id}/${l.id}`))]);
  for (const key of Object.keys(pack)) assert.ok(known.has(key), `${lang}: không có bài ${key}`);
  for (const s of code) for (const base of s.lessons) {
    const key = `${s.id}/${base.id}`, own = pack[key] ?? {}, blocks = [base.body].flat();
    for (const k of Object.keys(own)) {
      assert.ok(k === 'lead' || (/^\d+$/.test(k) && blocks[k]) || (/^t\d (start|answer|ask|hint|tests)$/.test(k) && base.tasks?.[k[1]]), `${lang} ${key}: mục lạ "${k}"`);
    }
    blocks.forEach((b, i) => assert.ok(typeof b === 'string' || own[i], `${lang} ${key}: thiếu code mẫu ${i}`));
    base.tasks?.forEach((_, i) => assert.ok(own[`t${i} start`] && own[`t${i} answer`], `${lang} ${key}: thiếu bài tập ${i}`));
    const l = localize(base, pack[key], lang);
    const prose = [['tên bài', [l.title, s.title, s.text, s.need].join(' ')], ['lead', l.lead], ...l.body.map((b, i) => [i, typeof b === 'string' ? b : '']), ...(l.tasks ?? []).flatMap((t, i) => [[`t${i} ask`, t.ask], [`t${i} hint`, t.hint]])];
    for (const [where, text] of prose) { const m = text.match(LEFTOVER); if (m && !(lang === 'js' && m[0] === 'yield') && !(lang === 'cpp' && m[0] === 'isdigit')) bad.push(`${lang} ${key} [${where}] còn chữ của Python: ${m[0]}`); }
    if (!only.test(key) || !langs.includes(lang)) continue;
    const said = String(l.body[2]).match(/hiện ở dòng (\d+)/)?.[1], sameLine = n => !said || n === +said; // bài gỡ lỗi nói dòng nào thì phải đúng dòng đó
    l.body.forEach((b, i) => b.run && jobs.push({ where: `${key} code mẫu ${i}`, ask: { lang, code: b.run, stdin: b.in }, ok: r => !r.stopped && (b.err ? r.error && sameLine(r.error.line) : !r.error && r.out), out: true }));
    l.tasks?.forEach((t, i) => {
      jobs.push({ where: `${key} lời giải ${i}`, ask: { lang, code: t.answer, tests: t.tests }, ok: r => r.results?.every(x => x.ok) });
      if (lang === 'js' && !t.slow) jobs.push({ where: `${key} code cho sẵn ${i} không được đạt`, ask: { lang, code: t.start, tests: t.tests }, ok: r => !r.results?.every(x => x.ok) });
    });
  }
  if (only.test('hello') && langs.includes(lang)) jobs.push({ where: 'hello', ask: { lang, code: localize({ lead: '', body: { run: '' } }, pack.hello, lang).body[0].run }, ok: r => r.out && !r.error, out: true });
  ran += jobs.length;
  // 4 việc một lúc: đủ nhanh mà không dồn dập vào một dịch vụ miễn phí. Bị từ chối thì dừng luôn, đừng gửi thêm.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let j; (j = jobs.shift());) {
      const r = await askLang(j.ask, onNode);
      if (r.stopped && r.broken) jobs.length = 0;
      if (!j.ok(r)) bad.push(`${lang} ${j.where}\n${JSON.stringify(r).slice(0, 700)}`);
      else if (show && j.out) console.log(`--- ${lang} ${j.where}\n${r.out}${r.error ? `[${r.error.line}] ${r.error.text} / ${r.error.hint}\n` : ''}`);
    }
  }));
}
if (bad.length) { console.error(bad.join('\n\n')); process.exit(1); }
console.log(`Đạt: ${langs.map(l => LANGS[l]).join(', ')}, ${ran} lần chạy thử.`);
