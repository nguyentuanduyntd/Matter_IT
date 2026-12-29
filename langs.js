// Đổi một bài viết bằng Python sang ngôn ngữ khác, và dựng chương trình chấm cho ngôn ngữ đó.
// Không đụng tới trang web hay mạng, nên test.mjs dùng chung được. Phần chạy nằm ở compile.js.
export const LANGS = { py: 'Python', js: 'JavaScript', cpp: 'C++', cs: 'C#', java: 'Java' };

/* ---------- Đọc tệp mon/ngon-ngu/*.txt (cách viết xem README) ---------- */
export function parsePack(text) {
  const pack = {};
  for (const part of text.replace(/\r/g, '').split(/^=== /m).slice(1)) {
    const [head, ...sections] = part.split(/^--- /m), lesson = (pack[head.trim()] = {});
    for (const s of sections) {
      const cut = s.indexOf('\n');
      lesson[s.slice(0, cut).trim()] = s.slice(cut + 1).trimEnd();
    }
  }
  return pack;
}

const indent = (code, by = '    ') => code.replace(/^(?=.)/gm, by);
const CPP_HEAD = '#include <bits/stdc++.h>\nusing namespace std;\n\n';
// Thêm phần khung bắt buộc của C++ và Java: "hàm @main lệnh @class lớp".
function frame(lang, code, whole, room) {
  const at = code.search(/^@class$/m), classes = at < 0 ? '' : code.slice(at + 7).trim();
  const rest = at < 0 ? code : code.slice(0, at).trimEnd();
  const parts = rest.split(/^@main\n/m), fns = whole && parts.length < 2 ? '' : parts[0].trimEnd(), main = whole ? parts.at(-1) : '', blank = pad => (room && whole ? `\n${pad}` : '');
  if (lang === 'cpp') return CPP_HEAD + [fns, whole && `int main() {\n${indent(main)}${blank('    ')}\n}`].filter(Boolean).join('\n\n');
  if (lang !== 'java') return code + blank('');
  const body = [fns && indent(fns), whole && `    public static void main(String[] args) {\n${indent(main, '        ')}${blank('        ')}\n    }`].filter(Boolean).join('\n\n');
  return ['import java.util.*;', body && `class ${whole ? 'Main' : 'Bai'} {\n${body}\n}`, classes].filter(Boolean).join('\n\n');
}

/* ---------- Tên và từ ngữ theo từng ngôn ngữ ---------- */
const camel = s => s.replace(/_+([a-z0-9])/g, (_, c) => c.toUpperCase());
const pascal = s => camel(s).replace(/^./, c => c.toUpperCase());
const nameIn = (lang, s, isCall) => (lang === 'cpp' ? s : lang === 'cs' && isCall ? pascal(s) : camel(s));
const DICT = { js: 'object', cpp: 'map', cs: 'Dictionary', java: 'Map' };
const NONE = { js: 'null', cpp: 'nullptr', cs: 'null', java: 'null' };
const words = (lang, html) => html
  .replace(/\b[Dd]ictionary\b/g, DICT[lang])
  .replace(/<code>(.*?)<\/code>/g, (_, code) => `<code>${code
    .replace(/(?<![-\w])(True|False|None)(?![-\w])/g, w => (w === 'None' ? NONE[lang] : w.toLowerCase()))
    .replace(/\b[a-z]\w*\b(\()?/g, (all, call) => nameIn(lang, all.replace('(', ''), call || all.includes('_')) + (call ?? ''))}</code>`);

/* ---------- Phép thử: viết bằng Python, đọc rồi in ra ngôn ngữ khác ---------- */
export function translate(lang, text) {
  const tokens = text.match(/"[^"]*"|[A-Za-z_]\w*|-?\d+(?:\.\d+)?|\S/g) ?? [];
  let i = 0;
  const next = want => { if (want && tokens[i] !== want) throw Error(`${text}: cần ${want}, gặp ${tokens[i]}`); return tokens[i++]; };
  const items = (end, read) => { const all = []; while (tokens[i] !== end) { all.push(read()); if (tokens[i] === ',') i++; } next(end); return all; };
  const join = (a, open, close) => open + a.map(x => x.text).join(', ') + close;
  function value() {
    const t = next();
    if (t === '[') {
      const all = items(']', postfix);
      if (lang !== 'java') return { text: lang === 'cpp' ? join(all, '{', '}') : join(all, '[', ']') };
      const type = all[0]?.type ?? 'int';
      return { type: `${type}[]`, text: `new ${type}[]${join(all.map(x => ({ text: x.type.endsWith('[]') ? x.text.replace(/^new \w+(\[\])+/, '') : x.text })), '{', '}')}` };
    }
    if (t === '(') {
      const all = items(')', postfix);
      if (lang === 'java') throw Error(`${text}: Java không có tuple, viết riêng phép thử`);
      return { text: { js: join(all, '[', ']'), cpp: join(all, '{', '}'), cs: join(all, '(', ')') }[lang] };
    }
    if (t === '{') {
      const all = items('}', () => { const k = value().text; next(':'); return [k, postfix().text]; });
      return { text: {
        js: `{${all.map(([k, v]) => `${k}: ${v}`).join(', ')}}`, cpp: `{${all.map(([k, v]) => `{${k}, ${v}}`).join(', ')}}`,
        cs: `new() { ${all.map(([k, v]) => `[${k}] = ${v}`).join(', ')} }`, java: `Map.of(${all.flat().join(', ')})`,
      }[lang] };
    }
    if (t[0] === '"') return { type: 'String', text: t };
    if (/^-?\d/.test(t)) return { type: t.includes('.') ? 'double' : 'int', text: t };
    if (t === 'True' || t === 'False') return { type: 'boolean', text: t.toLowerCase() };
    if (t === 'None') return { text: NONE[lang] };
    const name = isCall => ({ type: t, text: /^[A-Z]/.test(t) ? (isCall && lang !== 'cpp' ? `new ${t}` : t) : nameIn(lang, t, isCall) });
    if (t === 'isinstance') {
      const [a, b] = (next('('), items(')', postfix)).map(x => x.text);
      return { text: { js: `${a} instanceof ${b}`, java: `${a} instanceof ${b}`, cs: `${a} is ${b}`, cpp: `is_base_of_v<${b}, decltype(${a})>` }[lang] };
    }
    return name(tokens[i] === '(');
  }
  function postfix() {
    let x = value();
    for (;;) {
      if (tokens[i] === '(') { next(); x = { type: x.type, text: x.text + join(items(')', postfix), '(', ')') }; }
      else if (tokens[i] === '.') { next(); const n = next(); x = { type: x.type, text: `${x.text}.${nameIn(lang, n, tokens[i] === '(')}` }; }
      else return x;
    }
  }
  const x = postfix().text;
  if (i < tokens.length) throw Error(`${text}: thừa ${tokens.slice(i).join(' ')}`);
  return x;
}
// Kết quả cần có, đổi sang JSON để mọi ngôn ngữ so chung một kiểu.
export const jsonOf = python => python.replace(/"[^"]*"|True|False|None|[()]/g, t => ({ True: 'true', False: 'false', None: 'null', '(': '[', ')': ']' })[t] ?? t);
const DECLARE = { js: 'let', cpp: 'auto', cs: 'var', java: 'var' };
const setup = (lang, line) => { const m = line.match(/^(\w+) = (.+)$/); return `${m ? `${DECLARE[lang]} ${m[1]} = ${translate(lang, m[2])}` : translate(lang, line)};`; };
function testsIn(lang, t, own) {
  if (!own) {
    return t.tests.map(x => (x.throws ? { throws: translate(lang, x.throws) } : !x.call ? x
      : { call: translate(lang, x.call), want: jsonOf(x.want), ...(x.do && { do: x.do.split('\n').map(d => setup(lang, d)).join('\n') }) }));
  }
  const tests = [];
  let first = [];
  for (const line of own.split('\n')) {
    if (line.startsWith('do ')) { first.push(line.slice(3)); continue; }
    const [call, want] = line.split(' => ');
    tests.push({ ...(line.startsWith('throws ') ? { throws: line.slice(7) } : { call, want }), ...(first.length && { do: first.join('\n') }) });
    first = [];
  }
  return tests;
}

/* ---------- Ghép thành bài học hoàn chỉnh ---------- */
export function localize(l, own = {}, lang) { // bài chỉ có chữ chung thì không có mục riêng
  const text = (k, base) => own[k] ?? words(lang, base);
  return {
    ...l, lead: text('lead', l.lead),
    body: [l.body].flat().map((b, i) => (typeof b === 'string' ? text(i, b) : { ...b, run: frame(lang, own[i], true) })),
    tasks: l.tasks?.map((t, i) => {
      const k = `t${i} `, whole = t.tests[0].call === undefined && !t.tests[0].throws;
      const start = own[`${k}start`].replace(/\{\n( *)\}/g, '{\n$1    \n$1}');
      return { ...t, ask: text(`${k}ask`, t.ask), hint: text(`${k}hint`, t.hint), start: frame(lang, start, whole, true), answer: frame(lang, own[`${k}answer`], whole), tests: testsIn(lang, t, own[`${k}tests`]) };
    }),
  };
}

/* ---------- Chương trình chấm ----------
   Mỗi phép thử in một dòng "::số kết-quả-JSON", hoặc "::số! dòng|lỗi". Mọi dòng khác là do người học in ra. */
const CPP = `
#include <bits/stdc++.h>
namespace cham {
using namespace std;
template <class T> string show(const T& x) {
  if constexpr (is_same_v<T, bool>) return x ? "true" : "false";
  else if constexpr (is_same_v<T, char>) return show(string(1, x));
  else if constexpr (is_convertible_v<T, string>) { string s = x, r = "\\""; for (char c : s) { if (c == '"' || c == '\\\\') r += '\\\\'; if (c == '\\n') r += "\\\\n"; else r += c; } return r + "\\""; }
  else if constexpr (is_arithmetic_v<T>) { ostringstream o; o << setprecision(12) << x; return o.str(); }
  else if constexpr (requires { x.first; x.second; }) return "[" + show(x.first) + "," + show(x.second) + "]";
  else if constexpr (requires { typename T::mapped_type; }) { string r; for (auto& [k, v] : x) r += (r.empty() ? "" : ",") + show(k) + ":" + show(v); return "{" + r + "}"; }
  else if constexpr (requires { x.begin(); }) { string r; for (typename T::value_type y : x) r += (r.empty() ? "" : ",") + show(y); return "[" + r + "]"; }
  else return "\\"?\\"";
}
}
std::vector<int> day(int n) { std::vector<int> v(n); std::iota(v.begin(), v.end(), 0); return v; }
`;
const CS = `string ChamShow(object x) => x switch { null => "null", bool b => b ? "true" : "false", char c => ChamShow(c.ToString()),
  string s => "\\"" + s.Replace("\\\\", "\\\\\\\\").Replace("\\"", "\\\\\\"").Replace("\\n", "\\\\n") + "\\"",
  System.Collections.IDictionary d => "{" + string.Join(",", d.Keys.Cast<object>().Select(k => ChamShow(k.ToString()) + ":" + ChamShow(d[k]))) + "}",
  System.Runtime.CompilerServices.ITuple t => "[" + string.Join(",", Enumerable.Range(0, t.Length).Select(i => ChamShow(t[i]))) + "]",
  System.Collections.IEnumerable e => "[" + string.Join(",", e.Cast<object>().Select(ChamShow)) + "]",
  IFormattable f => f.ToString(null, System.Globalization.CultureInfo.InvariantCulture), _ => "\\"?\\"" };
void ChamLoi(int i, Exception e) => Console.WriteLine("\\n::" + i + "! " + System.Text.RegularExpressions.Regex.Match(e.StackTrace ?? "", @":line (\\d+)").Groups[1].Value + "|" + e.GetType().Name + ": " + e.Message.Split('\\n')[0]);
`;
const JAVA = `
    static String chamShow(Object x) {
        if (x == null) return "null";
        if (x instanceof String || x instanceof Character) return '"' + x.toString().replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"").replace("\\n", "\\\\n") + '"';
        if (x instanceof Number || x instanceof Boolean) return x.toString();
        java.util.StringJoiner r = new java.util.StringJoiner(",");
        if (x instanceof java.util.Map<?, ?> m) { m.forEach((k, v) -> r.add(chamShow(k.toString()) + ":" + chamShow(v))); return "{" + r + "}"; }
        if (x instanceof Iterable<?> a) for (Object y : a) r.add(chamShow(y));
        else if (x.getClass().isArray()) for (int i = 0; i < java.lang.reflect.Array.getLength(x); i++) r.add(chamShow(java.lang.reflect.Array.get(x, i)));
        else if (x.getClass().isRecord()) for (var c : x.getClass().getRecordComponents()) { try { c.getAccessor().setAccessible(true); r.add(chamShow(c.getAccessor().invoke(x))); } catch (Exception e) { r.add("null"); } }
        else return "\\"?\\"";
        return "[" + r + "]";
    }
    static void chamLoi(int i, Throwable e) {
        int dong = 0;
        for (var s : e.getStackTrace()) if ("example.java".equals(s.getFileName())) { dong = s.getLineNumber(); break; }
        System.out.println("\\n::" + i + "! " + dong + "|" + e.getClass().getSimpleName() + ": " + e.getMessage());
    }
`;
// Chạy trong Worker của trình duyệt, trước code của người học.
function jsPrelude(stdin, echo, shift) {
  const lines = stdin === '' ? [] : stdin.split('\n');
  let out = '';
  const write = text => { out += text; if (out.length > 20000) throw Error('In ra quá nhiều, có vòng lặp nào không dừng không?'); };
  const show = (v, inside) => {
    if (typeof v === 'string') return inside ? `'${v}'` : v;
    if (typeof v === 'function') return `[Function: ${v.name}]`;
    if (v === null || typeof v !== 'object') return String(v);
    if (v instanceof Error) return `${v.name}: ${v.message}`;
    const list = (a, open, close) => (a.length ? `${open} ${a.join(', ')} ${close}` : open + close);
    if (Array.isArray(v)) return list(v.map(x => show(x, true)), '[', ']');
    if (v instanceof Set) return `Set(${v.size}) ${list([...v].map(x => show(x, true)), '{', '}')}`;
    if (v instanceof Map) return `Map(${v.size}) ${list([...v].map(([k, x]) => `${show(k, true)} => ${show(x, true)}`), '{', '}')}`;
    const kind = v.constructor?.name;
    return (kind && kind !== 'Object' ? `${kind} ` : '') + list(Object.entries(v).map(([k, x]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`}: ${show(x, true)}`), '{', '}');
  };
  const plain = v => (v instanceof Map ? Object.fromEntries([...v].map(([k, x]) => [k, plain(x)])) : v instanceof Set ? [...v].map(plain) : Array.isArray(v) ? v.map(plain) : typeof v === 'number' && !Number.isFinite(v) ? String(v) : v);
  self.console = { log: (...a) => write(`${a.map(x => show(x)).join(' ')}\n`) };
  self.console.error = self.console.warn = self.console.info = self.console.log;
  self.prompt = (ask = '') => { if (!lines.length) throw Error('hết dữ liệu nhập'); const s = lines.shift(); if (echo) write(`${ask}${s}\n`); return s; };
  self.__cham = (i, f, throws) => {
    try { const v = f(); write(`\n::${i} ${throws ? '"không báo lỗi"' : JSON.stringify(plain(v)) ?? 'undefined'}\n`); }
    catch (e) { write(throws && e instanceof Error && !(e instanceof ReferenceError || e instanceof TypeError) ? `\n::${i} "báo lỗi"\n` : `\n::${i}! ${[...(e?.stack ?? '').matchAll(/:(\d+):\d+/g)].map(m => m[1] - shift).find(n => n > 0) ?? ''}|${e?.name ?? 'Lỗi'}: ${e?.message ?? e}\n`); }
  };
  self.__xong = error => postMessage({ out, error });
  self.addEventListener('error', e => { e.preventDefault(); self.__xong({ line: e.lineno - shift, text: e.message.replace(/^Uncaught /, '') }); });
}
const JS_HEAD = ['"use strict";', String(jsPrelude)].join('\n');
export const JS_SHIFT = JS_HEAD.split('\n').length + 1; // số dòng đứng trước code của người học
const FAR = 100000; // dòng của phần chấm C# được đánh số từ đây, để không lẫn với code người học

// tests: chấm hàm; bỏ trống thì chạy nguyên chương trình.
export function build(lang, code, tests, { stdin = '', echo = false } = {}) {
  const line = x => (x.do ? `${x.do}\n` : '');
  if (lang === 'js') return `${JS_HEAD}\njsPrelude(${JSON.stringify(stdin)}, ${echo}, ${JS_SHIFT});\n${code}\n;${(tests ?? []).map((x, i) => `${line(x)}__cham(${i}, () => ${x.call ?? x.throws}, ${!!x.throws});`).join('\n')}\n__xong();`;
  if (lang === 'cpp') {
    if (!tests) return code;
    return `${code}\n${CPP}int main() {\n${tests.map((x, i) => `${line(x)}try { ${x.throws ? `${x.throws}; std::cout << "\\n::${i} \\"không báo lỗi\\"" << std::endl; } catch (const std::invalid_argument&) { std::cout << "\\n::${i} \\"báo lỗi\\"" << std::endl;` : `auto cham_r = ${x.call}; std::cout << "\\n::${i} " << cham::show(cham_r) << std::endl;`} } catch (const std::exception& e) { std::cout << "\\n::${i}! |" << e.what() << std::endl; }`).join('\n')}\n}`;
  }
  if (lang === 'cs') {
    const using = [], own = code.replace(/^[ \t]*using [\w.]+;/gm, u => { using.push(u.trim()); return ''; });
    const head = `${[...new Set(['System', 'System.IO', 'System.Linq', 'System.Text', 'System.Threading', 'System.Collections.Generic'].map(n => `using ${n};`).concat(using))].join('\n')}\n#nullable disable\n#pragma warning disable\n#line ${FAR}\n`;
    return `${head}${!tests ? '' : `${CS}${tests.map((x, i) => `${line(x)}try { ${x.throws ? `${x.throws}; Console.WriteLine("\\n::${i} \\"không báo lỗi\\""); } catch (ArgumentException) { Console.WriteLine("\\n::${i} \\"báo lỗi\\"");` : `Console.WriteLine("\\n::${i} " + ChamShow(${x.call}));`} } catch (Exception e) { ChamLoi(${i}, e); }`).join('\n')}\n`}#line 1\n${own}`;
  }
  const own = code.replace(/\bpublic class\b/g, 'class');
  if (!tests) return own;
  return `${own}\nclass Main${/\bclass Bai\b/.test(own) ? ' extends Bai' : ''} {${JAVA}    public static void main(String[] args) {\n${tests.map((x, i) => `${line(x)}try { ${x.throws ? `${x.throws}; System.out.println("\\n::${i} \\"không báo lỗi\\""); } catch (IllegalArgumentException e) { System.out.println("\\n::${i} \\"báo lỗi\\"");` : `System.out.println("\\n::${i} " + chamShow(${x.call}));`} } catch (Throwable e) { chamLoi(${i}, e); }`).join('\n')}\n    }\n}`;
}

/* ---------- Đọc kết quả ---------- */
const HINTS = [
  [/expected ['‘]?;|';' expected|; expected/, 'Thiếu dấu chấm phẩy, thường là ở cuối dòng ngay phía trên.'],
  [/not declared in this scope|cannot find symbol|does not exist in the current context|is not defined/, 'Tên này chưa được khai báo. Kiểm tra chính tả, chữ hoa chữ thường, hoặc biến nằm ngoài cặp ngoặc nhọn.'],
  [/no return statement|not all code paths return|missing return statement/, 'Hàm phải trả về kết quả ở mọi nhánh. Xem có trường hợp nào đi tới cuối hàm mà không gặp return.'],
  [/cannot convert|incompatible types|Cannot implicitly convert|invalid conversion|cannot be applied to/i, 'Hai kiểu dữ liệu không khớp nhau. Xem kiểu của biến và kiểu của giá trị đang gán hoặc truyền vào.'],
  [/might not have been initialized|unassigned local/, 'Biến này chưa có giá trị ban đầu.'],
  [/already (been )?defined|redefinition|redeclaration|already been declared|partial modifier/, 'Tên này đã được dùng cho thứ khác. Bài viết hàm thì trang tự gọi hàm, bạn không cần viết main.'],
  [/undefined reference/, 'Có hàm được gọi nhưng chưa có thân hàm, hoặc sai tên.'],
  [/reached end of file|expected ['‘]?[)}\]]|[)}\]]'? expected|Unexpected end of input|Invalid or unexpected token|Unexpected token|illegal start/, 'Máy không đọc được chỗ này. Đếm lại các dấu ngoặc và dấu nháy, cả ở dòng phía trên.'],
  [/OutOfBounds|IndexOutOfRange|Index was out of range|Index was outside|__n < this->size\(\)|__pos <=? size\(\)|out_of_range/, 'Vị trí nằm ngoài danh sách. Danh sách n phần tử có vị trí từ 0 đến n - 1.'],
  [/NullPointer|NullReference|Cannot read properties of/, 'Đang dùng một thứ rỗng (null) hoặc chưa được tạo.'],
  [/SIGSEGV/, 'Chương trình đụng vào vùng nhớ không được phép. Thường là dùng con trỏ rỗng, hoặc hàm gọi chính nó mãi không dừng.'],
  [/StackOverflow|Maximum call stack|stack overflow/i, 'Hàm gọi chính nó mãi không dừng. Kiểm tra điều kiện dừng.'],
  [/ArithmeticException|DivideByZero|SIGFPE/, 'Đang chia cho 0. Kiểm tra số chia trước khi chia.'],
  [/NumberFormat|FormatException|InputMismatch|stoi|stod/, 'Chuỗi này không đổi được sang số.'],
  [/hết dữ liệu nhập|NoSuchElement|ArgumentNullException/, 'Chương trình đọc nhiều hơn số dòng dữ liệu nhập.'],
  [/is not a function/, 'Không có hàm tên này ở đối tượng đó. Kiểm tra chính tả, và xem đối tượng có đúng kiểu bạn nghĩ không.'],
  [/Assignment to constant/, 'Biến khai báo bằng const không gán lại được, dùng let.'],
  [/collection was modified|ConcurrentModification/i, 'Không được thêm hay xóa phần tử trong lúc đang duyệt danh sách đó.'],
];
export function explain(text, line, code) {
  const last = code.split('\n').length, mine = line > 0 && line <= last;
  // Lỗi biên dịch nằm trong phần chấm: code đúng cú pháp nhưng không có hàm như đề yêu cầu.
  const hint = HINTS.find(([re]) => re.test(text))?.[1] ?? '';
  if (line > last) return { line: null, text, hint: /end of (input|file)|Unexpected|expected|not allowed here/.test(text) ? 'Có dấu ngoặc nhọn hoặc ngoặc tròn mở ra mà chưa đóng.' : /redefinition/.test(text) ? hint : 'Trang không gọi được hàm như đề yêu cầu. Kiểm tra tên hàm, số tham số và các kiểu dữ liệu.' };
  return { line: mine ? line : null, text, hint };
}
export function compileError(text, code) {
  const m = text.match(/(?:^|\n)([^\n]*?)[:(](\d+)[:,)][^\n]*?error(?: CS\d+)?: ([^\n]+)/);
  if (m && /include/.test(m[1])) return explain('expected }', Infinity, code); // lỗi nổ ra trong thư viện nạp ở phần chấm: ngoặc phía trên chưa đóng
  const symbol = text.match(/cannot find symbol[^]*?symbol: +([^\n]+)/)?.[1]; // javac ghi tên bị thiếu ở dòng khác
  if (m) return explain(m[3].replace(/ \[[^\]]*\]$| and no accessible extension method.*| \(are you missing.*/, '') + (symbol && /cannot find symbol/.test(m[3]) ? `: ${symbol}` : ''), +m[2], code);
  return explain(text.split('\n').find(l => /error|undefined reference/.test(l)) ?? text.split('\n')[0] ?? 'Không biên dịch được.', 0, code);
}
export function crash(stderr, code) {
  const text = stderr.match(/(?:Unhandled exception\. |Exception in thread "main" )([^\n]+)/)?.[1]
    ?? stderr.match(/what\(\): +([^\n]+)/)?.[1] ?? stderr.match(/Assertion '[^']+' failed|Stack overflow/)?.[0] ?? stderr.match(/SIG[A-Z]+/)?.[0] ?? stderr.trim().split('\n')[0] ?? '';
  const lines = [...stderr.matchAll(/(?::line |example\.java:)(\d+)/g)].map(m => +m[1]);
  return explain(text.replace(/^(?:java\.lang\.|java\.util\.|System\.)/, '') || 'Chương trình dừng giữa chừng.', lines.find(n => n <= code.split('\n').length) ?? 0, code);
}

export function same(got, want) {
  if (typeof want === 'number') return typeof got === 'number' && Math.abs(got - want) <= 1e-6 * Math.max(1, Math.abs(want));
  if (want === null || typeof want !== 'object') return (got ?? null) === want;
  if (got === null || typeof got !== 'object' || Array.isArray(got) !== Array.isArray(want)) return false;
  const keys = Object.keys(want);
  return keys.length === Object.keys(got).length && keys.every(k => k in got && same(got[k], want[k]));
}
// Tách dòng chấm khỏi những gì người học tự in ra.
export function readResults(out, tests, code, died) {
  const found = {}, printed = out.replace(/\n?^::(\d+)(!?) (.*)$\n?/gm, (_, i, bad, text) => { found[i] = { bad, text }; return ''; });
  const results = tests.map((t, i) => {
    const r = { call: t.call ?? t.throws, do: t.do ?? '', want: t.throws ? 'báo lỗi' : t.want, ok: false, error: null }, f = found[i];
    if (!f) return { ...r, error: died ?? { line: null, text: 'Chương trình dừng trước phép thử này.', hint: '' } };
    if (f.bad) { const [line, ...text] = f.text.split('|'); return { ...r, error: explain(text.join('|'), +line <= code.split('\n').length ? +line : 0, code) }; }
    let got;
    try { got = JSON.parse(f.text); } catch { got = undefined; }
    r.got = t.throws ? got : f.text;
    r.ok = t.throws ? got === 'báo lỗi' : same(got, JSON.parse(t.want)) && f.text !== 'undefined';
    if (f.text === 'undefined') r.note = 'Hàm không trả về gì. Bạn đã return kết quả chưa, hay mới chỉ in ra?';
    return r;
  });
  return { results, printed };
}
export const tidy = text => text.trim().split('\n').map(l => l.trimEnd()).join('\n');
