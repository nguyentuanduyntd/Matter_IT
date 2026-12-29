const GROUPS = [
  {
    title: 'Chặng 1 — Kiến trúc mạng, LAN và Địa chỉ IP',
    text: 'Từ mô hình phân tầng TCP/IP, khung Ethernet trong mạng nội bộ tới cách chia mạng con CIDR và NAT.',
    lessons: [
      {
        id: 'mo-hinh', title: 'Mô hình phân tầng, gói tin và độ trễ',
        lead: 'Dữ liệu không đi nguyên cả cục qua một đường dây riêng. Internet cắt dữ liệu thành từng gói nhỏ, dán nhãn theo nhiều tầng rồi đẩy qua hàng loạt router.',
        lab: {
          kind: 'net-latency',
          title: 'Mô phỏng Độ trễ truyền (L/R), Lan truyền (D/s) và MTU',
          lead: 'Kéo thanh kích thước dữ liệu, băng thông và khoảng cách để thấy vì sao nâng gói mạng nhanh không làm giảm ping tới server ở xa.',
        },
        body: [
          '<h2>Chuyển mạch gói và 4 tầng TCP/IP</h2><p>Điện thoại bàn xưa giữ riêng một đường truyền cho một cuộc gọi (chuyển mạch kênh). Internet dùng <b>chuyển mạch gói</b> (packet switching): mọi người dùng chung đường dây, dữ liệu cắt thành các gói đi xen kẽ nhau, tận dụng tối đa băng thông.</p><p>Để mỗi phần việc độc lập và thay thế được cho nhau, kiến trúc mạng chia thành <b>4 tầng TCP/IP</b> (tương ứng 7 tầng của mô hình OSI theo giáo trình chuẩn Kurose &amp; Ross):</p><div class="prose-table"><table><thead><tr><th>Tầng TCP/IP</th><th>Ánh xạ OSI</th><th>Đơn vị (PDU)</th><th>Giao thức &amp; vai trò chính</th></tr></thead><tbody><tr><td><b>4. Ứng dụng</b></td><td>Tầng 5–7</td><td>Thông điệp (Message)</td><td>HTTP, DNS, TLS, SMTP — ngôn ngữ của ứng dụng</td></tr><tr><td><b>3. Giao vận</b></td><td>Tầng 4</td><td>Đoạn (Segment / Datagram)</td><td>TCP, UDP, QUIC — đưa tới đúng cổng (port)</td></tr><tr><td><b>2. Mạng</b></td><td>Tầng 3</td><td>Gói tin (Packet)</td><td>IPv4, IPv6, ICMP — tìm đường đi qua nhiều mạng</td></tr><tr><td><b>1. Liên kết</b></td><td>Tầng 1–2</td><td>Khung (Frame)</td><td>Ethernet, Wi-Fi, ARP — truyền giữa hai máy kế nhau</td></tr></tbody></table></div><h2>Đóng gói (Encapsulation) và MTU</h2><p>Khi gửi đi, dữ liệu đi từ trên xuống dưới: mỗi tầng bọc thêm một <b>tiêu đề (header)</b> chứa địa chỉ và thông tin điều khiển của tầng đó. Bên nhận làm ngược lại: bóc từng lớp từ dưới lên. Trên mạng Ethernet chuẩn, kích thước tối đa mỗi khung (<b>MTU</b>) thường là <code>1500</code> byte; dữ liệu lớn hơn phải cắt thành nhiều gói, mỗi gói gánh thêm tiêu đề (ví dụ 20 byte IP + 20 byte TCP = 40 byte, nên tối đa chỉ chở <code>1460</code> byte dữ liệu).</p><h2>Bốn nguồn gây trễ và băng thông cổ chai</h2><ul><li><b>Trễ xử lý &amp; hàng đợi:</b> router đọc tiêu đề và xếp hàng chờ tới lượt đi khi mạng đông.</li><li><b>Trễ truyền (L / R):</b> thời gian đẩy <code>L</code> bit lên dây tốc độ <code>R</code> bit/giây. Phụ thuộc kích thước gói và băng thông.</li><li><b>Trễ lan truyền (D / s):</b> thời gian tín hiệu ánh sáng đi hết quãng đường <code>D</code> (cáp quang khoảng <code>200.000 km/s</code> = <code>200 km/ms</code>). Phụ thuộc khoảng cách địa lý.</li><li><b>RTT (Round-Trip Time):</b> thời gian một gói nhỏ đi tới đích rồi quay về.</li><li><b>Băng thông thực tế (Throughput):</b> trên một tuyến gồm nhiều chặng nối tiếp, tốc độ thật luôn bị giới hạn bởi <b>chặng yếu nhất</b> (cổ chai).</li></ul>',
        ],
        drills: [
          {
            ask: 'Thực hành tính đóng gói MTU và cổ chai băng thông:',
            context: 'Mạng Ethernet có MTU = 1500 byte, tiêu đề IP + TCP = 40 byte (mỗi gói chở tối đa 1460 byte dữ liệu).\nMột tuyến mạng gồm 3 chặng nối tiếp: 1000 Mbps -> 100 Mbps -> 500 Mbps.',
            fields: [
              { label: 'Gửi 3000 byte dữ liệu cần tách thành bao nhiêu gói?', placeholder: 'Ví dụ: 2', answer: '3', why: '1460 + 1460 + 80 = 3000 byte, nên cần 3 gói.' },
              { label: 'Tổng số byte thật sự chạy trên dây (dữ liệu + tiêu đề của cả 3 gói)?', placeholder: 'Ví dụ: 3000', answer: '3120', accept: ['3120 byte', '3120b'], why: '3000 + 3 × 40 = 3120 byte.' },
              { label: 'Băng thông thực tế (Mbps) của cả tuyến 3 chặng trên?', placeholder: 'Ví dụ: 500', answer: '100', accept: ['100 mbps'], why: 'Cổ chai nằm ở chặng nhỏ nhất: min(1000, 100, 500) = 100 Mbps.' },
            ],
            hint: 'Sức chở mỗi gói là 1500 - 40 = 1460 byte. Tổng byte trên dây = dữ liệu + số gói × 40. Băng thông toàn tuyến bằng tốc độ chặng nhỏ nhất.',
          },
        ],
      },
      {
        id: 'ethernet-arp', title: 'Mạng LAN: Ethernet, MAC, Switch và ARP',
        lead: 'Trước khi gói tin ra được Internet, nó phải đi tới đúng máy bên cạnh trong mạng nội bộ. Đó là việc của địa chỉ MAC, Switch và giao thức ARP.',
        lab: {
          kind: 'net-switch',
          title: 'Mô phỏng Ethernet Switch tự học bảng MAC',
          lead: 'Thử gửi khung từ Máy A → B, rồi từ B → A và gửi Broadcast để xem Switch tự điền bảng MAC và chuyển từ FLOOD sang đẩy thẳng đúng cổng.',
        },
        body: [
          '<h2>Địa chỉ MAC và khung Ethernet</h2><p>Mỗi card mạng (Wi-Fi hoặc dây LAN) được nhà sản xuất khắc sẵn một <b>địa chỉ MAC</b> dài 48 bit, viết thành 6 cặp số thập lục phân như <code>A4:83:E7:10:2B:9F</code> (3 byte đầu là mã hãng sản xuất OUI, 3 byte sau là số seri thiết bị). Khác với IP có thể đổi khi sang mạng khác, MAC gắn với phần cứng.</p><p>Ở tầng Liên kết, dữ liệu bọc trong một <b>khung Ethernet</b> gồm: MAC đích, MAC nguồn, EtherType (cho biết bên trong là IPv4 hay ARP), phần dữ liệu (46–1500 byte) và mã kiểm lỗi <b>FCS (CRC-32)</b> ở cuối để loại bỏ khung bị nhiễu trên dây.</p><h2>Switch tự học bảng MAC</h2><p>Hub đời cũ nhận khung vào một cổng là phát tràn ra mọi cổng khác. <b>Ethernet Switch</b> thông minh hơn: nó giữ một bảng ánh xạ <code>MAC -&gt; số cổng</code>.</p><ol><li>Hễ có khung đi vào cổng <code>p</code> từ <code>MAC nguồn</code>, Switch ghi nhớ <code>MAC nguồn -&gt; cổng p</code>.</li><li>Nếu <code>MAC đích</code> là địa chỉ quảng bá <code>FF:FF:FF:FF:FF:FF</code> hoặc chưa có trong bảng, Switch gửi ra mọi cổng còn lại (<b>FLOOD</b>).</li><li>Nếu <code>MAC đích</code> đã biết ở đúng cổng vào <code>p</code>, Switch bỏ qua (<b>DROP</b>). Ngược lại, đẩy thẳng ra đúng cổng đích (<b>PORT X</b>).</li></ol><h2>ARP (RFC 826): cầu nối từ IP sang MAC</h2><p>Ứng dụng biết IP đích, nhưng dây LAN cần MAC đích. Khi cần gửi cho một IP trong cùng mạng, máy phát tin <b>ARP Request</b> tới <code>FF:FF:FF:FF:FF:FF</code>: <i>"Ai đang giữ IP 192.168.1.1?"</i>. Máy đúng IP trả lời <b>ARP Reply</b> kèm MAC của mình, rồi máy hỏi lưu vào <b>ARP Cache</b> vài phút.</p><p><b>Điểm dễ nhầm:</b> khi laptop ở nhà gửi gói tin tới <code>8.8.8.8</code>, <b>IP đích</b> giữ nguyên là <code>8.8.8.8</code> suốt hành trình, nhưng <b>MAC đích</b> của khung Ethernet rời khỏi laptop là <b>MAC của Router nhà bạn</b> (Default Gateway). Qua mỗi router, khung Ethernet cũ bị bóc và bọc lại bằng cặp MAC của chặng kế tiếp.</p>',
        ],
        drills: [
          {
            ask: 'Một Ethernet Switch mới khởi động (bảng MAC đang trống) nhận lần lượt 4 khung sau. Chọn hành động đúng của Switch ở từng bước:',
            context: 'Khung 1: vào Cổng 1 | Nguồn AA -> Đích BB\nKhung 2: vào Cổng 2 | Nguồn BB -> Đích AA\nKhung 3: vào Cổng 1 | Nguồn AA -> Đích BB\nKhung 4: vào Cổng 1 | Nguồn CC -> Đích AA',
            fields: [
              { label: 'Khung 1 (Cổng 1: AA -> BB)', options: ['FLOOD', 'PORT 1', 'PORT 2', 'DROP'], answer: 'FLOOD', why: 'Học AA -> Cổng 1; chưa biết BB nên phải FLOOD.' },
              { label: 'Khung 2 (Cổng 2: BB -> AA)', options: ['FLOOD', 'PORT 1', 'PORT 2', 'DROP'], answer: 'PORT 1', why: 'Học BB -> Cổng 2; đã biết AA ở Cổng 1 nên đẩy thẳng PORT 1.' },
              { label: 'Khung 3 (Cổng 1: AA -> BB)', options: ['FLOOD', 'PORT 1', 'PORT 2', 'DROP'], answer: 'PORT 2', why: 'Đã học BB ở Cổng 2 từ khung trước nên đẩy thẳng PORT 2.' },
              { label: 'Khung 4 (Cổng 1: CC -> AA)', options: ['FLOOD', 'PORT 1', 'PORT 2', 'DROP'], answer: 'DROP', why: 'Đích AA nằm cùng Cổng 1 với nguồn CC nên Switch lọc bỏ (DROP).' },
            ],
            hint: 'Switch luôn học cổng của MAC nguồn trước, sau đó mới tra bảng cho MAC đích. Nếu đích ở cùng cổng vào thì DROP.',
          },
        ],
      },
      {
        id: 'ip', title: 'Địa chỉ IP, CIDR, Subnetting và NAT',
        lead: 'Muốn gửi thư thì cần địa chỉ. Trên mạng, địa chỉ đó là IP, gồm hai phần: đang ở mạng con nào (prefix), và là máy nào trong mạng đó (host).',
        lab: {
          kind: 'net-cidr',
          title: 'Máy tính IPv4 CIDR & Subnetting trực quan',
          lead: 'Nhập bất kỳ địa chỉ IPv4 nào và kéo thanh /n để nhìn trực tiếp 32 bit chia phần mạng – phần máy, Network ID, Broadcast và số host dùng được.',
        },
        body: [
          '<h2>IPv4 32 bit và ký hiệu CIDR /n</h2><p>IPv4 như <code>192.168.1.130</code> là bốn số từ 0 tới 255, mỗi số 8 bit. Chuẩn <b>CIDR (RFC 4632)</b> gắn thêm hậu tố <code>/n</code> để chỉ <code>n</code> bit đầu là phần mạng, <code>32 - n</code> bit còn lại đánh số máy. Mạng <code>/n</code> có tổng cộng <code>2^(32 - n)</code> địa chỉ; trừ địa chỉ đầu tiên (<b>Network ID</b>, toàn bit host = 0) và địa chỉ cuối (<b>Broadcast</b>, toàn bit host = 1) còn lại <code>2^(32 - n) - 2</code> máy dùng được.</p><div class="prose-table"><table><thead><tr><th>CIDR</th><th>Subnet Mask</th><th>Số địa chỉ</th><th>Máy dùng được</th><th>Hay gặp ở đâu</th></tr></thead><tbody><tr><td><code>/8</code></td><td>255.0.0.0</td><td>16.777.216</td><td>16.777.214</td><td>Mạng nội bộ lớn <code>10.0.0.0/8</code></td></tr><tr><td><code>/16</code></td><td>255.255.0.0</td><td>65.536</td><td>65.534</td><td>VPC cloud, trường đại học</td></tr><tr><td><code>/24</code></td><td>255.255.255.0</td><td>256</td><td>254</td><td>Mạng LAN gia đình, văn phòng nhỏ</td></tr><tr><td><code>/26</code></td><td>255.255.255.192</td><td>64</td><td>62</td><td>Tách 1 mạng /24 thành 4 phòng ban</td></tr><tr><td><code>/30</code></td><td>255.255.255.252</td><td>4</td><td>2</td><td>Đường nối điểm-điểm giữa 2 router</td></tr><tr><td><code>/32</code></td><td>255.255.255.255</td><td>1</td><td>1</td><td>Chỉ đích danh đúng 1 máy trong firewall</td></tr></tbody></table></div><h2>Cách tính nhanh Subnet bằng bước nhảy (Block Size)</h2><p>Với mạng <code>/26</code>: octet thứ tư có <code>32 - 26 = 6</code> bit host nên mỗi mạng con dài <code>2^6 = 64</code> địa chỉ. Vậy dải <code>192.168.1.0/24</code> chia gọn thành 4 mạng con: <code>.0–.63</code>, <code>.64–.127</code>, <code>.128–.191</code>, <code>.192–.255</code>. Nhìn phát biết ngay <code>192.168.1.130/26</code> nằm ở mạng <code>192.168.1.128</code>, Broadcast là <code>192.168.1.191</code>!</p><h2>Địa chỉ riêng (RFC 1918), NAT/PAT và IPv6</h2><ul><li><b>Ba dải IP riêng:</b> <code>10.0.0.0/8</code>, <code>172.16.0.0/12</code> (<code>172.16.x.x</code> tới <code>172.31.x.x</code>), và <code>192.168.0.0/16</code>. Ngoài ra <code>127.0.0.0/8</code> (loopback) luôn trỏ về chính máy mình.</li><li><b>NAT và PAT:</b> IP riêng không đi thẳng ra Internet được. Router nhà bạn dùng <b>PAT (Port Address Translation)</b> đổi cặp <code>(IP riêng, cổng nguồn)</code> thành <code>(IP công cộng, cổng tạm)</code> rồi ghi vào bảng phiên để dịch ngược khi gói trả lời quay về.</li><li><b>IPv6:</b> IPv4 chỉ có ~4,3 tỉ địa chỉ và đã cạn. IPv6 dùng <b>128 bit</b> viết bằng 8 nhóm hex (ví dụ <code>2001:db8::1</code>), đủ cấp địa chỉ công cộng cho mọi thiết bị mà không cần NAT.</li></ul>',
        ],
        drills: [
          {
            ask: 'Phân tích địa chỉ mạng con <code>192.168.10.130/26</code> (thử tự tính nhẩm rồi kiểm tra bằng công cụ phía trên nếu cần):',
            fields: [
              { label: 'Network ID (địa chỉ mạng)', placeholder: 'Ví dụ: 192.168.10.0', answer: '192.168.10.128', why: 'Mạng /26 có bước nhảy 64 (0, 64, 128, 192); 130 nằm trong khối 128–191.' },
              { label: 'Địa chỉ Broadcast', placeholder: 'Ví dụ: 192.168.10.255', answer: '192.168.10.191', why: 'Địa chỉ cuối của khối 128–191 là 191.' },
              { label: 'Số máy (host) tối đa dùng được', placeholder: 'Ví dụ: 254', answer: '62', why: '64 - 2 (trừ Network ID và Broadcast) = 62.' },
              { label: '192.168.10.130 và 192.168.10.200 có cùng mạng /26 không?', options: ['Có (cùng mạng)', 'Không (khác mạng)'], answer: 'Không (khác mạng)', why: '.130 ở khối 128–191 còn .200 ở khối 192–255 nên phải đi qua router.' },
            ],
            hint: '32 - 26 = 6 bit host -> mỗi khối 2^6 = 64 địa chỉ: 0–63, 64–127, 128–191, 192–255.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 2 — Định tuyến, Giao vận và Kiểm soát tắc nghẽn',
    text: 'Cách router chọn lối đi bằng Longest Prefix Match, cơ chế tin cậy của TCP, kiểm soát tắc nghẽn và Socket.',
    lessons: [
      {
        id: 'dinh-tuyen', title: 'Định tuyến, Longest Prefix Match và ICMP',
        lead: 'Gói tin từ Việt Nam sang server ở Singapore đi qua cả chục router. Mỗi router chỉ nhìn địa chỉ đích, tra bảng định tuyến trong vài nano-giây rồi đẩy tiếp.',
        lab: {
          kind: 'net-lpm',
          title: 'Mô phỏng Bảng định tuyến Router (Longest Prefix Match)',
          lead: 'Nhập hoặc bấm chọn các IP đích để xem tuyến nào khớp và tuyến nào có tiền tố dài nhất giành chiến thắng.',
        },
        body: [
          '<h2>Chuyển tiếp (Forwarding) và Định tuyến (Routing)</h2><ul><li><b>Forwarding (mặt phẳng dữ liệu):</b> gói tin vừa tới cổng vào, router tra <b>bảng định tuyến</b> và đẩy ra đúng cổng ra ngay lập tức.</li><li><b>Routing (mặt phẳng điều khiển):</b> các router trao đổi bản đồ với nhau để xây dựng bảng định tuyến đó.</li></ul><h2>Quy tắc Longest Prefix Match (LPM)</h2><p>Một địa chỉ IP đích có thể khớp đồng thời nhiều dòng trong bảng định tuyến (ví dụ vừa khớp <code>0.0.0.0/0</code>, vừa khớp <code>10.0.0.0/8</code>, vừa khớp <code>10.0.1.0/24</code>). Router luôn chọn tuyến có <b>tiền tố dài nhất (cụ thể nhất)</b>. Dòng <code>0.0.0.0/0</code> gọi là <b>Default Gateway</b> — chỉ dùng khi không khớp tuyến nào cụ thể hơn.</p><h2>OSPF và BGP: bên trong và giữa các nhà mạng</h2><ul><li><b>OSPF:</b> chạy bên trong một tổ chức hoặc một nhà mạng (Autonomous System — AS), dùng thuật toán Dijkstra tìm đường ngắn nhất theo chi phí/băng thông.</li><li><b>BGP:</b> "keo dán" của toàn bộ Internet, trao đổi tuyến giữa các AS (VNPT, Viettel, Cloudflare, Google...). BGP chọn đường dựa trên <b>chính sách kinh doanh và số chặng AS</b>, không chỉ thuần túy đường ngắn nhất.</li></ul><h2>TTL và ICMP: bí mật của ping và traceroute</h2><p>Mỗi gói IPv4 mang số đếm <b>TTL (Time To Live)</b>, thường bắt đầu từ 64 hoặc 128. Qua mỗi router, TTL giảm 1; chạm 0 thì router hủy gói và gửi <b>ICMP Time Exceeded</b> (RFC 792) để chặn vòng lặp vô tận.</p><ul><li><code>ping</code> gửi <b>ICMP Echo Request</b> và đo thời gian nhận <b>Echo Reply</b> (RTT).</li><li><code>traceroute</code> cố tình gửi gói với <code>TTL = 1, 2, 3...</code> — mỗi router dọc đường trừ TTL về 0 sẽ báo lỗi ngược về, nhờ đó lộ diện từng chặng một. Nếu thấy <code>* * *</code> ở giữa mà các chặng sau vẫn hiện, đó chỉ là router ở chặng đó tắt phản hồi ICMP, không phải đứt mạng.</li></ul>',
        ],
        drills: [
          {
            ask: 'Dựa vào bảng định tuyến dưới đây, chọn đúng cổng ra theo quy tắc <b>Longest Prefix Match</b> cho 4 gói tin:',
            context: '0.0.0.0/0      -> wan\n10.0.0.0/8     -> corp\n10.0.1.0/24    -> lan1\n10.0.1.128/25  -> dmz',
            fields: [
              { label: 'Gói tin đích 10.0.1.200', options: ['wan', 'corp', 'lan1', 'dmz'], answer: 'dmz', why: 'Khớp cả /0, /8, /24 và /25 (128–255); tiền tố /25 dài nhất nên chọn dmz.' },
              { label: 'Gói tin đích 10.0.1.50', options: ['wan', 'corp', 'lan1', 'dmz'], answer: 'lan1', why: '50 < 128 nên không khớp /25; khớp dài nhất là 10.0.1.0/24 -> lan1.' },
              { label: 'Gói tin đích 10.5.0.1', options: ['wan', 'corp', 'lan1', 'dmz'], answer: 'corp', why: 'Chỉ khớp /0 và /8; chọn 10.0.0.0/8 -> corp.' },
              { label: 'Gói tin đích 8.8.8.8', options: ['wan', 'corp', 'lan1', 'dmz'], answer: 'wan', why: 'Không khớp nhánh 10.x nào, đi ra Default Gateway 0.0.0.0/0 -> wan.' },
            ],
            hint: '10.0.1.128/25 chứa dải từ 10.0.1.128 tới 10.0.1.255. Luôn chọn dòng khớp có số /n lớn nhất.',
          },
        ],
      },
      {
        id: 'tcp-udp', title: 'TCP, UDP và Cổng (Port)',
        lead: 'Tầng IP chỉ hứa cố gắng giao gói tin: có thể mất, trùng, tới sai thứ tự. TCP sửa trọn gói những chuyện đó. UDP thì không, và trong nhiều tình huống chính sự tối giản đó lại là lợi thế.',
        lab: {
          kind: 'net-tcp',
          title: 'Mô phỏng Ghép gói sai thứ tự & số ACK của TCP',
          lead: 'Bật/tắt các gói TCP đã tới bên nhận để xem bộ đệm giữ gói đến sớm và yêu cầu gửi lại gói còn thiếu.',
        },
        body: [
          '<h2>Cổng (Port) và bộ bốn nhận diện kết nối</h2><p>IP đưa gói tin tới đúng máy, còn <b>cổng (port, từ 0 tới 65535)</b> đưa tới đúng chương trình đang chạy trên máy đó. Một kết nối TCP được hệ điều hành nhận diện duy nhất bởi bộ bốn <code>(IP nguồn, cổng nguồn, IP đích, cổng đích)</code> — nhờ vậy một server web mở đúng một cổng <code>443</code> vẫn phục vụ cùng lúc hàng chục nghìn người dùng.</p><div class="prose-table"><table><thead><tr><th>Cổng chuẩn</th><th>Giao thức</th><th>Dùng cho việc gì</th></tr></thead><tbody><tr><td><code>22</code></td><td>TCP</td><td>SSH — điều khiển máy chủ từ xa</td></tr><tr><td><code>53</code></td><td>UDP / TCP</td><td>DNS — phân giải tên miền</td></tr><tr><td><code>80 / 443</code></td><td>TCP / QUIC</td><td>HTTP và HTTPS (web, REST API)</td></tr><tr><td><code>3306 / 5432</code></td><td>TCP</td><td>MySQL và PostgreSQL</td></tr><tr><td><code>6379</code></td><td>TCP</td><td>Redis cache</td></tr></tbody></table></div><h2>TCP (RFC 9293): tin cậy từng byte</h2><ul><li><b>Bắt tay 3 bước:</b> Client gửi <code>SYN</code> → Server đáp <code>SYN-ACK</code> → Client chốt <code>ACK</code>. Tốn 1 lượt RTT để hai bên đồng bộ số thứ tự khởi đầu trước khi truyền dữ liệu.</li><li><b>Đánh số &amp; xác nhận (SEQ / ACK):</b> bên nhận sắp xếp lại gói đến sai thứ tự, lọc bỏ gói trùng và báo đã nhận liền mạch tới đâu. Không thấy ACK thì bên gửi tự gửi lại.</li><li><b>Đóng kết nối 4 bước:</b> hai chiều đóng độc lập bằng <code>FIN</code> và <code>ACK</code>. Bên chủ động đóng giữ trạng thái <code>TIME_WAIT</code> trong giây lát để gói trễ từ kết nối cũ không lạc vào kết nối mới.</li></ul><h2>UDP: nhẹ, nhanh, không trạng thái</h2><p>Phần tiêu đề UDP chỉ dài <b>8 byte</b> (so với tối thiểu 20 byte của TCP), không bắt tay, không gửi lại. Trong cuộc gọi video (WebRTC) hay game bắn súng, gói âm thanh trễ 2 giây đã vô nghĩa — gửi lại chỉ làm giật thêm. DNS và <b>QUIC (nền tảng HTTP/3)</b> cũng chạy trên UDP.</p><p>Mỗi lần mở kết nối TCP mới tới server xa tốn ít nhất 1 RTT bắt tay; vì vậy hệ thống thực tế luôn tái sử dụng kết nối sẵn có qua <b>HTTP Keep-Alive</b> và <b>Connection Pool</b>.</p>',
        ],
        drills: [
          {
            ask: 'Thực hành ghép luồng TCP và tra cổng dịch vụ chuẩn:',
            context: 'Bên nhận TCP nhận được 4 gói tin theo thứ tự: (#0: "Xin "), (#2: "ban"), (#0: "Xin "), (#3: "!"). Gói #1 bị rơi giữa đường.',
            fields: [
              { label: 'Ứng dụng phía trên hiện đọc được chuỗi liền mạch nào?', placeholder: 'Ví dụ: Xin chao', answer: 'Xin', accept: ['"Xin "', 'Xin '], why: 'Gói #0 trùng bị bỏ; gói #2 và #3 phải nằm chờ trong buffer vì thiếu #1 nên ứng dụng chỉ nhận được gói #0.' },
              { label: 'Bên nhận gửi ACK đòi lại gói số mấy?', placeholder: 'Ví dụ: 2', answer: '1', accept: ['#1', 'goi 1', 'gói 1'], why: 'TCP dùng Cumulative ACK: luôn báo số thứ tự gói đầu tiên còn thiếu (#1).' },
              { label: 'Cổng mặc định của dịch vụ HTTPS và SSH lần lượt là?', options: ['80 và 21', '443 và 22', '443 và 53', '8080 và 22'], answer: '443 và 22', why: 'HTTPS chạy cổng 443, SSH chạy cổng 22.' },
            ],
            hint: 'TCP chỉ giao dữ liệu liền mạch từ đầu tới trước chỗ bị khuyết. Gói đến sau chỗ khuyết được giữ lại trong bộ đệm.',
          },
        ],
      },
      {
        id: 'tac-nghen-tcp', title: 'Kiểm soát luồng, Tắc nghẽn TCP và Socket',
        lead: 'Gửi quá nhanh làm tràn bộ nhớ người nhận, hoặc làm tắc nghẽn router giữa đường. TCP điều chỉnh nhịp gửi tự động bằng hai cửa sổ riêng biệt.',
        lab: {
          kind: 'net-cwnd',
          title: 'Mô phỏng Cửa sổ tắc nghẽn TCP (Slow Start & AIMD)',
          lead: 'Bấm + ACK nhiều lần để thấy cwnd tăng gấp đôi (Slow Start) rồi tăng tuyến tính (+1), sau đó thử bấm 3 Duplicate ACK và Timeout để xem biểu đồ răng cưa.',
        },
        body: [
          '<h2>Hai bài toán dễ nhầm: Flow Control và Congestion Control</h2><ul><li><b>Kiểm soát luồng (Flow Control — <code>rwnd</code>):</b> bảo vệ <b>bên nhận</b>. Trong mỗi gói ACK, bên nhận báo còn trống bao nhiêu byte bộ đệm (receive window <code>rwnd</code>) để bên gửi không bơm tràn.</li><li><b>Kiểm soát tắc nghẽn (Congestion Control — <code>cwnd</code>):</b> bảo vệ <b>đường mạng chung</b>. Bên gửi tự duy trì cửa sổ tắc nghẽn <code>cwnd</code> ước lượng sức chịu đựng của các router dọc đường.</li></ul><p>Lượng dữ liệu đang bay trên mạng chưa có ACK không bao giờ vượt quá <code>min(rwnd, cwnd)</code>.</p><h2>Slow Start và AIMD (RFC 5681)</h2><p>Khi mới kết nối, TCP chưa biết đường mạng rộng bao nhiêu nên dò từng nhịp:</p><ol><li><b>Khởi động chậm (Slow Start):</b> bắt đầu từ <code>cwnd = 1</code> MSS, mỗi lượt nhận đủ ACK thì <b>nhân đôi</b> (<code>1 -&gt; 2 -&gt; 4 -&gt; 8</code>) cho tới khi chạm ngưỡng <code>ssthresh</code>.</li><li><b>Tránh tắc nghẽn (Congestion Avoidance — AIMD):</b> qua ngưỡng <code>ssthresh</code>, mỗi RTT chỉ <b>tăng cộng thêm 1</b> (Additive Increase: <code>8 -&gt; 9 -&gt; 10...</code>) để dò nhẹ nhàng.</li><li><b>Khi phát hiện mất gói (Multiplicative Decrease):</b><ul><li><b>3 Duplicate ACK</b> (mạng vẫn chạy, chỉ rớt lẻ 1 gói): hạ ngưỡng <code>ssthresh = cwnd / 2</code> (làm tròn xuống, tối thiểu 1) và cắt đôi <code>cwnd = ssthresh</code> (Fast Recovery).</li><li><b>Timeout</b> (mất hút, tắc nghẽn nặng): hạ <code>ssthresh = cwnd / 2</code> và đặt lại <code>cwnd = 1</code> để dò lại từ đầu.</li></ul></li></ol><p>Linux hiện đại còn dùng <b>CUBIC</b> và <b>BBR</b> (của Google, đo trực tiếp băng thông và RTT thay vì chờ mất gói mới giảm tốc).</p><h2>Socket API: cánh cửa nối ứng dụng với tầng TCP/IP</h2><p>Theo <i>Beej\'s Guide</i>, hệ điều hành gói toàn bộ tầng mạng sau vài lời gọi chuẩn gọi là <b>Socket</b>: phía Server đi theo 5 bước <code>socket -&gt; bind -&gt; listen -&gt; accept -&gt; recv/send</code>; phía Client chỉ cần <code>socket -&gt; connect -&gt; send/recv</code>.</p>',
        ],
        drills: [
          {
            ask: 'Một kết nối TCP bắt đầu với <code>cwnd = 1</code> và <code>ssthresh = 8</code>. Tính giá trị <code>cwnd</code> sau các sự kiện liên tiếp sau:',
            context: 'Ban đầu: cwnd = 1, ssthresh = 8\nRTT 1: ACK  -> RTT 2: ACK  -> RTT 3: ACK  -> RTT 4: ACK\nRTT 5: 3 Duplicate ACK\nRTT 6: Timeout',
            fields: [
              { label: 'cwnd sau RTT 3 (sau 3 lượt ACK đầu tiên)', placeholder: 'Số nguyên', answer: '8', why: 'Slow Start nhân đôi: 1 -> 2 -> 4 -> 8.' },
              { label: 'cwnd sau RTT 4 (thêm 1 lượt ACK nữa)', placeholder: 'Số nguyên', answer: '9', why: 'Đã chạm ngưỡng ssthresh = 8 nên chuyển sang tăng tuyến tính: 8 + 1 = 9.' },
              { label: 'cwnd sau RTT 5 (gặp 3 Duplicate ACK)', placeholder: 'Số nguyên', answer: '4', why: 'Fast Recovery cắt đôi lấy phần nguyên: ssthresh = cwnd = floor(9 / 2) = 4.' },
              { label: 'cwnd sau RTT 6 (gặp Timeout)', placeholder: 'Số nguyên', answer: '1', why: 'Timeout luôn kéo cwnd về 1 (đồng thời ssthresh = 2) để khởi động chậm lại.' },
            ],
            hint: 'Dưới ssthresh thì nhân đôi; từ ssthresh trở đi thì cộng 1; gặp 3 Duplicate ACK thì chia đôi lấy phần nguyên; gặp Timeout thì về 1.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 3 — Tầng Ứng dụng và Giao thức Web',
    text: 'Hệ thống tên miền DNS, HTTP/1.1, REST, Caching, HTTP/2, HTTP/3 (QUIC), WebSocket và Server-Sent Events.',
    lessons: [
      {
        id: 'dns', title: 'DNS: Hệ thống tên miền phân cấp',
        lead: 'Người nhớ tên, máy cần số. DNS là cuốn danh bạ phân tán lớn nhất hành tinh, chia tầng từ gốc xuống tới từng tên miền.',
        lab: {
          kind: 'net-dns',
          title: 'Mô phỏng DNS Resolver & Bộ nhớ đệm TTL',
          lead: 'Bấm hỏi các tên miền và tua đồng hồ +20s / +60s để thấy khi nào trúng Cache HIT (2 ms) và khi nào hết TTL phải hỏi lại server gốc.',
        },
        body: [
          '<h2>Truy vấn đệ quy và truy vấn lặp (RFC 1035)</h2><ol><li>Trình duyệt và hệ điều hành kiểm tra bộ nhớ đệm (cache) cục bộ và tệp <code>hosts</code> trước.</li><li>Không có thì gửi <b>truy vấn đệ quy (Recursive Query)</b> tới máy phân giải (Resolver của nhà mạng, hoặc <code>1.1.1.1</code>, <code>8.8.8.8</code>): <i>"Tìm hộ tôi kết quả cuối cùng luôn"</i>.</li><li>Resolver thực hiện <b>truy vấn lặp (Iterative Query)</b> đi hỏi lần lượt: <b>Root Server (.)</b> → <b>TLD Server (.vn, .com)</b> → <b>Authoritative Name Server</b> giữ dữ liệu gốc của tên miền đó.</li><li>Kết quả được nhớ lại trong đúng thời gian <b>TTL (Time To Live)</b> tính bằng giây. Cả câu trả lời "không tồn tại" (<code>NXDOMAIN</code>) cũng có thể được cache tạm (Negative Caching).</li></ol><p>Vì các Resolver giữ cache theo TTL, trước khi chuyển server sang IP mới hãy <b>hạ TTL xuống thấp (ví dụ 60 giây) trước một ngày</b> để lúc đổi xong người dùng sang máy mới ngay.</p><h2>Các loại bản ghi DNS cần thuộc</h2><div class="prose-table"><table><thead><tr><th>Loại</th><th>Ý nghĩa</th><th>Ví dụ &amp; lưu ý thực tế</th></tr></thead><tbody><tr><td><code>A / AAAA</code></td><td>Tên miền → IPv4 / IPv6</td><td><code>shop.vn -&gt; 203.0.113.10</code></td></tr><tr><td><code>CNAME</code></td><td>Bí danh trỏ sang tên miền khác</td><td><code>www.shop.vn -&gt; shop.vn</code> (không đặt ở tên gốc apex)</td></tr><tr><td><code>MX</code></td><td>Máy chủ nhận email (kèm độ ưu tiên)</td><td>Số ưu tiên nhỏ hơn được thử trước</td></tr><tr><td><code>NS</code></td><td>Máy chủ quản lý vùng DNS của tên miền</td><td>Trỏ sang Cloudflare / Route 53</td></tr><tr><td><code>TXT</code></td><td>Chuỗi văn bản tự do</td><td>Xác minh chủ sở hữu, chống giả mail (SPF, DKIM, DMARC)</td></tr></tbody></table></div><p>DNS truyền thống đi bằng chữ rõ qua UDP cổng 53 nên dễ bị nghe lén hoặc giả mạo. Hai lá chắn hiện đại là <b>DoH / DoT</b> (mã hóa truy vấn DNS qua HTTPS/TLS) và <b>DNSSEC</b> (ký số bản ghi để chống tráo IP).</p>',
        ],
        drills: [
          {
            ask: 'Thực hành truy vết chuỗi bản ghi CNAME và tính hết hạn TTL của DNS Cache:',
            context: 'Bảng bản ghi DNS:\n  shop.vn      A      203.0.113.10   (TTL = 60s)\n  www.shop.vn  CNAME  shop.vn\n  m.shop.vn    CNAME  www.shop.vn\n\nLịch sử hỏi shop.vn tại Resolver (ban đầu cache trống): t = 0s, t = 25s, t = 59s, t = 60s.',
            fields: [
              { label: 'Phân giải m.shop.vn cuối cùng ra địa chỉ IP nào?', placeholder: 'a.b.c.d', answer: '203.0.113.10', why: 'Đi theo chuỗi m.shop.vn -> www.shop.vn -> shop.vn -> 203.0.113.10.' },
              { label: 'Trong 4 lượt hỏi shop.vn (0s, 25s, 59s, 60s), có mấy lần phải hỏi server gốc (Cache MISS)?', placeholder: 'Số nguyên', answer: '2', why: 'Lần t=0s MISS (lưu hạn 0+60=60s); t=25s và t=59s HIT; tới t=60s vừa hết hạn nên MISS lần 2.' },
              { label: 'Muốn chứng minh quyền sở hữu tên miền hoặc khai báo SPF chống giả email, ta tạo bản ghi loại nào?', options: ['A', 'CNAME', 'MX', 'TXT'], answer: 'TXT', why: 'Bản ghi TXT dùng cho xác minh tên miền và cấu hình bảo mật email SPF/DKIM/DMARC.' },
            ],
            hint: 'Đi theo CNAME cho tới khi gặp bản ghi A. Với TTL = 60s lưu ở t = 0s, cache còn hạn khi t < 60s.',
          },
        ],
      },
      {
        id: 'http', title: 'HTTP: Request, Response, REST và Caching',
        lead: 'Trình duyệt và server nói chuyện bằng khuôn mẫu rõ ràng chuẩn RFC 9110. Đọc thông HTTP là nền tảng để xây và gỡ lỗi mọi web API.',
        lab: {
          kind: 'net-http',
          title: 'Mô phỏng HTTP Caching với ETag và 304 Not Modified',
          lead: 'Bấm gửi GET 2 lần liên tiếp để xem trình duyệt tự đính kèm If-None-Match và server trả 304 (0 byte thân), rồi thử đổi phiên bản tệp trên server.',
        },
        body: [
          '<h2>Cấu trúc một yêu cầu và phản hồi HTTP/1.1</h2><p>Gói tin HTTP gồm 3 phần: <b>dòng đầu</b> (phương thức + đường dẫn + phiên bản, hoặc mã trạng thái ở phản hồi), <b>các dòng tiêu đề (headers)</b> dạng <code>Tên: giá trị</code> không phân biệt chữ hoa chữ thường, một <b>dòng trống</b> ngăn cách, và <b>phần thân (body)</b>.</p><pre class="drill-ctx">GET /tim?q=ca+phe&amp;trang=2 HTTP/1.1\nHost: quan.vn\nAccept: application/json\n\n(dòng trống kết thúc phần header)</pre><h2>Phương thức: Safe và Idempotent</h2><div class="prose-table"><table><thead><tr><th>Phương thức</th><th>Việc làm</th><th>Safe (chỉ đọc)</th><th>Idempotent (gọi lặp vẫn y nguyên)</th></tr></thead><tbody><tr><td><code>GET</code></td><td>Đọc tài nguyên</td><td>Có</td><td>Có</td></tr><tr><td><code>POST</code></td><td>Tạo mới / gửi lệnh</td><td>Không</td><td><b>Không</b> (gọi 2 lần dễ tạo 2 đơn)</td></tr><tr><td><code>PUT</code></td><td>Thay thế toàn bộ</td><td>Không</td><td>Có</td></tr><tr><td><code>PATCH</code></td><td>Sửa một phần</td><td>Không</td><td>Tùy thiết kế</td></tr><tr><td><code>DELETE</code></td><td>Xóa tài nguyên</td><td>Không</td><td>Có</td></tr></tbody></table></div><h2>Mã trạng thái: nhìn chữ số đầu tiên</h2><ul><li><b>2xx</b> thành công: <code>200 OK</code>, <code>201 Created</code>, <code>204 No Content</code></li><li><b>3xx</b> điều hướng &amp; cache: <code>301</code> (chuyển vĩnh viễn), <code>302</code> (tạm thời), <code>304 Not Modified</code></li><li><b>4xx</b> lỗi phía gọi: <code>400</code> (sai dữ liệu), <code>401</code> (chưa đăng nhập), <code>403</code> (không đủ quyền), <code>404</code>, <code>409</code> (xung đột), <code>429</code> (gọi quá nhanh)</li><li><b>5xx</b> lỗi phía server: <code>500</code>, <code>502 Bad Gateway</code>, <code>503 Service Unavailable</code>, <code>504 Gateway Timeout</code></li></ul><h2>Trạng thái phiên và HTTP Caching</h2><p>HTTP vốn <b>không nhớ trạng thái (stateless)</b>. Để nhớ người dùng đã đăng nhập, server dùng <b>Cookie</b> (gắn cờ <code>HttpOnly</code> chống JS đọc trộm, <code>Secure</code> chỉ đi qua HTTPS, <code>SameSite</code> chống CSRF) hoặc token trong header <code>Authorization: Bearer ...</code>.</p><p>Để tải trang nhanh mà không tốn băng thông tải lại ảnh/JS cũ, server gửi <code>Cache-Control: max-age=3600</code> kèm mã dấu vân tay <code>ETag</code>. Hết hạn, trình duyệt gửi <code>If-None-Match: &lt;ETag&gt;</code>; nếu tệp chưa đổi, server chỉ trả <code>304 Not Modified</code> rỗng thân thay vì gửi lại cả megabyte.</p>',
        ],
        drills: [
          {
            ask: 'Đọc các tình huống API thực tế dưới đây và chọn đúng mã trạng thái HTTP cùng tính chất phương thức:',
            fields: [
              { label: 'Khách gọi API gửi quá 1000 request/phút bị hệ thống giới hạn tốc độ (Rate Limit) -> trả mã nào?', options: ['400', '403', '429', '503'], answer: '429', why: '429 Too Many Requests là mã chuẩn cho giới hạn tần suất gọi.' },
              { label: 'Khách tạo thành công một đơn hàng mới qua POST /don -> mã chuẩn nhất là?', options: ['200', '201', '204', '301'], answer: '201', why: '201 Created báo tài nguyên mới đã được tạo thành công.' },
              { label: 'Phương thức nào KHÔNG có tính Idempotent (gửi lại khi rớt mạng dễ tạo trùng dữ liệu)?', options: ['GET', 'POST', 'PUT', 'DELETE'], answer: 'POST', why: 'POST tạo bản ghi mới mỗi lần gọi, khác với GET/PUT/DELETE.' },
              { label: 'Cờ nào trên Cookie ngăn JavaScript trên trang đọc trộm cookie khi dính lỗi XSS?', options: ['HttpOnly', 'Max-Age', 'Path'], answer: 'HttpOnly', why: 'HttpOnly khóa document.cookie không cho JS truy cập.' },
            ],
            hint: 'Nhìn nhóm mã 2xx (thành công), 4xx (lỗi người gọi), 5xx (lỗi server) và bảng Safe / Idempotent ngay phía trên.',
          },
        ],
      },
      {
        id: 'http2-http3-realtime', title: 'HTTP/2, HTTP/3 (QUIC), WebSocket và SSE',
        lead: 'Web hiện đại tải hàng chục tài nguyên cùng lúc và đẩy dữ liệu theo thời gian thực. Hiểu ba thế hệ HTTP cùng WebSocket/SSE giúp chọn đúng công cụ ngay từ đầu.',
        lab: {
          kind: 'net-h2h3',
          title: 'Mô phỏng Nghẽn đầu hàng (Head-of-Line Blocking): HTTP/2 vs HTTP/3',
          lead: 'Bật/tắt sự cố mất 1 gói ở Stream 1 (HTML) để thấy sự khác biệt trực tiếp lên Stream 2 (CSS) và Stream 3 (JS).',
        },
        body: [
          '<h2>Tiến hóa qua ba thế hệ HTTP</h2><div class="prose-table"><table><thead><tr><th>Đặc điểm</th><th>HTTP/1.1</th><th>HTTP/2 (RFC 9113)</th><th>HTTP/3 (RFC 9114)</th></tr></thead><tbody><tr><td>Tầng giao vận</td><td>TCP</td><td>TCP</td><td><b>QUIC trên UDP</b> (RFC 9000)</td></tr><tr><td>Định dạng</td><td>Văn bản thuần</td><td>Khung nhị phân (Binary)</td><td>Khung nhị phân</td></tr><tr><td>Ghép kênh</td><td>Không (mở ~6 TCP/domain)</td><td>Nhiều stream trên 1 TCP</td><td>Nhiều stream độc lập</td></tr><tr><td>Nghẽn đầu hàng (HoL)</td><td>Dính ở cả HTTP lẫn TCP</td><td>Hết ở HTTP, <b>còn ở TCP</b></td><td><b>Hết ở cả hai</b></td></tr><tr><td>Mạng di động</td><td>Đổi IP là rớt kết nối</td><td>Đổi IP là rớt kết nối</td><td><b>Connection Migration</b> mượt</td></tr></tbody></table></div><p><b>Vì sao HTTP/2 vẫn khựng khi mạng yếu?</b> Dù HTTP/2 trộn nhiều luồng ảnh, JS, CSS trên 1 kết nối TCP (Multiplexing), bản thân TCP chỉ thấy một dòng byte duy nhất. Mất 1 gói TCP là toàn bộ các luồng kia phải đứng chờ gửi lại (TCP Head-of-Line Blocking). <b>HTTP/3</b> đưa việc ghép kênh xuống giao thức <b>QUIC</b> chạy trên UDP, tích hợp sẵn TLS 1.3 (chỉ 1-RTT, có 0-RTT) và định danh bằng <b>Connection ID</b> nên điện thoại đổi từ Wi-Fi sang 5G vẫn không rớt kết nối.</p><h2>Giao tiếp thời gian thực: Polling, SSE và WebSocket</h2><ul><li><b>Short / Long Polling:</b> client hỏi lặp định kỳ — dễ làm nhưng tốn header và tài nguyên server.</li><li><b>SSE (Server-Sent Events):</b> đẩy <b>1 chiều từ Server -&gt; Client</b> qua HTTP chuẩn (<code>text/event-stream</code>), tự động nối lại khi rớt mạng — rất hợp cho stream chữ AI, thông báo, bảng giá.</li><li><b>WebSocket (RFC 6455):</b> mở bằng một yêu cầu HTTP kèm <code>Upgrade: websocket</code>, server đáp <code>101 Switching Protocols</code> để nâng cấp thành kênh <b>2 chiều song công</b> lâu dài — hợp cho chat, game thời gian thực, bảng vẽ cộng tác.</li></ul>',
        ],
        drills: [
          {
            ask: 'Chọn đúng giao thức cho 3 bài toán thực tế sau:',
            fields: [
              { label: 'Ứng dụng chat nhóm và bảng vẽ cộng tác 2 chiều liên tục (độ trễ thấp)', options: ['Short Polling', 'SSE', 'WebSocket'], answer: 'WebSocket', why: 'Cần truyền 2 chiều song công tần suất cao giữa nhiều người dùng.' },
              { label: 'Trợ lý AI stream từng chữ từ Server xuống trình duyệt (chỉ 1 chiều, muốn dùng hạ tầng HTTP sẵn có)', options: ['SSE', 'WebSocket', 'UDP thô'], answer: 'SSE', why: 'SSE đơn giản, đi thẳng qua HTTP/HTTPS chuẩn và tự động reconnect.' },
              { label: 'Phiên bản HTTP nào loại bỏ được Head-of-Line Blocking ở tầng giao vận bằng QUIC trên UDP?', options: ['HTTP/1.1', 'HTTP/2', 'HTTP/3'], answer: 'HTTP/3', why: 'HTTP/3 chạy trên QUIC (UDP) quản lý mất gói riêng cho từng stream.' },
            ],
            hint: '1 chiều Server -> Client chọn SSE; 2 chiều song công chọn WebSocket; QUIC trên UDP là HTTP/3.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 4 — Bảo mật mạng, Tường lửa và Gỡ lỗi thực chiến',
    text: 'Mật mã TLS 1.3, Proxy, Tường lửa, CORS, hành trình 8 bước khi bấm link và hộp công cụ chẩn đoán sự cố.',
    lessons: [
      {
        id: 'tls-bao-mat', title: 'Mật mã mạng, TLS 1.3 và Chứng chỉ số',
        lead: 'Gói tin đi qua hàng chục thiết bị của người lạ. TLS biến đường dây công cộng đó thành đường ống riêng được mã hóa và xác thực danh tính.',
        lab: {
          kind: 'net-dh',
          title: 'Mô phỏng Trao đổi khóa Diffie-Hellman qua mạng công khai',
          lead: 'Kéo chọn số bí mật của Alice (a) và Bob (b): dù kẻ nghe lén thấy hết p, g, A, B, hai bên vẫn tự tính ra cùng một khóa chung.',
        },
        body: [
          '<h2>Ba mục tiêu bảo mật trên đường truyền (CIA)</h2><ul><li><b>Bí mật (Confidentiality):</b> kẻ nghe lén không đọc được nội dung.</li><li><b>Toàn vẹn (Integrity):</b> bất kỳ bit nào bị sửa dọc đường đều bị phát hiện ngay.</li><li><b>Xác thực (Authentication):</b> chắc chắn đầu bên kia đúng là server thật, không phải kẻ mạo danh xen giữa (Man-in-the-Middle).</li></ul><h2>Ba công cụ mật mã ghép lại thành TLS</h2><ol><li><b>Mã hóa đối xứng (AES-GCM, ChaCha20):</b> hai bên dùng chung 1 khóa bí mật, cực nhanh — dùng để mã hóa toàn bộ lưu lượng HTTP.</li><li><b>Trao đổi khóa bất đối xứng (ECDHE / Diffie-Hellman):</b> giúp hai người chưa từng gặp tự tính ra cùng một khóa chung ngay trên đường dây có kẻ nghe lén. Dùng khóa tạm mới cho từng phiên mang lại <b>Perfect Forward Secrecy (PFS)</b>: sau này khóa bí mật của server có bị lộ cũng không giải mã được các phiên cũ đã ghi âm.</li><li><b>Chứng chỉ X.509 và Chuỗi tin cậy CA:</b> một tổ chức chứng thực (CA như Let\'s Encrypt, DigiCert) mà trình duyệt đã tin sẵn sẽ ký số vào khóa công khai của tên miền <code>shop.vn</code>. Trình duyệt kiểm tra chữ ký đó trước khi gửi mật khẩu.</li></ol><h2>TLS 1.3 (RFC 8446) nhanh và gọn hơn TLS 1.2</h2><p>TLS 1.2 tốn <b>2 lượt RTT</b> để bắt tay và còn giữ nhiều thuật toán cũ dễ dính lỗi cấu hình. <b>TLS 1.3</b> loại bỏ toàn bộ thuật toán yếu (RC4, SHA-1, MD5, CBC), bắt buộc PFS, và rút bắt tay xuống chỉ còn <b>1 RTT</b> (hoặc <b>0-RTT</b> khi quay lại server vừa kết nối).</p>',
        ],
        drills: [
          {
            ask: 'Ghép đúng công cụ mật mã và thực hành tính một bước trao đổi khóa Diffie-Hellman nhỏ:',
            context: 'Cho p = 23, g = 5. Alice chọn bí mật a = 6 -> gửi A = 5^6 mod 23 = 8.\nBob chọn bí mật b = 15 -> gửi B = 5^15 mod 23 = 19.',
            fields: [
              { label: 'Khóa chung bí mật mà cả Alice (19^6 mod 23) và Bob (8^15 mod 23) cùng tính ra là số nào?', placeholder: 'Số nguyên 0–22', answer: '2', why: 'Cả hai đều ra 2 (bạn có thể kiểm chứng ngay trên mô phỏng phía trên với p=23, a=6, b=15).' },
              { label: 'Lớp mật mã nào mã hóa toàn bộ nội dung HTML/JSON sau khi bắt tay xong?', options: ['Mã hóa đối xứng (AES-GCM / ChaCha20)', 'Mã hóa bất đối xứng (RSA)', 'Băm mật khẩu (bcrypt)'], answer: 'Mã hóa đối xứng (AES-GCM / ChaCha20)', why: 'Đối xứng nhanh gấp hàng trăm lần bất đối xứng.' },
              { label: 'Thành phần nào ngăn kẻ xen giữa (MITM) mạo danh là ngân hàng bằng cặp khóa giả?', options: ['Chứng chỉ số X.509 có chữ ký của CA', 'Số cổng 443', 'Địa chỉ MAC'], answer: 'Chứng chỉ số X.509 có chữ ký của CA', why: 'Trình duyệt xác minh chữ ký của CA uy tín trên chứng chỉ tên miền.' },
            ],
            hint: 'Dùng thanh kéo Diffie-Hellman phía trên đặt p=23, a=6, b=15 để kiểm chứng con số khóa chung.',
          },
        ],
      },
      {
        id: 'tuong-lua-cors', title: 'Proxy, Tường lửa, CORS và Bảo mật Web',
        lead: 'Giữa trình duyệt và máy chủ ứng dụng luôn có thêm các lớp đứng gác: Proxy, Tường lửa và chính sách CORS của trình duyệt.',
        lab: {
          kind: 'net-fw-cors',
          title: 'Phòng thử nghiệm Tường lửa (First-Match) & CORS Origin',
          lead: 'Thử nhập IP nguồn + cổng đích để xem luật tường lửa nào khớp trước, và thử đổi giao thức/subdomain/cổng của hai URL để kiểm tra Same-Origin Policy.',
        },
        body: [
          '<h2>Forward Proxy và Reverse Proxy</h2><ul><li><b>Forward Proxy:</b> đứng về phía <b>người dùng</b> (ví dụ mạng công ty lọc web cấm hoặc VPN ẩn IP thật của bạn trước thế giới).</li><li><b>Reverse Proxy:</b> đứng trước <b>máy chủ</b> (Nginx, Cloudflare, AWS ALB) — nhận kết nối HTTPS, giải mã TLS, nén/cache, cân bằng tải vào các server bên trong và giấu IP thật của máy chủ gốc.</li></ul><h2>Tường lửa (Firewall) và WAF</h2><p>Tường lửa mạng xét gói tin theo bộ 5 trường (giao thức, IP nguồn/đích, cổng nguồn/đích) dựa trên danh sách luật từ trên xuống dưới theo hai nguyên tắc vàng: <b>luật đầu tiên khớp sẽ thắng (first-match)</b> và <b>không khớp luật nào thì chặn (default deny)</b>. Khi cần lọc sâu nội dung HTTP để chặn SQL Injection hay XSS, người ta đặt thêm <b>WAF (Web Application Firewall)</b> ở tầng 7.</p><h2>Same-Origin Policy (SOP) và CORS</h2><p>Trình duyệt định nghĩa một <b>Origin</b> bằng đúng bộ ba: <code>giao thức + tên miền + cổng</code> (không ghi cổng thì <code>http</code> là <code>80</code>, <code>https</code> là <code>443</code>). Theo <b>Same-Origin Policy</b>, script từ <code>https://app.vn</code> không được đọc dữ liệu trả về từ <code>https://api.app.vn</code> trừ khi server API chủ động gắn header <code>Access-Control-Allow-Origin</code>. Với yêu cầu phức tạp (gửi JSON hoặc header <code>Authorization</code>), trình duyệt gửi trước một gói hỏi đường <b>Preflight OPTIONS</b>.</p><p><b>Mẹo gỡ lỗi thực chiến:</b> lỗi CORS luôn do <b>trình duyệt</b> chặn không cho trang đọc phản hồi — nên gọi cùng API đó bằng <code>curl</code> hay Postman vẫn trả <code>200 OK</code> bình thường. Muốn sửa phải cấu hình header CORS trên <b>server</b> (hoặc đi qua chung một Reverse Proxy).</p><h2>Ba kiểu tấn công mạng hay gặp</h2><ul><li><b>DDoS (SYN Flood / HTTP Flood):</b> bơm hàng triệu gói rác làm đầy bảng kết nối hoặc quá tải CPU → chống bằng SYN Cookie, Rate Limiting và mạng CDN Anycast.</li><li><b>CSRF:</b> trang độc hại lợi dụng cookie có sẵn để gửi lệnh ngầm tới ngân hàng → chống bằng cookie <code>SameSite=Lax/Strict</code> và CSRF token.</li><li><b>DNS Spoofing:</b> làm nhiễm độc cache DNS để lái người dùng sang IP giả → chống bằng DNSSEC và HTTPS/HSTS.</li></ul>',
        ],
        drills: [
          {
            ask: 'Kiểm tra kết quả lọc của bảng tường lửa (First-Match, mặc định DENY) và phân loại Origin:',
            context: 'Luật 1: DENY  | IP nguồn = 10.0.0.9 | Mọi cổng\nLuật 2: ALLOW | Mọi IP              | Cổng 443\nLuật 3: ALLOW | IP nguồn = 10.0.0.5 | Cổng 22',
            fields: [
              { label: 'Gói từ 10.0.0.9 tới cổng 443 bị xử lý thế nào?', options: ['ALLOW', 'DENY'], answer: 'DENY', why: 'Khớp Luật 1 trước Luật 2 (first-match wins) nên bị DENY.' },
              { label: 'Gói từ 1.2.3.4 tới cổng 22 bị xử lý thế nào?', options: ['ALLOW', 'DENY'], answer: 'DENY', why: 'Không khớp luật nào -> áp dụng mặc định DENY.' },
              { label: 'https://shop.vn/a và https://shop.vn:443/b có cùng Origin không?', options: ['Cùng Origin', 'Khác Origin'], answer: 'Cùng Origin', why: 'Cổng mặc định của https là 443 nên cả 3 thành phần đều trùng.' },
              { label: 'http://shop.vn/a và https://shop.vn/a có cùng Origin không?', options: ['Cùng Origin', 'Khác Origin'], answer: 'Khác Origin', why: 'Khác giao thức (http vs https) và khác cả cổng mặc định (80 vs 443).' },
            ],
            hint: 'Xét luật tường lửa từ trên xuống dưới, gặp dòng đầu tiên khớp là dừng ngay. Origin gồm đúng 3 phần: giao thức + hostname + cổng.',
          },
        ],
      },
      {
        id: 'https', title: 'Từ lúc bấm link tới lúc thấy trang & Gỡ lỗi thực chiến',
        lead: 'Câu hỏi phỏng vấn kinh điển ghép trọn cả 11 bài trước thành một mạch duy nhất, kèm hộp công cụ chẩn đoán khi mạng hay API gặp sự cố.',
        lab: {
          kind: 'net-waterfall',
          title: 'Mô phỏng DevTools Network Waterfall & Chẩn đoán nút thắt',
          lead: 'Chọn từng tình huống sự cố thực tế để đọc thanh thời gian (DNS, TCP, TLS, TTFB, Download) và tìm đúng nguyên nhân gốc.',
        },
        body: [
          '<h2>Tám bước từ lúc bấm link tới lúc trang hiện ra</h2><ol><li><b>Tách URL &amp; kiểm tra Cache/HSTS:</b> tách giao thức, tên miền, cổng, đường dẫn; nếu tên miền nằm trong danh sách HSTS thì tự ép sang HTTPS.</li><li><b>DNS:</b> tra cache cục bộ → Resolver → Root/TLD/Authoritative để lấy IP đích.</li><li><b>LAN, ARP &amp; Định tuyến:</b> kiểm tra IP đích có cùng subnet không; khác mạng thì dùng ARP tìm MAC của Default Gateway, các router dọc đường tra Longest Prefix Match để dẫn gói tới đích.</li><li><b>TCP 3-way Handshake:</b> bắt tay <code>SYN -&gt; SYN-ACK -&gt; ACK</code> tới cổng 443 (hoặc đi thẳng vào bắt tay QUIC nếu dùng HTTP/3).</li><li><b>TLS 1.3 (1-RTT):</b> kiểm tra chứng chỉ X.509 qua chuỗi CA và trao đổi khóa tạm ECDHE (đạt PFS).</li><li><b>HTTP Request qua Reverse Proxy / CDN:</b> gửi yêu cầu kèm Cookie/Header; CDN có thể trả ngay tệp tĩnh từ cạnh mạng.</li><li><b>Server xử lý &amp; phản hồi:</b> chạy nghiệp vụ, truy vấn database, trả mã trạng thái và HTML/JSON.</li><li><b>Trình duyệt dựng trang:</b> đọc HTML, tải song song CSS/JS/ảnh (tái dụng kết nối HTTP/2, HTTP/3) và vẽ lên màn hình.</li></ol><h2>Hộp công cụ gỡ lỗi mạng thực chiến</h2><div class="prose-table"><table><thead><tr><th>Công cụ</th><th>Tầng kiểm tra</th><th>Khi nào dùng</th></tr></thead><tbody><tr><td><code>dig / nslookup</code></td><td>DNS (Tầng 7)</td><td>Tên miền có trỏ đúng IP chưa, TTL còn bao nhiêu?</td></tr><tr><td><code>ping</code></td><td>ICMP (Tầng 3)</td><td>Có thông tới IP đó không, RTT bao nhiêu ms, có rớt gói không?</td></tr><tr><td><code>traceroute</code></td><td>IP + ICMP</td><td>Đứt hoặc nghẽn ở router chặng nào dọc đường?</td></tr><tr><td><code>curl -v</code></td><td>TCP + TLS + HTTP</td><td>Xem trực tiếp chứng chỉ TLS, mã trạng thái và toàn bộ header</td></tr><tr><td><code>ss -tulpn</code></td><td>TCP/UDP (Tầng 4)</td><td>Server có thật sự đang mở cổng (<code>LISTEN</code>) đúng địa chỉ không?</td></tr><tr><td><b>DevTools Network</b></td><td>Toàn tuyến</td><td>Đọc thanh Waterfall: DNS, TCP, SSL, <b>TTFB</b> (chờ backend) và Download</td></tr></tbody></table></div><h2>Ranh giới bảo mật của HTTPS</h2><ul><li>Người ở giữa không đọc và không sửa lén được nội dung.</li><li>Chứng chỉ chứng minh server đúng là chủ của tên miền đang hiện trên thanh địa chỉ.</li><li><b>Lưu ý:</b> trang lừa đảo cũng có ổ khóa HTTPS hợp lệ; và chủ Wi-Fi quán cà phê vẫn biết bạn nối tới IP/tên miền nào (qua DNS/SNI), chỉ không thấy mật khẩu hay nội dung trang.</li></ul><p><b>Nguồn kiến thức chuẩn tham khảo:</b> <i>Computer Networking: A Top-Down Approach</i> (Kurose &amp; Ross), giáo trình <i>Stanford CS144</i>, <i>Beej\'s Guide to Network Concepts</i>, <i>MDN Web Docs (HTTP/CORS)</i> và các chuẩn IETF RFC <code>826</code>, <code>1918</code>, <code>4632</code>, <code>5681</code>, <code>9293</code>, <code>1035</code>, <code>9110/9113/9114/9000</code>, <code>6455</code>, <code>8446</code>.</p>',
        ],
        drills: [
          {
            ask: 'Thực hành khoanh vùng sự cố mạng: chọn đúng công cụ và nút thắt cho 3 tình huống dưới đây:',
            fields: [
              { label: 'Web vừa đổi IP server nhưng vài người vẫn vào máy cũ — dùng lệnh nào kiểm tra bản ghi & TTL?', options: ['dig', 'ping', 'ss -tulpn'], answer: 'dig', why: 'dig (hoặc nslookup) cho biết IP đang phân giải và số giây TTL còn lại.' },
              { label: 'Waterfall báo DNS 15ms, TCP 20ms, TLS 25ms, TTFB 950ms, Download 12ms — nút thắt nằm ở đâu?', options: ['DNS', 'TLS', 'TTFB', 'Download'], answer: 'TTFB', why: 'TTFB (Time To First Byte) chiếm gần toàn bộ thời gian -> nghẽn ở backend/database.' },
              { label: 'Muốn kiểm tra xem trên máy chủ Linux tiến trình backend có đang nghe cổng 8080 không — dùng lệnh nào?', options: ['traceroute', 'ss -tulpn', 'ping'], answer: 'ss -tulpn', why: 'ss -tulpn (hoặc netstat) liệt kê mọi cổng TCP/UDP đang ở trạng thái LISTEN.' },
            ],
            hint: 'Xem lại bảng Hộp công cụ gỡ lỗi mạng thực chiến ngay phía trên.',
          },
        ],
      },
    ],
  },
];

export default {
  id: 'mang', title: 'Mạng máy tính', lang: 'Thực hành Mạng',
  text: 'Bài bản từ tầng liên kết, IP/CIDR, định tuyến, TCP/UDP, DNS, HTTP/1–3, TLS 1.3 tới tường lửa, CORS và gỡ lỗi thực chiến.',
  need: 'Nên học trước: Kỹ thuật lập trình.',
  groups: GROUPS,
  lessons: GROUPS.flatMap(g => g.lessons),
};
