// Phòng thực hành & bài tập chấm tự động cho các môn hệ thống (Mạng máy tính, Hệ điều hành, Giải thuật).
// Thuần HTML/CSS/JS, không phụ thuộc ngôn ngữ lập trình, chạy và chấm trực tiếp trên trình duyệt.
import { t, tLab } from './i18n.js';
import { mountGit } from './git-lab.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export const LAB_KINDS = new Set([
  'net-latency', 'net-switch', 'net-cidr', 'net-lpm', 'net-tcp', 'net-cwnd',
  'net-dns', 'net-http', 'net-h2h3', 'net-dh', 'net-fw-cors', 'net-waterfall',
  'os-syscall', 'os-proc', 'os-sched', 'os-race', 'os-prodcons', 'os-banker',
  'os-alloc', 'os-tlb', 'os-paging', 'os-disk', 'os-inode', 'os-io',
  'dsa-graph', 'dsa-bst', 'dsa-list',
  'db-sql', 'db-join', 'db-isolation', 'db-index',
  'dp-solid', 'dp-creational', 'dp-structural', 'dp-behavioral',
  'git',
]);

/* ---------- Hỗ trợ tính toán mạng / OS dùng chung ---------- */
function parseIpv4(s) {
  const parts = String(s).trim().split('.');
  if (parts.length !== 4) return null;
  const nums = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const v = Number(p);
    if (v < 0 || v > 255) return null;
    nums.push(v);
  }
  return nums;
}
function ipToUint(nums) {
  return (((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3]) >>> 0;
}
function uintToIp(u) {
  return `${(u >>> 24) & 255}.${(u >>> 16) & 255}.${(u >>> 8) & 255}.${u & 255}`;
}
function ipToBits(nums) {
  return nums.map(v => v.toString(2).padStart(8, '0')).join('');
}
function classifyIp(nums) {
  const [a, b] = nums;
  if (a === 127) return 'Loopback (127.0.0.0/8)';
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'IP riêng (RFC 1918)';
  if (a === 169 && b === 254) return 'Link-local (APIPA)';
  return 'IP công cộng (Public)';
}
function modPow(base, exp, mod) {
  let res = 1, x = ((base % mod) + mod) % mod, e = Math.max(0, Math.floor(exp));
  while (e > 0) {
    if (e % 2 === 1) res = (res * x) % mod;
    x = (x * x) % mod;
    e = Math.floor(e / 2);
  }
  return res;
}
function parseOrigin(url) {
  const m = String(url).trim().match(/^(https?):\/\/([^/:]+)(?::(\d+))?(?:\/.*)?$/i);
  if (!m) return null;
  const scheme = m[1].toLowerCase();
  const host = m[2].toLowerCase();
  const port = m[3] || (scheme === 'https' ? '443' : '80');
  return { scheme, host, port, key: `${scheme}://${host}:${port}` };
}

/* ---------- 1. Phòng mô phỏng tương tác theo bài (l.lab) ---------- */
export function labHtml(lab) {
  const L = tLab(lab);
  return `<section class="lab" data-lab="${esc(L.kind)}" aria-label="${esc(L.title)}">
    <div class="lab-chrome">
      <span class="ide-left"><span class="ide-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>LAB // ${esc(L.kind.toUpperCase())}</span></span>
      <span class="lab-live"><i class="sys-led" aria-hidden="true"></i>${esc(t('labLive'))}</span>
    </div>
    <div class="lab-head">
      <div>
        <h2>${esc(L.title)}</h2>
        ${L.lead ? `<p class="small">${esc(L.lead)}</p>` : ''}
      </div>
    </div>
    <div class="lab-body" data-lab-body></div>
  </section>`;
}

export function wireLab(root, lab, ctx = {}) {
  if (!root || !lab) return;
  const body = root.querySelector('[data-lab-body]');
  if (!body) return;
  const mount = LAB_MOUNTS[lab.kind];
  if (mount) mount(body, lab, ctx);
}

const LAB_MOUNTS = {
  'net-latency'(el) {
    el.innerHTML = `
      <div class="lab-grid">
        <label class="lab-field">Kích thước dữ liệu (KB)<input type="range" data-k="kb" min="1" max="500" value="15"><b data-v="kb">15 KB</b></label>
        <label class="lab-field">Băng thông đường truyền (Mbps)<input type="range" data-k="mbps" min="10" max="1000" step="10" value="100"><b data-v="mbps">100 Mbps</b></label>
        <label class="lab-field">Khoảng cách cáp quang (km)<input type="range" data-k="km" min="100" max="15000" step="100" value="2200"><b data-v="km">2.200 km</b></label>
      </div>
      <div class="lab-presets">
        <button type="button" class="lab-chip" data-preset="15,100,2200">Hà Nội → Singapore</button>
        <button type="button" class="lab-chip" data-preset="15,100,14000">Hà Nội → Mỹ (100 Mbps)</button>
        <button type="button" class="lab-chip" data-preset="15,1000,14000">Hà Nội → Mỹ (1 Gbps)</button>
        <button type="button" class="lab-chip" data-preset="500,10,500">Tải ảnh 500 KB (10 Mbps)</button>
      </div>
      <div class="lab-stats" data-out></div>
      <div class="lab-bar-wrap" data-bars></div>`;
    const get = k => Number(el.querySelector(`[data-k="${k}"]`).value);
    const render = () => {
      const kb = get('kb'), mbps = get('mbps'), km = get('km');
      el.querySelector('[data-v="kb"]').textContent = `${kb} KB`;
      el.querySelector('[data-v="mbps"]').textContent = `${mbps} Mbps`;
      el.querySelector('[data-v="km"]').textContent = `${km.toLocaleString('vi-VN')} km`;
      const bytes = kb * 1000;
      const mtu = 1500, hdr = 40, payload = mtu - hdr;
      const pkts = Math.ceil(bytes / payload);
      const wireBytes = bytes + pkts * hdr;
      const dTrans = (wireBytes * 8) / (mbps * 1000);
      const dProp = km / 200; // 200.000 km/s = 200 km/ms
      const total = dTrans + dProp;
      const rtt = dProp * 2;
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-stat"><span>Trễ truyền (L/R)</span><b>${dTrans.toFixed(2)} ms</b></div>
        <div class="lab-stat"><span>Trễ lan truyền (D/s)</span><b>${dProp.toFixed(1)} ms</b></div>
        <div class="lab-stat"><span>RTT ước tính</span><b>${rtt.toFixed(1)} ms</b></div>
        <div class="lab-stat"><span>Số gói MTU 1500B</span><b>${pkts} gói (${wireBytes.toLocaleString('vi-VN')} B)</b></div>`;
      const pTrans = Math.max(2, Math.round((dTrans / total) * 100));
      const pProp = Math.max(2, 100 - pTrans);
      el.querySelector('[data-bars]').innerHTML = `
        <div class="lab-bar-label"><span>Tỉ lệ trễ truyền L/R (${pTrans}%) vs lan truyền D/s (${pProp}%)</span><span>1 chiều: ${total.toFixed(2)} ms</span></div>
        <div class="lab-stacked"><i class="s-accent" style="width:${pTrans}%"></i><i class="s-green" style="width:${pProp}%"></i></div>`;
    };
    el.addEventListener('input', render);
    el.addEventListener('click', e => {
      const btn = e.target.closest('[data-preset]');
      if (!btn) return;
      const [kb, mbps, km] = btn.dataset.preset.split(',');
      el.querySelector('[data-k="kb"]').value = kb;
      el.querySelector('[data-k="mbps"]').value = mbps;
      el.querySelector('[data-k="km"]').value = km;
      render();
    });
    render();
  },

  'net-switch'(el) {
    const hosts = [
      { id: 'A', port: 1, mac: 'AA:11' },
      { id: 'B', port: 2, mac: 'BB:22' },
      { id: 'C', port: 3, mac: 'CC:33' },
      { id: 'D', port: 4, mac: 'DD:44' },
    ];
    let table = new Map();
    let logs = [];
    el.innerHTML = `
      <div class="lab-row">
        <label class="lab-inline">Máy gửi
          <select data-src>${hosts.map(h => `<option value="${h.id}">Máy ${h.id} (Cổng ${h.port} · ${h.mac})</option>`).join('')}</select>
        </label>
        <label class="lab-inline">Đích nhận
          <select data-dst>
            ${hosts.map((h, i) => `<option value="${h.mac}" ${i === 1 ? 'selected' : ''}>Máy ${h.id} (${h.mac})</option>`).join('')}
            <option value="FF:FF:FF:FF:FF:FF">Broadcast (FF:FF:FF:FF:FF:FF)</option>
          </select>
        </label>
        <button type="button" class="btn" data-send>Gửi khung Ethernet</button>
        <button type="button" class="btn ghost" data-reset>Xóa bảng MAC</button>
      </div>
      <div class="lab-split">
        <div class="lab-panel"><h3>Bảng MAC Switch đã học</h3><div data-tbl></div></div>
        <div class="lab-panel"><h3>Nhật ký chuyển khung</h3><div data-log></div></div>
      </div>`;
    const render = () => {
      const tbl = el.querySelector('[data-tbl]');
      tbl.innerHTML = table.size
        ? `<div class="lab-list">${[...table.entries()].map(([m, p]) => `<div class="lab-kv"><code>${m}</code><span>Cổng ${p}</span></div>`).join('')}</div>`
        : '<p class="small">Bảng MAC đang trống. Gửi một khung để Switch tự học.</p>';
      const logEl = el.querySelector('[data-log]');
      logEl.innerHTML = logs.length
        ? `<div class="lab-list">${logs.slice(-5).reverse().map(x => `<div class="lab-kv"><span>${x.text}</span><span class="lab-badge ${x.cls}">${x.act}</span></div>`).join('')}</div>`
        : '<p class="small">Chưa có khung nào được gửi.</p>';
    };
    el.querySelector('[data-send]').onclick = () => {
      const src = hosts.find(h => h.id === el.querySelector('[data-src]').value);
      const dst = el.querySelector('[data-dst]').value;
      table.set(src.mac, src.port);
      let act = 'FLOOD', cls = 'is-warn';
      if (dst !== 'FF:FF:FF:FF:FF:FF' && table.has(dst)) {
        if (table.get(dst) === src.port) { act = 'DROP'; cls = 'is-err'; }
        else { act = `PORT ${table.get(dst)}`; cls = 'is-ok'; }
      }
      logs.push({ text: `Cổng ${src.port}: ${src.mac} → ${dst}`, act, cls });
      render();
    };
    el.querySelector('[data-reset]').onclick = () => { table = new Map(); logs = []; render(); };
    render();
  },

  'net-cidr'(el) {
    el.innerHTML = `
      <div class="lab-row">
        <label class="lab-inline">Địa chỉ IPv4<input type="text" data-ip value="192.168.1.130" aria-label="Địa chỉ IPv4"></label>
        <label class="lab-inline">Tiền tố CIDR /<input type="range" data-n min="0" max="32" value="26"><b data-nv>/26</b></label>
      </div>
      <div class="lab-presets">
        <button type="button" class="lab-chip" data-p="192.168.1.130,26">192.168.1.130/26</button>
        <button type="button" class="lab-chip" data-p="192.168.1.10,24">192.168.1.10/24</button>
        <button type="button" class="lab-chip" data-p="10.20.30.40,16">10.20.30.40/16</button>
        <button type="button" class="lab-chip" data-p="172.16.5.9,30">172.16.5.9/30</button>
        <button type="button" class="lab-chip" data-p="8.8.8.8,32">8.8.8.8/32</button>
      </div>
      <div class="lab-bits" data-bits></div>
      <div class="lab-stats" data-out></div>`;
    const ipIn = el.querySelector('[data-ip]');
    const nIn = el.querySelector('[data-n]');
    const render = () => {
      const n = Number(nIn.value);
      el.querySelector('[data-nv]').textContent = `/${n}`;
      const nums = parseIpv4(ipIn.value);
      if (!nums) {
        el.querySelector('[data-bits]').innerHTML = '<span class="small">Nhập IPv4 hợp lệ dạng a.b.c.d (mỗi số 0–255).</span>';
        el.querySelector('[data-out]').innerHTML = '';
        return;
      }
      const bits = ipToBits(nums);
      const octets = [0, 8, 16, 24].map(start => {
        let html = '';
        for (let i = start; i < start + 8; i++) {
          html += `<i class="${i < n ? 'b-net' : 'b-host'}">${bits[i]}</i>`;
        }
        return `<span class="bit-oct">${html}</span>`;
      }).join('<span class="bit-dot">.</span>');
      el.querySelector('[data-bits]').innerHTML = `<div class="bit-row">${octets}</div>
        <div class="bit-legend"><span><i class="b-net">■</i> ${n} bit mạng (Prefix)</span><span><i class="b-host">■</i> ${32 - n} bit máy (Host)</span><span>${classifyIp(nums)}</span></div>`;
      const u = ipToUint(nums);
      const mask = n === 0 ? 0 : (0xffffffff << (32 - n)) >>> 0;
      const net = (u & mask) >>> 0;
      const bcast = (net | (~mask >>> 0)) >>> 0;
      const total = 2 ** (32 - n);
      const usable = n === 32 ? 1 : n === 31 ? 2 : Math.max(0, total - 2);
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-stat"><span>Subnet Mask</span><b>${uintToIp(mask)}</b></div>
        <div class="lab-stat"><span>Network ID</span><b>${uintToIp(net)}</b></div>
        <div class="lab-stat"><span>Broadcast</span><b>${uintToIp(bcast)}</b></div>
        <div class="lab-stat"><span>Máy dùng được</span><b>${usable.toLocaleString('vi-VN')}</b></div>`;
    };
    ipIn.addEventListener('input', render);
    nIn.addEventListener('input', render);
    el.addEventListener('click', e => {
      const btn = e.target.closest('[data-p]');
      if (!btn) return;
      const [ip, n] = btn.dataset.p.split(',');
      ipIn.value = ip; nIn.value = n;
      render();
    });
    render();
  },

  'net-lpm'(el) {
    const routes = [
      { cidr: '0.0.0.0/0', port: 'wan (Default Gateway)', note: 'Khớp mọi IP khi không có tuyến cụ thể hơn' },
      { cidr: '10.0.0.0/8', port: 'corp', note: 'Mạng nội bộ công ty' },
      { cidr: '10.0.1.0/24', port: 'lan1', note: 'Tầng 1 văn phòng' },
      { cidr: '10.0.1.128/25', port: 'dmz', note: 'Vùng server công khai (10.0.1.128–255)' },
    ];
    el.innerHTML = `
      <div class="lab-row">
        <label class="lab-inline">IP đích cần định tuyến<input type="text" data-ip value="10.0.1.200"></label>
        <div class="lab-presets" style="margin:0">
          <button type="button" class="lab-chip" data-ip-p="10.0.1.200">10.0.1.200</button>
          <button type="button" class="lab-chip" data-ip-p="10.0.1.50">10.0.1.50</button>
          <button type="button" class="lab-chip" data-ip-p="10.5.0.1">10.5.0.1</button>
          <button type="button" class="lab-chip" data-ip-p="8.8.8.8">8.8.8.8</button>
        </div>
      </div>
      <div class="lab-list" data-rows></div>`;
    const ipIn = el.querySelector('[data-ip]');
    const render = () => {
      const nums = parseIpv4(ipIn.value);
      if (!nums) { el.querySelector('[data-rows]').innerHTML = '<p class="small">Nhập IPv4 hợp lệ.</p>'; return; }
      const bits = ipToBits(nums);
      let bestN = -1, bestIdx = -1;
      const evaluated = routes.map((r, i) => {
        const [net, nStr] = r.cidr.split('/');
        const n = Number(nStr);
        const ok = bits.slice(0, n) === ipToBits(parseIpv4(net)).slice(0, n);
        if (ok && n > bestN) { bestN = n; bestIdx = i; }
        return { ...r, n, ok };
      });
      el.querySelector('[data-rows]').innerHTML = evaluated.map((r, i) => `
        <div class="lab-kv${i === bestIdx ? ' is-win' : ''}">
          <span><code>${r.cidr}</code> → <b>${r.port}</b> <small style="color:var(--ink-2)">(${r.note})</small></span>
          <span class="lab-badge ${i === bestIdx ? 'is-ok' : r.ok ? 'is-warn' : ''}">${i === bestIdx ? `THẮNG (/${r.n})` : r.ok ? `Khớp /${r.n}` : 'Không khớp'}</span>
        </div>`).join('');
    };
    ipIn.addEventListener('input', render);
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-ip-p]');
      if (!b) return;
      ipIn.value = b.dataset.ipP;
      render();
    });
    render();
  },

  'net-tcp'(el) {
    const segs = [
      { seq: 0, text: 'GET ' },
      { seq: 1, text: '/trang ' },
      { seq: 2, text: 'HTTP/1.1' },
      { seq: 3, text: '\\r\\n' },
    ];
    const arrived = new Set([0, 2]);
    el.innerHTML = `
      <p class="small" style="margin-bottom:.65rem">Bật/tắt từng gói TCP đã tới bên nhận để xem bộ đệm ghép thứ tự và số <b>ACK</b> bên nhận gửi lại:</p>
      <div class="lab-presets" data-toggles></div>
      <div class="lab-stats" data-out></div>`;
    const render = () => {
      el.querySelector('[data-toggles]').innerHTML = segs.map(s => `
        <button type="button" class="lab-chip${arrived.has(s.seq) ? ' is-on' : ''}" data-seg="${s.seq}">
          Gói #${s.seq}: "${s.text}" ${arrived.has(s.seq) ? '✓ đã tới' : '× chưa tới'}
        </button>`).join('');
      let delivered = '', nextAck = 0;
      while (arrived.has(nextAck)) { delivered += segs[nextAck].text; nextAck++; }
      const buffered = segs.filter(s => s.seq > nextAck && arrived.has(s.seq)).map(s => `#${s.seq}`);
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-stat"><span>Đã giao lên ứng dụng</span><b>${delivered ? `"${esc(delivered)}"` : '(đang chờ #0)'}</b></div>
        <div class="lab-stat"><span>Đang giữ trong buffer</span><b>${buffered.length ? buffered.join(', ') : 'Trống'}</b></div>
        <div class="lab-stat"><span>Bên nhận gửi ACK yêu cầu</span><b>Gói #${nextAck}${nextAck === segs.length ? ' (xong)' : ''}</b></div>`;
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-seg]');
      if (!b) return;
      const id = Number(b.dataset.seg);
      if (arrived.has(id)) arrived.delete(id); else arrived.add(id);
      render();
    });
    render();
  },

  'net-cwnd'(el) {
    let cwnd = 1, ssthresh = 8;
    let hist = [{ rtt: 0, cwnd: 1, ss: 8, ev: 'Bắt đầu' }];
    el.innerHTML = `
      <div class="lab-row">
        <button type="button" class="btn" data-ev="ACK">+ ACK (1 RTT)</button>
        <button type="button" class="btn ghost" data-ev="DUP3">3 Duplicate ACK</button>
        <button type="button" class="btn ghost" data-ev="TIMEOUT">Timeout</button>
        <button type="button" class="btn ghost" data-ev="RESET">Đặt lại</button>
      </div>
      <div class="lab-stats" data-stats></div>
      <div class="lab-chart" data-chart></div>`;
    const render = () => {
      const phase = cwnd < ssthresh ? 'Slow Start (×2)' : 'Congestion Avoidance (+1)';
      el.querySelector('[data-stats]').innerHTML = `
        <div class="lab-stat"><span>cwnd hiện tại</span><b>${cwnd} MSS</b></div>
        <div class="lab-stat"><span>Ngưỡng ssthresh</span><b>${ssthresh} MSS</b></div>
        <div class="lab-stat"><span>Giai đoạn</span><b>${phase}</b></div>`;
      const maxVal = Math.max(12, ...hist.map(h => h.cwnd));
      el.querySelector('[data-chart]').innerHTML = hist.slice(-14).map(h => `
        <div class="chart-col" title="RTT ${h.rtt}: ${h.ev} -> cwnd=${h.cwnd}, ssthresh=${h.ss}">
          <span class="chart-val">${h.cwnd}</span>
          <div class="chart-bar ${h.ev === 'TIMEOUT' ? 'is-err' : h.ev === 'DUP3' ? 'is-warn' : ''}" style="height:${Math.max(10, Math.round((h.cwnd / maxVal) * 100))}%"></div>
          <span class="chart-lbl">${h.rtt}</span>
        </div>`).join('');
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-ev]');
      if (!b) return;
      const ev = b.dataset.ev;
      if (ev === 'RESET') { cwnd = 1; ssthresh = 8; hist = [{ rtt: 0, cwnd: 1, ss: 8, ev: 'Bắt đầu' }]; return render(); }
      if (ev === 'ACK') cwnd = cwnd < ssthresh ? cwnd * 2 : cwnd + 1;
      else if (ev === 'DUP3') { ssthresh = Math.max(1, Math.floor(cwnd / 2)); cwnd = ssthresh; }
      else if (ev === 'TIMEOUT') { ssthresh = Math.max(1, Math.floor(cwnd / 2)); cwnd = 1; }
      hist.push({ rtt: hist.length, cwnd, ss: ssthresh, ev });
      render();
    });
    render();
  },

  'net-dns'(el) {
    const records = {
      'shop.vn': { type: 'A', val: '203.0.113.10', ttl: 60 },
      'www.shop.vn': { type: 'CNAME', val: 'shop.vn → 203.0.113.10', ttl: 60 },
      'api.shop.vn': { type: 'A', val: '203.0.113.25', ttl: 30 },
    };
    let now = 0, cache = new Map(), logs = [];
    el.innerHTML = `
      <div class="lab-row">
        <span class="lab-badge">Đồng hồ: <b data-clock>0s</b></span>
        <button type="button" class="btn" data-q="shop.vn">Hỏi shop.vn (TTL 60s)</button>
        <button type="button" class="btn ghost" data-q="www.shop.vn">Hỏi www.shop.vn</button>
        <button type="button" class="btn ghost" data-q="api.shop.vn">Hỏi api.shop.vn (TTL 30s)</button>
        <button type="button" class="btn ghost" data-step="20">+20 giây</button>
        <button type="button" class="btn ghost" data-step="60">+60 giây</button>
      </div>
      <div class="lab-list" data-log></div>`;
    const render = () => {
      el.querySelector('[data-clock]').textContent = `${now}s`;
      el.querySelector('[data-log]').innerHTML = logs.length
        ? logs.slice(-5).reverse().map(x => `<div class="lab-kv"><span>${x.text}</span><span class="lab-badge ${x.hit ? 'is-ok' : 'is-warn'}">${x.hit ? 'CACHE HIT (2 ms)' : 'MISS → Root/TLD/Auth (48 ms)'}</span></div>`).join('')
        : '<p class="small">Bấm hỏi tên miền rồi bấm +20s / +60s để xem bản ghi sống và hết hạn theo TTL.</p>';
    };
    el.addEventListener('click', e => {
      const q = e.target.closest('[data-q]')?.dataset.q;
      if (q) {
        const rec = records[q];
        const exp = cache.get(q);
        const hit = exp !== undefined && now < exp;
        if (!hit) cache.set(q, now + rec.ttl);
        logs.push({ text: `t=${now}s · ${q} (${rec.type}) → ${rec.val} (hạn tới ${cache.get(q)}s)`, hit });
        return render();
      }
      const step = e.target.closest('[data-step]')?.dataset.step;
      if (step) { now += Number(step); render(); }
    });
    render();
  },

  'net-http'(el) {
    let serverVer = 'v1', browserEtag = '';
    el.innerHTML = `
      <div class="lab-row">
        <button type="button" class="btn" data-act="get">Trình duyệt gửi GET /app.js</button>
        <button type="button" class="btn ghost" data-act="bump">Server cập nhật tệp (đổi ETag)</button>
        <button type="button" class="btn ghost" data-act="clear">Xóa cache trình duyệt</button>
      </div>
      <div class="lab-split" data-out></div>`;
    const show = (req, res, note) => {
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-panel"><h3>Request trình duyệt gửi</h3><pre class="lab-pre">${esc(req)}</pre></div>
        <div class="lab-panel"><h3>Response server trả (${note})</h3><pre class="lab-pre">${esc(res)}</pre></div>`;
    };
    const sendGet = () => {
      const req = `GET /app.js HTTP/1.1\nHost: shop.vn${browserEtag ? `\nIf-None-Match: "${browserEtag}"` : ''}`;
      if (browserEtag === serverVer) {
        show(req, `HTTP/1.1 304 Not Modified\nETag: "${serverVer}"\nCache-Control: max-age=60\n\n(Không gửi thân — tiết kiệm 1.2 MB)`, '304 Cache Hit');
      } else {
        browserEtag = serverVer;
        show(req, `HTTP/1.1 200 OK\nETag: "${serverVer}"\nCache-Control: max-age=60\nContent-Length: 1200000\n\n(Tải đủ 1.2 MB mã nguồn phiên bản ${serverVer})`, '200 Tải mới');
      }
    };
    el.addEventListener('click', e => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'get') sendGet();
      if (act === 'bump') { serverVer = serverVer === 'v1' ? 'v2' : 'v1'; sendGet(); }
      if (act === 'clear') { browserEtag = ''; sendGet(); }
    });
    sendGet();
  },

  'net-h2h3'(el) {
    let lost = true;
    el.innerHTML = `
      <div class="lab-row">
        <button type="button" class="btn" data-toggle>Đánh rớt 1 gói ở Stream 1 (HTML): đang BẬT</button>
      </div>
      <div class="lab-split" data-out></div>`;
    const render = () => {
      el.querySelector('[data-toggle]').textContent = `Đánh rớt 1 gói ở Stream 1 (HTML): đang ${lost ? 'BẬT' : 'TẮT'}`;
      const h2 = [
        { name: 'Stream 1 (HTML)', ms: lost ? 180 : 90, stalled: lost },
        { name: 'Stream 2 (CSS)', ms: lost ? 180 : 90, stalled: lost },
        { name: 'Stream 3 (JS)', ms: lost ? 180 : 90, stalled: lost },
      ];
      const h3 = [
        { name: 'Stream 1 (HTML)', ms: lost ? 180 : 90, stalled: lost },
        { name: 'Stream 2 (CSS)', ms: 90, stalled: false },
        { name: 'Stream 3 (JS)', ms: 90, stalled: false },
      ];
      const bars = list => list.map(s => `
        <div class="wf-row">
          <span class="wf-name">${s.name}</span>
          <span class="wf-track"><i class="${s.stalled ? 'is-warn' : 'is-ok'}" style="width:${Math.round((s.ms / 200) * 100)}%"></i></span>
          <span class="wf-ms">${s.ms} ms</span>
        </div>`).join('');
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-panel"><h3>HTTP/2 trên TCP (chung 1 hàng đợi)</h3>${bars(h2)}<p class="small" style="margin-top:.5rem">${lost ? 'Mất 1 gói HTML làm cả CSS và JS bị khựng chờ gửi lại.' : 'Không mất gói: cả 3 stream chạy song song mượt.'}</p></div>
        <div class="lab-panel"><h3>HTTP/3 trên QUIC/UDP (stream độc lập)</h3>${bars(h3)}<p class="small" style="margin-top:.5rem">${lost ? 'Chỉ đúng Stream 1 chờ gửi lại; CSS và JS hoàn thành ngay ở 90 ms.' : 'Không mất gói: cả 3 stream hoàn thành ở 90 ms.'}</p></div>`;
    };
    el.querySelector('[data-toggle]').onclick = () => { lost = !lost; render(); };
    render();
  },

  'net-dh'(el) {
    el.innerHTML = `
      <div class="lab-grid">
        <label class="lab-field">Số bí mật Alice (a)<input type="range" data-k="a" min="2" max="20" value="6"><b data-v="a">6</b></label>
        <label class="lab-field">Số bí mật Bob (b)<input type="range" data-k="b" min="2" max="20" value="15"><b data-v="b">15</b></label>
        <label class="lab-field">Số nguyên tố công khai (p, g=5)<select data-k="p"><option value="23">p = 23</option><option value="97">p = 97</option><option value="997">p = 997</option></select></label>
      </div>
      <div class="lab-stats" data-out></div>`;
    const render = () => {
      const a = Number(el.querySelector('[data-k="a"]').value);
      const b = Number(el.querySelector('[data-k="b"]').value);
      const p = Number(el.querySelector('[data-k="p"]').value);
      const g = 5;
      el.querySelector('[data-v="a"]').textContent = a;
      el.querySelector('[data-v="b"]').textContent = b;
      const A = modPow(g, a, p), B = modPow(g, b, p);
      const kA = modPow(B, a, p), kB = modPow(A, b, p);
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-stat"><span>Công khai trên mạng</span><b>p=${p}, g=${g}, A=${A}, B=${B}</b></div>
        <div class="lab-stat"><span>Alice tính B^a mod p</span><b>${kA}</b></div>
        <div class="lab-stat"><span>Bob tính A^b mod p</span><b>${kB} (khớp 100%)</b></div>`;
    };
    el.addEventListener('input', render);
    el.addEventListener('change', render);
    render();
  },

  'net-fw-cors'(el) {
    const rules = [
      { act: 'DENY', ip: '10.0.0.9', port: 0, note: 'Chặn IP nghi vấn trên mọi cổng' },
      { act: 'ALLOW', ip: '*', port: 443, note: 'Mở HTTPS công khai' },
      { act: 'ALLOW', ip: '10.0.0.5', port: 22, note: 'Chỉ cho máy quản trị SSH' },
    ];
    el.innerHTML = `
      <div class="lab-split">
        <div class="lab-panel">
          <h3>Kiểm thử luật Tường lửa (First-Match)</h3>
          <div class="lab-row" style="margin-bottom:.65rem">
            <input type="text" data-fw-ip value="10.0.0.9" aria-label="IP nguồn">
            <input type="number" data-fw-port value="443" style="width:6.5rem" aria-label="Cổng đích">
          </div>
          <div class="lab-list" data-fw-out></div>
        </div>
        <div class="lab-panel">
          <h3>Kiểm tra Same-Origin Policy (CORS)</h3>
          <div class="lab-stack">
            <input type="text" data-u1 value="https://shop.vn/gio-hang" aria-label="URL trang web">
            <input type="text" data-u2 value="https://shop.vn:443/api/don" aria-label="URL API gọi tới">
          </div>
          <div data-cors-out style="margin-top:.65rem"></div>
        </div>
      </div>`;
    const render = () => {
      const ip = el.querySelector('[data-fw-ip]').value.trim();
      const port = Number(el.querySelector('[data-fw-port]').value);
      let hit = -1;
      rules.forEach((r, i) => {
        if (hit < 0 && (r.ip === '*' || r.ip === ip) && (r.port === 0 || r.port === port)) hit = i;
      });
      const verdict = hit >= 0 ? rules[hit].act : 'DENY';
      el.querySelector('[data-fw-out]').innerHTML = rules.map((r, i) => `
        <div class="lab-kv${i === hit ? ' is-win' : ''}">
          <span>#${i + 1} <code>${r.act}</code> IP=<code>${r.ip}</code> Port=<code>${r.port || '*'}</code></span>
          <span class="lab-badge ${i === hit ? (r.act === 'ALLOW' ? 'is-ok' : 'is-err') : ''}">${i === hit ? 'KHỚP → ' + r.act : ''}</span>
        </div>`).join('') + `<div class="lab-kv"><span>Kết luận cuối cùng (mặc định DENY)</span><span class="lab-badge ${verdict === 'ALLOW' ? 'is-ok' : 'is-err'}">${verdict}</span></div>`;

      const o1 = parseOrigin(el.querySelector('[data-u1]').value);
      const o2 = parseOrigin(el.querySelector('[data-u2]').value);
      const corsEl = el.querySelector('[data-cors-out]');
      if (!o1 || !o2) { corsEl.innerHTML = '<p class="small">Nhập URL bắt đầu bằng http:// hoặc https://</p>'; return; }
      const same = o1.key === o2.key;
      corsEl.innerHTML = `<div class="lab-kv is-win"><span><code>${o1.key}</code> vs <code>${o2.key}</code></span><span class="lab-badge ${same ? 'is-ok' : 'is-warn'}">${same ? 'Cùng Origin' : 'Khác Origin (cần CORS)'}</span></div>`;
    };
    el.addEventListener('input', render);
    render();
  },

  'net-waterfall'(el) {
    const presets = {
      ttfb: { name: 'Backend / DB chậm', steps: [['DNS', 18], ['TCP', 25], ['TLS', 30], ['TTFB', 840], ['Download', 15]], tip: 'TTFB chiếm >90% thời gian: kiểm tra log server, câu SQL chậm hoặc thiếu index.' },
      dns: { name: 'DNS chậm / hết TTL', steps: [['DNS', 340], ['TCP', 24], ['TLS', 28], ['TTFB', 55], ['Download', 14]], tip: 'Chạy dig để kiểm tra DNS resolver, chuỗi CNAME quá dài hoặc TTL đặt quá thấp.' },
      far: { name: 'Server đặt xa (Mỹ)', steps: [['DNS', 45], ['TCP', 210], ['TLS', 220], ['TTFB', 230], ['Download', 40]], tip: 'Mỗi RTT mất ~210 ms nên TCP + TLS tốn hơn 400 ms: bật HTTP/3 (QUIC), TLS 1.3 và đặt CDN gần người dùng.' },
      ok: { name: 'Bình thường (< 200 ms)', steps: [['DNS', 12], ['TCP', 18], ['TLS', 22], ['TTFB', 65], ['Download', 18]], tip: 'Tổng 135 ms — mọi chặng đều khỏe mạnh.' },
    };
    let cur = 'ttfb';
    el.innerHTML = `
      <div class="lab-presets">${Object.entries(presets).map(([id, p]) => `<button type="button" class="lab-chip" data-wf="${id}">${p.name}</button>`).join('')}</div>
      <div data-out></div>`;
    const render = () => {
      el.querySelectorAll('[data-wf]').forEach(b => b.classList.toggle('is-on', b.dataset.wf === cur));
      const p = presets[cur];
      const total = p.steps.reduce((s, [, ms]) => s + ms, 0);
      let offset = 0;
      const maxStep = p.steps.reduce((a, b) => (b[1] > a[1] ? b : a));
      const rows = p.steps.map(([ten, ms]) => {
        const left = (offset / total) * 100;
        const w = Math.max(2, (ms / total) * 100);
        offset += ms;
        const hot = total > 200 && ten === maxStep[0];
        return `<div class="wf-row"><span class="wf-name">${ten}</span><span class="wf-track"><i class="${hot ? 'is-err' : 'is-ok'}" style="margin-left:${left.toFixed(1)}%;width:${w.toFixed(1)}%"></i></span><span class="wf-ms">${ms} ms</span></div>`;
      }).join('');
      el.querySelector('[data-out]').innerHTML = `${rows}<p class="small" style="margin-top:.7rem"><b>Tổng ${total} ms · ${total <= 200 ? 'OK' : `Nút thắt: ${maxStep[0]}`}.</b> ${p.tip}</p>`;
    };
    el.addEventListener('click', e => {
      const id = e.target.closest('[data-wf]')?.dataset.wf;
      if (id) { cur = id; render(); }
    });
    render();
  },

  'os-syscall'(el) {
    const CALLS = {
      read: {
        name: 'read(fd=3, buf, 4096)',
        cost: '~350 ns (chưa tính I/O đĩa)',
        steps: [
          ['User (Ring 3)', 'user', 'App gọi wrapper libc read(3, buf, 4096). Thư viện nạp mã số syscall rax = 0, rdi = 3, rsi = buf, rdx = 4096.'],
          ['Trap Instruction', 'kern', 'CPU chạy lệnh máy syscall: lưu thanh ghi RIP/RFLAGS, chuyển sang Kernel Stack và nâng đặc quyền CPL 3 → 0.'],
          ['Trap Table → Kernel', 'kern', 'CPU nhảy vào entry_SYSCALL_64 trong Trap Table, tra bảng sys_call_table[0] → gọi sys_read() trong nhân Linux.'],
          ['VFS & Page Cache', 'kern', 'Nhân kiểm tra bảng File Descriptor của tiến trình, xác thực quyền đọc; nếu dữ liệu nằm trong Page Cache thì copy_to_user(), nếu thiếu thì phát lệnh DMA xuống NVMe và đưa tiến trình sang Blocked.'],
          ['sysret → User (Ring 3)', 'user', 'Nhân đặt số byte đọc được (4096) vào rax, chạy lệnh sysret hạ đặc quyền CPL 0 → 3 và trả quyền điều khiển về dòng lệnh kế tiếp của App.'],
        ],
      },
      fork: {
        name: 'fork() — Tạo tiến trình con',
        cost: '~25–80 µs (nhờ Copy-on-Write)',
        steps: [
          ['User (Ring 3)', 'user', 'Shell (bash) gọi fork() để chuẩn bị chạy lệnh ls. libc nạp rax = 57 (SYS_fork / clone).'],
          ['Trap Instruction', 'kern', 'CPU thực thi syscall, lưu ngữ cảnh tiến trình cha vào Trap Frame trên Kernel Stack, chuyển lên Ring 0.'],
          ['Kernel Alloc PCB', 'kern', 'Nhân cấp phát task_struct (PCB) mới và PID mới (ví dụ PID 4120), sao chép bảng File Descriptor của cha.'],
          ['Copy-on-Write (CoW)', 'kern', 'Thay vì copy toàn bộ RAM của cha, nhân chỉ nhân bản Bảng trang (Page Table) và đánh dấu mọi trang là Read-Only. Khi cha hoặc con ghi, Page Fault mới copy đúng trang 4 KB đó.'],
          ['sysret (Trả 2 giá trị)', 'user', 'Nhân xếp cả cha và con vào Ready Queue: sysret trả PID con (4120) cho tiến trình cha, và trả 0 cho tiến trình con!'],
        ],
      },
      timer: {
        name: 'Timer Interrupt (Ngắt định thời)',
        cost: '~2–5 µs (Context Switch)',
        steps: [
          ['User (Ring 3)', 'user', 'Tiến trình A đang chạy vòng lặp while(1) vô tận — không hề tự gọi syscall nào.'],
          ['Hardware IRQ', 'kern', 'Chip APIC Timer hết chu kỳ (ví dụ mỗi 4 ms) phát tín hiệu điện (Interrupt) ép CPU dừng ngang lệnh hiện tại của A.'],
          ['Trap Handler (Ring 0)', 'kern', 'CPU tự động nâng lên Ring 0, lưu toàn bộ thanh ghi của A vào PCB[A] trên Kernel Stack và nhảy vào hàm xử lý ngắt định thời.'],
          ['Scheduler Switch', 'kern', 'Bộ lập lịch thấy A hết lát thời gian → chọn tiến trình B từ Ready Queue, nạp thanh ghi và con trỏ bảng trang CR3 của B (làm rỗng TLB nếu không dùng PCID).'],
          ['iret → User (Tiến trình B)', 'user', 'CPU chạy iret, hạ về Ring 3 và tiếp tục thực thi đúng dòng lệnh đang dở của tiến trình B. A không thể độc chiếm CPU!'],
        ],
      },
    };
    const LAT = [
      ['Gọi hàm thường (User function call)', 2, '2 ns'],
      ['System call tối giản (getpid / read cache)', 300, '300 ns (150×)'],
      ['Chuyển ngữ cảnh (Context Switch + TLB miss)', 3000, '3.000 ns (1.500×)'],
      ['Đọc 4 KB từ ổ NVMe SSD thật', 40000, '40.000 ns (20.000×)'],
    ];
    let cur = 'read', step = 0;
    const render = () => {
      const c = CALLS[cur];
      const st = c.steps[step];
      const isKern = st[1] === 'kern';
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-presets" style="margin:0">${Object.entries(CALLS).map(([k, v]) => `<button type="button" class="lab-chip${k === cur ? ' is-on' : ''}" data-sc="${k}">${esc(v.name)}</button>`).join('')}</div>
          <div class="dsa-play">
            <button type="button" class="lab-chip" data-act="prev" ${step === 0 ? 'disabled' : ''}>← Lùi</button>
            <button type="button" class="btn" data-act="next">${step < c.steps.length - 1 ? 'Bước tiếp ▶' : 'Chạy lại ↺'}</button>
          </div>
        </div>
        <div class="os-ring-bar">
          <div class="os-ring-pill${!isKern ? ' is-user' : ''}"><span>RING 3 · USER MODE (Không quyền phần cứng)</span><span>${!isKern ? '● ĐANG CHẠY' : 'Chờ'}</span></div>
          <div class="os-ring-pill${isKern ? ' is-kern' : ''}"><span>RING 0 · KERNEL MODE (Toàn quyền CPU/RAM/I/O)</span><span>${isKern ? '● ĐANG CHẠY' : 'Ngủ'}</span></div>
        </div>
        <div class="lab-list">
          ${c.steps.map(([title, mode, desc], i) => `<div class="lab-kv os-step-row${i === step ? ' is-now' : ''}" style="${i > step ? 'opacity:.52' : ''}">
            <span><span class="lab-badge ${mode === 'kern' ? 'is-warn' : 'is-ok'}">B${i + 1} · ${esc(title)}</span> ${esc(desc)}</span>
          </div>`).join('')}
        </div>
        <div class="lab-panel" style="margin-top:.85rem">
          <h3>So sánh chi phí độ trễ thực tế (thang log — OSTEP / Linux x86_64) · Chi phí lệnh đang chọn: ${esc(c.cost)}</h3>
          ${LAT.map(([lbl, ns, txt]) => {
            const pct = Math.max(4, Math.round((Math.log10(ns) / Math.log10(40000)) * 100));
            return `<div class="wf-row"><span class="wf-name">${esc(lbl)}</span><span class="wf-track"><i class="${ns >= 3000 ? 'is-err' : ns >= 300 ? 'is-warn' : 'is-ok'}" style="width:${pct}%"></i></span><span class="wf-ms">${esc(txt)}</span></div>`;
          }).join('')}
        </div>`;
      el.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { cur = b.dataset.sc; step = 0; render(); });
      el.querySelector('[data-act="prev"]')?.addEventListener('click', () => { if (step > 0) { step--; render(); } });
      el.querySelector('[data-act="next"]')?.addEventListener('click', () => { step = step < c.steps.length - 1 ? step + 1 : 0; render(); });
    };
    render();
  },

  'os-proc'(el) {
    let tab = 'life';
    let nextPid = 104, switches = 0;
    const initProcs = () => [
      { pid: 101, name: 'nginx', state: 'running', pc: '0x4012a0', fds: '0,1,2,8(sock)', io: 0 },
      { pid: 102, name: 'api-worker', state: 'ready', pc: '0x408f10', fds: '0,1,2,5(db)', io: 0 },
      { pid: 103, name: 'backup-tar', state: 'blocked', pc: '0x4005c4', fds: '0,1,2,6(disk)', io: 1 },
    ];
    let procs = initProcs();
    let msg = 'P101 (nginx) đang chiếm nhân CPU. Thử bấm các nút chuyển trạng thái để quan sát hàng đợi PCB thay đổi.';

    const dispatch = () => {
      const r = procs.find(p => p.state === 'running');
      if (r) { msg = `CPU đang bận chạy PID ${r.pid} (${r.name}). Hãy Hết lát CPU hoặc Chặn I/O trước.`; return; }
      const nxt = procs.find(p => p.state === 'ready');
      if (!nxt) { msg = 'Hàng đợi Ready đang trống — CPU ở trạng thái Idle (chờ ngắt I/O hoàn tất).'; return; }
      nxt.state = 'running';
      switches++;
      msg = `Điều phối (Dispatch): Nạp PCB của PID ${nxt.pid} (${nxt.name}) lên CPU → Running (tổng ${switches} lần context switch).`;
    };

    const render = () => {
      if (tab === 'cmp') {
        el.innerHTML = `
          <div class="dsa-top">
            <div class="dsa-mode-tabs">
              <button type="button" class="lab-chip" data-pt="life">Vòng đời Tiến trình (5 trạng thái)</button>
              <button type="button" class="lab-chip is-on" data-pt="cmp">Process vs Thread (Bố cục RAM)</button>
            </div>
          </div>
          <div class="lab-split">
            <div class="lab-panel">
              <h3>2 Tiến trình riêng (Multi-Process — ví dụ 2 tab Chrome)</h3>
              <div class="lab-list">
                <div class="lab-kv"><span><b>PID 201 (Tab A)</b> — Code · Data · Heap riêng · Stack riêng · Bảng trang riêng</span><span class="lab-badge is-ok">Cô lập 100%</span></div>
                <div class="lab-kv"><span><b>PID 202 (Tab B)</b> — Code · Data · Heap riêng · Stack riêng · Bảng trang riêng</span><span class="lab-badge is-ok">Crash không lan</span></div>
                <div class="lab-kv"><span><b>Trao đổi dữ liệu</b> — Phải qua nhân OS (Pipe, Socket, Shared Memory)</span><span class="lab-badge is-warn">Chậm hơn</span></div>
                <div class="lab-kv"><span><b>Chuyển ngữ cảnh</b> — Đổi CR3 Page Table + tốn RAM nhân bản</span><span class="lab-badge is-err">Nặng</span></div>
              </div>
            </div>
            <div class="lab-panel">
              <h3>2 Luồng trong 1 Tiến trình (Multi-Thread — ví dụ Web Server)</h3>
              <div class="lab-list">
                <div class="lab-kv"><span><b>Dùng chung (Shared)</b> — Code, Biến toàn cục (Data), <b>Heap</b>, File Descriptors</span><span class="lab-badge is-warn">Cần Mutex!</span></div>
                <div class="lab-kv"><span><b>Riêng từng luồng (TCB)</b> — Thanh ghi CPU, Program Counter (PC), <b>Stack riêng</b></span><span class="lab-badge is-ok">Nhẹ (~1–8 MB)</span></div>
                <div class="lab-kv"><span><b>Trao đổi dữ liệu</b> — Đọc/ghi trực tiếp con trỏ trên Heap</span><span class="lab-badge is-ok">Cực nhanh</span></div>
                <div class="lab-kv"><span><b>Rủi ro lỗi</b> — 1 luồng Segfault kéo sập cả tiến trình</span><span class="lab-badge is-err">Không cô lập</span></div>
              </div>
            </div>
          </div>
          <div class="dsa-note"><b>Khi nào chọn gì?</b> Dùng <b>Process</b> khi cần cô lập bảo mật/lỗi (tab trình duyệt, container, sandbox); dùng <b>Thread</b> hoặc <b>async Event Loop</b> khi cần chia sẻ bộ nhớ tốc độ cao trong cùng một dịch vụ.</div>`;
        el.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { tab = b.dataset.pt; render(); });
        return;
      }

      const by = st => procs.filter(p => p.state === st);
      const running = by('running')[0];
      const pill = p => `<div class="dsa-slot${p.state === 'running' ? ' is-head' : p.state === 'done' ? ' is-done' : ''}">PID ${p.pid} <small>${esc(p.name)}</small></div>`;
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">
            <button type="button" class="lab-chip is-on" data-pt="life">Vòng đời Tiến trình (5 trạng thái)</button>
            <button type="button" class="lab-chip" data-pt="cmp">Process vs Thread (Bố cục RAM)</button>
          </div>
          <div class="dsa-play">
            <button type="button" class="lab-chip" data-pa="fork">+ Tạo tiến trình (fork)</button>
            <button type="button" class="lab-chip" data-pa="reset">Đặt lại</button>
          </div>
        </div>
        <div class="lab-row" style="margin-top:.75rem">
          <button type="button" class="btn" data-pa="dispatch">Điều phối (Ready → Running)</button>
          <button type="button" class="lab-chip" data-pa="preempt">Hết lát CPU (Running → Ready)</button>
          <button type="button" class="lab-chip" data-pa="io">Gọi đọc đĩa/mạng (Running → Blocked)</button>
          <button type="button" class="lab-chip" data-pa="wake">Ngắt I/O xong (Blocked → Ready)</button>
          <button type="button" class="lab-chip" data-pa="exit">exit() (Running → Terminated)</button>
        </div>
        <div class="os-lanes">
          <div class="os-lane"><h4>Ready Queue (${by('ready').length})</h4><div class="dsa-slots">${by('ready').map(pill).join('') || '<span class="small">Trống</span>'}</div></div>
          <div class="os-lane is-run"><h4>CPU Running (${by('running').length}/1)</h4><div class="dsa-slots">${by('running').map(pill).join('') || '<span class="small">CPU Idle</span>'}</div></div>
          <div class="os-lane is-blk"><h4>Blocked / I/O Wait (${by('blocked').length})</h4><div class="dsa-slots">${by('blocked').map(pill).join('') || '<span class="small">Trống</span>'}</div></div>
          <div class="os-lane"><h4>Terminated (${by('done').length})</h4><div class="dsa-slots">${by('done').map(pill).join('') || '<span class="small">Chưa có</span>'}</div></div>
        </div>
        <div class="dsa-note">${esc(msg)}</div>
        <div class="lab-stats">
          <div class="lab-stat"><span>PCB đang chạy</span><b>${running ? `PID ${running.pid} (${running.name})` : 'CPU rảnh (Idle)'}</b></div>
          <div class="lab-stat"><span>Program Counter (PC)</span><b>${running ? running.pc : '--'}</b></div>
          <div class="lab-stat"><span>File Descriptors</span><b>${running ? running.fds : '--'}</b></div>
          <div class="lab-stat"><span>Số lần Context Switch</span><b>${switches} lần</b></div>
        </div>`;

      el.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { tab = b.dataset.pt; render(); });
      el.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => {
        const a = b.dataset.pa;
        const r = procs.find(p => p.state === 'running');
        if (a === 'fork') {
          if (procs.length >= 8) { msg = 'Đã đủ 8 tiến trình trong phòng lab. Hãy bấm Đặt lại nếu muốn tạo thêm.'; }
          else {
            const names = ['node-app', 'postgres', 'redis-cli', 'ffmpeg', 'python3'];
            const p = { pid: nextPid++, name: names[nextPid % names.length], state: 'ready', pc: `0x40${(nextPid * 7).toString(16)}0`, fds: '0,1,2', io: 0 };
            procs.push(p);
            msg = `fork() tạo tiến trình mới PID ${p.pid} (${p.name}): New → Ready Queue.`;
          }
        } else if (a === 'dispatch') {
          dispatch();
        } else if (a === 'preempt') {
          if (!r) msg = 'Không có tiến trình nào đang Running để thu hồi CPU.';
          else {
            r.state = 'ready';
            procs = [...procs.filter(x => x !== r), r];
            msg = `Timer Interrupt thu hồi CPU của PID ${r.pid} (${r.name}) → đưa về cuối Ready Queue.`;
            dispatch();
          }
        } else if (a === 'io') {
          if (!r) msg = 'Không có tiến trình nào đang Running để phát yêu cầu I/O.';
          else {
            r.state = 'blocked'; r.io++;
            msg = `PID ${r.pid} (${r.name}) gọi read() chờ đĩa → chuyển sang Blocked và nhường CPU ngay!`;
            dispatch();
          }
        } else if (a === 'wake') {
          const blk = procs.find(p => p.state === 'blocked');
          if (!blk) msg = 'Không có tiến trình nào đang chờ I/O trong Blocked Queue.';
          else {
            blk.state = 'ready';
            msg = `Thiết bị phát ngắt hoàn tất I/O → đánh thức PID ${blk.pid} (${blk.name}) từ Blocked → Ready Queue (chưa chạy ngay cho tới khi được điều phối).`;
          }
        } else if (a === 'exit') {
          if (!r) msg = 'Không có tiến trình nào đang Running để kết thúc.';
          else {
            r.state = 'done';
            msg = `PID ${r.pid} (${r.name}) gọi exit(0) → Terminated (chờ tiến trình cha gọi wait() để dọn PCB, nếu không sẽ thành Zombie).`;
            dispatch();
          }
        } else if (a === 'reset') {
          procs = initProcs(); nextPid = 104; switches = 0;
          msg = 'Đã khôi phục hàng đợi PCB ban đầu.';
        }
        render();
      });
    };
    render();
  },

  'os-sched'(el) {
    const SETS = {
      convoy: {
        name: 'Convoy Effect (cùng t=0)',
        jobs: [{ n: 'A', arr: 0, burst: 6 }, { n: 'B', arr: 0, burst: 3 }, { n: 'C', arr: 0, burst: 2 }],
      },
      stagger: {
        name: 'Đến lệch thời điểm (STCF tỏa sáng)',
        jobs: [{ n: 'A', arr: 0, burst: 8 }, { n: 'B', arr: 1, burst: 4 }, { n: 'C', arr: 2, burst: 2 }, { n: 'D', arr: 3, burst: 1 }],
      },
      mixed: {
        name: 'Tương tác + Batch dài (MLFQ)',
        jobs: [{ n: 'A', arr: 0, burst: 9 }, { n: 'B', arr: 1, burst: 2 }, { n: 'C', arr: 3, burst: 3 }, { n: 'D', arr: 5, burst: 2 }],
      },
    };
    const ALGOS = [
      ['fcfs', 'FCFS'],
      ['sjf', 'SJF (Không cắt)'],
      ['stcf', 'STCF (Cắt ngang)'],
      ['rr', 'Round-Robin'],
      ['mlfq', 'MLFQ (3 mức)'],
    ];
    let setKey = 'convoy', algo = 'rr', q = 2, boost = 10;

    const runSim = () => {
      const jobs = SETS[setKey].jobs.map(j => ({ ...j, rem: j.burst, start: null, end: null, level: 2, usedAtLvl: 0 }));
      const slices = [];
      let t = 0, doneCount = 0, switches = 0, lastJob = null;
      const pushSlice = (name, dur) => {
        if (!dur) return;
        if (lastJob && lastJob !== name && name !== 'Idle') switches++;
        if (name !== 'Idle') lastJob = name;
        const prev = slices[slices.length - 1];
        if (prev && prev[0] === name) prev[1] += dur;
        else slices.push([name, dur]);
      };

      if (algo === 'fcfs' || algo === 'sjf') {
        while (doneCount < jobs.length) {
          const ready = jobs.filter(j => j.rem > 0 && j.arr <= t);
          if (!ready.length) {
            const nxt = Math.min(...jobs.filter(j => j.rem > 0).map(j => j.arr));
            pushSlice('Idle', nxt - t); t = nxt; continue;
          }
          if (algo === 'sjf') ready.sort((a, b) => a.burst - b.burst || a.arr - b.arr);
          else ready.sort((a, b) => a.arr - b.arr);
          const j = ready[0];
          j.start = t; pushSlice(j.n, j.rem); t += j.rem; j.rem = 0; j.end = t; doneCount++;
        }
      } else if (algo === 'stcf') {
        while (doneCount < jobs.length) {
          const ready = jobs.filter(j => j.rem > 0 && j.arr <= t);
          if (!ready.length) { pushSlice('Idle', 1); t++; continue; }
          ready.sort((a, b) => a.rem - b.rem || a.arr - b.arr);
          const j = ready[0];
          if (j.start === null) j.start = t;
          pushSlice(j.n, 1); j.rem--; t++;
          if (j.rem === 0) { j.end = t; doneCount++; }
        }
      } else if (algo === 'rr') {
        const queue = [];
        const added = new Set();
        const enqueueArrivals = upTo => {
          jobs.filter(j => j.arr <= upTo && !added.has(j.n)).sort((a, b) => a.arr - b.arr).forEach(j => { added.add(j.n); queue.push(j); });
        };
        enqueueArrivals(0);
        while (doneCount < jobs.length) {
          if (!queue.length) {
            const nxt = Math.min(...jobs.filter(j => j.rem > 0).map(j => j.arr));
            pushSlice('Idle', nxt - t); t = nxt; enqueueArrivals(t); continue;
          }
          const j = queue.shift();
          if (j.start === null) j.start = t;
          const run = Math.min(q, j.rem);
          pushSlice(j.n, run); t += run; j.rem -= run;
          enqueueArrivals(t);
          if (j.rem > 0) queue.push(j); else { j.end = t; doneCount++; }
        }
      } else {
        const quanta = [4, 2, 1];
        const qs = [[], [], []];
        const added = new Set();
        const enq = upTo => {
          jobs.filter(j => j.arr <= upTo && !added.has(j.n)).sort((a, b) => a.arr - b.arr).forEach(j => {
            added.add(j.n); j.level = 2; j.usedAtLvl = 0; qs[2].push(j);
          });
        };
        enq(0);
        let sinceBoost = 0;
        while (doneCount < jobs.length) {
          if (sinceBoost >= boost) {
            const all = [...qs[2], ...qs[1], ...qs[0]];
            qs[2] = []; qs[1] = []; qs[0] = [];
            all.forEach(j => { j.level = 2; j.usedAtLvl = 0; qs[2].push(j); });
            sinceBoost = 0;
          }
          const lvl = qs[2].length ? 2 : qs[1].length ? 1 : qs[0].length ? 0 : -1;
          if (lvl < 0) { pushSlice('Idle', 1); t++; sinceBoost++; enq(t); continue; }
          const j = qs[lvl][0];
          if (j.start === null) j.start = t;
          pushSlice(j.n, 1); j.rem--; j.usedAtLvl++; t++; sinceBoost++;
          enq(t);
          if (j.rem === 0) {
            qs[lvl].shift(); j.end = t; doneCount++;
          } else if (j.usedAtLvl >= quanta[lvl]) {
            qs[lvl].shift();
            j.level = Math.max(0, lvl - 1);
            j.usedAtLvl = 0;
            qs[j.level].push(j);
          }
        }
      }
      return { jobs, slices, switches };
    };

    const render = () => {
      const { jobs, slices, switches } = runSim();
      const avgResp = jobs.reduce((s, j) => s + (j.start - j.arr), 0) / jobs.length;
      const avgTurn = jobs.reduce((s, j) => s + (j.end - j.arr), 0) / jobs.length;
      const avgWait = jobs.reduce((s, j) => s + (j.end - j.arr - j.burst), 0) / jobs.length;
      const segCls = n => (n === 'Idle' ? 'g-idle' : `g-${n.toLowerCase()}`);
      const notes = {
        fcfs: 'FCFS chạy đúng thứ tự đến. Nếu việc dài đứng đầu (A=6), việc ngắn B, C đứng sau phải chờ dài (Convoy Effect).',
        sjf: 'SJF chọn việc ngắn nhất trong các việc đã đến, không cắt ngang. Tối ưu Turnaround khi các việc đến cùng lúc.',
        stcf: 'STCF (Shortest Time-to-Completion First) cho phép cắt ngang việc dài khi có việc ngắn hơn mới đến → tối ưu Turnaround tuyệt đối.',
        rr: `Round-Robin xoay vòng với quantum q = ${q}: giảm mạnh Response Time (mọi tiến trình được phản hồi sớm), đánh đổi tăng nhẹ Turnaround và số lần Context Switch.`,
        mlfq: `MLFQ 3 hàng đợi (Q2: q=1, Q1: q=2, Q0: q=4) + Priority Boost mỗi ${boost} nhịp: việc mới vào Q2 ưu tiên cao nên phản hồi tức thì, việc nặng CPU tự hạ xuống Q0, còn Boost chống đói CPU.`,
      };
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-presets" style="margin:0">${Object.entries(SETS).map(([k, v]) => `<button type="button" class="lab-chip${k === setKey ? ' is-on' : ''}" data-set="${k}">${esc(v.name)}</button>`).join('')}</div>
        </div>
        <div class="lab-row" style="margin-top:.7rem">
          <div class="lab-presets" style="margin:0">${ALGOS.map(([k, lbl]) => `<button type="button" class="lab-chip${k === algo ? ' is-on' : ''}" data-a="${k}">${lbl}</button>`).join('')}</div>
          ${algo === 'rr' ? `<label class="lab-inline">Quantum q=<input type="range" data-q min="1" max="5" value="${q}"><b>${q}</b></label>` : ''}
          ${algo === 'mlfq' ? `<label class="lab-inline">Priority Boost S=<input type="range" data-b min="5" max="16" value="${boost}"><b>${boost}</b></label>` : ''}
        </div>
        <div class="gantt">${slices.map(([n, d]) => `<span class="g-seg ${segCls(n)}" style="flex:${d}">${n}(${d})</span>`).join('')}</div>
        <div class="db-mini-tbl" style="margin-top:.75rem"><table>
          <thead><tr><th>Việc</th><th>Đến (Arrival)</th><th>Cần (Burst)</th><th>Bắt đầu</th><th>Xong</th><th>Response</th><th>Turnaround</th><th>Waiting</th></tr></thead>
          <tbody>${jobs.map(j => `<tr><td><b>${j.n}</b></td><td>${j.arr}</td><td>${j.burst}</td><td>${j.start}</td><td>${j.end}</td><td>${j.start - j.arr}</td><td>${j.end - j.arr}</td><td>${j.end - j.arr - j.burst}</td></tr>`).join('')}</tbody>
        </table></div>
        <div class="lab-stats">
          <div class="lab-stat"><span>Response TB (Phản hồi)</span><b>${avgResp.toFixed(2)} ms</b></div>
          <div class="lab-stat"><span>Turnaround TB (Hoàn tất)</span><b>${avgTurn.toFixed(2)} ms</b></div>
          <div class="lab-stat"><span>Waiting TB (Chờ đợi)</span><b>${avgWait.toFixed(2)} ms</b></div>
          <div class="lab-stat"><span>Context Switches</span><b>${switches} lần</b></div>
        </div>
        <div class="dsa-note">${esc(notes[algo])}</div>`;
      el.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { setKey = b.dataset.set; render(); });
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { algo = b.dataset.a; render(); });
      el.querySelector('[data-q]')?.addEventListener('input', e => { q = Number(e.target.value); render(); });
      el.querySelector('[data-b]')?.addEventListener('input', e => { boost = Number(e.target.value); render(); });
    };
    render();
  },

  'os-race'(el) {
    const MODES = {
      nolock: {
        name: 'Không khóa (Race Condition)',
        cls: 'is-err',
        summary: 'Mất 100! Số dư đúng phải là 200, nhưng vì B ghi đè lên kết quả của A nên RAM vẫn còn 300.',
        steps: [
          { who: 'Khởi tạo', ram: 500, rA: '--', rB: '--', lock: 'Không dùng', desc: 'Tài khoản chung trong RAM = 500. Luồng A muốn rút 100, Luồng B muốn rút 200.' },
          { who: 'Luồng A', ram: 500, rA: '500', rB: '--', lock: 'Không dùng', desc: 'LOAD R1, [balance] → A đọc 500 vào thanh ghi R1.' },
          { who: 'Luồng A', ram: 500, rA: '400', rB: '--', lock: 'Không dùng', desc: 'SUB R1, 100 → R1 = 400 (chưa kịp ghi về RAM thì Timer Interrupt ngắt A!).' },
          { who: 'Luồng B', ram: 500, rA: '400', rB: '500', lock: 'Không dùng', desc: 'CPU chuyển sang B. LOAD R2, [balance] → B cũng đọc đúng 500 cũ!' },
          { who: 'Luồng B', ram: 500, rA: '400', rB: '300', lock: 'Không dùng', desc: 'SUB R2, 200 → R2 = 300.' },
          { who: 'Luồng A', ram: 400, rA: '400', rB: '300', lock: 'Không dùng', desc: 'STORE [balance], R1 → A ghi 400 xuống RAM.' },
          { who: 'Luồng B', ram: 300, rA: '400', rB: '300', lock: 'MẤT DỮ LIỆU', desc: 'STORE [balance], R2 → B ghi 300 đè lên 400 của A! Khoản trừ 100 biến mất hoàn toàn.' },
        ],
      },
      mutex: {
        name: 'Khóa Mutex (Ngủ khi chờ)',
        cls: 'is-ok',
        summary: 'AN TOÀN (Số dư = 200). Mutex đảm bảo chỉ 1 luồng vào miền găng; luồng còn lại chuyển sang Blocked (không đốt CPU).',
        steps: [
          { who: 'Khởi tạo', ram: 500, rA: '--', rB: '--', lock: 'Tự do (0)', desc: 'Số dư RAM = 500. Cả hai luồng đều phải gọi lock(&mtx) trước khi vào miền găng.' },
          { who: 'Luồng A', ram: 500, rA: '500', rB: '--', lock: 'A đang giữ', desc: 'A lấy được khóa mtx, LOAD R1 = 500 và tính SUB R1, 100 → 400.' },
          { who: 'Luồng B', ram: 500, rA: '400', rB: '--', lock: 'A giữ (B ngủ)', desc: 'CPU chuyển sang B. B gọi lock(&mtx) thấy A đang giữ → nhân OS đưa B vào hàng đợi ngủ (futex wait), trả CPU ngay.' },
          { who: 'Luồng A', ram: 400, rA: '400', rB: '--', lock: 'Tự do (đánh thức B)', desc: 'A ghi STORE [balance] = 400 rồi gọi unlock(&mtx), đánh thức B sang Ready.' },
          { who: 'Luồng B', ram: 200, rA: '400', rB: '200', lock: 'Tự do', desc: 'B lấy khóa mtx, đọc số dư mới 400, trừ 200 → ghi 200 và nhả khóa. Chính xác 100%!' },
        ],
      },
      cas: {
        name: 'Atomic CAS (Lock-Free)',
        cls: 'is-ok',
        summary: 'AN TOÀN (Số dư = 200). Không cần khóa nặng: CPU dùng lệnh nguyên tử Compare-And-Swap phát hiện dữ liệu đã đổi và tự thử lại.',
        steps: [
          { who: 'Khởi tạo', ram: 500, rA: '--', rB: '--', lock: 'Lock-free CAS', desc: 'Cả hai luồng chạy song song không khóa, cập nhật bằng lệnh phần cứng CAS(addr, expected, new).' },
          { who: 'A & B song song', ram: 500, rA: 'old=500→400', rB: 'old=500→300', lock: 'Lock-free CAS', desc: 'Cả A và B đều đọc old = 500 và tự tính giá trị mới cục bộ (400 và 300).' },
          { who: 'Luồng A', ram: 400, rA: 'CAS OK ✓', rB: 'old=500→300', lock: 'Lock-free CAS', desc: 'A chạy CAS(&balance, 500, 400): RAM đang bằng 500 nên CPU đổi thành 400 trong 1 thao tác nguyên tử!' },
          { who: 'Luồng B', ram: 400, rA: 'Xong', rB: 'CAS FAIL ✗', lock: 'Retry!', desc: 'B chạy CAS(&balance, 500, 300): thấy RAM hiện là 400 ≠ 500 → phần cứng từ chối ghi đè!' },
          { who: 'Luồng B (Retry)', ram: 200, rA: 'Xong', rB: 'CAS OK ✓', lock: 'Lock-free CAS', desc: 'B đọc lại old = 400, tính 400 - 200 = 200 → CAS(&balance, 400, 200) thành công!' },
        ],
      },
    };
    let mode = 'nolock', step = 0;
    const render = () => {
      const m = MODES[mode];
      const cur = m.steps[step];
      const atEnd = step === m.steps.length - 1;
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">${Object.entries(MODES).map(([k, v]) => `<button type="button" class="lab-chip${k === mode ? ' is-on' : ''}" data-rm="${k}">${esc(v.name)}</button>`).join('')}</div>
          <div class="dsa-play">
            <button type="button" class="lab-chip" data-ra="prev" ${step === 0 ? 'disabled' : ''}>← Lùi</button>
            <button type="button" class="btn" data-ra="next">${atEnd ? 'Chạy lại ↺' : 'Bước CPU tiếp ▶'}</button>
            <button type="button" class="lab-chip" data-ra="end">Tới kết quả</button>
          </div>
        </div>
        <div class="lab-stats">
          <div class="lab-stat"><span>RAM [balance]</span><b>${cur.ram}</b></div>
          <div class="lab-stat"><span>Thanh ghi Luồng A (rút 100)</span><b>${esc(cur.rA)}</b></div>
          <div class="lab-stat"><span>Thanh ghi Luồng B (rút 200)</span><b>${esc(cur.rB)}</b></div>
          <div class="lab-stat"><span>Trạng thái đồng bộ</span><b>${esc(cur.lock)}</b></div>
        </div>
        <div class="lab-list">
          ${m.steps.map((s, i) => `<div class="lab-kv os-step-row${i === step ? ' is-now' : ''}" style="${i > step ? 'opacity:.5' : ''}">
            <span><span class="lab-badge">${i + 1}. ${esc(s.who)}</span> ${esc(s.desc)}</span>
            <span class="lab-badge ${i === m.steps.length - 1 ? m.cls : ''}">RAM=${s.ram}</span>
          </div>`).join('')}
        </div>
        ${atEnd ? `<div class="dsa-note ${m.cls}">${esc(m.summary)}</div>` : ''}`;
      el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { mode = b.dataset.rm; step = 0; render(); });
      el.querySelector('[data-ra="prev"]')?.addEventListener('click', () => { if (step > 0) { step--; render(); } });
      el.querySelector('[data-ra="next"]')?.addEventListener('click', () => { step = atEnd ? 0 : step + 1; render(); });
      el.querySelector('[data-ra="end"]')?.addEventListener('click', () => { step = m.steps.length - 1; render(); });
    };
    render();
  },

  'os-prodcons'(el) {
    const CAP = 4;
    let buf = ['Item#1', 'Item#2'];
    let seq = 3, blockedP = 0, blockedC = 0, deadlocked = false;
    let log = ['Khởi tạo bộ đệm 4 ô (đang có 2 phần tử): empty = 2, full = 2, mutex = 1.'];

    const addLog = s => { log = [s, ...log].slice(0, 6); };
    const render = () => {
      const empty = CAP - buf.length - blockedP;
      const full = buf.length - blockedC;
      el.innerHTML = `
        <div class="lab-row">
          <button type="button" class="btn" data-pc="prod" ${deadlocked ? 'disabled' : ''}>+ Producer nạp (wait empty → lock)</button>
          <button type="button" class="btn btn-soft" data-pc="cons" ${deadlocked ? 'disabled' : ''}>- Consumer lấy (wait full → lock)</button>
          <button type="button" class="lab-chip" data-pc="dead">Thử lỗi đảo khóa (Deadlock!)</button>
          <button type="button" class="lab-chip" data-pc="reset">Đặt lại</button>
        </div>
        <div class="os-buf">
          ${Array.from({ length: CAP }, (_, i) => `<div class="os-buf-slot${buf[i] ? ' is-full' : ''}">${buf[i] ? esc(buf[i]) : `Ô #${i + 1} (Trống)`}</div>`).join('')}
        </div>
        <div class="lab-stats">
          <div class="lab-stat"><span>Semaphore empty (ô trống)</span><b>${empty}</b></div>
          <div class="lab-stat"><span>Semaphore full (ô đầy)</span><b>${full}</b></div>
          <div class="lab-stat"><span>Semaphore mutex</span><b>${deadlocked ? '0 (BỊ ÔM CỨNG!)' : '1 (Tự do)'}</b></div>
          <div class="lab-stat"><span>Luồng đang ngủ chờ</span><b>P:${blockedP} · C:${blockedC}</b></div>
        </div>
        ${deadlocked ? `<div class="dsa-note is-err">✗ DEADLOCK! Producer gọi wait(mutex) TRƯỚC wait(empty) khi bộ đệm đã đầy: Producer ôm chặt mutex rồi ngủ chờ ô trống, trong khi Consumer muốn vào lấy hàng để tạo ô trống thì lại bị chặn ngay cửa mutex! Quy tắc vàng: luôn gọi wait(empty/full) TRƯỚC wait(mutex).</div>` : ''}
        <div class="lab-list">${log.map((l, i) => `<div class="lab-kv"><span><span class="lab-badge">${i === 0 ? 'Mới' : `-${i}`}</span> ${esc(l)}</span></div>`).join('')}</div>`;
      el.querySelectorAll('[data-pc]').forEach(b => b.onclick = () => {
        const a = b.dataset.pc;
        if (a === 'prod') {
          if (buf.length < CAP) {
            const item = `Item#${seq++}`;
            buf.push(item);
            if (blockedC > 0) {
              blockedC--;
              const got = buf.shift();
              addLog(`Producer nạp ${item} → signal(full) đánh thức ngay 1 Consumer đang ngủ lấy ${got}!`);
            } else {
              addLog(`Producer: wait(empty) → wait(mutex) → nạp ${item} → signal(mutex) → signal(full).`);
            }
          } else {
            blockedP++;
            addLog(`Bộ đệm đã ĐẦY (${CAP}/${CAP})! Producer giảm empty → ngủ trong hàng đợi chờ Consumer lấy bớt.`);
          }
        } else if (a === 'cons') {
          if (buf.length > 0) {
            const got = buf.shift();
            if (blockedP > 0) {
              blockedP--;
              const item = `Item#${seq++}`;
              buf.push(item);
              addLog(`Consumer lấy ${got} → signal(empty) đánh thức ngay Producer đang ngủ nạp ${item}!`);
            } else {
              addLog(`Consumer: wait(full) → wait(mutex) → lấy ${got} → signal(mutex) → signal(empty).`);
            }
          } else {
            blockedC++;
            addLog('Bộ đệm đang RỖNG (0/4)! Consumer giảm full → ngủ trong hàng đợi chờ Producer nạp hàng.');
          }
        } else if (a === 'dead') {
          buf = ['Item#1', 'Item#2', 'Item#3', 'Item#4'];
          blockedP = 1; blockedC = 1; deadlocked = true;
          addLog('Bẫy Deadlock: Bộ đệm đầy 4/4, Producer ôm mutex trước rồi ngủ trên empty=0; Consumer chờ mutex mãi mãi!');
        } else if (a === 'reset') {
          buf = ['Item#1', 'Item#2']; seq = 3; blockedP = 0; blockedC = 0; deadlocked = false;
          log = ['Đã đặt lại bộ đệm 4 ô (2 phần tử): empty = 2, full = 2, mutex = 1.'];
        }
        render();
      });
    };
    render();
  },

  'os-banker'(el) {
    const CASES = {
      safe: {
        name: 'Chuẩn Silberschatz (AN TOÀN)',
        avail: [3, 3, 2],
        procs: [
          { id: 'P0', alloc: [0, 1, 0], max: [7, 5, 3] },
          { id: 'P1', alloc: [2, 0, 0], max: [3, 2, 2] },
          { id: 'P2', alloc: [3, 0, 2], max: [9, 0, 2] },
          { id: 'P3', alloc: [2, 1, 1], max: [2, 2, 2] },
          { id: 'P4', alloc: [0, 0, 2], max: [4, 3, 3] },
        ],
      },
      reqOk: {
        name: 'Thử cấp P1 xin (1, 0, 2) → Hợp lệ',
        avail: [2, 3, 0],
        procs: [
          { id: 'P0', alloc: [0, 1, 0], max: [7, 5, 3] },
          { id: 'P1', alloc: [3, 0, 2], max: [3, 2, 2] },
          { id: 'P2', alloc: [3, 0, 2], max: [9, 0, 2] },
          { id: 'P3', alloc: [2, 1, 1], max: [2, 2, 2] },
          { id: 'P4', alloc: [0, 0, 2], max: [4, 3, 3] },
        ],
      },
      unsafe: {
        name: 'Trạng thái KHÔNG AN TOÀN (Cạn tài nguyên)',
        avail: [1, 0, 0],
        procs: [
          { id: 'P0', alloc: [2, 1, 1], max: [5, 4, 3] },
          { id: 'P1', alloc: [1, 2, 0], max: [4, 3, 2] },
          { id: 'P2', alloc: [2, 0, 2], max: [6, 2, 4] },
          { id: 'P3', alloc: [1, 1, 1], max: [3, 3, 2] },
        ],
      },
    };
    const leq = (a, b) => a.every((v, i) => v <= b[i]);
    const sub = (a, b) => a.map((v, i) => v - b[i]);
    const solve = c => {
      const work = [...c.avail];
      const finish = c.procs.map(() => false);
      const trace = [];
      let progress = true;
      while (progress) {
        progress = false;
        for (let i = 0; i < c.procs.length; i++) {
          if (finish[i]) continue;
          const need = sub(c.procs[i].max, c.procs[i].alloc);
          if (leq(need, work)) {
            const before = [...work];
            for (let k = 0; k < 3; k++) work[k] += c.procs[i].alloc[k];
            finish[i] = true;
            trace.push({ id: c.procs[i].id, need, before, after: [...work] });
            progress = true;
          }
        }
      }
      return { safe: finish.every(Boolean), trace, finalWork: work };
    };

    let cur = 'safe', shown = 0;
    const render = () => {
      const c = CASES[cur];
      const res = solve(c);
      const visible = res.trace.slice(0, shown);
      const doneSet = new Set(visible.map(x => x.id));
      const curWork = visible.length ? visible[visible.length - 1].after : c.avail;
      const doneAll = shown >= res.trace.length;
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-presets" style="margin:0">${Object.entries(CASES).map(([k, v]) => `<button type="button" class="lab-chip${k === cur ? ' is-on' : ''}" data-bk="${k}">${esc(v.name)}</button>`).join('')}</div>
          <div class="dsa-play">
            <button type="button" class="btn" data-ba="step">${doneAll ? 'Chạy lại ↺' : 'Chọn tiến trình tiếp ▶'}</button>
            <button type="button" class="lab-chip" data-ba="all">Tìm trọn chuỗi</button>
          </div>
        </div>
        <div class="db-mini-tbl" style="margin-top:.75rem"><table>
          <thead><tr><th>Tiến trình</th><th>Allocation (Đang giữ)</th><th>Max (Cần tối đa)</th><th>Need = Max − Alloc</th><th>So với Work [${curWork.join(', ')}]</th></tr></thead>
          <tbody>${c.procs.map(p => {
            const need = sub(p.max, p.alloc);
            const isDone = doneSet.has(p.id);
            const canRun = !isDone && leq(need, curWork);
            return `<tr class="${isDone ? 'is-hit' : canRun ? 'is-nullrow' : ''}">
              <td><b>${p.id}</b></td>
              <td>(${p.alloc.join(', ')})</td>
              <td>(${p.max.join(', ')})</td>
              <td><b>(${need.join(', ')})</b></td>
              <td>${isDone ? '✓ Đã xong & trả tài nguyên' : canRun ? '✓ Đủ cấp (Need ≤ Work)' : '✗ Chưa đủ, phải chờ'}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>
        <div class="lab-stats">
          <div class="lab-stat"><span>Available / Work (A, B, C)</span><b>(${curWork.join(', ')})</b></div>
          <div class="lab-stat"><span>Chuỗi tìm được</span><b>${visible.length ? visible.map(x => x.id).join(' → ') : 'Chưa chạy'}</b></div>
          <div class="lab-stat"><span>Kết luận Banker</span><b>${!doneAll ? 'Đang duyệt...' : res.safe ? 'AN TOÀN ✓' : 'KHÔNG AN TOÀN ✗'}</b></div>
        </div>
        ${visible.length ? `<div class="lab-list">${visible.map((s, i) => `<div class="lab-kv"><span><b>Bước ${i + 1}:</b> Chọn <b>${s.id}</b> vì Need (${s.need.join(',')}) ≤ Work (${s.before.join(',')}) → chạy xong trả Allocation → Work mới = <b>(${s.after.join(',')})</b></span></div>`).join('')}</div>` : ''}
        ${doneAll ? `<div class="dsa-note ${res.safe ? 'is-ok' : 'is-err'}">${res.safe ? `✓ Tìm thấy chuỗi an toàn: <${res.trace.map(x => x.id).join(' → ')}> — mọi tiến trình đều có thể hoàn thành mà không dính Deadlock.` : '✗ KHÔNG AN TOÀN! Không còn tiến trình nào có Need ≤ Work hiện tại. Nếu OS chấp nhận phân bổ này, hệ thống có nguy cơ Deadlock — Banker từ chối yêu cầu!'}</div>` : ''}`;
      el.querySelectorAll('[data-bk]').forEach(b => b.onclick = () => { cur = b.dataset.bk; shown = 0; render(); });
      el.querySelector('[data-ba="step"]').onclick = () => { shown = doneAll ? 0 : shown + 1; render(); };
      el.querySelector('[data-ba="all"]').onclick = () => { shown = res.trace.length; render(); };
    };
    render();
  },

  'os-alloc'(el) {
    const TOTAL = 100;
    const initBlocks = () => [
      { id: 'A', size: 20, free: false, color: 'is-used' },
      { id: null, size: 15, free: true },
      { id: 'B', size: 25, free: false, color: 'is-used-b' },
      { id: null, size: 30, free: true },
      { id: 'C', size: 10, free: false, color: 'is-used-c' },
    ];
    const COLORS = ['is-used', 'is-used-b', 'is-used-c', 'is-used-d'];
    let blocks = initBlocks(), policy = 'first', coalesce = true, reqSize = 14, seq = 0;
    let note = 'Bấm "malloc()" để cấp phát khối mới theo chiến lược đang chọn, hoặc bấm trực tiếp vào khối màu trên thanh RAM để gọi free().';

    const mergeFree = list => {
      if (!coalesce) return list;
      const out = [];
      for (const b of list) {
        if (b.free && out.length && out[out.length - 1].free) out[out.length - 1].size += b.size;
        else out.push({ ...b });
      }
      return out;
    };

    const alloc = size => {
      const sz = Math.max(1, Math.min(TOTAL, Math.round(size)));
      const cands = blocks.map((b, i) => ({ b, i })).filter(x => x.b.free && x.b.size >= sz);
      if (!cands.length) {
        const totFree = blocks.filter(b => b.free).reduce((s, b) => s + b.size, 0);
        note = `✗ malloc(${sz} KB) THẤT BẠI! Tổng RAM trống là ${totFree} KB nhưng không có mảnh trống liên tục nào đủ ${sz} KB → Phân mảnh ngoài (External Fragmentation)!`;
        return;
      }
      let pick = cands[0];
      if (policy === 'best') pick = cands.reduce((a, b) => (b.b.size < a.b.size ? b : a));
      if (policy === 'worst') pick = cands.reduce((a, b) => (b.b.size > a.b.size ? b : a));
      const lbl = String.fromCharCode(68 + (seq++ % 22));
      const clr = COLORS[seq % COLORS.length];
      const rem = pick.b.size - sz;
      const ins = [{ id: lbl, size: sz, free: false, color: clr }];
      if (rem > 0) ins.push({ id: null, size: rem, free: true });
      blocks.splice(pick.i, 1, ...ins);
      note = `✓ ${policy.toUpperCase()} FIT cấp khối ${lbl} (${sz} KB) vào hố trống ${pick.b.size} KB${rem ? ` (dư lại mảnh trống ${rem} KB)` : ' (vừa khít!)'}.`;
    };

    const render = () => {
      const used = blocks.filter(b => !b.free).reduce((s, b) => s + b.size, 0);
      const totalFree = TOTAL - used;
      const maxFree = Math.max(0, ...blocks.filter(b => b.free).map(b => b.size));
      const extFrag = totalFree > 0 ? Math.round((1 - maxFree / totalFree) * 100) : 0;
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-presets" style="margin:0">
            <button type="button" class="lab-chip${policy === 'first' ? ' is-on' : ''}" data-ap="first">First Fit</button>
            <button type="button" class="lab-chip${policy === 'best' ? ' is-on' : ''}" data-ap="best">Best Fit</button>
            <button type="button" class="lab-chip${policy === 'worst' ? ' is-on' : ''}" data-ap="worst">Worst Fit</button>
            <button type="button" class="lab-chip${coalesce ? ' is-on' : ''}" data-ac="toggle">Gộp ô trống (Coalescing): ${coalesce ? 'BẬT' : 'TẮT'}</button>
          </div>
          <div class="dsa-play">
            <label class="lab-inline">Xin (KB)<input type="number" data-asz min="2" max="80" value="${reqSize}" style="width:68px"></label>
            <button type="button" class="btn" data-aa="malloc">malloc()</button>
            <button type="button" class="lab-chip" data-aa="reset">Đặt lại</button>
          </div>
        </div>
        <div class="os-mem-bar" role="group" aria-label="Bản đồ bộ nhớ Heap 100 KB">
          ${blocks.map((b, i) => `<button type="button" class="os-mem-seg ${b.free ? 'is-free' : b.color}" style="flex:${b.size}" data-fi="${i}" title="${b.free ? `Ô trống ${b.size} KB` : `Bấm để free(${b.id})`}">
            <span>${b.free ? 'Trống' : b.id}</span><small>${b.size}K</small>
          </button>`).join('')}
        </div>
        <div class="lab-stats">
          <div class="lab-stat"><span>Đã cấp / Tổng Heap</span><b>${used} / ${TOTAL} KB</b></div>
          <div class="lab-stat"><span>Tổng RAM trống</span><b>${totalFree} KB (${blocks.filter(b => b.free).length} mảnh)</b></div>
          <div class="lab-stat"><span>Mảnh trống lớn nhất</span><b>${maxFree} KB</b></div>
          <div class="lab-stat"><span>Phân mảnh ngoài</span><b>${extFrag}%</b></div>
        </div>
        <div class="dsa-note ${note.startsWith('✗') ? 'is-err' : 'is-ok'}">${esc(note)}</div>`;
      el.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => { policy = b.dataset.ap; render(); });
      el.querySelector('[data-ac]').onclick = () => { coalesce = !coalesce; if (coalesce) blocks = mergeFree(blocks); render(); };
      el.querySelector('[data-asz]').oninput = e => { reqSize = Number(e.target.value) || 10; };
      el.querySelector('[data-aa="malloc"]').onclick = () => { alloc(reqSize); render(); };
      el.querySelector('[data-aa="reset"]').onclick = () => { blocks = initBlocks(); seq = 0; note = 'Đã khôi phục Heap mẫu (2 hố trống 15 KB và 30 KB).'; render(); };
      el.querySelectorAll('[data-fi]').forEach(btn => btn.onclick = () => {
        const idx = Number(btn.dataset.fi);
        const blk = blocks[idx];
        if (!blk || blk.free) return;
        const name = blk.id, sz = blk.size;
        blocks[idx] = { id: null, size: sz, free: true };
        blocks = mergeFree(blocks);
        note = `free(${name}, ${sz} KB): trả khối về Free List${coalesce ? ' và gộp với hố trống liền kề (nếu có)' : ' (đang TẮT coalescing — các hố trống kề nhau bị chia nhỏ!)'}.`;
        render();
      });
    };
    render();
  },

  'os-tlb'(el) {
    const PT = [
      { vpn: 0, pfn: 5, valid: 1, perm: 'R-X', note: 'Mã lệnh (Code)' },
      { vpn: 1, pfn: 9, valid: 1, perm: 'RW-', note: 'Biến toàn cục (Data)' },
      { vpn: 2, pfn: 12, valid: 1, perm: 'RW-', note: 'Heap ứng dụng' },
      { vpn: 3, pfn: 7, valid: 1, perm: 'RW-', note: 'Heap mở rộng' },
      { vpn: 5, pfn: 2, valid: 1, perm: 'RW-', note: 'Stack tiến trình' },
      { vpn: 9, pfn: null, valid: 0, perm: '---', note: 'Chưa nạp vào RAM (trên đĩa / Swap)' },
    ];
    const PRESETS = [
      ['0x23A4', 'Heap (VPN 2)'],
      ['0x23B8', 'Cùng trang VPN 2 (TLB Hit!)'],
      ['0x004C', 'Code (VPN 0)'],
      ['0x5100', 'Stack (VPN 5)'],
      ['0x9020', 'Trang trên đĩa (Page Fault!)'],
    ];
    let tlb = [{ vpn: 0, pfn: 5 }, { vpn: 1, pfn: 9 }];
    let addrHex = '0x23A4', hitRate = 95, lastRes = null;

    const lookup = raw => {
      const val = Number.parseInt(String(raw).trim(), 16);
      if (Number.isNaN(val) || val < 0 || val > 0xFFFF) {
        lastRes = { cls: 'is-err', title: 'Địa chỉ không hợp lệ', detail: 'Nhập số hex 16-bit từ 0x0000 tới 0xFFFF (ví dụ 0x23A4).' };
        return;
      }
      addrHex = `0x${val.toString(16).toUpperCase().padStart(4, '0')}`;
      const vpn = (val >>> 12) & 0xF;
      const offset = val & 0xFFF;
      const inTlb = tlb.find(x => x.vpn === vpn);
      if (inTlb) {
        tlb = [...tlb.filter(x => x.vpn !== vpn), inTlb];
        const phys = (inTlb.pfn << 12) | offset;
        lastRes = {
          vpn, offset, pfn: inTlb.pfn, phys, hit: true, cls: 'is-ok',
          title: 'TLB HIT! (~1 ns + 100 ns đọc RAM = 101 ns)',
          detail: `Tìm thấy ngay VPN ${vpn} → PFN ${inTlb.pfn} trong TLB phần cứng (không cần tra Page Table trên RAM). Ghép PFN ${inTlb.pfn} với Offset 0x${offset.toString(16).toUpperCase().padStart(3, '0')} → Địa chỉ vật lý 0x${phys.toString(16).toUpperCase().padStart(4, '0')}.`,
        };
        return;
      }
      const pte = PT.find(x => x.vpn === vpn);
      if (!pte || !pte.valid) {
        lastRes = {
          vpn, offset, pfn: null, phys: null, hit: false, cls: 'is-err',
          title: 'TLB MISS → PAGE FAULT! (Trap vào OS · hàng chục µs – ms)',
          detail: `VPN ${vpn} không có trong TLB và bit Valid = 0 trong Bảng trang. CPU bắn ngoại lệ Page Fault để nhân OS nạp trang từ ổ đĩa vào RAM rồi chạy lại lệnh.`,
        };
        return;
      }
      tlb = [...tlb.slice(-2), { vpn, pfn: pte.pfn }];
      const phys = (pte.pfn << 12) | offset;
      lastRes = {
        vpn, offset, pfn: pte.pfn, phys, hit: false, cls: 'is-warn',
        title: 'TLB MISS → Tra Bảng trang thành công (~201 ns, tốn 2 lần đọc RAM)',
        detail: `TLB chưa có VPN ${vpn} → MMU tra Bảng trang (Valid=1, PFN=${pte.pfn}, quyền ${pte.perm}), nạp (VPN ${vpn}→PFN ${pte.pfn}) vào TLB cho lần sau, rồi ghép ra địa chỉ vật lý 0x${phys.toString(16).toUpperCase().padStart(4, '0')}.`,
      };
    };
    lookup(addrHex);

    const render = () => {
      const val = Number.parseInt(addrHex, 16) || 0;
      const bin = val.toString(2).padStart(16, '0');
      const vpnBin = bin.slice(0, 4), offBin = bin.slice(4);
      const h = hitRate / 100;
      const eat = h * (1 + 100) + (1 - h) * (1 + 200);
      el.innerHTML = `
        <div class="lab-row">
          <label class="lab-inline">Địa chỉ ảo (16-bit, trang 4 KB)<input type="text" data-va value="${esc(addrHex)}" style="width:104px"></label>
          <button type="button" class="btn" data-tgo>Dịch địa chỉ (MMU)</button>
          <button type="button" class="lab-chip" data-tclr>Xóa TLB (Flush)</button>
        </div>
        <div class="lab-presets">${PRESETS.map(([hx, lbl]) => `<button type="button" class="lab-chip${hx === addrHex ? ' is-on' : ''}" data-tp="${hx}">${hx} · ${lbl}</button>`).join('')}</div>
        <div class="os-bits">
          <div class="os-bit-grp is-vpn"><span>4 bit đầu: VPN (Số trang ảo = ${val >>> 12})</span><b>${vpnBin}</b></div>
          <div class="os-bit-grp is-off"><span>12 bit cuối: Offset trong trang 4 KB (0x${(val & 0xFFF).toString(16).toUpperCase().padStart(3, '0')})</span><b>${offBin.replace(/(.{4})/g, '$1 ').trim()}</b></div>
        </div>
        <div class="dsa-note ${lastRes.cls}"><b>${esc(lastRes.title)}</b><br>${esc(lastRes.detail)}</div>
        <div class="lab-split">
          <div class="lab-panel">
            <h3>TLB Cache (3 khe, LRU — nằm ngay trong CPU)</h3>
            <div class="dsa-slots">${tlb.map(e => `<span class="dsa-slot${lastRes.vpn === e.vpn ? ' is-done' : ''}">VPN ${e.vpn} → PFN ${e.pfn}</span>`).join('') || '<span class="small">TLB rỗng</span>'}</div>
            <label class="lab-inline" style="margin-top:.8rem">Tỷ lệ TLB Hit<input type="range" data-hr min="50" max="99" value="${hitRate}"><b>${hitRate}%</b></label>
            <div class="small" style="margin-top:.35rem"><b>EAT (Thời gian truy cập hiệu dụng):</b> <code>${eat.toFixed(1)} ns</code> (TLB 1 ns, RAM 100 ns).</div>
          </div>
          <div class="lab-panel">
            <h3>Bảng trang (Page Table — nằm trong RAM)</h3>
            <div class="db-mini-tbl"><table><thead><tr><th>VPN</th><th>PFN</th><th>Valid</th><th>Quyền</th><th>Vùng nhớ</th></tr></thead><tbody>
              ${PT.map(r => `<tr class="${lastRes.vpn === r.vpn ? 'is-hit' : ''}"><td>${r.vpn}</td><td>${r.pfn ?? '--'}</td><td>${r.valid}</td><td>${r.perm}</td><td>${esc(r.note)}</td></tr>`).join('')}
            </tbody></table></div>
          </div>
        </div>`;
      el.querySelector('[data-tgo]').onclick = () => { lookup(el.querySelector('[data-va]').value); render(); };
      el.querySelector('[data-tclr]').onclick = () => { tlb = []; lookup(addrHex); render(); };
      el.querySelectorAll('[data-tp]').forEach(b => b.onclick = () => { lookup(b.dataset.tp); render(); });
      el.querySelector('[data-hr]').oninput = e => { hitRate = Number(e.target.value); render(); };
    };
    render();
  },

  'os-paging'(el) {
    const PRESETS = {
      basic: { name: 'Cơ bản (1,2,3,1,4,1,2,5)', seq: [1, 2, 3, 1, 4, 1, 2, 5] },
      belady: { name: 'Nghịch lý Belady (3 vs 4 khung!)', seq: [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5] },
      local: { name: 'Cục bộ cao (LRU thắng lớn)', seq: [1, 2, 3, 2, 1, 2, 4, 1, 2, 5, 1, 2] },
    };
    const ALGOS = [['fifo', 'FIFO'], ['lru', 'LRU'], ['clock', 'Clock (Second-Chance)'], ['opt', 'OPT (Tối ưu Belady)']];
    let curPreset = 'belady', seq = [...PRESETS.belady.seq], frames = 3, viewAlgo = 'fifo';

    const runAlgo = (mode, cap, list) => {
      const ram = [];
      const refBit = new Map();
      let hand = 0, faults = 0;
      const steps = [];
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const idx = ram.indexOf(p);
        const hit = idx >= 0;
        let evicted = null;
        if (hit) {
          if (mode === 'lru') { ram.splice(idx, 1); ram.push(p); }
          if (mode === 'clock') refBit.set(p, 1);
        } else {
          faults++;
          if (ram.length < cap) {
            ram.push(p);
            if (mode === 'clock') refBit.set(p, 1);
          } else if (mode === 'fifo' || mode === 'lru') {
            evicted = ram.shift();
            ram.push(p);
          } else if (mode === 'opt') {
            let farIdx = 0, farDist = -1;
            ram.forEach((pg, rIdx) => {
              const nxt = list.indexOf(pg, i + 1);
              const dist = nxt === -1 ? Infinity : nxt;
              if (dist > farDist) { farDist = dist; farIdx = rIdx; }
            });
            evicted = ram[farIdx];
            ram[farIdx] = p;
          } else {
            while (refBit.get(ram[hand]) === 1) {
              refBit.set(ram[hand], 0);
              hand = (hand + 1) % cap;
            }
            evicted = ram[hand];
            refBit.delete(evicted);
            ram[hand] = p;
            refBit.set(p, 1);
            hand = (hand + 1) % cap;
          }
        }
        steps.push({ p, hit, evicted, snap: ram.map(x => (mode === 'clock' ? `${x}(${refBit.get(x) ?? 0})` : String(x))) });
      }
      return { faults, hits: list.length - faults, steps };
    };

    const render = () => {
      const res = Object.fromEntries(ALGOS.map(([k]) => [k, runAlgo(k, frames, seq)]));
      const active = res[viewAlgo];
      const beladyWarn = curPreset === 'belady' && viewAlgo === 'fifo' && (frames === 3 || frames === 4)
        ? `Thử kéo qua lại giữa 3 khung (${runAlgo('fifo', 3, seq).faults} lỗi) và 4 khung (${runAlgo('fifo', 4, seq).faults} lỗi): tăng RAM mà FIFO lại BỊ NHIỀU LỖI HƠN! Đó là Nghịch lý Belady (LRU và OPT không bao giờ bị).`
        : 'OPT là cận dưới lý thuyết (biết trước tương lai). Clock (Second-Chance) là bản xấp xỉ rẻ của LRU được dùng thực tế trong nhân Linux/Windows nhờ 1 bit tham chiếu R.';
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-presets" style="margin:0">${Object.entries(PRESETS).map(([k, v]) => `<button type="button" class="lab-chip${k === curPreset ? ' is-on' : ''}" data-pp="${k}">${esc(v.name)}</button>`).join('')}</div>
          <label class="lab-inline">Số khung RAM<input type="range" data-f min="2" max="5" value="${frames}"><b>${frames} khung</b></label>
        </div>
        <div class="lab-stats">
          ${ALGOS.map(([k, lbl]) => `<div class="lab-stat" style="cursor:pointer;${k === viewAlgo ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}" data-va="${k}">
            <span>${lbl}</span><b>${res[k].faults} lỗi · Hit ${Math.round((res[k].hits / seq.length) * 100)}%</b>
          </div>`).join('')}
        </div>
        <div class="db-mini-tbl" style="margin-top:.8rem"><table>
          <thead><tr><th>Trang truy cập</th>${active.steps.map(s => `<th>${s.p}</th>`).join('')}</tr></thead>
          <tbody>
            ${Array.from({ length: frames }, (_, r) => `<tr><td><b>Khung ${r + 1}</b></td>${active.steps.map(s => `<td>${esc(s.snap[r] ?? '·')}</td>`).join('')}</tr>`).join('')}
            <tr><td><b>Kết quả</b></td>${active.steps.map(s => `<td class="${s.hit ? 'os-mat-hit' : 'os-mat-miss'}">${s.hit ? 'HIT' : 'LỖI'}</td>`).join('')}</tr>
          </tbody>
        </table></div>
        <div class="dsa-note ${curPreset === 'belady' && viewAlgo === 'fifo' && frames === 4 ? 'is-warn' : ''}">${esc(beladyWarn)}</div>`;
      el.querySelectorAll('[data-pp]').forEach(b => b.onclick = () => { curPreset = b.dataset.pp; seq = [...PRESETS[curPreset].seq]; render(); });
      el.querySelectorAll('[data-va]').forEach(b => b.onclick = () => { viewAlgo = b.dataset.va; render(); });
      el.querySelector('[data-f]').oninput = e => { frames = Number(e.target.value); render(); };
    };
    render();
  },

  'os-disk'(el) {
    let tab = 'sched', head = 53, algo = 'scan', dir = 1;
    let queueStr = '98, 183, 37, 122, 14, 124, 65, 67';
    let raidLevel = '5', disks = 4, diskTb = 2;

    const parseQ = s => s.split(/[\s,;]+/).map(Number).filter(n => Number.isFinite(n) && n >= 0 && n <= 199);
    const runDisk = (kind, start, reqs, up) => {
      const path = [start];
      if (kind === 'fcfs') path.push(...reqs);
      else if (kind === 'sstf') {
        const rem = [...reqs]; let cur = start;
        while (rem.length) {
          let best = 0;
          for (let i = 1; i < rem.length; i++) if (Math.abs(rem[i] - cur) < Math.abs(rem[best] - cur)) best = i;
          cur = rem.splice(best, 1)[0]; path.push(cur);
        }
      } else if (kind === 'scan') {
        const hi = reqs.filter(x => x >= start).sort((a, b) => a - b);
        const lo = reqs.filter(x => x < start).sort((a, b) => b - a);
        if (up) { path.push(...hi); if (lo.length) path.push(199, ...lo); }
        else { path.push(...lo); if (hi.length) path.push(0, ...hi); }
      } else {
        const hi = reqs.filter(x => x >= start).sort((a, b) => a - b);
        const lo = reqs.filter(x => x < start).sort((a, b) => a - b);
        if (up) { path.push(...hi); if (lo.length) path.push(199, 0, ...lo); }
        else { path.push(...lo.reverse()); if (hi.length) path.push(0, 199, ...hi.reverse()); }
      }
      let dist = 0;
      for (let i = 1; i < path.length; i++) dist += Math.abs(path[i] - path[i - 1]);
      return { path, dist };
    };

    const render = () => {
      if (tab === 'raid') {
        const n = Math.max(raidLevel === '10' ? 4 : raidLevel === '5' ? 3 : 2, disks);
        const info = {
          0: { cap: n * diskTb, fault: '0 ổ (1 ổ chết = MẤT SẠCH)', read: `${n}×`, write: `${n}×`, note: 'Striping thuần: tốc độ tối đa, dung lượng 100%, không có dự phòng lỗi.' },
          1: { cap: Math.floor(n / 2) * diskTb, fault: `${Math.ceil(n / 2)} ổ (giữ ít nhất 1 bản sao)`, read: `${n}×`, write: '1×', note: 'Mirroring: nhân bản dữ liệu sang ổ đối xứng, an toàn cao nhưng tốn 50% dung lượng.' },
          5: { cap: (n - 1) * diskTb, fault: '1 ổ bất kỳ (dùng XOR Parity xoay vòng)', read: `${n - 1}×`, write: 'Trung bình (tốn tính Parity)', note: 'Cân bằng tốt nhất giữa dung lượng (N-1) và an toàn; cần tối thiểu 3 ổ.' },
          10: { cap: Math.floor(n / 2) * diskTb, fault: '1 ổ mỗi cặp Mirror', read: `${n}×`, write: `${Math.floor(n / 2)}×`, note: 'Stripe các cặp Mirror (RAID 1+0): chuẩn vàng cho Database cần IOPS ghi ngẫu nhiên cao.' },
        }[raidLevel];
        el.innerHTML = `
          <div class="dsa-top">
            <div class="dsa-mode-tabs">
              <button type="button" class="lab-chip" data-dt="sched">Lập lịch Đầu đọc HDD (Seek Path)</button>
              <button type="button" class="lab-chip is-on" data-dt="raid">Máy tính RAID 0 · 1 · 5 · 10</button>
            </div>
          </div>
          <div class="lab-row" style="margin-top:.75rem">
            ${['0', '1', '5', '10'].map(r => `<button type="button" class="lab-chip${r === raidLevel ? ' is-on' : ''}" data-rl="${r}">RAID ${r}</button>`).join('')}
            <label class="lab-inline">Số ổ<input type="range" data-dn min="2" max="8" step="1" value="${disks}"><b>${n} ổ</b></label>
            <label class="lab-inline">Dung lượng/ổ<input type="range" data-ds min="1" max="8" value="${diskTb}"><b>${diskTb} TB</b></label>
          </div>
          <div class="lab-stats">
            <div class="lab-stat"><span>Dung lượng dùng được</span><b>${info.cap} TB / ${n * diskTb} TB (${Math.round((info.cap / (n * diskTb)) * 100)}%)</b></div>
            <div class="lab-stat"><span>Chịu hỏng tối đa</span><b>${esc(info.fault)}</b></div>
            <div class="lab-stat"><span>Tốc độ Đọc / Ghi</span><b>Đọc ${info.read} · Ghi ${info.write}</b></div>
          </div>
          <div class="dsa-note">${esc(info.note)}</div>`;
        el.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { tab = b.dataset.dt; render(); });
        el.querySelectorAll('[data-rl]').forEach(b => b.onclick = () => { raidLevel = b.dataset.rl; render(); });
        el.querySelector('[data-dn]').oninput = e => { disks = Number(e.target.value); render(); };
        el.querySelector('[data-ds]').oninput = e => { diskTb = Number(e.target.value); render(); };
        return;
      }

      const reqs = parseQ(queueStr);
      const algos = [['fcfs', 'FCFS'], ['sstf', 'SSTF (Gần nhất)'], ['scan', 'SCAN (Thang máy)'], ['cscan', 'C-SCAN (1 chiều)']];
      const all = Object.fromEntries(algos.map(([k]) => [k, runDisk(k, head, reqs, dir > 0)]));
      const active = all[algo];
      const W = 580, H = Math.max(150, 34 + active.path.length * 18);
      const xOf = c => 24 + (c / 199) * (W - 48);
      const pts = active.path.map((c, i) => `${xOf(c).toFixed(1)},${28 + i * 16}`).join(' ');
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">
            <button type="button" class="lab-chip is-on" data-dt="sched">Lập lịch Đầu đọc HDD (Seek Path)</button>
            <button type="button" class="lab-chip" data-dt="raid">Máy tính RAID 0 · 1 · 5 · 10</button>
          </div>
        </div>
        <div class="lab-row" style="margin-top:.75rem">
          <label class="lab-inline">Đầu đọc ban đầu<input type="range" data-hd min="0" max="199" value="${head}"><b>${head}</b></label>
          <label class="lab-inline">Hàng đợi cylinder (0–199)<input type="text" data-dq value="${esc(queueStr)}" style="width:230px"></label>
          <button type="button" class="lab-chip" data-dir>Hướng: ${dir > 0 ? 'Tăng ↑ (→ 199)' : 'Giảm ↓ (→ 0)'}</button>
        </div>
        <div class="lab-stats">
          ${algos.map(([k, lbl]) => `<div class="lab-stat" style="cursor:pointer;${k === algo ? 'border-color:var(--accent);background:var(--accent-soft)' : ''}" data-da="${k}">
            <span>${lbl}</span><b>${all[k].dist} cylinders</b>
          </div>`).join('')}
        </div>
        <div class="dsa-stage">
          <svg class="os-disk-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ đường di chuyển đầu đọc ổ đĩa">
            ${[0, 50, 100, 150, 199].map(c => `<line x1="${xOf(c)}" y1="20" x2="${xOf(c)}" y2="${H - 8}" stroke="rgba(148,163,184,0.2)" stroke-dasharray="3 3"/><text x="${xOf(c)}" y="14" text-anchor="middle" fill="#94a3b8" font-size="10.5" font-family="monospace">${c}</text>`).join('')}
            <polyline fill="none" stroke="#38bdf8" stroke-width="2.4" points="${pts}"/>
            ${active.path.map((c, i) => `<circle cx="${xOf(c)}" cy="${28 + i * 16}" r="${i === 0 ? 5 : 4}" fill="${i === 0 ? '#ff6b35' : '#34d399'}"/><text x="${xOf(c) + (c > 175 ? -22 : 8)}" y="${31 + i * 16}" fill="#e2e8f0" font-size="10" font-family="monospace">${c}</text>`).join('')}
          </svg>
        </div>
        <div class="dsa-note"><b>Thứ tự ghé thăm (${algo.toUpperCase()}):</b> ${active.path.join(' → ')} · <b>Tổng quãng đường: ${active.dist} cylinders</b>.</div>`;
      el.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { tab = b.dataset.dt; render(); });
      el.querySelectorAll('[data-da]').forEach(b => b.onclick = () => { algo = b.dataset.da; render(); });
      el.querySelector('[data-hd]').oninput = e => { head = Number(e.target.value); render(); };
      el.querySelector('[data-dq]').onchange = e => { queueStr = e.target.value; render(); };
      el.querySelector('[data-dir]').onclick = () => { dir = -dir; render(); };
    };
    render();
  },

  'os-inode'(el) {
    let tab = 'link';
    let origExists = true, hardExists = true, symExists = true;
    let journalOn = true, crashStep = 0;
    const render = () => {
      if (tab === 'journal') {
        const noJ = [
          ['1. Ghi Data Block #502', 'Ghi nội dung mới "hello" xuống khối đĩa #502 (chưa có gì trỏ tới).'],
          ['2. Cập nhật Data Bitmap', 'Đánh dấu bit #502 = 1 (đã dùng). ĐỨT ĐIỆN NGAY ĐÂY → Khối #502 bị rò rỉ (Space Leak), không file nào sở hữu!'],
          ['3. Cập nhật Inode #108', 'Trỏ Inode.direct[0] = #502 và tăng file size. Nếu ghi bước 3 trước bước 1 mà đứt điện → file đọc ra dữ liệu rác!'],
        ];
        const withJ = [
          ['1. Journal Write (TxBegin + Metadata + Data)', 'Ghi trọn gói giao dịch tuần tự vào vùng Journal (Write-Ahead Log). Nếu đứt điện lúc này → bỏ qua giao dịch dở, đĩa sạch nguyên!'],
          ['2. Journal Commit (TxEnd)', 'Ghi dấu Commit xác nhận giao dịch đã an toàn trên đĩa.'],
          ['3. Checkpoint (Ghi về vị trí thật)', 'Ghi Inode + Bitmap về bảng chính. Nếu đứt điện giữa lúc Checkpoint → khi khởi động lại, ext4 chỉ việc Replay Journal trong vài mili-giây!'],
        ];
        const list = journalOn ? withJ : noJ;
        const msg = crashStep === 0
          ? 'Chọn chế độ Journaling rồi bấm "Giả lập mất điện giữa chừng!" để xem hệ thống tệp xử lý thế nào khi máy khởi động lại.'
          : journalOn
            ? '✓ AN TOÀN (ext4 Journaling): Khi bật máy lại, nhân OS đọc Nhật ký WAL — giao dịch chưa có TxEnd sẽ bị bỏ qua, giao dịch đã Commit sẽ được phát lại (Replay) trong ~10 ms mà không cần quét toàn ổ đĩa!'
            : '✗ HỎNG CẤU TRÚC (Không Journal): Bitmap đánh dấu khối #502 đã dùng nhưng Inode #108 chưa trỏ tới! Phải chạy công cụ fsck quét toàn bộ ổ đĩa hàng triệu Inode mới sửa được (tốn hàng chục phút).';
        el.innerHTML = `
          <div class="dsa-top">
            <div class="dsa-mode-tabs">
              <button type="button" class="lab-chip" data-it="link">Inode & Hard Link vs Symlink</button>
              <button type="button" class="lab-chip is-on" data-it="journal">Crash Recovery & Journaling (WAL)</button>
            </div>
          </div>
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${!journalOn ? ' is-on' : ''}" data-jm="0">Không có Journal (ext2)</button>
            <button type="button" class="lab-chip${journalOn ? ' is-on' : ''}" data-jm="1">Write-Ahead Journaling (ext4)</button>
            <button type="button" class="btn" data-crash>${crashStep ? 'Khởi động lại bình thường' : 'Giả lập mất điện ở Bước 2!'}</button>
          </div>
          <div class="lab-list">
            ${list.map(([t, d], i) => `<div class="lab-kv${crashStep && i === 1 ? ' is-win' : ''}"><span><b>${esc(t)}:</b> ${esc(d)}</span><span class="lab-badge ${crashStep && i === 1 ? (journalOn ? 'is-ok' : 'is-err') : ''}">${crashStep && i === 1 ? 'MẤT ĐIỆN!' : `B${i + 1}`}</span></div>`).join('')}
          </div>
          <div class="dsa-note ${crashStep ? (journalOn ? 'is-ok' : 'is-err') : ''}">${esc(msg)}</div>`;
        el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { tab = b.dataset.it; render(); });
        el.querySelectorAll('[data-jm]').forEach(b => b.onclick = () => { journalOn = b.dataset.jm === '1'; crashStep = 0; render(); });
        el.querySelector('[data-crash]').onclick = () => { crashStep = crashStep ? 0 : 1; render(); };
        return;
      }

      const nlink = (origExists ? 1 : 0) + (hardExists ? 1 : 0);
      const dataAlive = nlink > 0;
      const symWorks = symExists && origExists;
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">
            <button type="button" class="lab-chip is-on" data-it="link">Inode & Hard Link vs Symlink</button>
            <button type="button" class="lab-chip" data-it="journal">Crash Recovery & Journaling (WAL)</button>
          </div>
          <button type="button" class="lab-chip" data-ir>Khôi phục tất cả tệp</button>
        </div>
        <div class="lab-row" style="margin-top:.75rem">
          <button type="button" class="btn btn-soft" data-rm="orig" ${!origExists ? 'disabled' : ''}>rm /home/duy/app.js (Xóa bản gốc)</button>
          <button type="button" class="lab-chip" data-rm="hard" ${!hardExists ? 'disabled' : ''}>rm backup_hard.js (Xóa Hard Link)</button>
          <button type="button" class="lab-chip" data-rm="sym" ${!symExists ? 'disabled' : ''}>rm shortcut_sym.js (Xóa Symlink)</button>
        </div>
        <div class="lab-split">
          <div class="lab-panel">
            <h3>Mục thư mục (Directory Entries — chỉ map Tên → Inode)</h3>
            <div class="lab-list">
              <div class="lab-kv"><span><code>app.js</code> (Bản gốc) → <b>Inode #108</b></span><span class="lab-badge ${origExists ? 'is-ok' : 'is-err'}">${origExists ? 'Đang tồn tại' : 'Đã unlink'}</span></div>
              <div class="lab-kv"><span><code>backup_hard.js</code> (<code>ln</code>) → <b>Inode #108</b></span><span class="lab-badge ${hardExists ? 'is-ok' : 'is-err'}">${hardExists ? 'Đọc được ✓' : 'Đã unlink'}</span></div>
              <div class="lab-kv"><span><code>shortcut_sym.js</code> (<code>ln -s</code>) → Inode #115 ("app.js")</span><span class="lab-badge ${!symExists ? '' : symWorks ? 'is-ok' : 'is-err'}">${!symExists ? 'Đã xóa' : symWorks ? 'Đọc được ✓' : 'LỖI Dangling!'}</span></div>
            </div>
          </div>
          <div class="lab-panel">
            <h3>Cấu trúc Inode #108 & Khối dữ liệu trên đĩa</h3>
            <div class="lab-list">
              <div class="lab-kv"><span><b>Link Count (nlink)</b></span><span class="lab-badge ${dataAlive ? 'is-ok' : 'is-err'}">${nlink} liên kết</span></div>
              <div class="lab-kv"><span><b>Direct Pointers</b> → Block #502, #503 (8 KB)</span><span class="lab-badge ${dataAlive ? 'is-ok' : 'is-err'}">${dataAlive ? 'Dữ liệu CÒN NGUYÊN' : 'ĐÃ THU HỒI ĐĨA'}</span></div>
              <div class="lab-kv"><span><b>Single Indirect</b> → Block #910 (trỏ 1.024 khối)</span><span class="lab-badge">4 MB tối đa</span></div>
            </div>
          </div>
        </div>
        <div class="dsa-note ${!dataAlive ? 'is-warn' : !symWorks && symExists ? 'is-err' : 'is-ok'}">${!dataAlive ? 'Cả hai Hard Link đã bị xóa (nlink = 0) → bây giờ hệ điều hành mới thật sự giải phóng Inode #108 và thu hồi Data Blocks #502, #503!' : !origExists ? 'Chú ý: Bạn vừa xóa app.js, nhưng backup_hard.js VẪN ĐỌC ĐƯỢC dữ liệu (nlink = 1) vì nó trỏ thẳng Inode #108; trong khi shortcut_sym.js bị gãy (Dangling Symlink) vì nó chỉ lưu tên chuỗi "app.js"!' : 'Thử bấm "rm /home/duy/app.js" để xem Hard Link và Symlink phản ứng khác nhau thế nào.'}</div>`;
      el.querySelectorAll('[data-it]').forEach(b => b.onclick = () => { tab = b.dataset.it; render(); });
      el.querySelector('[data-ir]').onclick = () => { origExists = true; hardExists = true; symExists = true; render(); };
      el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => {
        if (b.dataset.rm === 'orig') origExists = false;
        if (b.dataset.rm === 'hard') hardExists = false;
        if (b.dataset.rm === 'sym') symExists = false;
        render();
      });
    };
    render();
  },

  'os-io'(el) {
    let tab = 'mux', conns = 10000, activePct = 5, inc = 'iowait';
    const INCIDENTS = {
      cpu: {
        name: 'CPU bão hòa (Load > Cores)',
        cmd: '$ uptime && vmstat 1 3\nload average: 18.40, 16.20, 12.10  (máy 4 nhân CPU)\nprocs  ---cpu---\n r  b   us sy id wa\n19  0   94  6  0  0',
        cause: 'Cột r = 19 (19 tiến trình đang tranh nhau 4 nhân CPU), us = 94% (User Space ngốn CPU), wa = 0%. Không phải nghẽn đĩa mà do thuật toán nóng hoặc vòng lặp vô tận.',
        fix: 'Dùng top -H / perf top để tìm hàm/luồng ăn CPU, tối ưu thuật toán hoặc scale thêm nhân/máy.',
      },
      iowait: {
        name: 'Nghẽn I/O đĩa (iowait cao)',
        cmd: '$ vmstat 1 3 && iostat -xz 1\nprocs  ---cpu---\n r  b   us sy id wa\n 1 14    8  4 20 68\nnvme0n1: r/s=4200  await=85.4ms  %util=99.8%',
        cause: 'Cột b = 14 (14 tiến trình bị Blocked chờ đĩa), wa = 68% và %util ổ đĩa chạm trần 99.8%, await = 85 ms!',
        fix: 'Dùng iotop tìm tiến trình ghi/đọc nặng, kiểm tra thiếu Index DB gây Full Scan đĩa hoặc tăng RAM cho OS Page Cache.',
      },
      oom: {
        name: 'Thiếu RAM & Thrashing / OOM',
        cmd: '$ vmstat 1 3 && dmesg | tail -n 2\n---swap---  ---cpu---\n si    so    us sy wa\n18400 22100  15 28 55\nkernel: Out of memory: Killed process 4812 (java) total-vm:9.2GB',
        cause: 'si/so (Swap-In / Swap-Out) tăng vọt hàng chục nghìn KB/s — máy rơi vào Thrashing rồi Linux OOM Killer buộc phải bắn chết tiến trình Java!',
        fix: 'Kiểm tra memory leak (heap dump), giới hạn JVM -Xmx / cgroup memory limit cho container, hoặc nâng RAM.',
      },
      fd: {
        name: 'Rò rỉ File Descriptor (EMFILE)',
        cmd: '$ tail -n 2 /var/log/app.log && ulimit -n\nError: accept4() failed: Too many open files (EMFILE)\n1024\n$ lsof -p 3102 | wc -l  → 1024 (toàn socket CLOSE_WAIT)',
        cause: 'Tiến trình mở chạm trần ulimit -n = 1024 FD (mỗi TCP socket cũng là 1 File Descriptor), thường do quên đóng socket/file.',
        fix: 'Sửa code đóng connection trong finally/defer (giải quyết CLOSE_WAIT) và tăng ulimit -n / LimitNOFILE trong systemd.',
      },
    };
    const render = () => {
      if (tab === 'diag') {
        const cur = INCIDENTS[inc];
        el.innerHTML = `
          <div class="dsa-top">
            <div class="dsa-mode-tabs">
              <button type="button" class="lab-chip" data-ot="mux">I/O Multiplexing (C10K: Thread vs select vs epoll)</button>
              <button type="button" class="lab-chip is-on" data-ot="diag">Chẩn đoán Linux (vmstat · iostat · lsof)</button>
            </div>
          </div>
          <div class="lab-presets">${Object.entries(INCIDENTS).map(([k, v]) => `<button type="button" class="lab-chip${k === inc ? ' is-on' : ''}" data-oi="${k}">${esc(v.name)}</button>`).join('')}</div>
          <pre class="lab-pre" style="margin-top:.75rem">${esc(cur.cmd)}</pre>
          <div class="dsa-note is-warn"><b>Chẩn đoán nguyên nhân:</b> ${esc(cur.cause)}</div>
          <div class="dsa-note is-ok"><b>Hướng xử lý chuẩn sản xuất:</b> ${esc(cur.fix)}</div>`;
        el.querySelectorAll('[data-ot]').forEach(b => b.onclick = () => { tab = b.dataset.ot; render(); });
        el.querySelectorAll('[data-oi]').forEach(b => b.onclick = () => { inc = b.dataset.oi; render(); });
        return;
      }

      const active = Math.max(1, Math.round((conns * activePct) / 100));
      const threadRamMb = Math.round(conns * 2);
      const selectOk = conns <= 1024;
      const pollChecks = conns;
      const epollChecks = active;
      const speedup = (pollChecks / epollChecks).toFixed(1);
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">
            <button type="button" class="lab-chip is-on" data-ot="mux">I/O Multiplexing (C10K: Thread vs select vs epoll)</button>
            <button type="button" class="lab-chip" data-ot="diag">Chẩn đoán Linux (vmstat · iostat · lsof)</button>
          </div>
        </div>
        <div class="lab-grid" style="margin-top:.75rem">
          <label class="lab-field"><span>Tổng kết nối đồng thời (N)</span><input type="range" data-cn min="200" max="50000" step="200" value="${conns}"><b>${conns.toLocaleString('vi-VN')} sockets</b></label>
          <label class="lab-field"><span>Tỷ lệ socket đang có dữ liệu (K/N)</span><input type="range" data-ap min="1" max="40" value="${activePct}"><b>${activePct}% (${active.toLocaleString('vi-VN')} active)</b></label>
        </div>
        <div class="lab-list">
          <div class="lab-kv">
            <span><b>1. Blocking (1 Thread / kết nối):</b> Cần ${conns.toLocaleString('vi-VN')} luồng ≈ <b>${(threadRamMb / 1024).toFixed(1)} GB RAM</b> chỉ riêng cho Stack + Context Switch cực nặng</span>
            <span class="lab-badge ${threadRamMb > 4096 ? 'is-err' : 'is-warn'}">${threadRamMb > 4096 ? 'VỠ RAM / C10K' : 'Tốn RAM'}</span>
          </div>
          <div class="lab-kv">
            <span><b>2. select() / poll() — O(N):</b> Mỗi vòng lặp phải copy &amp; duyệt đủ <b>${pollChecks.toLocaleString('vi-VN')} FD</b> dù chỉ ${active.toLocaleString('vi-VN')} cái có dữ liệu</span>
            <span class="lab-badge ${!selectOk ? 'is-err' : 'is-warn'}">${!selectOk ? 'select() VƯỢT 1024 FD' : 'Quét O(N)'}</span>
          </div>
          <div class="lab-kv is-win">
            <span><b>3. epoll() / io_uring — O(K active):</b> Nhân OS dùng cây Đỏ-Đen + Ready List → chỉ trả đúng <b>${epollChecks.toLocaleString('vi-VN')} FD đang hoạt động</b> (ít duyệt hơn <b>${speedup}×</b>!)</span>
            <span class="lab-badge is-ok">Nginx / Node / Redis</span>
          </div>
        </div>
        <div class="dsa-note">Đây là lý do Nginx, Node.js (libuv), Redis và Go runtime dùng <b>epoll</b> (Linux) / <b>kqueue</b> (macOS) thay vì tạo 1 luồng cho mỗi kết nối: chịu hàng chục nghìn kết nối đồng thời với vài chục MB RAM.</div>`;
      el.querySelectorAll('[data-ot]').forEach(b => b.onclick = () => { tab = b.dataset.ot; render(); });
      el.querySelector('[data-cn]').oninput = e => { conns = Number(e.target.value); render(); };
      el.querySelector('[data-ap]').oninput = e => { activePct = Number(e.target.value); render(); };
    };
    render();
  },

  'dsa-graph'(el) {
    const PRESETS = {
      classic: {
        name: 'Đồ thị 7 nút (A–G)',
        start: 'A',
        target: 'G',
        weighted: false,
        nodes: [
          { id: 'A', x: 74, y: 140 },
          { id: 'B', x: 196, y: 58 },
          { id: 'C', x: 196, y: 222 },
          { id: 'D', x: 356, y: 50 },
          { id: 'E', x: 356, y: 140 },
          { id: 'F', x: 356, y: 230 },
          { id: 'G', x: 522, y: 140 },
        ],
        edges: [
          ['A', 'B'], ['A', 'C'],
          ['B', 'D'], ['B', 'E'],
          ['C', 'E'], ['C', 'F'],
          ['D', 'G'], ['E', 'G'], ['F', 'G'],
        ],
      },
      vn: {
        name: 'Bản đồ 6 tỉnh',
        start: 'Huế',
        target: 'Hà Nội',
        weighted: false,
        nodes: [
          { id: 'Huế', short: 'Huế', x: 245, y: 140 },
          { id: 'Đà Nẵng', short: 'ĐN', x: 380, y: 218 },
          { id: 'Hội An', short: 'HA', x: 515, y: 218 },
          { id: 'Quảng Trị', short: 'QT', x: 245, y: 54 },
          { id: 'Vinh', short: 'Vinh', x: 112, y: 54 },
          { id: 'Hà Nội', short: 'HN', x: 112, y: 218 },
        ],
        edges: [
          ['Huế', 'Đà Nẵng'], ['Huế', 'Quảng Trị'],
          ['Đà Nẵng', 'Hội An'], ['Quảng Trị', 'Vinh'],
          ['Vinh', 'Hà Nội'],
        ],
      },
      weighted: {
        name: 'Có trọng số (S→T)',
        start: 'S',
        target: 'T',
        weighted: true,
        nodes: [
          { id: 'S', x: 74, y: 140 },
          { id: 'A', x: 204, y: 60 },
          { id: 'B', x: 266, y: 222 },
          { id: 'C', x: 344, y: 60 },
          { id: 'D', x: 468, y: 60 },
          { id: 'T', x: 526, y: 174 },
        ],
        edges: [
          ['S', 'A', 2], ['S', 'B', 7],
          ['A', 'C', 2], ['A', 'B', 4],
          ['C', 'D', 1], ['C', 'B', 3],
          ['D', 'T', 2], ['B', 'T', 3],
        ],
      },
    };

    const CHALLENGES = [
      { id: 'bfs-a', title: '1. BFS từ A', preset: 'classic', algo: 'bfs', start: 'A', desc: 'Bấm lần lượt 7 nút theo thứ tự duyệt BFS từ A (hàng xóm theo thứ tự chữ cái A→Z).' },
      { id: 'dfs-a', title: '2. DFS đệ quy từ A', preset: 'classic', algo: 'dfs', start: 'A', desc: 'Bấm lần lượt 7 nút theo thứ tự duyệt DFS đệ quy từ A (luôn đi sâu vào hàng xóm chữ cái nhỏ nhất).' },
      { id: 'bfs-c', title: '3. BFS từ C (có chu trình)', preset: 'classic', algo: 'bfs', start: 'C', desc: 'Xuất phát từ nút giữa C, bấm đúng thứ tự loang BFS (nhớ không thăm lại nút đã vào hàng đợi).' },
      { id: 'dijk-s', title: '4. Dijkstra từ S', preset: 'weighted', algo: 'dijkstra', start: 'S', desc: 'Trên đồ thị có trọng số, bấm các nút theo đúng thứ tự được chốt khoảng cách nhỏ nhất từ S.' },
    ];

    const cloneEdges = list => list.map(e => [...e]);
    const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

    let mode = 'sim'; // 'sim' | 'practice'
    let presetId = 'classic';
    let algo = 'bfs'; // 'bfs' | 'dfs' | 'dijkstra'
    let nodes = PRESETS.classic.nodes.map(n => ({ ...n }));
    let edges = cloneEdges(PRESETS.classic.edges);
    let startId = PRESETS.classic.start;
    let targetId = PRESETS.classic.target;
    let editEdge = false;
    let edgeFrom = null;
    let stepIdx = 0;
    let timer = 0;

    // Trạng thái chế độ Tự luyện bấm Node
    let chalIdx = 0;
    let picked = [];
    let wrongId = '';
    let practiceMsg = '';
    const solved = new Set();

    const buildAdj = (nodeList, edgeList) => {
      const adj = Object.fromEntries(nodeList.map(n => [n.id, []]));
      for (const [a, b, w = 1] of edgeList) {
        if (adj[a] && adj[b]) {
          adj[a].push({ to: b, w });
          adj[b].push({ to: a, w });
        }
      }
      for (const k of Object.keys(adj)) adj[k].sort((x, y) => x.to.localeCompare(y.to, 'vi'));
      return adj;
    };

    const traceAlgo = (kind, sId, nodeList, edgeList, tId) => {
      const adj = buildAdj(nodeList, edgeList);
      const steps = [];
      const snap = (patch) => steps.push({
        active: null,
        visited: [],
        frontier: [],
        dist: {},
        parent: {},
        treeEdges: [],
        pathEdges: [],
        note: '',
        ...patch,
      });

      if (!adj[sId]) return steps;

      if (kind === 'bfs') {
        const seen = new Set([sId]);
        const queue = [sId];
        const dist = { [sId]: 0 };
        const parent = {};
        const order = [];
        const treeEdges = [];
        snap({ frontier: [...queue], dist: { ...dist }, note: `Khởi tạo BFS tại ${sId}: đưa ${sId} vào Hàng đợi (Queue), dist[${sId}] = 0.` });

        while (queue.length) {
          const u = queue.shift();
          order.push(u);
          const added = [];
          const skipped = [];
          for (const { to: v } of adj[u]) {
            if (!seen.has(v)) {
              seen.add(v);
              dist[v] = dist[u] + 1;
              parent[v] = u;
              queue.push(v);
              treeEdges.push(edgeKey(u, v));
              added.push(v);
            } else {
              skipped.push(v);
            }
          }
          snap({
            active: u,
            visited: [...order],
            frontier: [...queue],
            dist: { ...dist },
            parent: { ...parent },
            treeEdges: [...treeEdges],
            note: `Lấy ${u} khỏi đầu Queue (tầng ${dist[u]}). ${added.length ? `Đưa hàng xóm mới [${added.join(', ')}] vào cuối Queue.` : 'Không có hàng xóm mới.'}${skipped.length ? ` Bỏ qua [${skipped.join(', ')}] vì đã đánh dấu.` : ''}`,
          });
        }

        const pathEdges = [];
        if (tId && tId !== sId && dist[tId] != null) {
          let cur = tId;
          while (parent[cur]) { pathEdges.push(edgeKey(cur, parent[cur])); cur = parent[cur]; }
        }
        snap({
          active: null,
          visited: [...order],
          frontier: [],
          dist: { ...dist },
          parent: { ...parent },
          treeEdges: [...treeEdges],
          pathEdges,
          note: `Hoàn tất BFS: ${order.join(' → ')}.${pathEdges.length ? ` Đường ít cạnh nhất ${sId} → ${tId} dài ${dist[tId]} cạnh.` : ''}`,
        });
        return steps;
      }

      if (kind === 'dfs') {
        const visited = new Set();
        const order = [];
        const parent = {};
        const depth = { [sId]: 0 };
        const treeEdges = [];
        const callStack = [];
        snap({ frontier: [sId], dist: { [sId]: 0 }, note: `Khởi tạo DFS tại ${sId}: sẵn sàng đi sâu vào nhánh có hàng xóm nhỏ nhất trước.` });

        const visit = (u, d) => {
          visited.add(u);
          order.push(u);
          depth[u] = d;
          callStack.push(u);
          const nexts = adj[u].map(x => x.to).filter(v => !visited.has(v));
          snap({
            active: u,
            visited: [...order],
            frontier: [...callStack],
            dist: { ...depth },
            parent: { ...parent },
            treeEdges: [...treeEdges],
            note: `Thăm ${u} (độ sâu ${d}). Ngăn xếp gọi: [${callStack.join(' → ')}]. ${nexts.length ? `Sẽ đi sâu vào ${nexts[0]} trước${nexts.length > 1 ? ` (còn chờ: ${nexts.slice(1).join(', ')})` : ''}.` : 'Đi tới cuối nhánh → quay lui (backtrack).'}`,
          });
          for (const { to: v } of adj[u]) {
            if (!visited.has(v)) {
              parent[v] = u;
              treeEdges.push(edgeKey(u, v));
              visit(v, d + 1);
            }
          }
          callStack.pop();
        };
        visit(sId, 0);
        snap({
          active: null,
          visited: [...order],
          frontier: [],
          dist: { ...depth },
          parent: { ...parent },
          treeEdges: [...treeEdges],
          note: `Hoàn tất DFS đệ quy: ${order.join(' → ')}. (DFS không đảm bảo đường ngắn nhất, nhưng rất mạnh để tìm chu trình & liên thông.)`,
        });
        return steps;
      }

      // Dijkstra
      const dist = Object.fromEntries(nodeList.map(n => [n.id, Infinity]));
      const parent = {};
      const settled = new Set();
      const order = [];
      dist[sId] = 0;
      const pqView = () => nodeList
        .filter(n => !settled.has(n.id) && dist[n.id] < Infinity)
        .sort((a, b) => dist[a.id] - dist[b.id] || a.id.localeCompare(b.id, 'vi'))
        .map(n => `${n.id}:${dist[n.id]}`);

      snap({ frontier: pqView(), dist: { [sId]: 0 }, note: `Khởi tạo Dijkstra tại ${sId}: dist[${sId}] = 0, mọi nút khác = ∞.` });

      while (true) {
        let u = null, best = Infinity;
        for (const n of nodeList) {
          if (!settled.has(n.id) && dist[n.id] < best) { best = dist[n.id]; u = n.id; }
        }
        if (!u) break;
        settled.add(u);
        order.push(u);
        const relaxed = [];
        for (const { to: v, w } of adj[u]) {
          if (settled.has(v)) continue;
          const cand = dist[u] + w;
          if (cand < dist[v]) {
            dist[v] = cand;
            parent[v] = u;
            relaxed.push(`${v}=${cand}`);
          }
        }
        const treeEdges = Object.entries(parent).map(([k, p]) => edgeKey(k, p));
        snap({
          active: u,
          visited: [...order],
          frontier: pqView(),
          dist: Object.fromEntries(Object.entries(dist).filter(([, v]) => v < Infinity)),
          parent: { ...parent },
          treeEdges,
          note: `Chốt ${u} với khoảng cách nhỏ nhất d=${best}. ${relaxed.length ? `Cập nhật (relax): ${relaxed.join(', ')}.` : 'Không rút ngắn thêm nút nào.'}`,
        });
      }

      const pathEdges = [];
      if (tId && tId !== sId && dist[tId] < Infinity) {
        let cur = tId;
        while (parent[cur]) { pathEdges.push(edgeKey(cur, parent[cur])); cur = parent[cur]; }
      }
      const treeEdges = Object.entries(parent).map(([k, p]) => edgeKey(k, p));
      snap({
        active: null,
        visited: [...order],
        frontier: [],
        dist: Object.fromEntries(Object.entries(dist).filter(([, v]) => v < Infinity)),
        parent: { ...parent },
        treeEdges,
        pathEdges,
        note: `Hoàn tất Dijkstra: ${order.join(' → ')}.${pathEdges.length ? ` Đường ngắn nhất ${sId} → ${tId} có tổng trọng số = ${dist[tId]}.` : ''}`,
      });
      return steps;
    };

    const stopAuto = () => { if (timer) { clearInterval(timer); timer = 0; } };
    const loadPreset = id => {
      stopAuto();
      presetId = id;
      const p = PRESETS[id];
      nodes = p.nodes.map(n => ({ ...n }));
      edges = cloneEdges(p.edges);
      startId = p.start;
      targetId = p.target;
      edgeFrom = null;
      stepIdx = 0;
      if (id === 'weighted') algo = 'dijkstra';
      else if (algo === 'dijkstra') algo = 'bfs';
    };

    const loadChallenge = idx => {
      stopAuto();
      chalIdx = idx;
      const c = CHALLENGES[idx];
      const p = PRESETS[c.preset];
      presetId = c.preset;
      algo = c.algo;
      nodes = p.nodes.map(n => ({ ...n }));
      edges = cloneEdges(p.edges);
      startId = c.start;
      targetId = p.target;
      editEdge = false;
      edgeFrom = null;
      picked = [];
      wrongId = '';
      practiceMsg = c.desc;
    };

    const render = () => {
      const steps = traceAlgo(algo, startId, nodes, edges, targetId);
      const isWeighted = PRESETS[presetId]?.weighted;
      let cur;
      let expectedOrder = [];

      if (mode === 'sim') {
        stepIdx = Math.max(0, Math.min(stepIdx, steps.length - 1));
        cur = steps[stepIdx] ?? { visited: [], frontier: [], dist: {}, treeEdges: [], pathEdges: [], note: '' };
      } else {
        const finalStep = steps.at(-1) ?? { visited: [], dist: {}, treeEdges: [], pathEdges: [] };
        expectedOrder = finalStep.visited;
        const matchedStep = steps[Math.min(picked.length, steps.length - 1)] ?? steps[0];
        cur = {
          active: picked.at(-1) ?? null,
          visited: [...picked],
          frontier: picked.length < expectedOrder.length ? matchedStep.frontier : [],
          dist: matchedStep.dist ?? {},
          treeEdges: matchedStep.treeEdges ?? [],
          pathEdges: picked.length === expectedOrder.length ? (finalStep.pathEdges ?? []) : [],
          note: practiceMsg,
        };
      }

      const visitedMap = new Map(cur.visited.map((id, idx) => [id, idx + 1]));
      const frontierSet = new Set(cur.frontier.map(x => String(x).split(':')[0]));
      const treeSet = new Set(cur.treeEdges);
      const pathSet = new Set(cur.pathEdges);
      const structLabel = algo === 'bfs' ? t('dsaQueueTitle') : algo === 'dfs' ? t('dsaStackTitle') : t('dsaPqTitle');
      const presetLabel = id => t(id === 'classic' ? 'dsaPreset7' : id === 'vn' ? 'dsaPresetVn' : 'dsaPresetW');

      const svgHtml = renderGraphSvg(
        { nodes, edges, weighted: isWeighted, startId },
        {
          visitedMap,
          frontierSet,
          activeId: cur.active,
          wrongId: mode === 'practice' ? wrongId : '',
          edgeFrom: editEdge ? edgeFrom : null,
          treeSet,
          pathSet,
          dist: cur.dist,
          interactive: true,
        },
      );

      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs" role="tablist">
            <button type="button" class="lab-chip${mode === 'sim' ? ' is-on' : ''}" data-mode="sim">${esc(t('dsaSimTab'))}</button>
            <button type="button" class="lab-chip${mode === 'practice' ? ' is-on' : ''}" data-mode="practice">${esc(t('dsaPracticeTab', { solved: solved.size, total: CHALLENGES.length }))}</button>
          </div>
          ${mode === 'sim' ? `<div class="dsa-presets">${Object.keys(PRESETS).map(id => `<button type="button" class="lab-chip${presetId === id ? ' is-on' : ''}" data-preset="${id}">${esc(presetLabel(id))}</button>`).join('')}</div>`
            : `<div class="dsa-presets">${CHALLENGES.map((c, idx) => `<button type="button" class="lab-chip${chalIdx === idx ? ' is-on' : ''}${solved.has(c.id) ? ' is-pass' : ''}" data-chal="${idx}">${solved.has(c.id) ? '✓ ' : ''}${esc(c.title)}</button>`).join('')}</div>`}
        </div>

        ${mode === 'sim' ? `<div class="lab-row dsa-controls">
          <div class="dsa-algos">
            <button type="button" class="lab-chip${algo === 'bfs' ? ' is-on' : ''}" data-algo="bfs">${esc(t('dsaBfs'))}</button>
            <button type="button" class="lab-chip${algo === 'dfs' ? ' is-on' : ''}" data-algo="dfs">${esc(t('dsaDfs'))}</button>
            <button type="button" class="lab-chip${algo === 'dijkstra' ? ' is-on' : ''}" data-algo="dijkstra">${esc(t('dsaDijkstra'))}</button>
          </div>
          <div class="dsa-play">
            <button type="button" class="btn ghost" data-prev ${stepIdx <= 0 ? 'disabled' : ''}>${esc(t('dsaPrev'))}</button>
            <button type="button" class="btn" data-next ${stepIdx >= steps.length - 1 ? 'disabled' : ''}>${esc(t('dsaNext'))}</button>
            <button type="button" class="btn ghost" data-auto>${esc(timer ? t('dsaPause') : t('dsaAuto'))}</button>
            <button type="button" class="btn ghost" data-reset>${esc(t('dsaReset'))}</button>
            <button type="button" class="lab-chip${editEdge ? ' is-on' : ''}" data-edit-edge>${esc(editEdge ? t('dsaEditingEdge') : t('dsaEditEdge'))}</button>
          </div>
        </div>`
        : `<div class="lab-row dsa-controls">
          <span class="dsa-chal-badge">${esc(t('dsaGoal', { got: picked.length, total: expectedOrder.length }))}</span>
          <div class="dsa-play">
            <button type="button" class="btn ghost" data-hint-step ${picked.length >= expectedOrder.length ? 'disabled' : ''}>${esc(t('dsaHintNext'))}</button>
            <button type="button" class="btn ghost" data-undo ${!picked.length ? 'disabled' : ''}>${esc(t('dsaUndo'))}</button>
            <button type="button" class="btn ghost" data-retry>${esc(t('dsaRetry'))}</button>
          </div>
        </div>`}

        <div class="dsa-stage">
          ${svgHtml}
          <div class="dsa-legend">
            <span><i class="lg-dot is-start"></i>${esc(t('dsaLegendStart', { id: startId }))}</span>
            <span><i class="lg-dot is-front"></i>${esc(t('dsaLegendFront', { s: algo === 'dfs' ? 'Stack' : 'Queue' }))}</span>
            <span><i class="lg-dot is-active"></i>${esc(t('dsaLegendActive'))}</span>
            <span><i class="lg-dot is-done"></i>${esc(t('dsaLegendDone'))}</span>
            ${mode === 'sim' ? `<span class="dsa-tip">${esc(editEdge ? t('dsaTipEdit') : t('dsaTipSim'))}</span>` : `<span class="dsa-tip">${esc(t('dsaTipPractice'))}</span>`}
          </div>
        </div>

        <div class="dsa-note${wrongId ? ' is-err' : picked.length && picked.length === expectedOrder.length ? ' is-ok' : ''}">${esc(cur.note)}</div>

        <div class="lab-split dsa-telemetry">
          <div class="lab-panel">
            <h3>${esc(structLabel)}</h3>
            <div class="dsa-slots">${cur.frontier.length ? cur.frontier.map((item, idx) => `<span class="dsa-slot${idx === 0 && algo !== 'dfs' ? ' is-head' : idx === cur.frontier.length - 1 && algo === 'dfs' ? ' is-head' : ''}">${esc(item)}</span>`).join('') : `<span class="small">${esc(t('dsaEmpty'))}</span>`}</div>
          </div>
          <div class="lab-panel">
            <h3>${esc(t('dsaVisitedTitle', { got: cur.visited.length, total: nodes.length }))}</h3>
            <div class="dsa-slots">${cur.visited.length ? cur.visited.map((id, idx) => `<span class="dsa-slot is-done"><small>#${idx + 1}</small>${esc(id)}</span>`).join('') : `<span class="small">${esc(t('dsaNoneVisited'))}</span>`}</div>
          </div>
        </div>`;

      // Bind events
      el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
        if (b.dataset.mode === mode) return;
        mode = b.dataset.mode;
        if (mode === 'practice') loadChallenge(chalIdx);
        else loadPreset(presetId);
        render();
      });
      el.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { loadPreset(b.dataset.preset); render(); });
      el.querySelectorAll('[data-chal]').forEach(b => b.onclick = () => { loadChallenge(Number(b.dataset.chal)); render(); });
      el.querySelectorAll('[data-algo]').forEach(b => b.onclick = () => { stopAuto(); algo = b.dataset.algo; stepIdx = 0; render(); });
      const prevBtn = el.querySelector('[data-prev]');
      if (prevBtn) prevBtn.onclick = () => { stopAuto(); stepIdx = Math.max(0, stepIdx - 1); render(); };
      const nextBtn = el.querySelector('[data-next]');
      if (nextBtn) nextBtn.onclick = () => { stopAuto(); stepIdx = Math.min(steps.length - 1, stepIdx + 1); render(); };
      const resetBtn = el.querySelector('[data-reset]');
      if (resetBtn) resetBtn.onclick = () => { stopAuto(); stepIdx = 0; edgeFrom = null; render(); };
      const autoBtn = el.querySelector('[data-auto]');
      if (autoBtn) autoBtn.onclick = () => {
        if (timer) { stopAuto(); render(); return; }
        if (stepIdx >= steps.length - 1) stepIdx = 0;
        timer = setInterval(() => {
          const all = traceAlgo(algo, startId, nodes, edges, targetId);
          if (stepIdx < all.length - 1) { stepIdx++; render(); }
          else { stopAuto(); render(); }
        }, 780);
        render();
      };
      const editBtn = el.querySelector('[data-edit-edge]');
      if (editBtn) editBtn.onclick = () => { stopAuto(); editEdge = !editEdge; edgeFrom = null; render(); };

      const hintBtn = el.querySelector('[data-hint-step]');
      if (hintBtn) hintBtn.onclick = () => {
        if (picked.length < expectedOrder.length) {
          const nxt = expectedOrder[picked.length];
          wrongId = '';
          practiceMsg = `Gợi ý bước #${picked.length + 1}: nút tiếp theo cần bấm là "${nxt}".`;
          render();
        }
      };
      const undoBtn = el.querySelector('[data-undo]');
      if (undoBtn) undoBtn.onclick = () => { picked.pop(); wrongId = ''; practiceMsg = CHALLENGES[chalIdx].desc; render(); };
      const retryBtn = el.querySelector('[data-retry]');
      if (retryBtn) retryBtn.onclick = () => { loadChallenge(chalIdx); render(); };

      el.querySelectorAll('[data-gnode]').forEach(g => {
        const handleClick = () => {
          const nid = g.dataset.gnode;
          if (mode === 'sim') {
            stopAuto();
            if (editEdge) {
              if (!edgeFrom) { edgeFrom = nid; render(); return; }
              if (edgeFrom === nid) { edgeFrom = null; render(); return; }
              const k = edgeKey(edgeFrom, nid);
              const idx = edges.findIndex(([a, b]) => edgeKey(a, b) === k);
              if (idx >= 0) edges.splice(idx, 1);
              else edges.push(PRESETS[presetId]?.weighted ? [edgeFrom, nid, 3] : [edgeFrom, nid]);
              edgeFrom = null;
              stepIdx = 0;
              render();
              return;
            }
            startId = nid;
            stepIdx = 0;
            render();
            return;
          }

          // Practice mode click check
          if (picked.length >= expectedOrder.length) return;
          if (picked.includes(nid)) {
            practiceMsg = `Nút "${nid}" đã được thăm rồi — hãy chọn nút chưa thăm tiếp theo.`;
            render();
            return;
          }
          const want = expectedOrder[picked.length];
          if (nid === want) {
            picked.push(nid);
            wrongId = '';
            if (picked.length === expectedOrder.length) {
              solved.add(CHALLENGES[chalIdx].id);
              practiceMsg = `Chính xác 100%! Thứ tự hoàn chỉnh: ${picked.join(' → ')}. Bạn có thể chọn thử thách tiếp theo ở trên.`;
            } else {
              practiceMsg = `Đúng nút #${picked.length}: ${nid}! Chọn tiếp nút #${picked.length + 1}.`;
            }
          } else {
            wrongId = nid;
            const why = algo === 'bfs'
              ? `Trong BFS, các nút gần hơn (vào Queue trước) phải được lấy ra trước.`
              : algo === 'dfs'
                ? `Trong DFS đệ quy, phải đi sâu vào hàng xóm chưa thăm có thứ tự nhỏ nhất của nút đang đứng.`
                : `Trong Dijkstra, luôn chọn nút chưa chốt có tổng khoảng cách nhỏ nhất hiện tại.`;
            practiceMsg = `Chưa đúng! Bạn bấm "${nid}" ở bước #${picked.length + 1}. ${why}`;
          }
          render();
        };
        g.onclick = handleClick;
        g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } };
      });
    };

    render();
  },

  'dsa-bst'(el) {
    let values = [50, 30, 70, 20, 40, 60, 80];
    let mode = 'sim'; // 'sim' | 'practice'
    let trav = 'in'; // 'in' | 'pre' | 'post' | 'bfs'
    let stepIdx = -1;
    let searchPath = [];
    let note = 'Nhập số để Chèn / Tìm trực tiếp trên cây, hoặc bấm chọn kiểu duyệt (DFS In/Pre/Post & BFS theo tầng).';
    let picked = [];
    let wrongVal = null;

    const buildTree = arr => {
      let root = null;
      const insert = (n, v) => {
        if (!n) return { v, l: null, r: null };
        if (v < n.v) n.l = insert(n.l, v);
        else if (v > n.v) n.r = insert(n.r, v);
        return n;
      };
      for (const v of arr) root = insert(root, v);
      return root;
    };

    const layoutTree = root => {
      const nodes = [], edges = [];
      const walk = (n, depth, minX, maxX) => {
        if (!n || depth > 4) return;
        const x = Math.round((minX + maxX) / 2);
        const y = 38 + depth * 58;
        nodes.push({ id: String(n.v), x, y, depth });
        if (n.l && depth < 4) {
          edges.push([String(n.v), String(n.l.v)]);
          walk(n.l, depth + 1, minX, x);
        }
        if (n.r && depth < 4) {
          edges.push([String(n.v), String(n.r.v)]);
          walk(n.r, depth + 1, x, maxX);
        }
      };
      walk(root, 0, 24, 576);
      return { nodes, edges };
    };

    const traverse = (root, kind) => {
      const out = [];
      if (!root) return out;
      if (kind === 'bfs') {
        const q = [root];
        while (q.length) {
          const n = q.shift();
          out.push(String(n.v));
          if (n.l) q.push(n.l);
          if (n.r) q.push(n.r);
        }
        return out;
      }
      const go = n => {
        if (!n) return;
        if (kind === 'pre') out.push(String(n.v));
        go(n.l);
        if (kind === 'in') out.push(String(n.v));
        go(n.r);
        if (kind === 'post') out.push(String(n.v));
      };
      go(root);
      return out;
    };

    const TRAV_NAMES = {
      in: 'DFS In-order (Trái → Gốc → Phải)',
      pre: 'DFS Pre-order (Gốc → Trái → Phải)',
      post: 'DFS Post-order (Trái → Phải → Gốc)',
      bfs: 'BFS Theo tầng (Level-order)',
    };

    const render = () => {
      const root = buildTree(values);
      const { nodes, edges } = layoutTree(root);
      const order = traverse(root, trav).filter(id => nodes.some(n => n.id === id));
      const shown = mode === 'practice'
        ? picked
        : searchPath.length
          ? searchPath
          : stepIdx >= 0 ? order.slice(0, stepIdx + 1) : [];

      const visitedMap = new Map(shown.map((id, i) => [id, i + 1]));
      const pathSet = new Set();
      if (searchPath.length > 1) {
        for (let i = 1; i < searchPath.length; i++) {
          const a = searchPath[i - 1], b = searchPath[i];
          pathSet.add(a < b ? `${a}|${b}` : `${b}|${a}`);
        }
      }
      const svgHtml = renderGraphSvg(
        { nodes, edges, startId: nodes[0]?.id ?? '' },
        {
          visitedMap,
          frontierSet: new Set(),
          activeId: shown.at(-1) ?? null,
          wrongId: wrongVal ?? '',
          treeSet: new Set(),
          pathSet,
          dist: {},
          interactive: mode === 'practice',
        },
      );

      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">
            <button type="button" class="lab-chip${mode === 'sim' ? ' is-on' : ''}" data-mode="sim">${esc(t('bstSimTab'))}</button>
            <button type="button" class="lab-chip${mode === 'practice' ? ' is-on' : ''}" data-mode="practice">${esc(t('bstPracticeTab'))}</button>
          </div>
          <div class="dsa-presets">
            <button type="button" class="lab-chip" data-bst-preset="bal">${esc(t('bstPresetBal'))}</button>
            <button type="button" class="lab-chip" data-bst-preset="skew">${esc(t('bstPresetSkew'))}</button>
          </div>
        </div>

        <div class="lab-row dsa-controls">
          <div class="dsa-algos">
            ${Object.entries(TRAV_NAMES).map(([k, lbl]) => `<button type="button" class="lab-chip${trav === k ? ' is-on' : ''}" data-trav="${k}">${lbl.split(' (')[0]}</button>`).join('')}
          </div>
          ${mode === 'sim' ? `<div class="dsa-play">
            <input type="number" min="1" max="99" value="35" data-val aria-label="Node value" style="width:5.2rem">
            <button type="button" class="btn ghost" data-ins>${esc(t('bstInsert'))}</button>
            <button type="button" class="btn ghost" data-find>${esc(t('bstFind'))}</button>
            <button type="button" class="btn" data-step>${esc(t('bstStep'))}</button>
            <button type="button" class="btn ghost" data-all>${esc(t('bstAll'))}</button>
          </div>` : `<div class="dsa-play">
            <span class="dsa-chal-badge">${picked.length}/${order.length}</span>
            <button type="button" class="btn ghost" data-bst-hint>${esc(t('dsaHintNext'))}</button>
            <button type="button" class="btn ghost" data-bst-retry>${esc(t('dsaRetry'))}</button>
          </div>`}
        </div>

        <div class="dsa-stage">${svgHtml}</div>
        <div class="dsa-note${wrongVal ? ' is-err' : picked.length && picked.length === order.length ? ' is-ok' : ''}">${esc(note)}</div>
        <div class="lab-panel" style="margin-top:.75rem">
          <h3>Kết quả ${TRAV_NAMES[trav]}</h3>
          <div class="dsa-slots">${shown.length ? shown.map((id, i) => `<span class="dsa-slot is-done"><small>#${i + 1}</small>${esc(id)}</span>`).join('') : '<span class="small">Bấm "Bước duyệt ▶" hoặc chuyển sang "Bài tập bấm thứ tự duyệt".</span>'}</div>
        </div>`;

      el.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
        mode = b.dataset.mode;
        stepIdx = -1; searchPath = []; picked = []; wrongVal = null;
        note = mode === 'practice' ? `Bấm lần lượt các nút trên cây theo đúng thứ tự ${TRAV_NAMES[trav]}.` : 'Chế độ thao tác & duyệt BST sẵn sàng.';
        render();
      });
      el.querySelectorAll('[data-bst-preset]').forEach(b => b.onclick = () => {
        values = b.dataset.bstPreset === 'bal' ? [50, 30, 70, 20, 40, 60, 80] : [10, 20, 30, 40, 50];
        stepIdx = -1; searchPath = []; picked = []; wrongVal = null;
        note = b.dataset.bstPreset === 'skew' ? 'Cây lệch phải: mọi nút mới đều lớn hơn, chiều cao = n → tìm kiếm thoái hóa thành O(n)!' : 'Đã nạp cây cân bằng 7 nút (chiều cao 3, tìm tối đa 3 bước).';
        render();
      });
      el.querySelectorAll('[data-trav]').forEach(b => b.onclick = () => {
        trav = b.dataset.trav;
        stepIdx = -1; searchPath = []; picked = []; wrongVal = null;
        note = mode === 'practice' ? `Bấm các nút theo đúng thứ tự ${TRAV_NAMES[trav]}.` : `Đã chọn ${TRAV_NAMES[trav]}. Bấm "Bước duyệt ▶" để xem từng nút.`;
        render();
      });

      const valInp = el.querySelector('[data-val]');
      const insBtn = el.querySelector('[data-ins]');
      if (insBtn) insBtn.onclick = () => {
        const v = Number(valInp.value);
        if (!Number.isInteger(v) || v < 1 || v > 99) return;
        if (values.includes(v)) { note = `Giá trị ${v} đã có trên cây BST.`; render(); return; }
        if (values.length >= 15) { note = 'Cây đang hiển thị tối đa 15 nút để dễ quan sát.'; render(); return; }
        values.push(v);
        stepIdx = -1;
        // Trace insert path
        const path = [];
        let cur = buildTree(values);
        while (cur) {
          path.push(String(cur.v));
          if (v === cur.v) break;
          cur = v < cur.v ? cur.l : cur.r;
        }
        searchPath = path;
        note = `Đã chèn ${v} theo nhánh: ${path.join(' → ')} (${path.length - 1} phép so sánh).`;
        render();
      };
      const findBtn = el.querySelector('[data-find]');
      if (findBtn) findBtn.onclick = () => {
        const v = Number(valInp.value);
        const path = [];
        let cur = buildTree(values), found = false;
        while (cur) {
          path.push(String(cur.v));
          if (v === cur.v) { found = true; break; }
          cur = v < cur.v ? cur.l : cur.r;
        }
        stepIdx = -1;
        searchPath = path;
        note = found ? `Tìm thấy ${v} sau ${path.length} bước so sánh: ${path.join(' → ')}.` : `Không có ${v} trên cây (dừng sau khi kiểm tra ${path.join(' → ')}).`;
        render();
      };
      const stepBtn = el.querySelector('[data-step]');
      if (stepBtn) stepBtn.onclick = () => {
        searchPath = [];
        stepIdx = stepIdx >= order.length - 1 ? 0 : stepIdx + 1;
        note = `${TRAV_NAMES[trav]} — Bước #${stepIdx + 1}/${order.length}: thăm nút ${order[stepIdx]}.`;
        render();
      };
      const allBtn = el.querySelector('[data-all]');
      if (allBtn) allBtn.onclick = () => {
        searchPath = [];
        stepIdx = order.length - 1;
        note = `Toàn bộ dãy ${TRAV_NAMES[trav]}: ${order.join(' → ')}.`;
        render();
      };
      const hBtn = el.querySelector('[data-bst-hint]');
      if (hBtn) hBtn.onclick = () => {
        if (picked.length < order.length) { wrongVal = null; note = `Gợi ý bước #${picked.length + 1}: nút tiếp theo là ${order[picked.length]}.`; render(); }
      };
      const rBtn = el.querySelector('[data-bst-retry]');
      if (rBtn) rBtn.onclick = () => { picked = []; wrongVal = null; note = `Bấm lại từ đầu theo thứ tự ${TRAV_NAMES[trav]}.`; render(); };

      if (mode === 'practice') {
        el.querySelectorAll('[data-gnode]').forEach(g => {
          const pick = () => {
            const nid = g.dataset.gnode;
            if (picked.length >= order.length || picked.includes(nid)) return;
            const want = order[picked.length];
            if (nid === want) {
              picked.push(nid);
              wrongVal = null;
              note = picked.length === order.length
                ? `Xuất sắc! Đúng toàn bộ ${TRAV_NAMES[trav]}: ${picked.join(' → ')}.`
                : `Đúng nút #${picked.length}: ${nid}! Chọn tiếp nút #${picked.length + 1}.`;
            } else {
              wrongVal = nid;
              note = `Chưa đúng! Bạn bấm ${nid} ở bước #${picked.length + 1}. Nhớ quy tắc ${TRAV_NAMES[trav]}.`;
            }
            render();
          };
          g.onclick = pick;
          g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
        });
      }
    };
    render();
  },

  'dsa-list'(el) {
    let items = [1, 2, 3, 4];
    let revStep = -1; // -1 = normal, 0..items.length = step-by-step reverse simulation
    let note = 'Mỗi ô giữ giá trị và mũi tên trỏ sang nút kế tiếp. Thử Chèn sau nút đầu hoặc bấm "Mô phỏng đảo ngược".';
    let nextVal = 9;

    const render = () => {
      const reversing = revStep >= 0;
      const prevIdx = revStep - 1;
      const currIdx = revStep < items.length ? revStep : -1;
      const nextIdx = revStep + 1 < items.length ? revStep + 1 : -1;

      const nodeW = 78, gap = 36, padX = 68;
      const totalW = Math.max(580, padX + items.length * (nodeW + gap) + 74);
      const svgNodes = items.map((val, i) => {
        const x = padX + i * (nodeW + gap);
        const y = 78;
        const flipped = reversing && i < revStep;
        const cls = reversing
          ? (i === currIdx ? 'is-active' : i === prevIdx ? 'is-done' : i === nextIdx ? 'is-front' : '')
          : (i === 0 ? 'is-start' : '');
        const tags = [];
        if (!reversing && i === 0) tags.push('head');
        if (reversing && i === prevIdx) tags.push('truoc');
        if (reversing && i === currIdx) tags.push('dau');
        if (reversing && i === nextIdx) tags.push('ke');

        // Arrow from i to i+1 (or reversed from i to i-1)
        let arrow = '';
        if (reversing && i < revStep) {
          if (i === 0) {
            arrow = `<text x="${x - 28}" y="${y + 24}" text-anchor="end" class="ll-null">None</text><line x1="${x}" y1="${y + 20}" x2="${x - 20}" y2="${y + 20}" class="ll-arrow is-rev" marker-end="url(#ll-arr-rev)"/>`;
          } else {
            arrow = `<line x1="${x}" y1="${y + 20}" x2="${x - gap + 4}" y2="${y + 20}" class="ll-arrow is-rev" marker-end="url(#ll-arr-rev)"/>`;
          }
        } else if (i < items.length - 1) {
          arrow = `<line x1="${x + nodeW}" y1="${y + 20}" x2="${x + nodeW + gap - 4}" y2="${y + 20}" class="ll-arrow" marker-end="url(#ll-arr)"/>`;
        } else if (!reversing || currIdx >= 0) {
          arrow = `<line x1="${x + nodeW}" y1="${y + 20}" x2="${x + nodeW + 24}" y2="${y + 20}" class="ll-arrow" marker-end="url(#ll-arr)"/><text x="${x + nodeW + 32}" y="${y + 24}" class="ll-null">None</text>`;
        }
        return `${arrow}
          <g class="ll-box ${cls}">
            ${tags.length ? `<text x="${x + nodeW / 2}" y="${y - 12}" text-anchor="middle" class="ll-ptr">${tags.join(' / ')}</text>` : ''}
            <rect x="${x}" y="${y}" width="${nodeW}" height="40" rx="8"/>
            <line x1="${x + 50}" y1="${y}" x2="${x + 50}" y2="${y + 40}" class="ll-sep"/>
            <text x="${x + 25}" y="${y + 25}" text-anchor="middle" class="ll-val">${val}</text>
            <circle cx="${x + 64}" cy="${y + 20}" r="3.5" class="ll-dot"/>
          </g>`;
      }).join('');

      el.innerHTML = `
        <div class="lab-row dsa-controls">
          <div class="dsa-play">
            <button type="button" class="btn ghost" data-ins-head>${esc(t('listInsHead'))}</button>
            <button type="button" class="btn ghost" data-ins-after>${esc(t('listInsAfter'))}</button>
            <button type="button" class="btn ghost" data-pop>${esc(t('listPop'))}</button>
            <button type="button" class="btn" data-rev>${esc(reversing ? (revStep < items.length ? t('listRevNext') : t('listRevDone')) : t('listRevStart'))}</button>
            <button type="button" class="btn ghost" data-reset>${esc(t('dsaReset'))}</button>
          </div>
        </div>
        <div class="dsa-stage">
          <svg class="dsa-svg ll-svg" viewBox="0 0 ${totalW} 152" role="img" aria-label="Sơ đồ danh sách liên kết">
            <defs>
              <marker id="ll-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/></marker>
              <marker id="ll-arr-rev" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399"/></marker>
            </defs>
            ${svgNodes}
          </svg>
        </div>
        <div class="dsa-note">${esc(note)}</div>`;

      el.querySelector('[data-ins-head]').onclick = () => {
        if (items.length >= 7) { note = 'Tối đa 7 nút để giữ sơ đồ gọn đẹp.'; render(); return; }
        revStep = -1;
        items.unshift(nextVal++);
        note = `Chèn ${items[0]} vào đầu chỉ đổi đúng 1 con trỏ head → O(1).`;
        render();
      };
      el.querySelector('[data-ins-after]').onclick = () => {
        if (items.length >= 7) { note = 'Tối đa 7 nút để giữ sơ đồ gọn đẹp.'; render(); return; }
        revStep = -1;
        const v = nextVal++;
        items.splice(Math.min(1, items.length), 0, v);
        note = `Chèn ${v} sau nút đầu: trỏ ${v}.sau = head.sau rồi head.sau = ${v} (chỉ đổi 2 mũi tên, O(1)).`;
        render();
      };
      el.querySelector('[data-pop]').onclick = () => {
        if (items.length <= 1) return;
        revStep = -1;
        const dead = items.pop();
        note = `Xóa nút cuối (${dead}): phải đi từ head tới nút áp chót để gán .sau = None → O(n).`;
        render();
      };
      el.querySelector('[data-rev]').onclick = () => {
        if (revStep < 0) {
          revStep = 0;
          note = `Bước 0: truoc = None, dau = ${items[0]}, ke = ${items[1] ?? 'None'}. Bấm tiếp để quay mũi tên của ${items[0]} về None.`;
        } else if (revStep < items.length) {
          const curVal = items[revStep];
          const prevVal = revStep > 0 ? items[revStep - 1] : 'None';
          revStep++;
          note = revStep === items.length
            ? `Quay mũi tên ${curVal} → ${prevVal}. dau thành None → trả về truoc = ${curVal} làm đầu mới!`
            : `Quay mũi tên ${curVal} → ${prevVal}, sau đó tiến truoc = ${curVal}, dau = ${items[revStep]}.`;
        } else {
          items.reverse();
          revStep = -1;
          note = `Danh sách mới sau khi đảo chiều: ${items.join(' → ')} → None.`;
        }
        render();
      };
      el.querySelector('[data-reset]').onclick = () => {
        items = [1, 2, 3, 4]; revStep = -1; nextVal = 9;
        note = 'Đã đặt lại danh sách [1 → 2 → 3 → 4].';
        render();
      };
    };
    render();
  },

  'db-join'(el) {
    const KHACH = [
      { id: 1, ten: 'Lan', tp: 'Huế' },
      { id: 2, ten: 'Huy', tp: 'Đà Nẵng' },
      { id: 3, ten: 'Minh', tp: 'Hà Nội' },
      { id: 5, ten: 'Thu', tp: 'NULL' },
    ];
    const DON = [
      { id: 101, khach_id: 1, ngay: '2026-11-02' },
      { id: 102, khach_id: 2, ngay: '2026-11-02' },
      { id: 103, khach_id: 1, ngay: '2026-11-05' },
      { id: 109, khach_id: 99, ngay: '2026-11-08' },
    ];
    const MODES = {
      inner: {
        label: 'INNER JOIN',
        sql: 'SELECT k.id, k.ten, d.id AS don_id, d.ngay\nFROM khach k\nINNER JOIN don d ON d.khach_id = k.id;',
        note: 'Chỉ giữ những cặp khớp khóa ở cả hai bảng. Minh (chưa có đơn ở mẫu này), Thu và đơn 109 (khach_id = 99 mồ côi) đều bị loại.',
        run: () => {
          const out = [];
          for (const k of KHACH) for (const d of DON) if (d.khach_id === k.id) out.push([k.id, k.ten, d.id, d.ngay, 'match']);
          return out;
        },
      },
      left: {
        label: 'LEFT JOIN',
        sql: 'SELECT k.id, k.ten, d.id AS don_id, d.ngay\nFROM khach k\nLEFT JOIN don d ON d.khach_id = k.id;',
        note: 'Giữ toàn bộ bảng trái (khach). Minh và Thu không có đơn nào vẫn xuất hiện với don_id = NULL.',
        run: () => {
          const out = [];
          for (const k of KHACH) {
            const hits = DON.filter(d => d.khach_id === k.id);
            if (hits.length) hits.forEach(d => out.push([k.id, k.ten, d.id, d.ngay, 'match']));
            else out.push([k.id, k.ten, 'NULL', 'NULL', 'null']);
          }
          return out;
        },
      },
      anti: {
        label: 'LEFT ANTI-JOIN',
        sql: 'SELECT k.id, k.ten\nFROM khach k\nLEFT JOIN don d ON d.khach_id = k.id\nWHERE d.id IS NULL;',
        note: 'Mẹo thực chiến tìm bản ghi "chưa có liên kết": LEFT JOIN rồi lọc WHERE d.id IS NULL → lọc ra đúng Minh và Thu.',
        run: () => KHACH.filter(k => !DON.some(d => d.khach_id === k.id)).map(k => [k.id, k.ten, 'NULL', 'NULL', 'null']),
      },
      right: {
        label: 'RIGHT JOIN',
        sql: 'SELECT k.id, k.ten, d.id AS don_id, d.ngay\nFROM khach k\nRIGHT JOIN don d ON d.khach_id = k.id;',
        note: 'Giữ toàn bộ bảng phải (don). Đơn 109 (khach_id = 99 không tồn tại bên khach) xuất hiện với k.ten = NULL.',
        run: () => DON.map(d => {
          const k = KHACH.find(x => x.id === d.khach_id);
          return k ? [k.id, k.ten, d.id, d.ngay, 'match'] : ['NULL', 'NULL', d.id, d.ngay, 'null'];
        }),
      },
      full: {
        label: 'FULL OUTER JOIN',
        sql: 'SELECT k.id, k.ten, d.id AS don_id, d.ngay\nFROM khach k\nFULL OUTER JOIN don d ON d.khach_id = k.id;',
        note: 'Giữ tất cả từ cả hai phía: khách chưa mua (NULL bên phải) lẫn đơn mồ côi 109 (NULL bên trái).',
        run: () => {
          const out = MODES.left.run();
          for (const d of DON) if (!KHACH.some(k => k.id === d.khach_id)) out.push(['NULL', 'NULL', d.id, d.ngay, 'null']);
          return out;
        },
      },
      cross: {
        label: 'CROSS JOIN',
        sql: 'SELECT k.id, k.ten, d.id AS don_id, d.ngay\nFROM khach k\nCROSS JOIN don d;',
        note: 'Tích Đề-các (4 × 4 = 16 dòng): mỗi khách ghép với mọi đơn — chính là điều xảy ra nếu bạn quên mệnh đề ON!',
        run: () => {
          const out = [];
          for (const k of KHACH) for (const d of DON) out.push([k.id, k.ten, d.id, d.ngay, d.khach_id === k.id ? 'match' : 'cross']);
          return out;
        },
      },
    };

    let cur = 'inner';
    const render = () => {
      const m = MODES[cur];
      const rows = m.run();
      const matchedK = new Set(rows.filter(r => r[0] !== 'NULL').map(r => r[0]));
      const matchedD = new Set(rows.filter(r => r[2] !== 'NULL').map(r => r[2]));
      const renderSrc = (title, cols, list, activeSet) => `<div class="lab-panel">
        <h3>${title}</h3>
        <div class="db-mini-tbl"><table><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>
          ${list.map(r => `<tr class="${activeSet.has(r.id) ? 'is-hit' : 'is-dim'}">${Object.values(r).map(v => `<td>${v === 'NULL' ? '<i>NULL</i>' : esc(v)}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
      </div>`;

      el.innerHTML = `
        <div class="lab-presets" style="margin-top:0">${Object.entries(MODES).map(([id, obj]) => `<button type="button" class="lab-chip${cur === id ? ' is-on' : ''}" data-jm="${id}">${obj.label}</button>`).join('')}</div>
        <div class="lab-split">
          ${renderSrc('Bảng trái: khach (4 dòng)', ['id', 'ten', 'thanh_pho'], KHACH, matchedK)}
          ${renderSrc('Bảng phải: don (4 dòng)', ['id', 'khach_id', 'ngay'], DON, matchedD)}
        </div>
        <pre class="lab-pre" style="margin-top:.8rem">${esc(m.sql)}</pre>
        <div class="dsa-note">${esc(m.note)}</div>
        <div class="lab-panel" style="margin-top:.8rem">
          <h3>Kết quả trả về (${rows.length} dòng)</h3>
          <div class="db-mini-tbl"><table><thead><tr><th>k.id</th><th>k.ten</th><th>don_id</th><th>d.ngay</th></tr></thead><tbody>
            ${rows.map(r => `<tr class="${r[4] === 'match' ? 'is-hit' : r[4] === 'null' ? 'is-nullrow' : ''}">
              ${r.slice(0, 4).map(v => `<td>${v === 'NULL' ? '<i>NULL</i>' : esc(v)}</td>`).join('')}
            </tr>`).join('')}
          </tbody></table></div>
        </div>`;
      el.querySelectorAll('[data-jm]').forEach(b => b.onclick = () => { cur = b.dataset.jm; render(); });
    };
    render();
  },

  'db-isolation'(el) {
    const LEVELS = [
      { id: 'ru', name: 'Read Uncommitted', dirty: true, nonrep: true, phantom: true, skew: true, pgNote: 'SQL chuẩn cho phép cả 4 lỗi (PostgreSQL tự nâng lên Read Committed).' },
      { id: 'rc', name: 'Read Committed (Mặc định PG)', dirty: false, nonrep: true, phantom: true, skew: true, pgNote: 'Mỗi câu SELECT lấy snapshot mới → chặn Dirty Read, nhưng đọc lại lần 2 vẫn thấy dữ liệu Tx khác vừa COMMIT.' },
      { id: 'rr', name: 'Repeatable Read (Snapshot)', dirty: false, nonrep: false, phantom: false, skew: true, pgNote: 'Cả giao dịch giữ chung 1 snapshot MVCC → chặn Dirty, Non-Repeatable và Phantom (PostgreSQL), nhưng vẫn có thể dính Write Skew.' },
      { id: 'ser', name: 'Serializable (SSI)', dirty: false, nonrep: false, phantom: false, skew: false, pgNote: 'Chặn toàn bộ bất thường như chạy tuần tự. Nếu phát hiện xung đột, một giao dịch nhận lỗi serialization_failure và app cần retry.' },
    ];
    const SCENARIOS = {
      dirty: {
        name: 'Dirty Read (Đọc bẩn)',
        key: 'dirty',
        steps: [
          ['T1', 'Tx A', 'BEGIN; UPDATE tai_khoan SET so_du = 0 WHERE id = 1; (chưa COMMIT)'],
          ['T2', 'Tx B', 'SELECT so_du FROM tai_khoan WHERE id = 1;'],
          ['T3', 'Tx A', 'ROLLBACK; (hủy giao dịch — số dư thật vẫn là 500.000đ)'],
          ['T4', 'Tx B', 'Quyết định dựa trên con số 0đ chưa từng tồn tại!'],
        ],
        bad: 'BỊ LỖI DIRTY READ: Tx B đọc phải 0đ từ dữ liệu chưa COMMIT của Tx A rồi Tx A lại ROLLBACK.',
        ok: 'AN TOÀN: Nhờ MVCC snapshot, Tx B chỉ đọc phiên bản đã COMMIT (500.000đ), bỏ qua dữ liệu nháp của Tx A.',
      },
      nonrep: {
        name: 'Non-Repeatable Read',
        key: 'nonrep',
        steps: [
          ['T1', 'Tx A', 'BEGIN; SELECT gia FROM mon WHERE id = 1;  → nhận 25.000đ'],
          ['T2', 'Tx B', 'UPDATE mon SET gia = 30000 WHERE id = 1; COMMIT;'],
          ['T3', 'Tx A', 'SELECT gia FROM mon WHERE id = 1; (đọc lại lần 2 trong cùng Tx A)'],
        ],
        bad: 'BỊ LỖI NON-REPEATABLE READ: Hai lần đọc cùng 1 dòng trong cùng Tx A lại ra 2 giá trị khác nhau (25.000đ rồi 30.000đ).',
        ok: 'AN TOÀN: Toàn bộ Tx A đọc từ cùng 1 snapshot lúc bắt đầu giao dịch → cả hai lần đều ổn định 25.000đ.',
      },
      phantom: {
        name: 'Phantom Read (Dòng ma)',
        key: 'phantom',
        steps: [
          ['T1', 'Tx A', 'BEGIN; SELECT COUNT(*) FROM don WHERE ngay = \'2026-12-01\'; → ra 1 đơn'],
          ['T2', 'Tx B', 'INSERT INTO don VALUES (9, 2, \'2026-12-01\'); COMMIT;'],
          ['T3', 'Tx A', 'Chạy lại SELECT COUNT(*) FROM don WHERE ngay = \'2026-12-01\';'],
        ],
        bad: 'BỊ LỖI PHANTOM READ: Xuất hiện thêm "dòng ma" mới (ra 2 đơn) làm tổng báo cáo trong cùng giao dịch lệch nhau.',
        ok: 'AN TOÀN: Snapshot MVCC giữ nguyên tập dòng tại thời điểm Tx A khởi tạo → vẫn nhất quán 1 đơn.',
      },
      skew: {
        name: 'Write Skew (Lệch ghi)',
        key: 'skew',
        steps: [
          ['T1', 'Quy tắc', 'Luôn phải có ít nhất 1 bác sĩ trực. Hiện Lan = trực, Huy = trực (tổng = 2).'],
          ['T2', 'Tx A (Lan)', 'Đọc snapshot: thấy còn 2 người trực → UPDATE Lan = nghỉ.'],
          ['T3', 'Tx B (Huy)', 'Đọc cùng snapshot: cũng thấy còn 2 người trực → UPDATE Huy = nghỉ.'],
          ['T4', 'Cả 2 COMMIT', 'Tx A sửa dòng Lan, Tx B sửa dòng Huy (khác dòng nên không đụng khóa dòng!).'],
        ],
        bad: 'BỊ LỖI WRITE SKEW: Cả hai COMMIT thành công → 0 bác sĩ trực! Phá vỡ ràng buộc nghiệp vụ dù không ghi đè cùng dòng.',
        ok: 'AN TOÀN (SSI): Serializable phát hiện chu trình phụ thuộc đọc–ghi giữa Tx A và Tx B → hủy 1 giao dịch (ERROR 40001) để app retry.',
      },
    };

    let lvlId = 'rc', scId = 'dirty';
    const render = () => {
      const lvl = LEVELS.find(l => l.id === lvlId);
      const sc = SCENARIOS[scId];
      const fails = lvl[sc.key];
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">${LEVELS.map(l => `<button type="button" class="lab-chip${l.id === lvlId ? ' is-on' : ''}" data-lv="${l.id}">${esc(l.name)}</button>`).join('')}</div>
          <div class="dsa-presets">${Object.entries(SCENARIOS).map(([id, s]) => `<button type="button" class="lab-chip${id === scId ? ' is-on' : ''}" data-sc="${id}">${esc(s.name)}</button>`).join('')}</div>
        </div>
        <div class="lab-list" style="margin-top:.85rem">
          ${sc.steps.map(([tm, who, act]) => `<div class="lab-kv"><span><span class="lab-badge">${tm}</span> <b>${esc(who)}</b> — ${esc(act)}</span></div>`).join('')}
        </div>
        <div class="dsa-note ${fails ? 'is-err' : 'is-ok'}">${fails ? '✗ ' : '✓ '}${esc(fails ? sc.bad : sc.ok)}</div>
        <div class="lab-stats">
          <div class="lab-stat"><span>Dirty Read</span><b>${lvl.dirty ? 'Có thể xảy ra' : 'Đã chặn ✓'}</b></div>
          <div class="lab-stat"><span>Non-Repeatable</span><b>${lvl.nonrep ? 'Có thể xảy ra' : 'Đã chặn ✓'}</b></div>
          <div class="lab-stat"><span>Phantom Read</span><b>${lvl.phantom ? 'Có thể xảy ra' : 'Đã chặn ✓'}</b></div>
          <div class="lab-stat"><span>Write Skew</span><b>${lvl.skew ? 'Có thể xảy ra' : 'Đã chặn ✓'}</b></div>
        </div>
        <p class="small" style="margin-top:.65rem">${esc(lvl.pgNote)}</p>`;
      el.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { lvlId = b.dataset.lv; render(); });
      el.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { scId = b.dataset.sc; render(); });
    };
    render();
  },

  'db-index'(el) {
    const INDEXES = [
      { id: 'none', label: 'Không có Index', cols: [] },
      { id: 'k', label: 'INDEX (khach_id)', cols: ['khach_id'] },
      { id: 'kn', label: 'INDEX (khach_id, ngay)', cols: ['khach_id', 'ngay'] },
      { id: 'knt', label: 'COVERING (khach_id, ngay, tong_tien)', cols: ['khach_id', 'ngay', 'tong_tien'] },
      { id: 'nk', label: 'INDEX (ngay, khach_id)', cols: ['ngay', 'khach_id'] },
    ];
    const QUERIES = [
      { id: 'q1', sql: 'SELECT * FROM don WHERE khach_id = 42;', needFilter: ['khach_id'], range: null, selectCols: ['id', 'khach_id', 'ngay', 'tong_tien', 'ghi_chu'] },
      { id: 'q2', sql: "SELECT * FROM don WHERE khach_id = 42 AND ngay >= '2026-11-01';", needFilter: ['khach_id'], range: 'ngay', selectCols: ['id', 'khach_id', 'ngay', 'tong_tien', 'ghi_chu'] },
      { id: 'q3', sql: "SELECT ngay, tong_tien FROM don WHERE khach_id = 42 AND ngay >= '2026-11-01';", needFilter: ['khach_id'], range: 'ngay', selectCols: ['ngay', 'tong_tien'] },
      { id: 'q4', sql: "SELECT * FROM don WHERE ngay >= '2026-11-01';", needFilter: [], range: 'ngay', selectCols: ['id', 'khach_id', 'ngay', 'tong_tien', 'ghi_chu'] },
      { id: 'q5', sql: "SELECT * FROM don WHERE SUBSTR(ngay, 1, 7) = '2026-11';", needFilter: [], range: null, nonSargable: true, selectCols: ['id', 'khach_id', 'ngay', 'tong_tien', 'ghi_chu'] },
    ];

    let idxId = 'kn', qId = 'q3';
    const analyze = (idx, q) => {
      if (q.nonSargable) {
        return {
          plan: 'SCAN don (FULL TABLE SCAN)',
          cls: 'is-err',
          pages: '12.500 trang đĩa (~180 ms)',
          why: 'Bọc hàm SUBSTR(ngay, ...) lên cột khiến câu lệnh mất tính sargable — B+Tree lưu giá trị gốc của ngay nên không tra được, buộc đọc sạch 1.000.000 dòng! Hãy viết lại: ngay >= \'2026-11-01\' AND ngay < \'2026-12-01\'.',
        };
      }
      if (!idx.cols.length) {
        return {
          plan: 'SCAN don (FULL TABLE SCAN)',
          cls: 'is-err',
          pages: '12.500 trang đĩa (~180 ms)',
          why: 'Không có index nào: SQLite/PostgreSQL phải đọc tuần tự toàn bộ 1.000.000 dòng của bảng don.',
        };
      }
      const c0 = idx.cols[0];
      const matchesEq = q.needFilter.includes(c0);
      const matchesRangeFirst = !q.needFilter.length && q.range === c0;
      const matchesBoth = matchesEq && (!q.range || idx.cols[1] === q.range);
      const allCovered = q.selectCols.every(c => idx.cols.includes(c));

      if (matchesEq || matchesRangeFirst) {
        if (matchesBoth && allCovered) {
          return {
            plan: `SEARCH don USING COVERING INDEX (${idx.cols.join(', ')})`,
            cls: 'is-ok',
            pages: '4 trang đĩa (~0.2 ms · nhanh hơn ~900×)',
            why: 'Đạt chuẩn tối đa (Index-Only Scan)! Khớp Leftmost Prefix (bằng trước, khoảng sau) VÀ mọi cột trong SELECT đều nằm sẵn trong lá B+Tree nên không cần đọc vào bảng chính.',
          };
        }
        if (matchesBoth) {
          return {
            plan: `SEARCH don USING INDEX (${idx.cols.join(', ')})`,
            cls: 'is-ok',
            pages: '14 trang đĩa (~1.1 ms · nhanh hơn ~160×)',
            why: `Khớp hoàn toàn Leftmost Prefix với cột đầu "${c0}"${q.range ? ` và khoảng "${q.range}"` : ''}. Chỉ đọc 3 tầng B+Tree rồi tra thêm bảng chính để lấy các cột còn lại trong SELECT *.`,
          };
        }
        return {
          plan: `SEARCH don USING INDEX (${idx.cols.join(', ')}) + Lọc thêm`,
          cls: 'is-warn',
          pages: '120 trang đĩa (~8 ms)',
          why: `Dùng được cột đầu "${c0}" để thu hẹp nhanh tập ứng viên, nhưng vẫn phải đọc thêm các dòng của khách này để tự lọc điều kiện khoảng "${q.range}".`,
        };
      }
      if (q.needFilter.includes(idx.cols[1]) && q.range === c0) {
        return {
          plan: `SEARCH don USING INDEX (${idx.cols.join(', ')}) (kém tối ưu)`,
          cls: 'is-warn',
          pages: '1.850 trang đĩa (~32 ms)',
          why: `Cột khoảng (ngay) đặt trước cột bằng (khach_id) vi phạm quy tắc "Equality First, Range Second": B+Tree phải quét toàn bộ đơn từ 2026-11-01 của MỌI khách rồi mới lọc khach_id = 42.`,
        };
      }
      return {
        plan: 'SCAN don (KHÔNG DÙNG ĐƯỢC INDEX)',
        cls: 'is-err',
        pages: '12.500 trang đĩa (~180 ms)',
        why: `Vi phạm quy tắc Leftmost Prefix! Index đang xếp theo "${c0}" trước, nhưng câu WHERE lại không lọc theo "${c0}" → giống tra danh bạ chỉ biết tên mà không biết họ.`,
      };
    };

    const render = () => {
      const idx = INDEXES.find(x => x.id === idxId);
      const q = QUERIES.find(x => x.id === qId);
      const res = analyze(idx, q);
      el.innerHTML = `
        <div class="lab-stack">
          <div class="small" style="font-weight:600">1. Chọn Index đang tạo trên bảng <code>don</code> (giả lập 1.000.000 dòng):</div>
          <div class="lab-presets" style="margin-top:0">${INDEXES.map(x => `<button type="button" class="lab-chip${x.id === idxId ? ' is-on' : ''}" data-ix="${x.id}">${esc(x.label)}</button>`).join('')}</div>
          <div class="small" style="font-weight:600;margin-top:.35rem">2. Chọn truy vấn cần kiểm tra kế hoạch thực thi:</div>
          <div class="lab-list" style="margin-top:0">${QUERIES.map(x => `<button type="button" class="db-qbtn${x.id === qId ? ' is-on' : ''}" data-iq="${x.id}"><code>${esc(x.sql)}</code></button>`).join('')}</div>
        </div>
        <div class="lab-stats">
          <div class="lab-stat"><span>EXPLAIN QUERY PLAN</span><b>${esc(res.plan)}</b></div>
          <div class="lab-stat"><span>Ước lượng I/O (1M dòng)</span><b>${esc(res.pages)}</b></div>
        </div>
        <div class="dsa-note ${res.cls}">${esc(res.why)}</div>`;
      el.querySelectorAll('[data-ix]').forEach(b => b.onclick = () => { idxId = b.dataset.ix; render(); });
      el.querySelectorAll('[data-iq]').forEach(b => b.onclick = () => { qId = b.dataset.iq; render(); });
    };
    render();
  },

  'db-sql'(el, lab, ctx = {}) {
    const challenges = lab.challenges ?? [];
    if (!challenges.length || !ctx.editorHtml || !ctx.wireEditor) {
      el.innerHTML = `<p class="small">${esc(t('sqlLabEmpty'))}</p>`;
      return;
    }
    const fmtSql = s => String(s ?? '')
      .replace(/ (?=(FROM|WHERE|JOIN|LEFT JOIN|RIGHT JOIN|GROUP BY|HAVING|ORDER BY|LIMIT|UNION|EXCEPT|INTERSECT|VALUES|SET|ON CONFLICT|DO UPDATE|BEGIN|END)\b)/g, '\n')
      .replace(/; /g, ';\n')
      .replace(/\n(LEFT|RIGHT)\n/g, '\n$1 ');

    let mode = 'code';
    let cur = Math.max(0, challenges.findIndex((_, i) => !ctx.isDone?.(i)));
    const doneCount = () => challenges.reduce((n, _, i) => n + (ctx.isDone?.(i) ? 1 : 0), 0);

    const render = () => {
      const done = doneCount();
      const topHtml = `<div class="dsa-top sql-lab-top">
        <div class="dsa-mode-tabs">
          <button type="button" class="lab-chip${mode === 'code' ? ' is-on' : ''}" data-sm="code">${esc(t('sqlLabCodeTab', { done, total: challenges.length }))}</button>
          ${lab.sim && LAB_MOUNTS[lab.sim] ? `<button type="button" class="lab-chip${mode === 'sim' ? ' is-on' : ''}" data-sm="sim">${esc(t('sqlLabSimTab'))}</button>` : ''}
        </div>
        <span class="dsa-chal-badge" data-sql-prog>${esc(t('sqlLabProgress', { done, total: challenges.length }))}</span>
      </div>`;

      if (mode === 'sim' && lab.sim && LAB_MOUNTS[lab.sim]) {
        el.innerHTML = `${topHtml}<div class="sql-lab-sim" data-sql-sim></div>`;
        el.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => { mode = b.dataset.sm; render(); });
        LAB_MOUNTS[lab.sim](el.querySelector('[data-sql-sim]'), lab, ctx);
        return;
      }

      const c = challenges[cur];
      const passed = !!ctx.isDone?.(cur);
      const savedCode = ctx.getCode?.(cur);
      const lvlCls = c.level === 'Nâng cao' ? 'is-err' : c.level === 'Trung bình' ? 'is-warn' : 'is-ok';

      el.innerHTML = `${topHtml}
        <div class="lab-presets sql-lab-picks" role="tablist" aria-label="${esc(t('sqlLabPickAria'))}">
          ${challenges.map((ch, i) => {
            const ok = !!ctx.isDone?.(i);
            return `<button type="button" role="tab" aria-selected="${i === cur}" class="lab-chip${i === cur ? ' is-on' : ''}${ok ? ' is-pass' : ''}" data-sc="${i}">
              ${ok ? '✓ ' : ''}${i + 1}. ${esc(ch.title)}
            </button>`;
          }).join('')}
        </div>
        <div class="sql-lab-card${passed ? ' is-done' : ''}" data-sql-card>
          <div class="sql-lab-head">
            <div class="sql-lab-meta">
              <span class="lab-badge ${lvlCls}">${esc(c.level ?? 'Cơ bản')}</span>
              <h3>${esc(c.title)}</h3>
            </div>
            <span class="task-badge" data-sql-badge>${esc(passed ? t('passedBadge') : t('pendingBadge'))}</span>
          </div>
          <p class="sql-lab-ask">${c.ask}</p>
          ${c.extraTables?.length ? `<details class="sql-extra-tbls" open><summary>${esc(t('sqlLabExtraTables'))}</summary><div class="sql-extra-grid">${c.extraTables.map(tb => `<figure><figcaption>${esc(tb.name)}</figcaption>${ctx.tableHtml(tb)}</figure>`).join('')}</div></details>` : ''}
          <div class="sql-lab-ed" data-sql-ed>${ctx.editorHtml({ code: savedCode ?? c.start, lang: 'SQL', task: true })}</div>
          <div class="sql-lab-help">
            <details><summary>${esc(t('hint'))}</summary><p>${c.hint}</p></details>
            <details><summary>${esc(t('showSolution'))}</summary><pre class="answer-code">${esc(fmtSql(c.answer))}</pre></details>
          </div>
        </div>`;

      el.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => { mode = b.dataset.sm; render(); });
      el.querySelectorAll('[data-sc]').forEach(b => b.onclick = () => { cur = Number(b.dataset.sc); render(); });

      const edHost = el.querySelector('[data-sql-ed]');
      ctx.wireEditor(edHost, {
        start: c.start,
        lang: 'py',
        schema: `${ctx.schema ?? ''}\n${c.schema ?? ''}`,
        task: { answer: c.answer, probe: c.probe },
        keep: code => ctx.keep?.(cur, code),
        pass: () => {
          ctx.pass?.(cur);
          const card = el.querySelector('[data-sql-card]');
          const badge = el.querySelector('[data-sql-badge]');
          const prog = el.querySelector('[data-sql-prog]');
          const chip = el.querySelector(`[data-sc="${cur}"]`);
          const codeTab = el.querySelector('[data-sm="code"]');
          const nowDone = doneCount();
          if (card) card.classList.add('is-done');
          if (badge) badge.textContent = t('passedBadge');
          if (prog) prog.textContent = t('sqlLabProgress', { done: nowDone, total: challenges.length });
          if (codeTab) codeTab.textContent = t('sqlLabCodeTab', { done: nowDone, total: challenges.length });
          if (chip) {
            chip.classList.add('is-pass');
            if (!chip.textContent.trim().startsWith('✓')) chip.textContent = `✓ ${cur + 1}. ${c.title}`;
          }
        },
      });
    };
    render();
  },

  'dp-solid'(el) {
    const CASES = {
      S: {
        name: 'S — SRP (Đơn trách nhiệm)',
        req: 'Yêu cầu mới: đổi định dạng email xác nhận đơn hàng sang HTML kèm mã QR.',
        badTitle: 'Vi phạm SRP — Lớp "Thần thánh" ôm 3 việc',
        badCode: `class DonHang:\n    def tinh_tong(self): ...\n    def luu_database(self): ...\n    # Sửa Email buộc phải mở lớp DonHang!\n    def gui_email(self): ...`,
        badImpact: 'Sửa template Email buộc phải chạm vào file DonHang lõi → nguy cơ phá vỡ logic tính tiền & phải chạy lại toàn bộ regression test thanh toán.',
        goodTitle: 'Chuẩn SRP — Tách 3 lớp độc lập',
        goodCode: `class DonHang:      # 1. Tính tiền\nclass KhoDonHang:   # 2. Lưu / đọc DB\nclass DichVuEmail:  # 3. Gửi Email\n# Đổi HTML Email → chỉ sửa DichVuEmail!`,
        goodImpact: 'Chỉ chỉnh sửa DichVuEmail. Lớp DonHang và KhoDonHang giữ nguyên 0 dòng thay đổi.',
        coupling: 'Rất thấp (1 lý do đổi)',
        touched: '0 lớp lõi bị đụng',
        gof: 'Facade, Strategy, Command',
      },
      O: {
        name: 'O — OCP (Đóng / Mở)',
        req: 'Yêu cầu mới: thêm hạng khách hàng "Đại lý sỉ" (giảm 30%) cho dịp khuyến mãi.',
        badTitle: 'Vi phạm OCP — Rừng if / elif cứng',
        badCode: `def tinh_tien(gia, loai):\n    if loai == "thuong": return gia\n    elif loai == "vip":  return gia * 0.8\n    # Phải sửa hàm cũ mỗi lần thêm hạng!\n    elif loai == "si":   return gia * 0.7`,
        badImpact: 'Mỗi khi thêm mã giảm giá mới phải mở lại hàm tinh_tien ở hàng chục nơi; rất dễ gõ sai nhánh hoặc làm gãy nhánh cũ.',
        goodTitle: 'Chuẩn OCP — Mở rộng bằng lớp mới',
        goodCode: `class ChietKhauSi:\n    def ap_dung(self, gia):\n        return gia * 0.7\n\n# ĐÓNG hoàn toàn — không sửa 1 ký tự!\ndef tinh_tien(gia, chiet_khau):\n    return chiet_khau.ap_dung(gia)`,
        goodImpact: 'Thêm lớp ChietKhauSi mới tinh, không sửa bất kỳ dòng code nào đã chạy ổn định trên production.',
        coupling: 'Đa hình lỏng (Polymorphic)',
        touched: '0 dòng hàm cũ bị sửa',
        gof: 'Strategy, Decorator, Factory',
      },
      L: {
        name: 'L — LSP (Thay thế Liskov)',
        req: 'Yêu cầu mới: đưa ChimCanhCut vào danh sách chim cần di chuyển của game.',
        badTitle: 'Vi phạm LSP — Lớp con làm vỡ hợp đồng cha',
        badCode: `class Chim:\n    def bay(self): return "Đang bay"\n\nclass ChimCanhCut(Chim):\n    def bay(self):\n        raise NotImplementedError("Kẹt!")`,
        badImpact: 'Vòng lặp for c in ds_chim: c.bay() sập ngay ở runtime khi gặp ChimCanhCut — lớp con không thay thế được lớp cha!',
        goodTitle: 'Chuẩn LSP — Phân tách hành vi đúng bản chất',
        goodCode: `class Chim: pass\n\nclass ChimBietBay(Chim):\n    def bay(self): return "Đang bay"\n\nclass ChimCanhCut(Chim):\n    def boi(self): return "Đang bơi"`,
        goodImpact: 'Hàm cho_bay(chim: ChimBietBay) không bao giờ gặp ngoại lệ bất ngờ; mọi lớp con tuân thủ 100% hợp đồng.',
        coupling: 'Hợp đồng chặt (Safe subtype)',
        touched: '0 ngoại lệ bất ngờ',
        gof: 'Template Method, Proxy',
      },
      I: {
        name: 'I — ISP (Phân tách giao diện)',
        req: 'Yêu cầu mới: thêm dòng Máy in hóa đơn nhiệt chỉ in văn bản, không có scan/fax.',
        badTitle: 'Vi phạm ISP — 1 giao diện "béo" ép cài thừa',
        badCode: `class MayDaNang:\n    def in_an(self): ...\n    def quet_scan(self): ...\n    def gui_fax(self): ...\n\n# Bị ép cài 2 hàm rỗng vô nghĩa!\nclass MayInHoaDon(MayDaNang): ...`,
        badImpact: 'Lớp nhỏ bị buộc phụ thuộc vào các hàm không dùng tới; mỗi lần đổi chữ ký gui_fax() phải biên dịch lại cả máy in hóa đơn.',
        goodTitle: 'Chuẩn ISP — Giao diện nhỏ theo năng lực',
        goodCode: `class CoTheIn:   def in_an(self): ...\nclass CoTheScan: def quet_scan(self): ...\n\n# Chỉ nhận đúng năng lực thật của nó!\nclass MayInHoaDon(CoTheIn): ...`,
        goodImpact: 'Mỗi lớp chỉ cài đặt đúng khả năng thật của nó; giao diện gọn, dễ mock khi viết unit test.',
        coupling: 'Phụ thuộc tối thiểu',
        touched: '0 hàm rỗng/thừa',
        gof: 'Adapter, Bridge, Decorator',
      },
      D: {
        name: 'D — DIP (Đảo ngược phụ thuộc)',
        req: 'Yêu cầu mới: chạy Unit Test cho DichVuThongBao mà không gửi Email thật tốn tiền.',
        badTitle: 'Vi phạm DIP — Khởi tạo chi tiết cứng bên trong',
        badCode: `class DichVuThongBao:\n    def __init__(self):\n        # Dính chặt SMTP thật!\n        self.kenh = SmtpEmailThat()\n    def bao_don(self, ma):\n        return self.kenh.gui(ma)`,
        badImpact: 'Không thể chạy unit test offline, cũng không thể đổi sang SMS/Zalo mà không sửa ruột lớp DichVuThongBao.',
        goodTitle: 'Chuẩn DIP — Tiêm trừu tượng (DI)',
        goodCode: `class DichVuThongBao:\n    def __init__(self, kenh):\n        self.kenh = kenh  # Tiêm từ ngoài\n\n# Test: DichVuThongBao(FakeKenh())\n# Prod: DichVuThongBao(KenhSms())`,
        goodImpact: 'Unit test chạy trong 1 ms bằng FakeKenh, đổi Email ↔ SMS ↔ Slack chỉ trong 1 dòng cấu hình.',
        coupling: 'Tiêm phụ thuộc (DI)',
        touched: '100% test cô lập',
        gof: 'Abstract Factory, Strategy, Observer',
      },
    };
    let cur = 'S', simChange = false;
    const render = () => {
      const c = CASES[cur];
      el.innerHTML = `
        <div class="dsa-top">
          <div class="dsa-mode-tabs">${Object.entries(CASES).map(([k, v]) => `<button type="button" class="lab-chip${k === cur ? ' is-on' : ''}" data-sk="${k}">${esc(v.name)}</button>`).join('')}</div>
          <button type="button" class="btn${simChange ? ' btn-soft' : ''}" data-srun>${simChange ? 'Ẩn mô phỏng đổi yêu cầu' : 'Thử bơm yêu cầu mới ▶'}</button>
        </div>
        <div class="dsa-note is-warn" style="margin-top:.75rem"><b>Kịch bản thực chiến:</b> ${esc(c.req)}</div>
        <div class="lab-split">
          <div class="lab-panel">
            <h3>✗ ${esc(c.badTitle)}</h3>
            <pre class="lab-pre">${esc(c.badCode)}</pre>
            ${simChange ? `<div class="dsa-note is-err" style="margin-top:.65rem"><b>Hậu quả khi đổi yêu cầu:</b> ${esc(c.badImpact)}</div>` : ''}
          </div>
          <div class="lab-panel">
            <h3>✓ ${esc(c.goodTitle)}</h3>
            <pre class="lab-pre">${esc(c.goodCode)}</pre>
            ${simChange ? `<div class="dsa-note is-ok" style="margin-top:.65rem"><b>Kết quả chuẩn SOLID:</b> ${esc(c.goodImpact)}</div>` : ''}
          </div>
        </div>
        <div class="lab-stats">
          <div class="lab-stat"><span>Mức khớp nối</span><b>${esc(c.coupling)}</b></div>
          <div class="lab-stat"><span>Tác động mã cũ</span><b>${esc(c.touched)}</b></div>
          <div class="lab-stat"><span>Mẫu GoF liên quan</span><b>${esc(c.gof)}</b></div>
        </div>`;
      el.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { cur = b.dataset.sk; simChange = false; render(); });
      el.querySelector('[data-srun]').onclick = () => { simChange = !simChange; render(); };
    };
    render();
  },

  'dp-creational'(el, lab = {}) {
    let tab = ['singleton', 'prototype', 'factory', 'builder'].includes(lab.focus) ? lab.focus : 'singleton';
    // Singleton state
    let singMode = true, singCalls = [{ who: 'AppInit', addr: '0x7f1a4c08', env: 'prod' }], singEnv = 'prod';
    // Prototype state
    let deepClone = true, origTags = ['ĐK1: Thanh toán', 'ĐK2: Bảo hành'], copyTags = ['ĐK1: Thanh toán', 'ĐK2: Bảo hành'];
    // Factory state
    let factKind = 'method', transport = 'road', km = 15, uiTheme = 'light';
    // Builder state
    let bMethod = 'POST', bAuth = true, bJson = true, bTimeout = 5, bUrl = '/api/orders';

    const tabsHtml = () => `
      <div class="dsa-top">
        <div class="dsa-mode-tabs">
          <button type="button" class="lab-chip${tab === 'singleton' ? ' is-on' : ''}" data-ct="singleton">Singleton</button>
          <button type="button" class="lab-chip${tab === 'prototype' ? ' is-on' : ''}" data-ct="prototype">Prototype (Clone)</button>
          <button type="button" class="lab-chip${tab === 'factory' ? ' is-on' : ''}" data-ct="factory">Factory Method & Abstract</button>
          <button type="button" class="lab-chip${tab === 'builder' ? ' is-on' : ''}" data-ct="builder">Fluent Builder</button>
        </div>
      </div>`;

    const render = () => {
      if (tab === 'singleton') {
        const addrs = new Set(singCalls.map(x => x.addr));
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${singMode ? ' is-on' : ''}" data-sm="1">Bật Singleton (__new__)</button>
            <button type="button" class="lab-chip${!singMode ? ' is-on' : ''}" data-sm="0">Tắt Singleton (tạo mới mỗi lần)</button>
            <button type="button" class="btn" data-scall>+ Gọi KhoCauHinh()</button>
            <button type="button" class="lab-chip" data-senv>Đổi env → ${singEnv === 'prod' ? 'staging' : 'prod'}</button>
            <button type="button" class="lab-chip" data-srst>Đặt lại</button>
          </div>
          <div class="lab-list" style="margin-top:.75rem">
            ${singCalls.map((c, i) => `<div class="lab-kv"><span><b>Caller #${i + 1} (${esc(c.who)})</b> → <code>id() = ${esc(c.addr)}</code> · <code>env="${esc(c.env)}"</code></span><span class="lab-badge ${c.addr === singCalls[0].addr ? 'is-ok' : 'is-warn'}">${c.addr === singCalls[0].addr ? 'c is a == True' : 'Bản thể riêng'}</span></div>`).join('')}
          </div>
          <div class="lab-stats">
            <div class="lab-stat"><span>Số lần gọi</span><b>${singCalls.length}</b></div>
            <div class="lab-stat"><span>Số đối tượng thật trong RAM</span><b>${addrs.size}</b></div>
            <div class="lab-stat"><span>Đồng bộ cấu hình</span><b>${addrs.size === 1 ? '100% đồng nhất ✓' : 'Lệch trạng thái ✗'}</b></div>
          </div>`;
        el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { tab = b.dataset.ct; render(); });
        el.querySelectorAll('[data-sm]').forEach(b => b.onclick = () => {
          singMode = b.dataset.sm === '1';
          singCalls = [{ who: 'AppInit', addr: '0x7f1a4c08', env: singEnv }];
          render();
        });
        el.querySelector('[data-scall]').onclick = () => {
          const names = ['AuthService', 'OrderWorker', 'CacheClient', 'MetricLogger', 'ApiRouter'];
          const who = names[singCalls.length % names.length];
          const addr = singMode ? '0x7f1a4c08' : `0x7f1a${(0x4c08 + singCalls.length * 0x18).toString(16)}`;
          singCalls.push({ who, addr, env: singMode ? singEnv : 'prod' });
          render();
        };
        el.querySelector('[data-senv]').onclick = () => {
          singEnv = singEnv === 'prod' ? 'staging' : 'prod';
          if (singMode) singCalls.forEach(c => { c.env = singEnv; });
          else singCalls[singCalls.length - 1].env = singEnv;
          render();
        };
        el.querySelector('[data-srst]').onclick = () => { singEnv = 'prod'; singCalls = [{ who: 'AppInit', addr: '0x7f1a4c08', env: 'prod' }]; render(); };
        return;
      }

      if (tab === 'prototype') {
        const corrupted = !deepClone && origTags.length > 2;
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${deepClone ? ' is-on' : ''}" data-pm="1">Deep Clone (copy.deepcopy)</button>
            <button type="button" class="lab-chip${!deepClone ? ' is-on' : ''}" data-pm="0">Shallow Copy (chỉ chép tham chiếu list)</button>
            <button type="button" class="btn" data-padd>+ Thêm "ĐK3: Phạt trễ" vào bản sao</button>
            <button type="button" class="lab-chip" data-prst>Khôi phục</button>
          </div>
          <div class="lab-split">
            <div class="lab-panel">
              <h3>Bản gốc: goc (MauHopDong)</h3>
              <pre class="lab-pre">goc.dieu_khoan = ${esc(JSON.stringify(origTags, null, 2))}</pre>
            </div>
            <div class="lab-panel">
              <h3>Bản nhân bản: sao = goc.nhan_ban()</h3>
              <pre class="lab-pre">sao.dieu_khoan = ${esc(JSON.stringify(copyTags, null, 2))}</pre>
            </div>
          </div>
          <div class="dsa-note ${corrupted ? 'is-err' : 'is-ok'}">${corrupted ? '✗ LỖI SHALLOW COPY: Vì sao.dieu_khoan và goc.dieu_khoan trỏ cùng 1 mảng trong RAM, sửa bản sao đã làm hỏng luôn mẫu hợp đồng gốc!' : deepClone ? '✓ AN TOÀN (DEEP CLONE): sao is not goc và sao.dieu_khoan is not goc.dieu_khoan — thoải mái tùy biến bản sao mà mẫu gốc còn nguyên vẹn.' : 'Bấm "+ Thêm ĐK3" để thấy hậu quả khi quên deepcopy danh sách lồng bên trong.'}</div>`;
        el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { tab = b.dataset.ct; render(); });
        el.querySelectorAll('[data-pm]').forEach(b => b.onclick = () => {
          deepClone = b.dataset.pm === '1';
          origTags = ['ĐK1: Thanh toán', 'ĐK2: Bảo hành'];
          copyTags = [...origTags];
          render();
        });
        el.querySelector('[data-padd]').onclick = () => {
          const item = `ĐK${copyTags.length + 1}: Điều khoản phụ`;
          copyTags = [...copyTags, item];
          if (!deepClone) origTags = [...copyTags];
          render();
        };
        el.querySelector('[data-prst]').onclick = () => { origTags = ['ĐK1: Thanh toán', 'ĐK2: Bảo hành']; copyTags = [...origTags]; render(); };
        return;
      }

      if (tab === 'factory') {
        const RATES = {
          road: { creator: 'VanChuyenBo', product: 'XeTai', rate: 10, note: 'Đường bộ · 10k/km · linh hoạt nội thành' },
          sea: { creator: 'VanChuyenBien', product: 'TauThuy', rate: 6, note: 'Đường biển · 6k/km · container trọng tải lớn' },
          air: { creator: 'VanChuyenBay', product: 'Drone', rate: 25, note: 'Đường bay · 25k/km · giao hỏa tốc (mở rộng không sửa lớp cha!)' },
        };
        const r = RATES[transport];
        const family = uiTheme === 'light'
          ? { factory: 'NhaMaySang', btn: 'NutSang (#ffffff / #0f172a)', inp: 'ONhapSang (viền xám nhạt)', dlg: 'HopThoaiSang (nền trắng)' }
          : { factory: 'NhaMayToi', btn: 'NutToi (#111827 / #f8fafc)', inp: 'ONhapToi (viền slate-700)', dlg: 'HopThoaiToi (nền đen sâu)' };
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${factKind === 'method' ? ' is-on' : ''}" data-fk="method">Factory Method (1 sản phẩm)</button>
            <button type="button" class="lab-chip${factKind === 'abstract' ? ' is-on' : ''}" data-fk="abstract">Abstract Factory (Cả họ sản phẩm đồng bộ)</button>
          </div>
          ${factKind === 'method' ? `
            <div class="lab-presets">${Object.entries(RATES).map(([k, v]) => `<button type="button" class="lab-chip${k === transport ? ' is-on' : ''}" data-tr="${k}">${esc(v.creator)} → ${esc(v.product)}</button>`).join('')}</div>
            <div class="lab-row" style="margin-top:.75rem">
              <label class="lab-field"><span>Quãng đường: <b>${km} km</b></span><input type="range" min="5" max="100" step="5" value="${km}" data-km></label>
            </div>
            <div class="lab-list" style="margin-top:.75rem">
              <div class="lab-kv"><span>1. Client gọi <code>dv.tinh_cuoc(${km})</code> (chỉ biết lớp cha <code>BoVanChuyen</code>)</span><span class="lab-badge">0 từ khóa XeTai/TauThuy</span></div>
              <div class="lab-kv"><span>2. Lớp con <b>${esc(r.creator)}</b> ghi đè <code>tao_phuong_tien()</code> → trả <b>${esc(r.product)}()</b></span><span class="lab-badge is-ok">Đa hình</span></div>
              <div class="lab-kv"><span>3. Thực thi <code>${esc(r.product)}.chi_phi(${km})</code> → <b>${km * r.rate}k VND</b> (${esc(r.note)})</span><span class="lab-badge is-ok">${km * r.rate}k</span></div>
            </div>
          ` : `
            <div class="lab-presets">
              <button type="button" class="lab-chip${uiTheme === 'light' ? ' is-on' : ''}" data-ut="light">NhaMaySang() — Tông Sáng</button>
              <button type="button" class="lab-chip${uiTheme === 'dark' ? ' is-on' : ''}" data-ut="dark">NhaMayToi() — Tông Tối</button>
            </div>
            <div class="lab-list" style="margin-top:.75rem">
              <div class="lab-kv"><span>Nhà máy đang tiêm vào <code>ve_form(nha_may)</code></span><span class="lab-badge is-ok">${esc(family.factory)}</span></div>
              <div class="lab-kv"><span><code>nha_may.tao_nut()</code></span><code>${esc(family.btn)}</code></div>
              <div class="lab-kv"><span><code>nha_may.tao_o_nhap()</code></span><code>${esc(family.inp)}</code></div>
              <div class="lab-kv"><span><code>nha_may.tao_hop_thoai()</code></span><code>${esc(family.dlg)}</code></div>
            </div>
            <div class="dsa-note is-ok">✓ Đảm bảo nhất quán họ sản phẩm: không bao giờ xảy ra lỗi trộn NutSang với HopThoaiToi.</div>
          `}`;
        el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { tab = b.dataset.ct; render(); });
        el.querySelectorAll('[data-fk]').forEach(b => b.onclick = () => { factKind = b.dataset.fk; render(); });
        el.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { transport = b.dataset.tr; render(); });
        el.querySelectorAll('[data-ut]').forEach(b => b.onclick = () => { uiTheme = b.dataset.ut; render(); });
        const kmEl = el.querySelector('[data-km]');
        if (kmEl) kmEl.oninput = () => { km = Number(kmEl.value); render(); };
        return;
      }

      // Builder tab
      const chain = [
        `HttpRequestBuilder("${bUrl}")`,
        `  .method("${bMethod}")`,
        bAuth ? `  .header("Authorization", "Bearer tok_9x")` : null,
        bJson ? `  .header("Content-Type", "application/json")` : null,
        `  .timeout(${bTimeout})`,
        `  .build()`,
      ].filter(Boolean).join('\n');
      const headers = {};
      if (bAuth) headers.Authorization = 'Bearer tok_9x';
      if (bJson) headers['Content-Type'] = 'application/json';
      const valid = bUrl.trim().length > 0;
      const built = valid ? JSON.stringify({ url: bUrl, method: bMethod, headers, timeout: bTimeout }, null, 2) : 'ValueError("URL không được để trống khi gọi .build()!")';
      el.innerHTML = `${tabsHtml()}
        <div class="lab-row" style="margin-top:.75rem">
          <button type="button" class="lab-chip${bMethod === 'GET' ? ' is-on' : ''}" data-bm="GET">.method("GET")</button>
          <button type="button" class="lab-chip${bMethod === 'POST' ? ' is-on' : ''}" data-bm="POST">.method("POST")</button>
          <button type="button" class="lab-chip${bAuth ? ' is-on' : ''}" data-ba>.header("Auth")</button>
          <button type="button" class="lab-chip${bJson ? ' is-on' : ''}" data-bj>.header("JSON")</button>
          <button type="button" class="lab-chip${bUrl ? '' : ' is-on'}" data-burl>${bUrl ? 'Thử xóa URL (test Validate)' : 'Khôi phục URL "/api/orders"'}</button>
          <label class="lab-field"><span>Timeout: <b>${bTimeout}s</b></span><input type="range" min="1" max="30" value="${bTimeout}" data-bto></label>
        </div>
        <div class="lab-split">
          <div class="lab-panel">
            <h3>Chuỗi gọi Fluent Interface (return self)</h3>
            <pre class="lab-pre">${esc(chain)}</pre>
          </div>
          <div class="lab-panel">
            <h3>Kết quả sau .build()</h3>
            <pre class="lab-pre">${esc(built)}</pre>
          </div>
        </div>
        <div class="dsa-note ${valid ? 'is-ok' : 'is-err'}">${valid ? '✓ Đọc tự nhiên như câu văn — không còn nhầm thứ tự 8 tham số trong hàm khởi tạo.' : '✗ Điểm mạnh của Builder: kiểm tra mọi ràng buộc bắt buộc tại đúng 1 cửa .build() trước khi trả đối tượng ra ngoài.'}</div>`;
      el.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { tab = b.dataset.ct; render(); });
      el.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { bMethod = b.dataset.bm; render(); });
      el.querySelector('[data-ba]').onclick = () => { bAuth = !bAuth; render(); };
      el.querySelector('[data-bj]').onclick = () => { bJson = !bJson; render(); };
      el.querySelector('[data-burl]').onclick = () => { bUrl = bUrl ? '' : '/api/orders'; render(); };
      el.querySelector('[data-bto]').oninput = e => { bTimeout = Number(e.target.value); render(); };
    };
    render();
  },

  'dp-structural'(el, lab = {}) {
    let tab = ['adapter', 'decorator', 'proxy', 'composite'].includes(lab.focus) ? lab.focus : 'adapter';
    // Adapter/Facade
    let afSub = 'adapter', vnd = 50000, inStock = true;
    // Decorator
    let decLayers = ['sua', 'tranchau'];
    // Proxy/Flyweight
    let pfSub = 'proxy', role = 'admin', cache = {}, dbReads = 0, hits = 0, pLog = [], treeCount = 50000;
    // Composite/Bridge
    let cbSub = 'composite', extraFiles = 0, bridgeR = 3, bridgeD = 4;

    const tabsHtml = () => `
      <div class="dsa-top">
        <div class="dsa-mode-tabs">
          <button type="button" class="lab-chip${tab === 'adapter' ? ' is-on' : ''}" data-st="adapter">Adapter & Facade</button>
          <button type="button" class="lab-chip${tab === 'decorator' ? ' is-on' : ''}" data-st="decorator">Decorator (Bọc chồng)</button>
          <button type="button" class="lab-chip${tab === 'proxy' ? ' is-on' : ''}" data-st="proxy">Proxy & Flyweight</button>
          <button type="button" class="lab-chip${tab === 'composite' ? ' is-on' : ''}" data-st="composite">Composite & Bridge</button>
        </div>
      </div>`;

    const render = () => {
      if (tab === 'adapter') {
        const steps = inStock
          ? [['1. Kho.con_hang("Sách")', 'True — còn 12 cuốn', 'is-ok'], ['2. Kho.tru_kho("Sách")', 'Còn 11 cuốn', 'is-ok'], ['3. ThanhToan.thu(90000)', 'Giao dịch thành công', 'is-ok'], ['4. GiaoVan.tao_don("Sách")', 'Mã vận đơn #GHN-882', 'is-ok']]
          : [['1. Kho.con_hang("Sách")', 'False — Hết hàng!', 'is-err'], ['2–4. Các bước sau', 'Dừng sớm an toàn, không trừ tiền khách', 'is-warn']];
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${afSub === 'adapter' ? ' is-on' : ''}" data-afs="adapter">Adapter (Khớp giao diện cũ)</button>
            <button type="button" class="lab-chip${afSub === 'facade' ? ' is-on' : ''}" data-afs="facade">Facade (1 nút che 4 hệ thống con)</button>
          </div>
          ${afSub === 'adapter' ? `
            <div class="lab-presets">${[50000, 125000, 500000].map(v => `<button type="button" class="lab-chip${v === vnd ? ' is-on' : ''}" data-vnd="${v}">thanh_toan(${v.toLocaleString('vi-VN')}đ)</button>`).join('')}</div>
            <div class="lab-list" style="margin-top:.75rem">
              <div class="lab-kv"><span><b>1. Client (code mới)</b> gọi giao diện chuẩn <code>cong.thanh_toan(${vnd})</code></span><span class="lab-badge">Đơn vị: VND</span></div>
              <div class="lab-kv"><span><b>2. BoChuyenDoiCong (Adapter)</b> đổi đơn vị <code>${vnd} × 100 = ${vnd * 100} xu</code></span><span class="lab-badge is-ok">Chuyển đổi</span></div>
              <div class="lab-kv"><span><b>3. CongCu (SDK cũ bất biến)</b> thực thi <code>pay_cents(${vnd * 100})</code> → <code>"PAID:${vnd * 100}"</code></span><span class="lab-badge is-ok">Khớp 100%</span></div>
            </div>
          ` : `
            <div class="lab-row" style="margin-top:.75rem">
              <button type="button" class="lab-chip${inStock ? ' is-on' : ''}" data-stk="1">Kho còn hàng</button>
              <button type="button" class="lab-chip${!inStock ? ' is-on' : ''}" data-stk="0">Kho hết hàng</button>
            </div>
            <pre class="lab-pre" style="margin-top:.65rem"># Client chỉ cần gọi 1 dòng duy nhất:\nket_qua = CuaHangFacade(kho, thanh_toan, giao_van).mua("Sách", 90000)  # → ${inStock ? 'True' : 'False'}</pre>
            <div class="lab-list" style="margin-top:.65rem">${steps.map(([k, v, cls]) => `<div class="lab-kv"><span><b>${esc(k)}</b></span><span class="lab-badge ${cls}">${esc(v)}</span></div>`).join('')}</div>
          `}`;
        el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { tab = b.dataset.st; render(); });
        el.querySelectorAll('[data-afs]').forEach(b => b.onclick = () => { afSub = b.dataset.afs; render(); });
        el.querySelectorAll('[data-vnd]').forEach(b => b.onclick = () => { vnd = Number(b.dataset.vnd); render(); });
        el.querySelectorAll('[data-stk]').forEach(b => b.onclick = () => { inStock = b.dataset.stk === '1'; render(); });
        return;
      }

      if (tab === 'decorator') {
        const TOPS = {
          sua: { cls: 'ThemSua', label: 'sữa', cost: 5000 },
          tranchau: { cls: 'ThemTranChau', label: 'trân châu', cost: 7000 },
          kem: { cls: 'ThemKemPhoMai', label: 'kem phô mai', cost: 10000 },
        };
        let expr = 'DoUong("Trà đen", 20000)';
        let total = 20000;
        let desc = 'Trà đen';
        for (const k of decLayers) {
          const t = TOPS[k];
          expr = `${t.cls}(${expr})`;
          total += t.cost;
          desc += `, ${t.label}`;
        }
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            ${Object.entries(TOPS).map(([k, v]) => `<button type="button" class="lab-chip" data-dadd="${k}">+ Bọc ${esc(v.cls)} (+${v.cost / 1000}k)</button>`).join('')}
            <button type="button" class="lab-chip" data-dpop ${!decLayers.length ? 'disabled' : ''}>Gỡ lớp ngoài cùng</button>
            <button type="button" class="lab-chip" data-drst>Về ly gốc</button>
          </div>
          <pre class="lab-pre" style="margin-top:.75rem">ly = ${esc(expr)}\nprint(ly.mo_ta())  # "${esc(desc)}"\nprint(ly.gia())    # ${total.toLocaleString('vi-VN')} VND</pre>
          <div class="lab-stats">
            <div class="lab-stat"><span>Số lớp bọc đang xếp</span><b>${decLayers.length} lớp</b></div>
            <div class="lab-stat"><span>Tổng tiền cộng dồn</span><b>${total.toLocaleString('vi-VN')}đ</b></div>
            <div class="lab-stat"><span>Số lớp con tổ hợp cần viết</span><b>3 lớp (thay vì 2³=8+)</b></div>
          </div>`;
        el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { tab = b.dataset.st; render(); });
        el.querySelectorAll('[data-dadd]').forEach(b => b.onclick = () => { if (decLayers.length < 5) { decLayers.push(b.dataset.dadd); render(); } });
        el.querySelector('[data-dpop]').onclick = () => { decLayers.pop(); render(); };
        el.querySelector('[data-drst]').onclick = () => { decLayers = []; render(); };
        return;
      }

      if (tab === 'proxy') {
        const hitRate = dbReads + hits ? Math.round((hits / (dbReads + hits)) * 100) : 0;
        const ramNoFw = Math.round((treeCount * 2.4) / 1024); // ~2.4 KB per full mesh/texture copy
        const ramFw = Math.max(1, Math.round((3 * 2400 + treeCount * 24) / (1024 * 1024)));
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${pfSub === 'proxy' ? ' is-on' : ''}" data-pfs="proxy">Caching + Protection Proxy</button>
            <button type="button" class="lab-chip${pfSub === 'flyweight' ? ' is-on' : ''}" data-pfs="flyweight">Flyweight (Tiết kiệm RAM)</button>
          </div>
          ${pfSub === 'proxy' ? `
            <div class="lab-row" style="margin-top:.75rem">
              <button type="button" class="lab-chip${role === 'admin' ? ' is-on' : ''}" data-pr="admin">Vai trò: admin</button>
              <button type="button" class="lab-chip${role === 'guest' ? ' is-on' : ''}" data-pr="guest">Vai trò: guest</button>
              <button type="button" class="btn" data-pq="banner.png">doc("banner.png")</button>
              <button type="button" class="btn btn-soft" data-pq="logo.png">doc("logo.png")</button>
              <button type="button" class="lab-chip" data-pq="secret.pdf">doc("secret.pdf" · chỉ admin)</button>
              <button type="button" class="lab-chip" data-pclr>Xóa Cache</button>
            </div>
            <div class="lab-list" style="margin-top:.75rem">
              ${pLog.length ? pLog.slice(-5).map(x => `<div class="lab-kv"><span>${esc(x.msg)}</span><span class="lab-badge ${x.cls}">${esc(x.tag)}</span></div>`).join('') : '<div class="lab-kv"><span>Bấm gọi <code>doc("banner.png")</code> hai lần liên tiếp để thấy Cache MISS → Cache HIT!</span></div>'}
            </div>
            <div class="lab-stats">
              <div class="lab-stat"><span>Lần đọc đĩa/DB thật</span><b>${dbReads}</b></div>
              <div class="lab-stat"><span>Lần trả từ Proxy Cache</span><b>${hits}</b></div>
              <div class="lab-stat"><span>Tỉ lệ Cache Hit</span><b>${hitRate}%</b></div>
            </div>
          ` : `
            <div class="lab-row" style="margin-top:.75rem">
              <label class="lab-field"><span>Số lượng cây trong bản đồ game: <b>${treeCount.toLocaleString('vi-VN')} cây</b></span><input type="range" min="1000" max="200000" step="1000" value="${treeCount}" data-fw></label>
            </div>
            <div class="lab-stats">
              <div class="lab-stat"><span>Không dùng Flyweight (chép texture mỗi cây)</span><b>${ramNoFw} MB</b></div>
              <div class="lab-stat"><span>Dùng Flyweight (3 mẫu chung + tọa độ x,y)</span><b>${ramFw} MB</b></div>
              <div class="lab-stat"><span>RAM tiết kiệm được</span><b>~${Math.max(0, Math.round((1 - ramFw / Math.max(1, ramNoFw)) * 100))}%</b></div>
            </div>
            <div class="dsa-note is-ok">Flyweight Factory lưu duy nhất 3 đối tượng LoaiCay (Thông, Sồi, Dừa); mỗi cây chỉ giữ 24 byte tọa độ (x, y) + con trỏ trỏ về mẫu dùng chung.</div>
          `}`;
        el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { tab = b.dataset.st; render(); });
        el.querySelectorAll('[data-pfs]').forEach(b => b.onclick = () => { pfSub = b.dataset.pfs; render(); });
        el.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { role = b.dataset.pr; render(); });
        el.querySelectorAll('[data-pq]').forEach(b => b.onclick = () => {
          const k = b.dataset.pq;
          if (k === 'secret.pdf' && role !== 'admin') {
            pLog.push({ msg: `[${role}] doc("${k}") → Protection Proxy chặn ngay ở cổng!`, tag: '403 BỊ CHẶN', cls: 'is-err' });
          } else if (cache[k]) {
            hits++;
            pLog.push({ msg: `[${role}] doc("${k}") → Trả tức thì từ RAM cache (0 truy vấn DB)`, tag: 'CACHE HIT', cls: 'is-ok' });
          } else {
            dbReads++;
            cache[k] = true;
            pLog.push({ msg: `[${role}] doc("${k}") → Cache MISS → Gọi KhoAnh thật & lưu cache`, tag: 'DB READ', cls: 'is-warn' });
          }
          render();
        });
        const pclr = el.querySelector('[data-pclr]');
        if (pclr) pclr.onclick = () => { cache = {}; dbReads = 0; hits = 0; pLog = []; render(); };
        const fw = el.querySelector('[data-fw]');
        if (fw) fw.oninput = () => { treeCount = Number(fw.value); render(); };
        return;
      }

      // Composite & Bridge
      const subSize = 25 + 35 + extraFiles * 15;
      const totalSize = 40 + subSize;
      el.innerHTML = `${tabsHtml()}
        <div class="lab-row" style="margin-top:.75rem">
          <button type="button" class="lab-chip${cbSub === 'composite' ? ' is-on' : ''}" data-cbs="composite">Composite (Cây đệ quy)</button>
          <button type="button" class="lab-chip${cbSub === 'bridge' ? ' is-on' : ''}" data-cbs="bridge">Bridge (M×N → M+N lớp)</button>
        </div>
        ${cbSub === 'composite' ? `
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="btn" data-cadd>+ Thêm tệp 15 KB vào src/mon/</button>
            <button type="button" class="lab-chip" data-crst ${!extraFiles ? 'disabled' : ''}>Đặt lại cây</button>
          </div>
          <pre class="lab-pre" style="margin-top:.75rem">src/  → dung_luong() = ${totalSize} KB\n├── app.js (Lá: 40 KB)\n└── mon/  → dung_luong() = ${subSize} KB\n    ├── os.js (Lá: 25 KB)\n    ├── db.js (Lá: 35 KB)${Array.from({ length: extraFiles }, (_, i) => `\n    └── dp_${i + 1}.js (Lá: 15 KB)`).join('')}</pre>
          <div class="dsa-note is-ok">Client chỉ gọi duy nhất <code>goc.dung_luong()</code> — không cần phân biệt bên trong có bao nhiêu tầng thư mục lồng nhau.</div>
        ` : `
          <div class="lab-row" style="margin-top:.75rem">
            <label class="lab-field"><span>Số loại Điều khiển (M): <b>${bridgeR}</b></span><input type="range" min="2" max="8" value="${bridgeR}" data-br></label>
            <label class="lab-field"><span>Số loại Thiết bị (N): <b>${bridgeD}</b></span><input type="range" min="2" max="8" value="${bridgeD}" data-bd></label>
          </div>
          <div class="lab-stats">
            <div class="lab-stat"><span>Kế thừa chéo (M × N lớp)</span><b>${bridgeR * bridgeD} lớp</b></div>
            <div class="lab-stat"><span>Dùng Bridge (M + N lớp)</span><b>${bridgeR + bridgeD} lớp</b></div>
            <div class="lab-stat"><span>Số lớp giảm được</span><b>−${bridgeR * bridgeD - (bridgeR + bridgeD)} lớp</b></div>
          </div>
          <div class="dsa-note is-ok">DieuKhien giữ 1 tham chiếu cầu nối <code>self.thiet_bi</code> → thêm thiết bị mới (Máy chiếu, Quạt) hoàn toàn không phải viết lại các lớp Điều khiển!</div>
        `}`;
      el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { tab = b.dataset.st; render(); });
      el.querySelectorAll('[data-cbs]').forEach(b => b.onclick = () => { cbSub = b.dataset.cbs; render(); });
      const cadd = el.querySelector('[data-cadd]');
      if (cadd) cadd.onclick = () => { if (extraFiles < 5) { extraFiles++; render(); } };
      const crst = el.querySelector('[data-crst]');
      if (crst) crst.onclick = () => { extraFiles = 0; render(); };
      const br = el.querySelector('[data-br]');
      if (br) br.oninput = () => { bridgeR = Number(br.value); render(); };
      const bd = el.querySelector('[data-bd]');
      if (bd) bd.oninput = () => { bridgeD = Number(bd.value); render(); };
    };
    render();
  },

  'dp-behavioral'(el, lab = {}) {
    let tab = ['strategy', 'observer', 'command', 'chain', 'state'].includes(lab.focus) ? lab.focus : 'strategy';
    // Strategy
    let strat = 'std', kg = 3;
    // Observer
    let subs = { email: true, push: true, kho: false, analytics: true }, obLog = [];
    // Command + Memento
    let val = 0, undoSt = [], redoSt = [], snaps = [];
    // Chain of Responsibility
    let hasUser = true, isAdmin = true, underLimit = true, validBody = true;
    // State machine
    let orderState = 'MOI', stateMsg = 'Đơn hàng mới tạo ở trạng thái MOI. Hãy thử thanh_toan() hoặc gọi sai thứ tự giao() để xem lớp State tự bảo vệ!';

    const tabsHtml = () => `
      <div class="dsa-top">
        <div class="dsa-mode-tabs">
          <button type="button" class="lab-chip${tab === 'strategy' ? ' is-on' : ''}" data-bt="strategy">Strategy & Template</button>
          <button type="button" class="lab-chip${tab === 'observer' ? ' is-on' : ''}" data-bt="observer">Observer & Mediator</button>
          <button type="button" class="lab-chip${tab === 'command' ? ' is-on' : ''}" data-bt="command">Command & Memento</button>
          <button type="button" class="lab-chip${tab === 'chain' ? ' is-on' : ''}" data-bt="chain">Chain (Middleware)</button>
          <button type="button" class="lab-chip${tab === 'state' ? ' is-on' : ''}" data-bt="state">State Pattern</button>
        </div>
      </div>`;

    const render = () => {
      if (tab === 'strategy') {
        const STRATS = {
          std: { cls: 'GiaoTieuChuan', fn: k => k * 10000, desc: 'kl × 10.000đ' },
          fast: { cls: 'GiaoNhanh', fn: k => k * 20000 + 15000, desc: 'kl × 20.000đ + 15.000đ' },
          free: { cls: 'GiaoMienPhi', fn: () => 0, desc: '0đ (voucher Freeship)' },
        };
        const cur = STRATS[strat];
        const fee = cur.fn(kg);
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            ${Object.entries(STRATS).map(([k, v]) => `<button type="button" class="lab-chip${k === strat ? ' is-on' : ''}" data-sg="${k}">${esc(v.cls)}</button>`).join('')}
            <label class="lab-field"><span>Khối lượng đơn: <b>${kg} kg</b></span><input type="range" min="1" max="15" value="${kg}" data-skg></label>
          </div>
          <pre class="lab-pre" style="margin-top:.75rem">don = DonGiaoHang(${kg}, ${cur.cls}())\ndon.phi_ship()  # → ${fee.toLocaleString('vi-VN')}đ  (${cur.desc})\n# Không có 1 câu if/elif nào trong DonGiaoHang!</pre>
          <div class="lab-stats">
            <div class="lab-stat"><span>Chiến lược hiện tại</span><b>${esc(cur.cls)}</b></div>
            <div class="lab-stat"><span>Phí vận chuyển</span><b>${fee.toLocaleString('vi-VN')}đ</b></div>
            <div class="lab-stat"><span>Hoán đổi lúc chạy</span><b>doi_chien_luoc() O(1)</b></div>
          </div>`;
        el.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { tab = b.dataset.bt; render(); });
        el.querySelectorAll('[data-sg]').forEach(b => b.onclick = () => { strat = b.dataset.sg; render(); });
        el.querySelector('[data-skg]').oninput = e => { kg = Number(e.target.value); render(); };
        return;
      }

      if (tab === 'observer') {
        const LABELS = { email: 'KenhEmail', push: 'PushApp', kho: 'HeThongKho', analytics: 'PhanTichData' };
        const activeCount = Object.values(subs).filter(Boolean).length;
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            ${Object.entries(LABELS).map(([k, lbl]) => `<button type="button" class="lab-chip${subs[k] ? ' is-on' : ''}" data-os="${k}">${subs[k] ? '✓ ' : '+ '}${esc(lbl)}</button>`).join('')}
            <button type="button" class="btn" data-opub="Hàng đã về kho!">Phát sự kiện: Về kho ▶</button>
            <button type="button" class="btn btn-soft" data-opub="Flash Sale -30%">Phát: Flash Sale ▶</button>
          </div>
          <div class="lab-list" style="margin-top:.75rem">
            ${obLog.length ? obLog.slice(-5).map(x => `<div class="lab-kv"><span>${esc(x.msg)}</span><span class="lab-badge is-ok">${x.n} kênh nhận</span></div>`).join('') : '<div class="lab-kv"><span>Bật/tắt các Observer bên trên rồi bấm "Phát sự kiện" để xem luồng Pub/Sub tự động đẩy tin.</span></div>'}
          </div>
          <div class="lab-stats">
            <div class="lab-stat"><span>Đang đăng ký (Subscribers)</span><b>${activeCount} / 4</b></div>
            <div class="lab-stat"><span>Sự kiện đã phát</span><b>${obLog.length}</b></div>
            <div class="lab-stat"><span>Liên kết Subject ↔ Observer</span><b>Lỏng hoàn toàn</b></div>
          </div>`;
        el.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { tab = b.dataset.bt; render(); });
        el.querySelectorAll('[data-os]').forEach(b => b.onclick = () => { subs[b.dataset.os] = !subs[b.dataset.os]; render(); });
        el.querySelectorAll('[data-opub]').forEach(b => b.onclick = () => {
          const got = Object.entries(LABELS).filter(([k]) => subs[k]).map(([, v]) => v);
          obLog.push({ msg: `phat("${b.dataset.opub}") → ${got.length ? got.join(', ') : '(không có ai đăng ký)'}`, n: got.length });
          render();
        });
        return;
      }

      if (tab === 'command') {
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="btn" data-cdo="10">+ LenhCong(10)</button>
            <button type="button" class="btn btn-soft" data-cdo="25">+ LenhCong(25)</button>
            <button type="button" class="lab-chip" data-cdo="-5">+ LenhCong(-5)</button>
            <button type="button" class="lab-chip" data-cundo ${!undoSt.length ? 'disabled' : ''}>↶ Undo (${undoSt.length})</button>
            <button type="button" class="lab-chip" data-credo ${!redoSt.length ? 'disabled' : ''}>↷ Redo (${redoSt.length})</button>
            <button type="button" class="lab-chip" data-csnap>Chụp Memento</button>
          </div>
          <div class="lab-stats" style="margin-top:.75rem">
            <div class="lab-stat"><span>Giá trị MayTinh hiện tại</span><b>${val}</b></div>
            <div class="lab-stat"><span>Ngăn xếp Undo</span><b>${undoSt.length ? undoSt.map(x => `${x >= 0 ? '+' : ''}${x}`).join(' → ') : 'Trống'}</b></div>
            <div class="lab-stat"><span>Ngăn xếp Redo</span><b>${redoSt.length ? redoSt.map(x => `${x >= 0 ? '+' : ''}${x}`).join(' → ') : 'Trống'}</b></div>
          </div>
          ${snaps.length ? `<div class="lab-row" style="margin-top:.75rem">${snaps.map((s, i) => `<button type="button" class="lab-chip" data-crest="${i}">Khôi phục Memento #${i + 1} (gt=${s})</button>`).join('')}</div>` : '<div class="dsa-note" style="margin-top:.75rem">Bấm "Chụp Memento" ở bất kỳ thời điểm nào để lưu ảnh trạng thái bất biến và nhảy thẳng về đó sau này.</div>'}`;
        el.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { tab = b.dataset.bt; render(); });
        el.querySelectorAll('[data-cdo]').forEach(b => b.onclick = () => {
          const d = Number(b.dataset.cdo);
          val += d;
          undoSt.push(d);
          redoSt = [];
          render();
        });
        el.querySelector('[data-cundo]').onclick = () => {
          if (!undoSt.length) return;
          const d = undoSt.pop();
          val -= d;
          redoSt.push(d);
          render();
        };
        el.querySelector('[data-credo]').onclick = () => {
          if (!redoSt.length) return;
          const d = redoSt.pop();
          val += d;
          undoSt.push(d);
          render();
        };
        el.querySelector('[data-csnap]').onclick = () => { snaps.push(val); render(); };
        el.querySelectorAll('[data-crest]').forEach(b => b.onclick = () => {
          val = snaps[Number(b.dataset.crest)];
          undoSt = [];
          redoSt = [];
          render();
        });
        return;
      }

      if (tab === 'chain') {
        const nodes = [
          { name: '1. KiemTraDangNhap (Auth)', ok: hasUser, err: '401 Chưa đăng nhập' },
          { name: '2. KiemTraQuyen (Role=admin)', ok: isAdmin, err: '403 Không có quyền' },
          { name: '3. GioiHanTanSuat (Rate Limit)', ok: underLimit, err: '429 Quá nhiều request' },
          { name: '4. KiemTraDuLieu (Validator)', ok: validBody, err: '400 Payload sai định dạng' },
          { name: '5. XuLyChinh (Controller)', ok: true, err: '' },
        ];
        let blocked = false, finalStatus = '200 OK — Thực thi thành công!';
        const rows = nodes.map(n => {
          if (blocked) return { name: n.name, tag: 'BỎ QUA', cls: '' };
          if (!n.ok) {
            blocked = true;
            finalStatus = n.err;
            return { name: n.name, tag: `CHẶN (${n.err.slice(0, 3)})`, cls: 'is-err' };
          }
          return { name: n.name, tag: n.name.startsWith('5.') ? '200 OK ✓' : 'CHUYỂN TIẾP →', cls: 'is-ok' };
        });
        el.innerHTML = `${tabsHtml()}
          <div class="lab-row" style="margin-top:.75rem">
            <button type="button" class="lab-chip${hasUser ? ' is-on' : ''}" data-ch="u">user: ${hasUser ? '"Duy"' : 'None'}</button>
            <button type="button" class="lab-chip${isAdmin ? ' is-on' : ''}" data-ch="a">role: ${isAdmin ? '"admin"' : '"user"'}</button>
            <button type="button" class="lab-chip${underLimit ? ' is-on' : ''}" data-ch="r">rate_limit: ${underLimit ? 'OK' : 'Vượt'}</button>
            <button type="button" class="lab-chip${validBody ? ' is-on' : ''}" data-ch="v">payload: ${validBody ? 'Hợp lệ' : 'Thiếu trường'}</button>
          </div>
          <div class="lab-list" style="margin-top:.75rem">
            ${rows.map(r => `<div class="lab-kv"><span><b>${esc(r.name)}</b></span><span class="lab-badge ${r.cls}">${esc(r.tag)}</span></div>`).join('')}
          </div>
          <div class="dsa-note ${blocked ? 'is-err' : 'is-ok'}">Kết quả dây chuyền <code>POST /admin/courses</code>: <b>${esc(finalStatus)}</b></div>`;
        el.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { tab = b.dataset.bt; render(); });
        el.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => {
          const k = b.dataset.ch;
          if (k === 'u') hasUser = !hasUser;
          if (k === 'a') isAdmin = !isAdmin;
          if (k === 'r') underLimit = !underLimit;
          if (k === 'v') validBody = !validBody;
          render();
        });
        return;
      }

      // State Pattern tab
      const STATES = ['MOI', 'DA_TRA', 'DA_GIAO'];
      const CLS_MAP = { MOI: 'TrangThaiMoi', DA_TRA: 'TrangThaiDaTra', DA_GIAO: 'TrangThaiDaGiao' };
      el.innerHTML = `${tabsHtml()}
        <div class="lab-row" style="margin-top:.75rem">
          <button type="button" class="btn" data-sa="pay">don.thanh_toan()</button>
          <button type="button" class="btn btn-soft" data-sa="ship">don.giao()</button>
          <button type="button" class="lab-chip" data-sa="reset">Tạo đơn mới (MOI)</button>
        </div>
        <div class="lab-list" style="margin-top:.75rem">
          ${STATES.map(s => `<div class="lab-kv${orderState === s ? ' is-win' : ''}"><span><b>${esc(CLS_MAP[s])}</b> (<code>ten = "${s}"</code>)</span><span class="lab-badge ${orderState === s ? 'is-ok' : ''}">${orderState === s ? 'TRẠNG THÁI HIỆN TẠI' : 'Đang chờ'}</span></div>`).join('')}
        </div>
        <div class="dsa-note ${stateMsg.startsWith('✗') ? 'is-err' : 'is-ok'}">${esc(stateMsg)}</div>`;
      el.querySelectorAll('[data-bt]').forEach(b => b.onclick = () => { tab = b.dataset.bt; render(); });
      el.querySelectorAll('[data-sa]').forEach(b => b.onclick = () => {
        const a = b.dataset.sa;
        if (a === 'reset') {
          orderState = 'MOI';
          stateMsg = '✓ Đặt lại DonHang ở TrangThaiMoi ("MOI").';
        } else if (a === 'pay') {
          if (orderState === 'MOI') { orderState = 'DA_TRA'; stateMsg = '✓ TrangThaiMoi.thanh_toan() trả True và tự chuyển đơn sang TrangThaiDaTra ("DA_TRA").'; }
          else stateMsg = `✗ ${CLS_MAP[orderState]}.thanh_toan() trả False — không thể thanh toán lại ở trạng thái ${orderState}!`;
        } else if (a === 'ship') {
          if (orderState === 'DA_TRA') { orderState = 'DA_GIAO'; stateMsg = '✓ TrangThaiDaTra.giao() trả True và chuyển đơn sang TrangThaiDaGiao ("DA_GIAO").'; }
          else stateMsg = `✗ ${CLS_MAP[orderState]}.giao() trả False — chỉ giao được khi đơn đang ở DA_TRA!`;
        }
        render();
      });
    };
    render();
  },

  git: mountGit,
};

/* ---------- Bộ vẽ SVG Sơ đồ Node/Cạnh dùng chung (Lab tương tác & Bài tập Drills) ---------- */
let svgSeq = 0;
function renderGraphSvg(spec, st = {}) {
  const pid = `dsa-dots-${++svgSeq}`;
  const { nodes = [], edges = [], weighted = false, startId = '' } = spec;
  const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
  const visitedMap = st.visitedMap ?? new Map();
  const frontierSet = st.frontierSet ?? new Set();
  const treeSet = st.treeSet ?? new Set();
  const pathSet = st.pathSet ?? new Set();
  const dist = st.dist ?? {};
  const edgeKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const edgeSvg = edges.map(([a, b, w]) => {
    const na = byId[a], nb = byId[b];
    if (!na || !nb) return '';
    const k = edgeKey(a, b);
    const cls = pathSet.has(k) ? 'is-path' : treeSet.has(k) ? 'is-tree' : '';
    const mx = Math.round((na.x + nb.x) / 2);
    const my = Math.round((na.y + nb.y) / 2);
    return `<g class="g-edge ${cls}">
      <line x1="${na.x}" y1="${na.y}" x2="${nb.x}" y2="${nb.y}"/>
      ${weighted && w != null ? `<rect x="${mx - 12}" y="${my - 10}" width="24" height="20" rx="6" class="g-wbg"/><text x="${mx}" y="${my + 4}" text-anchor="middle" class="g-wtxt">${w}</text>` : ''}
    </g>`;
  }).join('');

  const nodeSvg = nodes.map(n => {
    const orderNum = visitedMap.get(n.id);
    const isAct = st.activeId === n.id;
    const isWrong = st.wrongId === n.id;
    const isSel = st.edgeFrom === n.id;
    const isDone = orderNum != null;
    const isFront = !isDone && frontierSet.has(n.id);
    const isStart = n.id === startId;
    const cls = [
      isAct ? 'is-active' : '',
      isWrong ? 'is-wrong' : '',
      isSel ? 'is-selected' : '',
      isDone ? 'is-done' : '',
      isFront ? 'is-front' : '',
      isStart ? 'is-start' : '',
    ].filter(Boolean).join(' ');
    const lbl = n.short ?? n.id;
    const r = lbl.length > 3 ? 25 : 21;
    const dVal = dist[n.id];
    return `<g class="g-node ${cls}" ${st.interactive ? `data-gnode="${esc(n.id)}" role="button" tabindex="0" aria-label="Nút ${esc(n.id)}"` : ''}>
      <circle cx="${n.x}" cy="${n.y}" r="${r}" class="g-circle"/>
      <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" class="g-label">${esc(lbl)}</text>
      ${orderNum != null ? `<g class="g-ord"><circle cx="${n.x + r - 3}" cy="${n.y - r + 4}" r="10"/><text x="${n.x + r - 3}" y="${n.y - r + 7.5}" text-anchor="middle">#${orderNum}</text></g>` : ''}
      ${dVal != null ? `<text x="${n.x}" y="${n.y + r + 14}" text-anchor="middle" class="g-dist">d=${dVal}</text>` : ''}
    </g>`;
  }).join('');

  return `<svg class="dsa-svg" viewBox="0 0 ${spec.w ?? 600} ${spec.h ?? 286}" role="img" aria-label="Sơ đồ node đồ thị">
    <defs>
      <pattern id="${pid}" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="rgba(148,163,184,0.16)"/></pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#${pid})"/>
    ${edgeSvg}
    ${nodeSvg}
  </svg>`;
}

/* ---------- 2. Bài tập thực hành chuyên ngành chấm tự động (l.drills) ---------- */
const normSeq = s => String(s ?? '')
  .toLowerCase()
  .replace(/->|→|[,;\-\[\]()]/g, ' ')
  .trim()
  .replace(/\s+/g, ' ');

export function matchAnswer(input, field) {
  if (field.seq) {
    const got = normSeq(input);
    if (!got) return false;
    const gotFlat = got.replace(/\s+/g, '');
    return [field.answer, ...(field.accept ?? [])].some(ans => {
      const want = normSeq(ans);
      return got === want || (want.split(' ').every(t => t.length === 1) && gotFlat === want.replace(/\s+/g, ''));
    });
  }
  const got = norm(input);
  if (!got) return false;
  const accepted = [field.answer, ...(field.accept ?? [])].map(norm);
  return accepted.includes(got);
}

export function drillHtml(drill, idx, passed) {
  return `<section class="task drill${passed ? ' done' : ''}" data-drill="${idx}" aria-label="${esc(t('drillLabel', { n: idx + 1 }))}">
    <div class="task-head"><span class="task-num">${esc(t('drillLabel', { n: idx + 1 }))}</span><span class="task-badge">${esc(passed ? t('passedBadge') : t('pendingBadge'))}</span></div>
    <p>${drill.ask}</p>
    ${drill.graph ? `<div class="drill-graph">${renderGraphSvg(drill.graph)}</div>` : ''}
    ${drill.context ? `<pre class="drill-ctx">${esc(drill.context)}</pre>` : ''}
    <form class="drill-form" data-drill-form>
      <div class="drill-fields">
        ${drill.fields.map((f, j) => `<label class="drill-field" data-df="${j}">
          <span>${f.label}</span>
          <div class="drill-input-row">
            ${f.options
              ? `<select name="f${j}" required><option value="">${esc(t('drillChoose'))}</option>${f.options.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>`
              : `<input type="text" name="f${j}" placeholder="${esc(f.placeholder ?? t('drillPlaceholder'))}" autocomplete="off" spellcheck="false" required>`}
            <span class="drill-mark" data-mark="${j}" aria-live="polite"></span>
          </div>
        </label>`).join('')}
      </div>
      <div class="drill-actions">
        <button type="submit" class="btn">${esc(t('drillCheck'))}</button>
        <span class="drill-status" data-drill-status aria-live="polite"></span>
      </div>
    </form>
    <details><summary>${esc(t('hint'))}</summary><p>${drill.hint}</p></details>
    <details><summary>${esc(t('showDrillSolution'))}</summary><ul class="drill-sol">${drill.fields.map(f => `<li><b>${f.label}:</b> <code>${esc(f.answer)}</code>${f.why ? ` — ${f.why}` : ''}</li>`).join('')}</ul></details>
  </section>`;
}

export function wireDrill(box, drill, { pass } = {}) {
  const form = box.querySelector('[data-drill-form]');
  const status = box.querySelector('[data-drill-status]');
  if (!form) return;
  form.addEventListener('submit', e => {
    e.preventDefault();
    let okCount = 0;
    drill.fields.forEach((f, j) => {
      const inp = form.elements[`f${j}`];
      const mark = box.querySelector(`[data-mark="${j}"]`);
      const fieldBox = box.querySelector(`[data-df="${j}"]`);
      const ok = matchAnswer(inp.value, f);
      if (ok) okCount++;
      fieldBox.classList.toggle('is-ok', ok);
      fieldBox.classList.toggle('is-err', !ok);
      mark.textContent = ok ? t('drillRight') : t('drillWrong');
    });
    const allOk = okCount === drill.fields.length;
    status.className = `drill-status ${allOk ? 'is-ok' : 'is-err'}`;
    status.textContent = allOk
      ? t('drillPassMsg', { ok: okCount, total: drill.fields.length })
      : t('drillFailMsg', { ok: okCount, total: drill.fields.length });
    if (allOk) pass?.();
  });
}
