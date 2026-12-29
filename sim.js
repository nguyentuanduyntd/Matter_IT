// Bộ mô phỏng tải: tính một lần cho trạng thái ổn định, không chạy từng request.
// Sức chịu, độ trễ và giá là số làm tròn để học, không phải benchmark.

// Thứ tự khai báo cũng là thứ tự tính: khối đứng trước chỉ đẩy tải cho khối đứng sau, nên đồ thị không có vòng.
export const TYPES = {
  client: { name: 'Người dùng', to: ['cdn', 'gateway', 'lb', 'app', 'storage'], ms: 0, cost: 0, x: 88, y: 280, info: 'Nơi mọi request bắt đầu.' },
  cdn: { name: 'CDN', to: ['gateway', 'lb', 'app', 'storage'], cap: 200000, ms: 10, cost: 50, x: 352, y: 90, info: 'Giữ bản sao ảnh, video, file tĩnh ở gần người dùng. Trả được khoảng 95% lượt tải file.' },
  gateway: { name: 'API Gateway', to: ['lb', 'app'], cap: 50000, ms: 5, cost: 40, x: 264, y: 280, info: 'Cổng vào, giới hạn số request mỗi người. Chặn bot trước khi chúng tới app.' },
  lb: { name: 'Load balancer', to: ['app'], cap: 50000, ms: 2, cost: 25, x: 440, y: 280, info: 'Chia đều request cho các app server còn sống.' },
  app: { name: 'App server', to: ['cache', 'queue', 'db', 'replica', 'storage'], cap: 500, ms: 20, cost: 40, many: 1, x: 616, y: 280, info: 'Chạy code của bạn. Muốn nhiều máy cùng làm thì phía trước phải có load balancer.' },
  cache: { name: 'Cache', to: [], cap: 40000, ms: 2, cost: 60, many: 1, x: 800, y: 120, info: 'Giữ dữ liệu hay đọc trong RAM. App hỏi cache trước, không có mới xuống database.' },
  queue: { name: 'Hàng đợi', to: ['worker'], cap: 50000, ms: 5, cost: 30, x: 800, y: 420, info: 'Nhận việc ghi rồi trả lời người dùng ngay. Worker lấy ra làm dần.' },
  worker: { name: 'Worker', to: ['db', 'storage'], cap: 500, ms: 0, cost: 30, many: 1, x: 1020, y: 420, info: 'Lấy việc từ hàng đợi và ghi xuống database.' },
  db: { name: 'Database', to: ['replica'], cap: 2000, ms: 30, cost: 200, many: 1, unit: 'shard', x: 1020, y: 280, info: 'Bản gốc của dữ liệu. Tăng số lượng nghĩa là chia dữ liệu ra nhiều shard.' },
  replica: { name: 'Read replica', to: [], cap: 2000, ms: 30, cost: 150, many: 1, x: 1020, y: 140, info: 'Bản sao chỉ để đọc. Vẫn phải chép lại mọi lệnh ghi từ database gốc.' },
  storage: { name: 'Kho file', to: [], cap: 10000, ms: 60, cost: 20, x: 616, y: 90, info: 'Chứa ảnh, video, file lớn (kiểu S3). Rẻ hơn database rất nhiều.' },
};
const ORDER = Object.keys(TYPES);
export const MAX_COUNT = 60;
const CDN_HIT = 0.95;
const FILE_IN_DB = 5; // đọc một file từ database nặng bằng chừng này lượt đọc thường

export const num = n => Math.round(n).toLocaleString('vi-VN');
export const short = n => (n >= 1000 ? `${(n / 1000).toLocaleString('vi-VN', { maximumFractionDigits: n < 10000 ? 1 : 0 })}k` : String(Math.round(n)));
export const alive = n => Math.max(0, n.count - (n.down ?? 0));
export const costOf = graph => graph.nodes.reduce((sum, n) => sum + TYPES[n.type].cost * n.count, 0);

// graph('client lb app*4 db', 'client>lb lb>app app>db'): cách viết tắt cho bài học và lời giải.
export function graph(nodes, links) {
  return {
    nodes: nodes.split(' ').map(s => {
      const [type, count = 1] = s.split('*');
      return { id: type, type, count: +count, x: TYPES[type].x, y: TYPES[type].y };
    }),
    links: links.split(' ').map(s => s.split('>')),
  };
}

export function simulate({ nodes, links }, traffic, scale = 1) {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const inbox = new Map(nodes.map(n => [n.id, {}]));
  const flow = {};
  const out = { nodes: {}, flow, served: 0, latency: 0, backlog: 0, worked: 0, lost: [] };
  const fedBy = (n, type) => links.some(([a, b]) => b === n.id && byId.get(a).type === type);
  const next = (n, ...types) => {
    for (const type of types) {
      const found = links.filter(([a]) => a === n.id).map(([, b]) => byId.get(b))
        .filter(t => t.type === type && alive(t) && (type !== 'replica' || fedBy(t, 'db')));
      // Không có load balancer thì chẳng ai chia tải: mọi người vào cùng một app server.
      if (found.length) return type === 'app' && n.type !== 'lb' ? found.slice(0, 1) : found;
    }
    return [];
  };
  const lose = (node, n, why) => { if (n > 0) out.lost.push({ node: node.id, n, why }); };
  const serve = (n, ms) => { out.served += n; out.latency += n * ms; };
  const send = (from, targets, kind, n, ms, why) => {
    if (!(n > 0)) return;
    if (!targets.length) {
      if (kind === 'job') out.backlog += n;
      if (kind !== 'bot') lose(from, n, why);
      return;
    }
    const total = targets.reduce((sum, t) => sum + alive(t), 0);
    for (const t of targets) {
      const part = n * alive(t) / total;
      const box = inbox.get(t.id);
      const old = box[kind] ?? { n: 0, ms: 0 };
      box[kind] = { n: old.n + part, ms: (old.n * old.ms + part * ms) / (old.n + part) };
      const key = `${from.id}>${t.id}`;
      flow[key] = (flow[key] ?? 0) + part;
    }
  };

  for (const n of ORDER.flatMap(type => nodes.filter(x => x.type === type))) {
    const { type } = n;
    const T = TYPES[type];
    const box = inbox.get(n.id);
    if (type === 'client') for (const k of ['read', 'write', 'file', 'bot']) box[k] = { n: (traffic[k] ?? 0) * scale, ms: 0 };
    const got = k => box[k]?.n ?? 0;
    const total = got('read') + got('write') + got('file') + got('bot') + got('job');

    let machines = alive(n);
    if (type === 'app' && !fedBy(n, 'lb')) machines = n.down ? 0 : Math.min(1, machines);
    const cap = type === 'client' ? Infinity : T.cap * machines;
    let load = total;
    if (type === 'db') load += got('file') * (FILE_IN_DB - 1);
    if (type === 'replica') {
      // Mỗi replica chép lại toàn bộ lệnh ghi của database gốc, nên thêm replica không đỡ được phần ghi.
      for (const [a, b] of links) if (b === n.id && byId.get(a).type === 'db') load += (out.nodes[a].writes / byId.get(a).count) * machines;
    }
    const util = load === 0 ? 0 : cap ? load / cap : Infinity;
    let share = Math.min(1, 1 / (util || 1));
    if (type === 'db') share *= machines / n.count; // mất một shard là mất luôn phần dữ liệu trong đó
    const wait = T.ms / (1 - Math.min(util, 0.95));
    out.nodes[n.id] = { load, cap, util, dropped: type === 'worker' ? 0 : total * (1 - share), writes: (got('write') + got('job')) * share };

    if (type === 'worker') {
      out.backlog += total * (1 - share);
      send(n, next(n, 'db', 'storage'), 'job', total * share, 0, 'Worker chưa nối tới nơi để ghi dữ liệu.');
      continue;
    }
    if (type === 'db' || type === 'storage') {
      out.backlog += got('job') * (1 - share);
      out.worked += got('job') * share;
    }
    lose(n, (total - got('bot') - got('job')) * (1 - share), 'over');
    for (const k of ['read', 'write', 'file', 'bot']) {
      const amount = got(k) * share;
      if (!amount) continue;
      const ms = box[k].ms + wait;
      const file = k === 'file';
      const write = k === 'write';
      if (type === 'client') send(n, next(n, ...(file ? ['cdn', 'storage', 'gateway', 'lb', 'app'] : ['gateway', 'lb', 'app', 'cdn'])), k, amount, ms, file ? 'Người dùng chưa có đường nào để tải file.' : 'Người dùng chưa nối tới app server.');
      else if (type === 'cdn') {
        if (file) serve(amount * CDN_HIT, ms);
        send(n, next(n, ...(file ? ['storage'] : []), 'gateway', 'lb', 'app'), k, file ? amount * (1 - CDN_HIT) : amount, ms, file ? 'CDN chưa nối tới nơi chứa file gốc.' : 'CDN chỉ giữ file, chưa có đường tới app server cho các request còn lại.');
      } else if (type === 'gateway') { if (k !== 'bot') send(n, next(n, 'lb', 'app'), k, amount, ms, 'API Gateway chưa nối tới app server.'); }
      else if (type === 'lb') send(n, next(n, 'app'), k, amount, ms, 'Load balancer chưa có app server nào phía sau.');
      else if (type === 'app') {
        const to = file ? ['storage', 'db'] : write ? ['queue', 'db'] : ['cache', 'replica', 'db'];
        send(n, next(n, ...to), k, amount, ms, file ? 'App server chưa có chỗ lấy file.' : write ? 'App server chưa có chỗ để ghi dữ liệu (read replica chỉ đọc).' : 'App server chưa có chỗ để đọc dữ liệu.');
      } else if (type === 'cache') {
        const hit = (traffic.hot ?? 0.8) * machines / n.count;
        if (k !== 'bot') serve(amount * hit, ms);
        // Trượt cache thì chính app server đã hỏi phải đi xuống database.
        for (const [a, b] of links.filter(l => l[1] === n.id)) {
          const from = byId.get(a);
          send(from, next(from, 'replica', 'db'), k, amount * (1 - hit) * (flow[`${a}>${b}`] ?? 0) / total, ms, 'Cache không giữ hết dữ liệu: khi trượt, app server cần một database để hỏi.');
        }
      } else if (type === 'queue') { serve(amount, ms); send(n, next(n, 'worker'), 'job', amount, 0, 'Hàng đợi chưa có worker nào lấy việc ra làm.'); }
      else if (k !== 'bot') serve(amount, ms); // db, replica, storage: điểm cuối
    }
    if (type === 'db') for (const [a, b] of links) if (a === n.id) flow[`${a}>${b}`] = out.nodes[n.id].writes;
  }

  const wanted = ((traffic.read ?? 0) + (traffic.write ?? 0) + (traffic.file ?? 0)) * scale;
  out.success = wanted ? out.served / wanted : 1;
  out.latency = out.served ? out.latency / out.served : 0;
  return out;
}

export const GOOD = 0.99;
const requests = t => (t.read ?? 0) + (t.write ?? 0) + (t.file ?? 0) + (t.bot ?? 0);

// Tải lớn nhất mà vẫn phục vụ được 99% request của người dùng thật.
export function limitOf(g, traffic) {
  const ok = s => simulate(g, traffic, s).success >= GOOD;
  if (!ok(0.001)) return 0;
  let lo = 0.001, hi = 50;
  if (ok(hi)) return requests(traffic) * hi;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return requests(traffic) * lo;
}

// Tắt một máy của khối này. Database có replica thì replica được đôn lên thay.
export function breakOne(g, id) {
  const promoted = g.nodes.find(n => n.id === id).type === 'db' && g.links.map(l => (l[0] === id ? g.nodes.find(n => n.id === l[1]) : null)).find(n => n && alive(n));
  const hit = promoted ? promoted.id : id;
  return { ...g, nodes: g.nodes.map(n => (n.id === hit ? { ...n, down: (n.down ?? 0) + 1 } : n)) };
}
// CDN, gateway, load balancer, hàng đợi, kho file coi như dịch vụ thuê ngoài, nhà cung cấp đã lo dự phòng.
export function worstBreak(g, traffic) {
  return g.nodes.filter(n => ['app', 'cache', 'db', 'replica'].includes(n.type))
    .map(n => ({ node: n, success: simulate(breakOne(g, n.id), traffic).success }))
    .reduce((a, b) => (b.success < a.success ? b : a), { node: null, success: simulate(g, traffic).success });
}

// Sau giờ cao điểm, mất bao nhiêu phút để làm hết việc đang tồn trong hàng đợi.
export const drainMinutes = (r, peakMin) => (r.backlog < 1 ? 0 : r.worked ? (r.backlog * peakMin) / r.worked : Infinity);

export function grade(g, { traffic, goals, peakMin }) {
  const r = simulate(g, traffic);
  const list = [
    { key: 'success', label: 'Phục vụ được', want: '99%', got: `${(Math.floor(r.success * 1000) / 10).toLocaleString('vi-VN')}%`, ok: r.success >= GOOD },
    { key: 'latency', label: 'Độ trễ trung bình', want: `≤ ${goals.latency} ms`, got: r.served ? `${num(r.latency)} ms` : 'không có', ok: r.served > 0 && Math.round(r.latency) <= goals.latency },
    { key: 'cost', label: 'Chi phí mỗi tháng', want: `≤ $${num(goals.cost)}`, got: `$${num(costOf(g))}`, ok: costOf(g) <= goals.cost },
  ];
  if (goals.drain) {
    const m = drainMinutes(r, peakMin);
    list.push({ key: 'drain', label: 'Làm hết việc tồn', want: `≤ ${goals.drain} phút`, got: m === Infinity ? 'không bao giờ' : `${num(m)} phút`, ok: m <= goals.drain });
  }
  if (goals.survive) {
    const w = worstBreak(g, traffic);
    list.push({ key: 'survive', label: 'Khi hỏng một máy', want: '99%', got: `${(Math.floor(w.success * 1000) / 10).toLocaleString('vi-VN')}%`, ok: w.success >= GOOD, node: w.node });
  }
  return { result: r, list, passed: list.every(x => x.ok) };
}

// Nói bằng lời vì sao rớt request, lỗi nặng nhất đứng trước.
export function diagnose(g, r) {
  const byId = new Map(g.nodes.map(n => [n.id, n]));
  const notes = [];
  for (const n of g.nodes) {
    if (n.type === 'app' && n.count > 1 && !g.links.some(([a, b]) => b === n.id && byId.get(a).type === 'lb')) notes.push(`Có ${n.count} app server nhưng không có load balancer đứng trước, nên chỉ một máy làm việc.`);
    if (n.type === 'replica' && !g.links.some(([, b]) => b === n.id && byId.get(b))) notes.push('Read replica chưa nối với gì cả.');
    else if (n.type === 'replica' && !g.links.some(([a, b]) => b === n.id && byId.get(a).type === 'db')) notes.push('Read replica chưa được nối từ database, nên chưa có dữ liệu để đọc.');
  }
  const why = new Map();
  for (const l of r.lost) why.set(`${l.node}|${l.why}`, { ...l, n: l.n + (why.get(`${l.node}|${l.why}`)?.n ?? 0) });
  for (const l of [...why.values()].sort((a, b) => b.n - a.n)) {
    const { load, cap } = r.nodes[l.node];
    const n = byId.get(l.node);
    if (l.why !== 'over') notes.push(l.why);
    else if (load > cap) notes.push(`${TYPES[n.type].name} nhận ${num(load)} mỗi giây nhưng chỉ chịu được ${num(cap)}.`);
    else notes.push(`${TYPES[n.type].name} mất một phần dữ liệu vì có máy hỏng.`);
  }
  for (const n of g.nodes) {
    const s = r.nodes[n.id];
    if (n.type === 'worker' && s.util > 1) notes.push(`Worker làm được ${num(s.cap)} việc mỗi giây trong khi có ${num(s.load)} việc đổ vào, phần dư nằm chờ trong hàng đợi.`);
    else if (s.util > 0.8 && s.util <= 1) notes.push(`${TYPES[n.type].name} đang chạy ${Math.round(s.util * 100)}% sức, request phải xếp hàng nên độ trễ tăng vọt.`);
  }
  return [...new Set(notes)];
}
