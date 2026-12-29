// Chạy JavaScript ngay trong trình duyệt; C++, C#, Java thì gửi tới Compiler Explorer (godbolt.org) biên dịch và chạy.
import { JS_SHIFT, LANGS, build, compileError, crash, explain, readResults, tidy } from './langs.js';

const COMPILERS = {
  cpp: { id: 'g142', lang: 'c++', args: '-std=c++20 -O1 -Werror=return-type -D_GLIBCXX_ASSERTIONS -fdiagnostics-color=never' },
  cs: { id: 'dotnet80csharpcoreclr', lang: 'csharp', args: '' },
  java: { id: 'java2102', lang: 'java', args: '' },
};
// Java cần LC_ALL để in đúng tiếng Việt, C# cần tắt tối ưu thì số dòng của lỗi mới đúng.
const ENV = [{ name: 'LC_ALL', value: 'C.UTF-8' }, { name: 'DOTNET_JITMinOpts', value: '1' }];
const lines = part => (part ?? []).map(l => l.text).join('\n').replace(/\u001b\[[0-9;]*[mK]/g, '');

// Trả về { out, error } hoặc { stopped }. broken: code chưa biên dịch được, chạy lại với dữ liệu khác cũng vậy.
async function remote(lang, source, stdin, code) {
  const c = COMPILERS[lang];
  let r;
  try {
    const answer = await fetch(`https://godbolt.org/api/compiler/${c.id}/compile`, {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, signal: AbortSignal.timeout(45000),
      body: JSON.stringify({ source, lang: c.lang, allowStoreCodeDebug: false, options: {
        userArguments: c.args, compilerOptions: { executorRequest: true }, filters: { execute: true },
        executeParameters: { args: [], stdin, runtimeTools: [{ name: 'env', options: ENV }] },
      } }),
    });
    if (answer.status === 429) return { stopped: `Máy biên dịch ${LANGS[lang]} đang quá đông, đợi một phút rồi bấm lại.`, broken: true };
    if (!answer.ok) throw Error(answer.status);
    r = await answer.json();
  } catch { return { stopped: `Không gọi được máy biên dịch ${LANGS[lang]}. Kiểm tra mạng, hoặc đợi một phút rồi bấm lại.`, broken: true }; }
  const out = lines(r.stdout), stderr = lines(r.stderr);
  if (!r.didExecute) return { out: '', error: compileError(`${lines(r.buildResult?.stderr)}\n${lines(r.buildResult?.stdout)}`.trim() || stderr, code), broken: true };
  if (r.timedOut) return { stopped: 'Chạy quá 20 giây nên bị dừng. Có vòng lặp nào không kết thúc, hoặc cách làm quá chậm không?' };
  return { out: out && `${out}\n`, error: r.code ? crash(stderr, code) : null };
}

function local(source, code) {
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  return new Promise(resolve => {
    const worker = new Worker(url);
    const done = r => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(r); };
    const timer = setTimeout(() => done({ stopped: 'Chạy quá 6 giây nên bị dừng. Có vòng lặp nào không kết thúc, hoặc cách làm quá chậm không?' }), 6000);
    worker.onmessage = ({ data }) => done({ out: data.out, error: data.error && explain(data.error.text, data.error.line, code) });
    worker.onerror = e => { e.preventDefault(); done({ out: '', error: explain(e.message.replace(/^Uncaught /, ''), e.lineno - JS_SHIFT, code), broken: true }); }; // sai cú pháp
  });
}

// run: cách chạy JavaScript, test.mjs thay bằng cách chạy trên Node.
export async function askLang({ lang, code, stdin = '', tests, sample }, run = local) {
  const start = (list, input, echo) => { const source = build(lang, code, list, { stdin: input, echo }); return lang === 'js' ? run(source, code) : remote(lang, source, input, code); };
  if (!tests) {
    // Bài viết hàm bằng ngôn ngữ phải biên dịch thì không có gì để chạy, nên gọi thử hàm với vài ví dụ.
    const r = await start(sample, stdin, true);
    if (!sample || r.stopped) return r;
    const { results, printed } = readResults(r.out, sample, code, r.error);
    return { out: printed + (r.broken ? '' : results.filter(x => x.got).map(x => `${x.call} cho ${x.got}\n`).join('')), error: r.error ?? results.find(x => x.error)?.error };
  }
  if (tests[0].call || tests[0].throws) {
    const r = await start(tests, '', false);
    if (r.stopped) return r;
    return r.broken ? { error: r.error } : { results: readResults(r.out, tests, code, r.error).results };
  }
  // Chấm cả chương trình: lần đầu biên dịch được rồi mới gửi các bộ dữ liệu còn lại.
  const first = await start(null, tests[0].in ?? '', false);
  if (first.broken) return first.stopped ? first : { error: first.error };
  const all = [first, ...await Promise.all(tests.slice(1).map(t => start(null, t.in ?? '', false)))];
  return all.find(r => r.stopped) ?? { results: all.map((r, i) => {
    const t = tests[i], got = tidy(r.out), want = tidy(t.out);
    return { ok: !r.error && got === want, got, want, in: t.in ?? '', error: r.error };
  }) };
}
