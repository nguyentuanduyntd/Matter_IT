// Phòng thực hành & bài tập chấm tự động cho các môn hệ thống (Mạng máy tính, Hệ điều hành, Giải thuật).
// Thuần HTML/CSS/JS, không phụ thuộc ngôn ngữ lập trình, chạy và chấm trực tiếp trên trình duyệt.
import { t, tLab } from './i18n.js';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const norm = s => String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

export const LAB_KINDS = new Set([
  'net-latency', 'net-switch', 'net-cidr', 'net-lpm', 'net-tcp', 'net-cwnd',
  'net-dns', 'net-http', 'net-h2h3', 'net-dh', 'net-fw-cors', 'net-waterfall',
  'os-sched', 'os-race', 'os-paging',
  'dsa-graph', 'dsa-bst', 'dsa-list',
  'db-join', 'db-isolation', 'db-index',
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

export function wireLab(root, lab) {
  if (!root || !lab) return;
  const body = root.querySelector('[data-lab-body]');
  if (!body) return;
  const mount = LAB_MOUNTS[lab.kind];
  if (mount) mount(body, lab);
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

  'os-sched'(el) {
    const jobs = [['A', 6], ['B', 3], ['C', 2]];
    let algo = 'rr', q = 2;
    el.innerHTML = `
      <div class="lab-row">
        <div class="lab-presets" style="margin:0">
          <button type="button" class="lab-chip" data-a="fcfs">Tới trước làm trước (FCFS)</button>
          <button type="button" class="lab-chip" data-a="sjf">Ngắn trước (SJF)</button>
          <button type="button" class="lab-chip" data-a="rr">Xoay vòng (Round-Robin)</button>
        </div>
        <label class="lab-inline" data-qbox>Quantum q=<input type="range" data-q min="1" max="5" value="2"><b data-qv>2</b></label>
      </div>
      <div data-out></div>`;
    const render = () => {
      el.querySelectorAll('[data-a]').forEach(b => b.classList.toggle('is-on', b.dataset.a === algo));
      el.querySelector('[data-qbox]').style.display = algo === 'rr' ? '' : 'none';
      el.querySelector('[data-qv]').textContent = q;
      const slices = [], done = {};
      let t = 0;
      if (algo === 'fcfs' || algo === 'sjf') {
        const order = algo === 'sjf' ? [...jobs].sort((x, y) => x[1] - y[1]) : jobs;
        for (const [n, d] of order) { slices.push([n, d]); t += d; done[n] = t; }
      } else {
        const queue = jobs.map(j => [...j]);
        while (queue.length) {
          const [n, rem] = queue.shift();
          const run = Math.min(q, rem);
          slices.push([n, run]); t += run;
          if (rem > run) queue.push([n, rem - run]); else done[n] = t;
        }
      }
      const avgWait = jobs.reduce((s, [n, d]) => s + (done[n] - d), 0) / jobs.length;
      const total = t;
      el.querySelector('[data-out]').innerHTML = `
        <div class="gantt">${slices.map(([n, d]) => `<span class="g-seg g-${n.toLowerCase()}" style="flex:${d}">${n} (${d})</span>`).join('')}</div>
        <div class="lab-stats" style="margin-top:.75rem">
          ${jobs.map(([n, d]) => `<div class="lab-stat"><span>Việc ${n} (cần ${d})</span><b>Xong t=${done[n]} (chờ ${done[n] - d})</b></div>`).join('')}
          <div class="lab-stat"><span>Chờ trung bình</span><b>${avgWait.toFixed(2)}</b></div>
        </div>`;
    };
    el.addEventListener('click', e => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) { algo = a; render(); } });
    el.querySelector('[data-q]').oninput = e => { q = Number(e.target.value); render(); };
    render();
  },

  'os-race'(el) {
    let locked = false;
    el.innerHTML = `
      <div class="lab-row">
        <button type="button" class="btn" data-lock>Khóa Mutex: đang TẮT (dính Race Condition)</button>
      </div>
      <div class="lab-list" data-out></div>`;
    const render = () => {
      el.querySelector('[data-lock]').textContent = locked ? 'Khóa Mutex: đang BẬT (an toàn)' : 'Khóa Mutex: đang TẮT (dính Race Condition)';
      const rows = locked
        ? [
          ['Bước 1', 'Luồng A lấy khóa, đọc số dư = 500, trừ 100 → ghi 400, nhả khóa', '400', 'is-ok'],
          ['Bước 2', 'Luồng B chờ xong mới lấy khóa, đọc số dư = 400, trừ 200 → ghi 200', '200', 'is-ok'],
          ['Kết quả', 'Đúng số dư thực tế: 500 - 100 - 200 = 200', 'AN TOÀN', 'is-ok'],
        ]
        : [
          ['Bước 1', 'Luồng A đọc số dư = 500 rồi bị CPU chuyển sang Luồng B', 'A thấy 500', 'is-warn'],
          ['Bước 2', 'Luồng B cũng đọc số dư = 500 (chưa bị A ghi đè)', 'B thấy 500', 'is-warn'],
          ['Bước 3', 'Luồng A ghi 500 - 100 = 400; ngay sau đó Luồng B ghi 500 - 200 = 300', 'Mất 100!', 'is-err'],
        ];
      el.querySelector('[data-out]').innerHTML = rows.map(([b, txt, tag, cls]) =>
        `<div class="lab-kv"><span><b>${b}:</b> ${txt}</span><span class="lab-badge ${cls}">${tag}</span></div>`).join('');
    };
    el.querySelector('[data-lock]').onclick = () => { locked = !locked; render(); };
    render();
  },

  'os-paging'(el) {
    const seq = [1, 2, 3, 1, 4, 1, 2, 5];
    let frames = 3;
    el.innerHTML = `
      <div class="lab-row">
        <span class="small">Chuỗi trang cần đọc: <code>${seq.join(', ')}</code></span>
        <label class="lab-inline">Số khung RAM<input type="range" data-f min="2" max="4" value="3"><b data-fv>3 khung</b></label>
      </div>
      <div class="lab-stats" data-out></div>`;
    const sim = (mode, cap) => {
      const ram = []; let faults = 0;
      for (const p of seq) {
        const idx = ram.indexOf(p);
        if (idx >= 0) { if (mode === 'lru') { ram.splice(idx, 1); ram.push(p); } }
        else { faults++; if (ram.length === cap) ram.shift(); ram.push(p); }
      }
      return { faults, ram };
    };
    const render = () => {
      el.querySelector('[data-fv]').textContent = `${frames} khung`;
      const f = sim('fifo', frames), l = sim('lru', frames);
      el.querySelector('[data-out]').innerHTML = `
        <div class="lab-stat"><span>FIFO — Số lỗi trang (Page Fault)</span><b>${f.faults} lỗi · RAM cuối [${f.ram.join(', ')}]</b></div>
        <div class="lab-stat"><span>LRU — Số lỗi trang (Page Fault)</span><b>${l.faults} lỗi · RAM cuối [${l.ram.join(', ')}]</b></div>`;
    };
    el.querySelector('[data-f]').oninput = e => { frames = Number(e.target.value); render(); };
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
