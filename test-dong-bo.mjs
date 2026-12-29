// Thử đồng bộ giữa nhiều máy với một Supabase giả lập trong bộ nhớ. Chạy: node test-dong-bo.mjs
import assert from 'node:assert/strict';
import { register } from 'node:module';

register(`data:text/javascript,${encodeURIComponent(`export const resolve = (s, c, next) => s.includes('@supabase/supabase-js')
  ? { url: 'data:text/javascript,export const createClient = () => globalThis.taoClient()', shortCircuit: true } : next(s, c);`)}`);
globalThis.location = { search: '', hash: '', origin: 'http://thu', pathname: '/' };

/* ---------- Supabase giả lập: câu lệnh chỉ có then, không có catch, đúng như bản thật ---------- */
const KHOA = { profiles: [], user_progress: ['item_key'], user_submissions: ['slot_key'], user_graphs: ['lesson_key'], leaderboard_entries: [] };
const kho = Object.fromEntries(Object.keys(KHOA).map(b => [b, []]));
let matMang = false, khiDoc = null;
function lenh(bang) {
  const loc = [];
  let viec = 'doc', ghi = [], mot = false;
  const hop = r => loc.every(([c, v]) => r[c] === v);
  const chay = async () => {
    await new Promise(r => setTimeout(r, 5));
    if (matMang) return { data: null, error: { message: 'Failed to fetch' } };
    if (viec === 'doc') khiDoc?.();
    if (viec === 'xoa') kho[bang] = kho[bang].filter(r => !hop(r));
    if (viec === 'sua') kho[bang].filter(hop).forEach(r => Object.assign(r, ghi[0]));
    if (viec === 'ghi') for (const moi of ghi) {
      const cu = kho[bang].find(r => ['user_id', ...KHOA[bang]].every(k => r[k] === moi[k]));
      if (cu) Object.assign(cu, moi); else kho[bang].push({ ...moi });
    }
    const data = structuredClone(viec === 'ghi' ? ghi : kho[bang].filter(hop));
    return { data: mot ? data[0] ?? null : data, error: null };
  };
  const q = {
    select: () => q, eq: (c, v) => (loc.push([c, v]), q), single: () => (mot = true, q), maybeSingle: () => (mot = true, q),
    upsert: r => (viec = 'ghi', ghi = [r].flat(), q), update: r => (viec = 'sua', ghi = [r], q), delete: () => (viec = 'xoa', q),
    then: (ok, no) => chay().then(ok, no),
  };
  return q;
}
globalThis.taoClient = () => ({
  from: lenh,
  auth: {
    getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => {}, signOut: async () => ({ error: null }),
    signInWithPassword: async ({ email }) => ({ data: { user: { id: email, email } }, error: null }),
  },
});

/* ---------- Một máy: supabase.js riêng, dữ liệu trên máy giống me trong app.js ---------- */
let so = 0;
async function may() {
  const s = await import(`./supabase.js?may=${++so}`);
  const trong = () => ({ ok: {}, code: {}, graphs: {}, dirty: {}, owner: '', last: '' });
  const me = { ...trong(), lang: 'py', theme: 'dark', view: 'road' };
  await s.initCloud({
    getState: () => me, countStats: () => ({ lessons: 0, items: Object.keys(me.ok).length }),
    saved: gui => { for (const k in gui) if (me.dirty[k] === gui[k]) delete me.dirty[k]; },
    reset: () => Object.assign(me, trong()),
    applyRemote: async m => Object.assign(me, m),
  });
  const viet = (k, v) => { me.code[k] = v; me.dirty[k] = performance.now(); s.pushCode(k, v); };
  return { s, me, viet, vao: ten => s.signIn(ten, 'x') };
}
const doi = ms => new Promise(r => setTimeout(r, ms));
const tren = (ten, k) => kho.user_submissions.find(r => r.user_id === ten && r.slot_key === k)?.code;

const a = await may(), b = await may();
a.me.ok['bai#t0'] = 1;
await a.vao('an');
assert.equal(kho.user_progress.length, 1, 'bài làm lúc chưa đăng nhập phải gộp lên tài khoản');
assert.equal(kho.leaderboard_entries.length, 0, 'tài khoản mới không được tự hiện tên lên bảng xếp hạng');

a.viet('bai#t0', 'máy A, bản 1');
a.me.graphs.de = { nodes: 1 }; a.me.dirty.de = 1; a.s.pushGraph('de', a.me.graphs.de);
await doi(1300);
assert.equal(tren('an', 'bai#t0'), 'máy A, bản 1', 'sửa code phải lên tài khoản');
assert.deepEqual(kho.user_graphs[0].graph, { nodes: 1 }, 'sơ đồ phải lên tài khoản');
assert.deepEqual(a.me.dirty, {}, 'gửi xong phải bỏ dấu chưa gửi');

await b.vao('an');
assert.equal(b.me.code['bai#t0'], 'máy A, bản 1');
b.viet('bai#t0', 'máy B, bản 2');
await doi(1300);
await a.s.syncAll();
assert.equal(a.me.code['bai#t0'], 'máy B, bản 2', 'máy A phải nhận bản mới của máy B, không đè bản cũ lên');

matMang = true;
a.viet('bai#t0', 'máy A, lúc mất mạng');
await doi(1300);
assert.equal(tren('an', 'bai#t0'), 'máy B, bản 2');
assert.equal((await a.s.signOut()).unsaved, true, 'chưa gửi được bài thì chưa cho đăng xuất');
assert.equal(a.me.code['bai#t0'], 'máy A, lúc mất mạng');
matMang = false;
khiDoc = () => { khiDoc = null; a.viet('bai#t1', 'gõ trong lúc đang đồng bộ'); };
await a.s.syncAll();
assert.equal(tren('an', 'bai#t0'), 'máy A, lúc mất mạng', 'có mạng lại phải gửi bù');
assert.equal(a.me.code['bai#t1'], 'gõ trong lúc đang đồng bộ');

assert.equal((await a.s.signOut()).ok, true);
assert.equal(tren('an', 'bai#t1'), 'gõ trong lúc đang đồng bộ', 'đăng xuất phải gửi nốt phần còn lại');
assert.deepEqual([a.me.ok, a.me.code, a.me.graphs, a.me.owner], [{}, {}, {}, ''], 'đăng xuất phải xóa bài khỏi máy');
await a.vao('binh');
assert.ok(!kho.user_progress.some(r => r.user_id === 'binh'), 'người sau không được nhận bài của người trước');

b.me.owner = 'an'; // hết phiên mà chưa bấm Đăng xuất, rồi người khác vào
await b.vao('chi');
assert.ok(!kho.user_progress.some(r => r.user_id === 'chi') && !kho.user_submissions.some(r => r.user_id === 'chi'));
assert.equal(b.me.owner, 'chi');
console.log('Đạt: đồng bộ giữa 2 máy, mất mạng, đăng xuất, đổi người dùng.');
process.exit(0);
