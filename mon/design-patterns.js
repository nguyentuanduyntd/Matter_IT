// Môn Design Patterns (Mẫu thiết kế phần mềm): 4 chặng · 12 bài · 24 bài tập code Python chấm tự động + 12 phòng lab trực quan.
// Biên soạn chuẩn từ: Gang of Four (Gamma, Helm, Johnson, Vlissides), Refactoring.Guru, Head First Design Patterns & SOLID (Robert C. Martin).

const GROUPS = [
  {
    title: 'Chặng 1 — Nguyên lý SOLID & Mẫu Khởi tạo (Creational Patterns)',
    text: 'Nền tảng kiến trúc hướng đối tượng sạch: 5 nguyên lý SOLID và 5 mẫu khởi tạo (Singleton, Prototype, Factory Method, Abstract Factory, Builder).',
    lessons: [
      {
        id: 'solid-thiet-ke',
        title: '5 Nguyên lý SOLID & Composition over Inheritance',
        lead: 'Design Patterns không phải để khoe kiến thức mà để giữ mã nguồn dễ sửa khi yêu cầu thay đổi. Mọi mẫu kinh điển đều đứng trên vai 5 nguyên lý SOLID.',
        lab: {
          kind: 'dp-solid',
          id: 'dp-solid-core',
          title: 'Phòng Lab SOLID: So sánh Mã dễ vỡ (Code Smell) vs Kiến trúc chuẩn SOLID',
          lead: 'Chuyển qua từng nguyên lý S · O · L · I · D để xem trực tiếp đoạn code vi phạm bị gãy thế nào khi thêm tính năng mới và cách tái cấu trúc sạch.',
        },
        body: [
          `<h2>Năm nguyên lý SOLID (Robert C. Martin)</h2>
<div class="prose-table"><table>
  <thead><tr><th>Chữ cái</th><th>Nguyên lý</th><th>Ý nghĩa cốt lõi</th><th>Dấu hiệu vi phạm (Code Smell)</th></tr></thead>
  <tbody>
    <tr><td><b>S</b></td><td><b>Single Responsibility (SRP)</b></td><td>Mỗi lớp chỉ có <b>1 lý do duy nhất để thay đổi</b></td><td>Lớp "Thần thánh" vừa tính tiền, vừa lưu DB, vừa gửi Email</td></tr>
    <tr><td><b>O</b></td><td><b>Open / Closed (OCP)</b></td><td><b>Mở</b> cho mở rộng, <b>Đóng</b> với chỉnh sửa mã cũ</td><td>Chuỗi <code>if / elif</code> dài hàng chục nhánh lặp khắp dự án</td></tr>
    <tr><td><b>L</b></td><td><b>Liskov Substitution (LSP)</b></td><td>Lớp con thay thế được lớp cha mà không làm vỡ logic</td><td>Lớp con ném <code>NotImplementedError</code> cho hàm của cha</td></tr>
    <tr><td><b>I</b></td><td><b>Interface Segregation (ISP)</b></td><td>Chia nhỏ giao diện thay vì 1 giao diện béo ép cài thừa</td><td>Lớp <code>MayInCoBan</code> bị ép cài hàm <code>fax()</code> và <code>scan()</code></td></tr>
    <tr><td><b>D</b></td><td><b>Dependency Inversion (DIP)</b></td><td>Mô-đun cấp cao phụ thuộc vào <b>trừu tượng</b>, không phụ thuộc chi tiết cụ thể</td><td>Gọi thẳng <code>MySqlDb()</code> cứng bên trong logic nghiệp vụ → không thể test unit</td></tr>
  </tbody>
</table></div>
<h2>Ưu tiên Hợp thành (Composition) hơn Kế thừa (Inheritance)</h2>
<p>Kế thừa tạo ràng buộc cứng lúc biên dịch: thay đổi lớp cha có thể vô tình làm hỏng 10 lớp con. <b>Composition</b> (đưa đối tượng hành vi vào qua constructor — <em>Dependency Injection</em>) cho phép lắp ghép và thay thế linh hoạt ngay lúc chạy. Chạy thử ví dụ tuân thủ <b>OCP + DIP</b>:</p>`,
          { run: 'class TinhThueVN:\n    def tinh(self, tien):\n        return tien * 0.1\n\nclass TinhThueMienGiam:\n    def tinh(self, tien):\n        return 0\n\nclass HoaDon:\n    def __init__(self, bo_thue):  # DIP: tiêm phụ thuộc từ ngoài vào\n        self.bo_thue = bo_thue\n\n    def tong_thanh_toan(self, gia_goc):\n        return gia_goc + self.bo_thue.tinh(gia_goc)\n\nprint("VN:", HoaDon(TinhThueVN()).tong_thanh_toan(100000))\nprint("Miễn thuế:", HoaDon(TinhThueMienGiam()).tong_thanh_toan(100000))' },
        ],
        tasks: [
          {
            ask: 'Áp dụng nguyên lý <b>OCP (Open/Closed)</b>: viết 3 lớp chiết khấu <code>ChietKhauThuong</code> (giảm 0%), <code>ChietKhauVip</code> (giảm 20%), <code>ChietKhauSi</code> (giảm 30%) đều có phương thức <code>ap_dung(self, gia)</code>, và hàm <code>tinh_tien(gia, chiet_khau)</code> <b>không dùng lệnh if</b>.',
            start: 'class ChietKhauThuong:\n    def ap_dung(self, gia):\n        return gia\n\n',
            answer: 'class ChietKhauThuong:\n    def ap_dung(self, gia):\n        return gia\n\nclass ChietKhauVip:\n    def ap_dung(self, gia):\n        return gia * 0.8\n\nclass ChietKhauSi:\n    def ap_dung(self, gia):\n        return gia * 0.7\n\ndef tinh_tien(gia, chiet_khau):\n    return chiet_khau.ap_dung(gia)',
            tests: [
              { call: 'tinh_tien(100000, ChietKhauThuong())', want: '100000' },
              { call: 'tinh_tien(100000, ChietKhauVip())', want: '80000.0' },
              { call: 'tinh_tien(100000, ChietKhauSi())', want: '70000.0' },
            ],
            hint: 'Mỗi lớp cài đặt ap_dung(self, gia) trả về giá sau giảm; tinh_tien chỉ gọi chiet_khau.ap_dung(gia).',
          },
          {
            ask: 'Áp dụng <b>DIP (Dependency Inversion)</b>: viết 2 kênh gửi tin <code>KenhEmail</code> (<code>gui(tin)</code> trả về <code>"EMAIL:" + tin</code>) và <code>KenhSms</code> (<code>gui(tin)</code> trả về <code>"SMS:" + tin</code>), cùng lớp <code>DichVuThongBao(kenh)</code> có phương thức <code>bao_don(ma_don)</code> gọi <code>self.kenh.gui(f"Don #{ma_don}")</code>.',
            start: 'class KenhEmail:\n    def gui(self, tin):\n        \n\nclass DichVuThongBao:\n    def __init__(self, kenh):\n        ',
            answer: 'class KenhEmail:\n    def gui(self, tin):\n        return "EMAIL:" + tin\n\nclass KenhSms:\n    def gui(self, tin):\n        return "SMS:" + tin\n\nclass DichVuThongBao:\n    def __init__(self, kenh):\n        self.kenh = kenh\n\n    def bao_don(self, ma_don):\n        return self.kenh.gui(f"Don #{ma_don}")',
            tests: [
              { call: 'DichVuThongBao(KenhEmail()).bao_don(12)', want: '"EMAIL:Don #12"' },
              { call: 'DichVuThongBao(KenhSms()).bao_don(99)', want: '"SMS:Don #99"' },
            ],
            hint: 'Lưu self.kenh = kenh trong __init__ rồi gọi self.kenh.gui(f"Don #{ma_don}") trong bao_don.',
          },
        ],
      },
      {
        id: 'singleton-prototype',
        title: 'Singleton & Prototype (Quản lý thể hiện & Nhân bản)',
        lead: 'Singleton đảm bảo cả hệ thống chỉ chia sẻ đúng một thể hiện duy nhất (Config, Pool), còn Prototype nhân bản đối tượng phức tạp trong tích tắc mà không phải khởi tạo lại từ đầu.',
        lab: {
          kind: 'dp-creational',
          id: 'dp-creational-sp',
          focus: 'singleton',
          title: 'Phòng Lab Creational: Mô phỏng Singleton & Prototype (Deep Clone)',
          lead: 'Thử gọi get_instance() nhiều lần để kiểm tra địa chỉ bộ nhớ duy nhất, rồi chuyển sang Prototype để so sánh Shallow vs Deep Clone.',
        },
        body: [
          `<h2>Singleton — Duy nhất một thể hiện toàn cục</h2>
<p>Một số tài nguyên như bộ cấu hình môi trường, trình ghi log hoặc bể kết nối CSDL (Connection Pool) chỉ nên tồn tại <b>đúng 1 bản thể duy nhất</b> trong toàn ứng dụng. Trong Python, ta chặn tạo mới bằng <code>__new__</code> (kiểm tra biến lớp <code>_instance</code>; ở môi trường đa luồng cần thêm <code>threading.Lock</code> — <em>Double-Checked Locking</em>).</p>
<p><b>Cảnh báo thực chiến:</b> Đừng lạm dụng Singleton làm biến toàn cục trá hình vì nó che giấu sự phụ thuộc và làm unit test dính trạng thái sang nhau. Hãy ưu tiên tiêm phụ thuộc (DI) khi có thể.</p>
<h2>Prototype — Nhân bản thay vì khởi tạo lại</h2>
<p>Khi dựng một đối tượng mới tốn rất nhiều bước (đọc tệp cấu hình, truy vấn CSDL, nạp mẫu tài liệu có sẵn nhiều trường lồng nhau), <b>Prototype</b> cung cấp phương thức <code>clone()</code> dùng <code>copy.deepcopy(self)</code> để tạo bản sao độc lập hoàn toàn với bản gốc.</p>`,
          { run: 'import copy\n\nclass CauHinh:\n    _ban_the = None\n    def __new__(cls):\n        if cls._ban_the is None:\n            cls._ban_the = super().__new__(cls)\n            cls._ban_the.du_lieu = {}\n        return cls._ban_the\n\na = CauHinh()\nb = CauHinh()\na.du_lieu["env"] = "prod"\nprint("Cùng 1 đối tượng:", a is b, "| b thấy:", b.du_lieu["env"])\n\nclass MauHopDong:\n    def __init__(self, tieu_de, dieu_khoan):\n        self.tieu_de = tieu_de\n        self.dieu_khoan = dieu_khoan\n    def nhan_ban(self):\n        return copy.deepcopy(self)\n\ngoc = MauHopDong("Chuẩn", ["ĐK1", "ĐK2"])\nsao = goc.nhan_ban()\nsao.dieu_khoan.append("ĐK3")\nprint("Gốc còn nguyên:", goc.dieu_khoan, "| Bản sao:", sao.dieu_khoan)' },
        ],
        tasks: [
          {
            ask: 'Viết lớp <code>KhoCauHinh</code> theo mẫu <b>Singleton</b>: mọi lần gọi <code>KhoCauHinh()</code> đều trả về <b>cùng một đối tượng</b> (<code>a is b</code> là <code>True</code>), có phương thức <code>dat(khoa, gia_tri)</code> và <code>lay(khoa, mac_dinh=None)</code>.',
            start: 'class KhoCauHinh:\n    _instance = None\n\n    def __new__(cls):\n        ',
            answer: 'class KhoCauHinh:\n    _instance = None\n\n    def __new__(cls):\n        if cls._instance is None:\n            cls._instance = super().__new__(cls)\n            cls._instance._data = {}\n        return cls._instance\n\n    def dat(self, khoa, gia_tri):\n        self._data[khoa] = gia_tri\n\n    def lay(self, khoa, mac_dinh=None):\n        return self._data.get(khoa, mac_dinh)',
            tests: [
              { do: 'a = KhoCauHinh()\nb = KhoCauHinh()\na.dat("port", 8080)', call: 'a is b', want: 'True' },
              { call: 'b.lay("port")', want: '8080' },
              { call: 'b.lay("khong_co", 0)', want: '0' },
            ],
            hint: 'Trong __new__, chỉ khởi tạo cls._instance._data = {} một lần duy nhất khi cls._instance is None.',
          },
          {
            ask: 'Viết lớp <code>TaiLieu(tieu_de, the)</code> theo mẫu <b>Prototype</b> (với <code>the</code> là danh sách nhãn). Phương thức <code>nhan_ban()</code> trả về một bản sao độc lập (<code>sao is not goc</code>) sao cho chỉnh sửa <code>sao.the</code> <b>không làm thay đổi</b> <code>goc.the</code>.',
            start: 'import copy\n\nclass TaiLieu:\n    def __init__(self, tieu_de, the):\n        ',
            answer: 'import copy\n\nclass TaiLieu:\n    def __init__(self, tieu_de, the):\n        self.tieu_de = tieu_de\n        self.the = list(the)\n\n    def nhan_ban(self):\n        return copy.deepcopy(self)',
            tests: [
              { do: 'g = TaiLieu("Báo cáo", ["IT", "SQL"])\ns = g.nhan_ban()\ns.the.append("OS")', call: 's is not g', want: 'True' },
              { call: 'g.the', want: '["IT", "SQL"]' },
              { call: 's.the', want: '["IT", "SQL", "OS"]' },
              { call: 's.tieu_de', want: '"Báo cáo"' },
            ],
            hint: 'Dùng copy.deepcopy(self) trong nhan_ban() để sao chép sâu cả danh sách self.the.',
          },
        ],
      },
      {
        id: 'factory-method-abstract',
        title: 'Factory Method & Abstract Factory (Nhà máy tạo đối tượng)',
        lead: 'Gọi thẳng tên lớp cụ thể khắp nơi làm code bám chặt vào từng nhà cung cấp. Factory tách rời phần "tạo ra cái gì" khỏi phần "dùng nó ra sao".',
        lab: {
          kind: 'dp-creational',
          id: 'dp-creational-fm',
          focus: 'factory',
          title: 'Phòng Lab Creational: Trace Factory Method & Abstract Factory (Họ UI Theme)',
          lead: 'Chuyển đổi nhà máy Đường bộ / Đường biển hoặc Giao diện Sáng / Tối để thấy Client hoạt động đồng nhất mà không phụ thuộc lớp cụ thể.',
        },
        body: [
          `<h2>Factory Method vs Abstract Factory</h2>
<div class="prose-table"><table>
  <thead><tr><th>Mẫu</th><th>Bài toán giải quyết</th><th>Ví dụ thực tế</th></tr></thead>
  <tbody>
    <tr><td><b>Factory Method</b></td><td>Lớp cha định nghĩa luồng nghiệp vụ chung, nhường quyền quyết định <b>tạo sản phẩm cụ thể nào</b> cho lớp con (qua 1 hàm tạo ảo)</td><td>Ứng dụng giao hàng mở rộng từ <code>XeTai</code> sang <code>TauThuy</code>, <code>Drone</code> mà không sửa quy trình lên đơn</td></tr>
    <tr><td><b>Abstract Factory</b></td><td>Tạo ra <b>cả một gia đình sản phẩm đồng bộ</b> (ví dụ Nút + Ô nhập + Hộp thoại cùng tông Sáng hoặc cùng tông Tối) mà không trộn nhầm</td><td>Thư viện UI đa nền tảng (Windows/macOS), Driver CSDL (PostgreSQL/MySQL gồm Connection + Command + Transaction)</td></tr>
  </tbody>
</table></div>`,
          { run: 'class XeTai:\n    def giao(self, km): return f"Xe tải giao {km}km: {km * 10}k"\n\nclass TauThuy:\n    def giao(self, km): return f"Tàu thủy giao {km}km: {km * 6}k"\n\nclass DichVuVanChuyen:\n    def tao_xe(self): raise NotImplementedError\n    def len_don(self, km):\n        pt = self.tao_xe()\n        return pt.giao(km)\n\nclass VanChuyenBo(DichVuVanChuyen):\n    def tao_xe(self): return XeTai()\n\nclass VanChuyenBien(DichVuVanChuyen):\n    def tao_xe(self): return TauThuy()\n\nfor dv in [VanChuyenBo(), VanChuyenBien()]:\n    print(dv.len_don(10))' },
        ],
        tasks: [
          {
            ask: 'Áp dụng <b>Factory Method</b>: viết 2 sản phẩm <code>XeTai</code> (<code>chi_phi(km)</code> trả <code>km * 10</code>) và <code>TauThuy</code> (<code>chi_phi(km)</code> trả <code>km * 6</code>). Viết lớp cha <code>BoVanChuyen</code> có <code>tinh_cuoc(km)</code> gọi <code>self.tao_phuong_tien().chi_phi(km)</code>, cùng 2 lớp con <code>DuongBo</code> và <code>DuongBien</code>.',
            start: 'class XeTai:\n    def chi_phi(self, km):\n        return km * 10\n\nclass BoVanChuyen:\n    def tao_phuong_tien(self):\n        raise NotImplementedError\n',
            answer: 'class XeTai:\n    def chi_phi(self, km):\n        return km * 10\n\nclass TauThuy:\n    def chi_phi(self, km):\n        return km * 6\n\nclass BoVanChuyen:\n    def tao_phuong_tien(self):\n        raise NotImplementedError\n\n    def tinh_cuoc(self, km):\n        return self.tao_phuong_tien().chi_phi(km)\n\nclass DuongBo(BoVanChuyen):\n    def tao_phuong_tien(self):\n        return XeTai()\n\nclass DuongBien(BoVanChuyen):\n    def tao_phuong_tien(self):\n        return TauThuy()',
            tests: [
              { call: 'DuongBo().tinh_cuoc(15)', want: '150' },
              { call: 'DuongBien().tinh_cuoc(15)', want: '90' },
              { call: 'isinstance(DuongBo(), BoVanChuyen)', want: 'True' },
            ],
            hint: 'DuongBo.tao_phuong_tien() trả XeTai(); DuongBien.tao_phuong_tien() trả TauThuy().',
          },
          {
            ask: 'Áp dụng <b>Abstract Factory</b>: viết 2 nhà máy <code>NhaMaySang</code> và <code>NhaMayToi</code> mỗi lớp có 2 phương thức <code>tao_nut()</code> (trả <code>"NutSang"</code> / <code>"NutToi"</code>) và <code>tao_o_nhap()</code> (trả <code>"ONhapSang"</code> / <code>"ONhapToi"</code>). Viết hàm <code>ve_form(nha_may)</code> trả về chuỗi <code>f"{nut}+{o_nhap}"</code>.',
            start: 'class NhaMaySang:\n    def tao_nut(self):\n        \n\ndef ve_form(nha_may):\n    ',
            answer: 'class NhaMaySang:\n    def tao_nut(self):\n        return "NutSang"\n    def tao_o_nhap(self):\n        return "ONhapSang"\n\nclass NhaMayToi:\n    def tao_nut(self):\n        return "NutToi"\n    def tao_o_nhap(self):\n        return "ONhapToi"\n\ndef ve_form(nha_may):\n    return f"{nha_may.tao_nut()}+{nha_may.tao_o_nhap()}"',
            tests: [
              { call: 've_form(NhaMaySang())', want: '"NutSang+ONhapSang"' },
              { call: 've_form(NhaMayToi())', want: '"NutToi+ONhapToi"' },
            ],
            hint: 've_form không biết giao diện sáng hay tối, chỉ gọi nha_may.tao_nut() và nha_may.tao_o_nhap().',
          },
        ],
      },
      {
        id: 'builder',
        title: 'Builder (Xây dựng đối tượng phức tạp từng bước)',
        lead: 'Khi một đối tượng có 8–10 tham số tùy chọn, hàm khởi tạo dài dằng dặc rất dễ truyền nhầm thứ tự. Builder chia nhỏ quá trình lắp ráp thành từng bước đọc như văn xuôi.',
        lab: {
          kind: 'dp-creational',
          id: 'dp-creational-bd',
          focus: 'builder',
          title: 'Phòng Lab Creational: Fluent Builder lắp ráp HTTP Request / SQL Query',
          lead: 'Bật/tắt từng bước phương thức nối chuỗi (.method, .header, .timeout, .retry) để xem câu lệnh Fluent Builder và đối tượng tạo thành.',
        },
        body: [
          `<h2>Giải quyết Telescoping Constructor &amp; Fluent Interface</h2>
<p>Thay vì viết <code>HttpRequest("GET", "/api", None, None, 30, True, False, 3)</code> (không ai nhớ tham số thứ 6 là gì!), mẫu <b>Builder</b> cho phép mỗi phương thức cấu hình lưu trạng thái rồi <code>return self</code> để gọi nối tiếp (<em>Method Chaining</em>), và cuối cùng gọi <code>.build()</code> (có thể kiểm tra ràng buộc bắt buộc ngay tại đây). Rất phổ biến trong <b>Query Builder (Knex/SQLAlchemy)</b>, <b>StringBuilder</b>, <b>OkHttp Request.Builder</b>.</p>`,
          { run: 'class HttpRequestBuilder:\n    def __init__(self, url):\n        self._url = url\n        self._method = "GET"\n        self._headers = {}\n        self._timeout = 10\n\n    def method(self, m):\n        self._method = m.upper()\n        return self\n\n    def header(self, k, v):\n        self._headers[k] = v\n        return self\n\n    def timeout(self, sec):\n        self._timeout = sec\n        return self\n\n    def build(self):\n        return {"url": self._url, "method": self._method, "headers": dict(self._headers), "timeout": self._timeout}\n\nreq = HttpRequestBuilder("/orders").method("post").header("Auth", "Bearer xyz").timeout(5).build()\nprint(req)' },
        ],
        tasks: [
          {
            ask: 'Viết lớp <code>SqlQueryBuilder</code> hỗ trợ nối chuỗi (trả về <code>self</code>): <code>chon(*cots)</code> (mặc định <code>"*"</code>), <code>tu(bang)</code>, <code>loc(dieu_kien)</code> (nếu gọi nhiều lần thì nối bằng <code>" AND "</code>), <code>gioi_han(n)</code>, và <code>xay_dung()</code> trả về chuỗi SQL gọn (ví dụ <code>"SELECT ten, gia FROM mon WHERE gia > 20000 LIMIT 3"</code>).',
            start: 'class SqlQueryBuilder:\n    def __init__(self):\n        self._cots = []\n        self._bang = ""\n        self._locs = []\n        self._limit = None\n',
            answer: 'class SqlQueryBuilder:\n    def __init__(self):\n        self._cots = []\n        self._bang = ""\n        self._locs = []\n        self._limit = None\n\n    def chon(self, *cots):\n        self._cots = list(cots)\n        return self\n\n    def tu(self, bang):\n        self._bang = bang\n        return self\n\n    def loc(self, dieu_kien):\n        self._locs.append(dieu_kien)\n        return self\n\n    def gioi_han(self, n):\n        self._limit = n\n        return self\n\n    def xay_dung(self):\n        cols = ", ".join(self._cots) if self._cots else "*"\n        sql = f"SELECT {cols} FROM {self._bang}"\n        if self._locs:\n            sql += " WHERE " + " AND ".join(self._locs)\n        if self._limit is not None:\n            sql += f" LIMIT {self._limit}"\n        return sql',
            tests: [
              { call: 'SqlQueryBuilder().tu("mon").xay_dung()', want: '"SELECT * FROM mon"' },
              { call: 'SqlQueryBuilder().chon("ten", "gia").tu("mon").loc("gia > 20000").gioi_han(3).xay_dung()', want: '"SELECT ten, gia FROM mon WHERE gia > 20000 LIMIT 3"' },
              { call: 'SqlQueryBuilder().tu("khach").loc("a = 1").loc("b = 2").xay_dung()', want: '"SELECT * FROM khach WHERE a = 1 AND b = 2"' },
            ],
            hint: 'Mỗi hàm cấu hình nhớ return self; trong xay_dung() ghép phần WHERE và LIMIT chỉ khi có dữ liệu.',
          },
          {
            ask: 'Viết <code>MayTinhBuilder</code> có <code>cpu(ten)</code>, <code>ram(gb)</code>, <code>ssd(gb)</code> (nối chuỗi, mặc định <code>ram=8, ssd=256</code>) và <code>tao()</code> trả về dict <code>{"cpu": ..., "ram": ..., "ssd": ...}</code>. Nếu chưa gọi <code>cpu(...)</code> thì <code>tao()</code> phải báo <code>ValueError</code>.',
            start: 'class MayTinhBuilder:\n    def __init__(self):\n        self._cpu = None\n        self._ram = 8\n        self._ssd = 256\n',
            answer: 'class MayTinhBuilder:\n    def __init__(self):\n        self._cpu = None\n        self._ram = 8\n        self._ssd = 256\n\n    def cpu(self, ten):\n        self._cpu = ten\n        return self\n\n    def ram(self, gb):\n        self._ram = gb\n        return self\n\n    def ssd(self, gb):\n        self._ssd = gb\n        return self\n\n    def tao(self):\n        if not self._cpu:\n            raise ValueError("Chưa chọn CPU")\n        return {"cpu": self._cpu, "ram": self._ram, "ssd": self._ssd}',
            tests: [
              { call: 'MayTinhBuilder().cpu("i7").tao()', want: '{"cpu": "i7", "ram": 8, "ssd": 256}' },
              { call: 'MayTinhBuilder().cpu("M4").ram(32).ssd(1024).tao()', want: '{"cpu": "M4", "ram": 32, "ssd": 1024}' },
              { throws: 'MayTinhBuilder().ram(16).tao()' },
            ],
            hint: 'Kiểm tra if not self._cpu: raise ValueError(...) ngay đầu hàm tao().',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 2 — Mẫu Cấu trúc (Structural Patterns)',
    text: 'Lắp ghép lớp và đối tượng thành cấu trúc lớn nhưng vẫn lỏng lẻo: Adapter, Facade, Decorator, Proxy, Flyweight, Composite và Bridge.',
    lessons: [
      {
        id: 'adapter-facade',
        title: 'Adapter & Facade (Chuyển đổi giao diện & Mặt tiền đơn giản)',
        lead: 'Adapter giúp hai hệ thống "nói khác ngôn ngữ" làm việc được với nhau mà không sửa mã cũ; Facade bọc cả rừng lớp phức tạp sau một nút bấm gọn gàng.',
        lab: {
          kind: 'dp-structural',
          id: 'dp-structural-af',
          focus: 'adapter',
          title: 'Phòng Lab Structural: Bộ chuyển đổi Adapter & Mặt tiền Facade',
          lead: 'Theo dõi luồng chuyển đổi dữ liệu qua Adapter và so sánh gọi thủ công 4 subsystem với gọi 1 lệnh qua Facade.',
        },
        body: [
          `<h2>Adapter vs Facade — Đừng nhầm hai mẫu "bọc ngoài" này</h2>
<div class="prose-table"><table>
  <thead><tr><th>Tiêu chí</th><th>Adapter (Bộ chuyển đổi)</th><th>Facade (Mặt tiền)</th></tr></thead>
  <tbody>
    <tr><td><b>Mục đích</b></td><td>Biến đổi giao diện <b>có sẵn không tương thích</b> thành giao diện mà Client mong đợi</td><td>Tạo một giao diện <b>mới, đơn giản hơn</b> che giấu nhiều hệ thống con phức tạp</td></tr>
    <tr><td><b>Số lớp bọc</b></td><td>Thường bọc <b>1</b> đối tượng/thư viện cũ (Adaptee)</td><td>Điều phối <b>nhiều</b> hệ thống con (Subsystems) cùng lúc</td></tr>
    <tr><td><b>Ví dụ thật</b></td><td>Bọc SDK Stripe/VNPay/ZaloPay về chung giao diện <code>thanh_toan(vnd)</code></td><td><code>OrderFacade.checkout()</code> gọi Kho → Thanh toán → Hóa đơn → Email</td></tr>
  </tbody>
</table></div>`,
          { run: 'class CamBienDoF:  # Thư viện cũ chỉ trả độ F\n    def doc_f(self): return 86.0\n\nclass BoChuyenDoC:  # Adapter chuyển sang độ C\n    def __init__(self, cam_bien):\n        self.cam_bien = cam_bien\n    def doc_c(self):\n        return (self.cam_bien.doc_f() - 32) * 5 / 9\n\nprint("Nhiệt độ hiện tại:", BoChuyenDoC(CamBienDoF()).doc_c(), "°C")' },
        ],
        tasks: [
          {
            ask: 'Một thư viện thanh toán cũ <code>CongCu</code> chỉ có phương thức <code>pay_cents(cents)</code> (nhận số xu = VND × 100 và trả chuỗi <code>f"PAID:{cents}"</code>). Viết lớp <b>Adapter</b> <code>BoChuyenDoiCong(cong_cu)</code> cài đặt giao diện mới <code>thanh_toan(vnd)</code>.',
            start: 'class CongCu:\n    def pay_cents(self, cents):\n        return f"PAID:{cents}"\n\nclass BoChuyenDoiCong:\n    ',
            answer: 'class CongCu:\n    def pay_cents(self, cents):\n        return f"PAID:{cents}"\n\nclass BoChuyenDoiCong:\n    def __init__(self, cong_cu):\n        self.cong_cu = cong_cu\n\n    def thanh_toan(self, vnd):\n        return self.cong_cu.pay_cents(vnd * 100)',
            tests: [
              { call: 'BoChuyenDoiCong(CongCu()).thanh_toan(50)', want: '"PAID:5000"' },
              { call: 'BoChuyenDoiCong(CongCu()).thanh_toan(125)', want: '"PAID:12500"' },
            ],
            hint: 'Nhận đối tượng cong_cu trong __init__, rồi trong thanh_toan(vnd) gọi self.cong_cu.pay_cents(vnd * 100).',
          },
          {
            ask: 'Viết <b>Facade</b> <code>CuaHangFacade(kho, thanh_toan, giao_van)</code> gói 3 hệ thống con có sẵn: <code>kho.con_hang(sp)</code> (True/False) & <code>kho.tru_kho(sp)</code>, <code>thanh_toan.thu(tien)</code>, <code>giao_van.tao_don(sp)</code>. Hàm <code>mua(sp, tien)</code> trả <code>False</code> nếu hết hàng; ngược lại gọi đủ 3 bước và trả <code>True</code>.',
            start: 'class CuaHangFacade:\n    def __init__(self, kho, thanh_toan, giao_van):\n        ',
            answer: 'class CuaHangFacade:\n    def __init__(self, kho, thanh_toan, giao_van):\n        self.kho = kho\n        self.thanh_toan = thanh_toan\n        self.giao_van = giao_van\n\n    def mua(self, sp, tien):\n        if not self.kho.con_hang(sp):\n            return False\n        self.kho.tru_kho(sp)\n        self.thanh_toan.thu(tien)\n        self.giao_van.tao_don(sp)\n        return True',
            tests: [
              { do: 'log = []\nclass K:\n    def __init__(self, ok): self.ok = ok\n    def con_hang(self, s): return self.ok\n    def tru_kho(self, s): log.append("kho:" + s)\nclass T:\n    def thu(self, x): log.append("tien:" + str(x))\nclass G:\n    def tao_don(self, s): log.append("giao:" + s)\nf1 = CuaHangFacade(K(True), T(), G())\nf2 = CuaHangFacade(K(False), T(), G())', call: '(f1.mua("Sach", 90), log)', want: '(True, ["kho:Sach", "tien:90", "giao:Sach"])' },
              { call: 'f2.mua("Sach", 90)', want: 'False' },
            ],
            hint: 'Kiểm tra if not self.kho.con_hang(sp): return False trước khi gọi tru_kho, thu và tao_don.',
          },
        ],
      },
      {
        id: 'decorator',
        title: 'Decorator (Bọc chồng hành vi linh hoạt lúc chạy)',
        lead: 'Một quán cà phê có 5 loại nước và 6 loại topping — dùng kế thừa sẽ nổ thành hàng trăm lớp con. Decorator cho phép bọc chồng nhiều lớp hành vi gọn gàng như búp bê Nga.',
        lab: {
          kind: 'dp-structural',
          id: 'dp-structural-dec',
          focus: 'decorator',
          title: 'Phòng Lab Structural: Xếp chồng lớp bọc Decorator lúc chạy',
          lead: 'Bật/tắt các lớp bọc (Ghi Log, Nén Gzip, Mã hóa AES) quanh nguồn dữ liệu để thấy đường đi qua từng vỏ bọc và kết quả cộng dồn.',
        },
        body: [
          `<h2>Cơ chế Bọc chồng (Wrapper) đồng giao diện</h2>
<p>Cả đối tượng gốc (<em>Component</em>) lẫn mọi lớp trang trí (<em>Decorator</em>) đều tuân thủ <b>cùng một giao diện</b>. Nhờ đó bạn có thể bọc <code>DecoratorB(DecoratorA(Goc()))</code> bao nhiêu lớp tùy ý theo mọi thứ tự — mà không cần tạo sẵn lớp tổ hợp tĩnh! Đây là nền tảng của <code>BufferedInputStream(GZIPInputStream(FileInputStream(...)))</code> trong Java, Middleware HTTP và cú pháp <code>@decorator</code> trong Python.</p>`,
          { run: 'class TinNhanGoc:\n    def __init__(self, nd): self.nd = nd\n    def gui(self): return self.nd\n\nclass BocMaHoa:\n    def __init__(self, goc): self.goc = goc\n    def gui(self): return f"ENC({self.goc.gui()})"\n\nclass BocNen:\n    def __init__(self, goc): self.goc = goc\n    def gui(self): return f"ZIP({self.goc.gui()})"\n\nmsg = BocNen(BocMaHoa(TinNhanGoc("Xin chào")))\nprint(msg.gui())' },
        ],
        tasks: [
          {
            ask: 'Viết lớp gốc <code>DoUong(ten, gia)</code> có <code>gia()</code> và <code>mo_ta()</code>, cùng 2 lớp <b>Decorator</b> <code>ThemSua(du)</code> (cộng <code>5000</code> và nối <code>", sữa"</code>) và <code>ThemTranChau(du)</code> (cộng <code>7000</code> và nối <code>", trân châu"</code>) cho phép bọc chồng nhiều lần.',
            start: 'class DoUong:\n    def __init__(self, ten, gia):\n        self._ten = ten\n        self._gia = gia\n    def gia(self): return self._gia\n    def mo_ta(self): return self._ten\n\n',
            answer: 'class DoUong:\n    def __init__(self, ten, gia):\n        self._ten = ten\n        self._gia = gia\n    def gia(self): return self._gia\n    def mo_ta(self): return self._ten\n\nclass ThemSua:\n    def __init__(self, du): self.du = du\n    def gia(self): return self.du.gia() + 5000\n    def mo_ta(self): return self.du.mo_ta() + ", sữa"\n\nclass ThemTranChau:\n    def __init__(self, du): self.du = du\n    def gia(self): return self.du.gia() + 7000\n    def mo_ta(self): return self.du.mo_ta() + ", trân châu"',
            tests: [
              { do: 'ly = ThemTranChau(ThemSua(DoUong("Trà đen", 20000)))', call: 'ly.gia()', want: '32000' },
              { call: 'ly.mo_ta()', want: '"Trà đen, sữa, trân châu"' },
              { call: 'ThemSua(ThemSua(DoUong("Cà phê", 25000))).gia()', want: '35000' },
            ],
            hint: 'Mỗi Decorator giữ tham chiếu self.du và ủy quyền sang self.du.gia() / self.du.mo_ta() rồi cộng thêm phần của mình.',
          },
          {
            ask: 'Viết bộ Decorator xử lý chuỗi có chung phương thức <code>lay()</code>: <code>ChuoiGoc(s)</code>, <code>BocCatKhoangTrang(x)</code> (gọi <code>strip()</code>), <code>BocInHoa(x)</code> (gọi <code>upper()</code>), và <code>BocNgoac(x)</code> (trả về <code>"[" + x.lay() + "]"</code>).',
            start: 'class ChuoiGoc:\n    def __init__(self, s): self.s = s\n    def lay(self): return self.s\n\n',
            answer: 'class ChuoiGoc:\n    def __init__(self, s): self.s = s\n    def lay(self): return self.s\n\nclass BocCatKhoangTrang:\n    def __init__(self, x): self.x = x\n    def lay(self): return self.x.lay().strip()\n\nclass BocInHoa:\n    def __init__(self, x): self.x = x\n    def lay(self): return self.x.lay().upper()\n\nclass BocNgoac:\n    def __init__(self, x): self.x = x\n    def lay(self): return "[" + self.x.lay() + "]"',
            tests: [
              { call: 'BocNgoac(BocInHoa(BocCatKhoangTrang(ChuoiGoc("  hello  ")))).lay()', want: '"[HELLO]"' },
              { call: 'BocInHoa(BocNgoac(ChuoiGoc("ok"))).lay()', want: '"[OK]"' },
            ],
            hint: 'Mỗi lớp bọc gọi self.x.lay() rồi biến đổi kết quả trả về.',
          },
        ],
      },
      {
        id: 'proxy-flyweight',
        title: 'Proxy & Flyweight (Đại diện kiểm soát & Dùng chung RAM)',
        lead: 'Proxy đứng chắn trước đối tượng tốn kém để cache, kiểm quyền hoặc tải chậm; Flyweight tách phần dữ liệu dùng chung để nhét hàng triệu đối tượng vào vài MB RAM.',
        lab: {
          kind: 'dp-structural',
          id: 'dp-structural-pf',
          focus: 'proxy',
          title: 'Phòng Lab Structural: Caching/Protection Proxy & Bộ đệm Flyweight',
          lead: 'Gửi truy vấn lặp lại qua Proxy để xem Cache Hit cứu tải DB ra sao, và so sánh số đối tượng RAM khi bật/tắt Flyweight.',
        },
        body: [
          `<h2>Proxy — Người đại diện gác cổng</h2>
<p>Khác với Decorator (mục tiêu <em>thêm tính năng</em> do Client tự lắp), <b>Proxy</b> thường tự quản lý vòng đời hoặc quyền truy cập tới đối tượng thật (<em>RealSubject</em>) có cùng giao diện:</p>
<ul>
  <li><b>Caching Proxy:</b> lưu kết quả của truy vấn nặng (API, DB, ảnh) để lần gọi sau trả về tức thì.</li>
  <li><b>Protection Proxy:</b> kiểm tra quyền (<code>role == "admin"</code>) trước khi cho chạm vào tài nguyên nhạy cảm.</li>
  <li><b>Virtual (Lazy) Proxy:</b> trì hoãn việc nạp tệp video/ảnh nặng hàng chục MB cho tới đúng lúc người dùng bấm xem.</li>
</ul>
<h2>Flyweight — Tách nội tại để tiết kiệm 95% RAM</h2>
<p>Trong một game rừng cây 100.000 cái cây hay trình soạn thảo 1 triệu ký tự, lưu lại mảng texture 3D hay font chữ trong từng đối tượng sẽ nổ RAM ngay lập tức! <b>Flyweight</b> tách <b>trạng thái nội tại bất biến</b> (mesh/màu/font) vào 1 kho dùng chung (<em>Flyweight Factory</em>), còn từng đối tượng chỉ giữ <b>trạng thái ngoại tại nhẹ</b> (tọa độ <code>x, y</code>).</p>`,
          { run: 'class KhoAnh:\n    def __init__(self): self.lan_tai = 0\n    def tai(self, ten):\n        self.lan_tai += 1\n        return f"DATA({ten})"\n\nclass CacheProxy:\n    def __init__(self, kho):\n        self.kho = kho\n        self.cache = {}\n    def tai(self, ten):\n        if ten not in self.cache:\n            self.cache[ten] = self.kho.tai(ten)\n        return self.cache[ten]\n\nkho = KhoAnh()\np = CacheProxy(kho)\nprint(p.tai("banner.png"), p.tai("banner.png"), p.tai("logo.png"))\nprint("Số lần đọc đĩa thật:", kho.lan_tai)' },
        ],
        tasks: [
          {
            ask: 'Viết <b>Caching Proxy</b> <code>CacheProxy(nguon)</code> bọc <code>nguon</code> có phương thức <code>doc(khoa)</code>: lần đầu chưa có trong cache thì gọi <code>nguon.doc(khoa)</code> lưu lại; lần sau gặp cùng <code>khoa</code> trả thẳng từ cache và tăng thuộc tính <code>self.so_lan_hit</code> thêm 1.',
            start: 'class CacheProxy:\n    def __init__(self, nguon):\n        self.nguon = nguon\n        self._cache = {}\n        self.so_lan_hit = 0\n',
            answer: 'class CacheProxy:\n    def __init__(self, nguon):\n        self.nguon = nguon\n        self._cache = {}\n        self.so_lan_hit = 0\n\n    def doc(self, khoa):\n        if khoa in self._cache:\n            self.so_lan_hit += 1\n            return self._cache[khoa]\n        gt = self.nguon.doc(khoa)\n        self._cache[khoa] = gt\n        return gt',
            tests: [
              { do: 'class DB:\n    def __init__(self): self.calls = 0\n    def doc(self, k): self.calls += 1; return "val:" + k\ndb = DB()\np = CacheProxy(db)', call: '(p.doc("a"), p.doc("a"), p.doc("b"), db.calls, p.so_lan_hit)', want: '("val:a", "val:a", "val:b", 2, 1)' },
            ],
            hint: 'Kiểm tra if khoa in self._cache: tăng self.so_lan_hit và trả self._cache[khoa].',
          },
          {
            ask: 'Viết <b>Flyweight Factory</b> <code>KhoKieuChu</code> quản lý các đối tượng <code>KieuChu(font, co)</code>: phương thức <code>lay(font, co)</code> trả về <b>đúng cùng 1 đối tượng</b> (<code>is</code>) nếu cặp <code>(font, co)</code> đã tồn tại, và <code>so_mau()</code> trả về số lượng kiểu chữ đang lưu trong kho.',
            start: 'class KieuChu:\n    def __init__(self, font, co):\n        self.font = font\n        self.co = co\n\nclass KhoKieuChu:\n    def __init__(self):\n        self._kho = {}\n',
            answer: 'class KieuChu:\n    def __init__(self, font, co):\n        self.font = font\n        self.co = co\n\nclass KhoKieuChu:\n    def __init__(self):\n        self._kho = {}\n\n    def lay(self, font, co):\n        key = (font, co)\n        if key not in self._kho:\n            self._kho[key] = KieuChu(font, co)\n        return self._kho[key]\n\n    def so_mau(self):\n        return len(self._kho)',
            tests: [
              { do: 'k = KhoKieuChu()\na = k.lay("Arial", 14)\nb = k.lay("Arial", 14)\nc = k.lay("Mono", 12)', call: '(a is b, a is not c, k.so_mau())', want: '(True, True, 2)' },
            ],
            hint: 'Dùng tuple (font, co) làm khóa trong dictionary self._kho.',
          },
        ],
      },
      {
        id: 'composite-bridge',
        title: 'Composite & Bridge (Cấu trúc cây đồng nhất & Tách 2 chiều mở rộng)',
        lead: 'Composite giúp tính tổng trên 1 tệp lẻ hay cả cây thư mục lồng 10 tầng bằng đúng 1 lời gọi; Bridge tách 2 chiều thay đổi độc lập để tránh nổ M × N lớp.',
        lab: {
          kind: 'dp-structural',
          id: 'dp-structural-cb',
          focus: 'composite',
          title: 'Phòng Lab Structural: Cây đệ quy Composite & Ma trận tách chiều Bridge',
          lead: 'Khám phá tổng dung lượng đệ quy trên cây thư mục Composite và đối chiếu số lớp M × N vs M + N của Bridge.',
        },
        body: [
          `<h2>Composite — Xử lý Lá và Nhánh như nhau</h2>
<p>Khi dữ liệu có dạng cây (thư mục chứa tệp &amp; thư mục con, hộp hàng chứa sản phẩm &amp; hộp nhỏ hơn, cây DOM/React Component), <b>Composite</b> đặt chung 1 giao diện (ví dụ <code>dung_luong()</code>) cho cả <b>Lá (Leaf)</b> lẫn <b>Nhánh (Container)</b>. Nhờ đó Client duyệt toàn cây bằng đệ quy mà không cần viết <code>if isinstance(..., ThuMuc)</code>.</p>
<h2>Bridge — Biến M × N lớp thành M + N lớp</h2>
<p>Giả sử bạn có 3 loại điều khiển (Cơ bản, Nâng cao, Giọng nói) và 4 thiết bị (TV, Loa, Điều hòa, Máy chiếu). Nếu dùng kế thừa chéo sẽ thành <code>3 × 4 = 12</code> lớp! <b>Bridge</b> tách riêng 2 nhánh rồi nối chúng bằng 1 "cây cầu" thuộc tính (<code>self.thiet_bi</code>) → chỉ còn <code>3 + 4 = 7</code> lớp và mỗi bên mở rộng hoàn toàn độc lập.</p>`,
          { run: 'class Tep:\n    def __init__(self, ten, kb): self.ten, self.kb = ten, kb\n    def dung_luong(self): return self.kb\n\nclass ThuMuc:\n    def __init__(self, ten): self.ten, self.con = ten, []\n    def them(self, muc): self.con.append(muc); return self\n    def dung_luong(self): return sum(m.dung_luong() for m in self.con)\n\ngoc = ThuMuc("src").them(Tep("app.js", 40)).them(ThuMuc("mon").them(Tep("os.js", 25)).them(Tep("db.js", 35)))\nprint("Tổng dung lượng cây thư mục:", goc.dung_luong(), "KB")' },
        ],
        tasks: [
          {
            ask: 'Áp dụng <b>Composite</b>: viết <code>SanPham(ten, gia)</code> (lá) và <code>HopQua(ten)</code> (nhánh) có phương thức <code>them(muc)</code> và <code>tong_gia()</code> tính đệ quy tổng giá của mọi sản phẩm và hộp con bên trong (cả <code>SanPham</code> lẫn <code>HopQua</code> đều có <code>tong_gia()</code>).',
            start: 'class SanPham:\n    def __init__(self, ten, gia):\n        self.ten = ten\n        self.gia = gia\n    def tong_gia(self):\n        return self.gia\n\nclass HopQua:\n    ',
            answer: 'class SanPham:\n    def __init__(self, ten, gia):\n        self.ten = ten\n        self.gia = gia\n    def tong_gia(self):\n        return self.gia\n\nclass HopQua:\n    def __init__(self, ten):\n        self.ten = ten\n        self._muc = []\n    def them(self, muc):\n        self._muc.append(muc)\n        return self\n    def tong_gia(self):\n        return sum(m.tong_gia() for m in self._muc)',
            tests: [
              { do: 'nho = HopQua("Hộp trà").them(SanPham("Trà", 50)).them(SanPham("Mứt", 30))\nto = HopQua("Giỏ Tết").them(nho).them(SanPham("Bánh", 70))', call: 'to.tong_gia()', want: '150' },
              { call: 'HopQua("Rỗng").tong_gia()', want: '0' },
            ],
            hint: 'HopQua.tong_gia() trả về sum(m.tong_gia() for m in self._muc).',
          },
          {
            ask: 'Áp dụng <b>Bridge</b>: viết lớp thiết bị <code>ThietBi</code> (khởi tạo <code>am_luong = 30</code>, có <code>dat_am_luong(v)</code> kẹp trong đoạn <code>0..100</code>), lớp <code>DieuKhien(tb)</code> có <code>tang()</code> (+10) và <code>giam()</code> (-10), và lớp con <code>DieuKhienNangCao(DieuKhien)</code> thêm phương thức <code>tat_tieng()</code> đặt âm lượng về <code>0</code>.',
            start: 'class ThietBi:\n    def __init__(self):\n        self.am_luong = 30\n    def dat_am_luong(self, v):\n        self.am_luong = max(0, min(100, v))\n\nclass DieuKhien:\n    ',
            answer: 'class ThietBi:\n    def __init__(self):\n        self.am_luong = 30\n    def dat_am_luong(self, v):\n        self.am_luong = max(0, min(100, v))\n\nclass DieuKhien:\n    def __init__(self, tb):\n        self.tb = tb\n    def tang(self):\n        self.tb.dat_am_luong(self.tb.am_luong + 10)\n    def giam(self):\n        self.tb.dat_am_luong(self.tb.am_luong - 10)\n\nclass DieuKhienNangCao(DieuKhien):\n    def tat_tieng(self):\n        self.tb.dat_am_luong(0)',
            tests: [
              { do: 'tv = ThietBi()\ndk = DieuKhienNangCao(tv)\ndk.tang()\ndk.tang()', call: 'tv.am_luong', want: '50' },
              { do: 'dk.giam()', call: 'tv.am_luong', want: '40' },
              { do: 'dk.tat_tieng()', call: 'tv.am_luong', want: '0' },
            ],
            hint: 'DieuKhien giữ cây cầu self.tb và gọi self.tb.dat_am_luong(...); DieuKhienNangCao kế thừa DieuKhien.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 3 — Mẫu Hành vi Cốt lõi (Behavioral Patterns I)',
    text: 'Cách các đối tượng cộng tác, hoán đổi thuật toán và phản ứng theo sự kiện: Strategy, Template Method, Observer, Mediator, Command và Memento.',
    lessons: [
      {
        id: 'strategy-template',
        title: 'Strategy & Template Method (Hoán đổi thuật toán & Khung quy trình)',
        lead: 'Cả hai đều giúp thay đổi phần thuật toán biến thiên mà không lặp code: Strategy hoán đổi bằng Composition lúc chạy, còn Template Method cố định khung quy trình ở lớp cha.',
        lab: {
          kind: 'dp-behavioral',
          id: 'dp-beh-st',
          focus: 'strategy',
          title: 'Phòng Lab Behavioral: Hoán đổi Strategy & Khung Template Method',
          lead: 'Đổi chiến lược tính phí vận chuyển ngay lúc chạy trên cùng đơn hàng và quan sát các bước trong Template Method.',
        },
        body: [
          `<h2>So sánh Strategy vs Template Method</h2>
<div class="prose-table"><table>
  <thead><tr><th>Tiêu chí</th><th>Strategy</th><th>Template Method</th></tr></thead>
  <tbody>
    <tr><td><b>Cơ chế</b></td><td><b>Composition</b> (truyền đối tượng chiến lược vào Context)</td><td><b>Inheritance</b> (lớp cha định nghĩa khung các bước, lớp con ghi đè bước lẻ)</td></tr>
    <tr><td><b>Đổi lúc chạy?</b></td><td><b>Có</b> — gọi <code>set_strategy(...)</code> bất cứ lúc nào</td><td>Không — cố định theo lớp con lúc khởi tạo</td></tr>
    <tr><td><b>Ví dụ thực tế</b></td><td>Thuật toán định tuyến bản đồ (ô tô / đi bộ / xe máy), cổng thanh toán, bộ nén</td><td>Framework lifecycle (<code>setup → run → teardown</code> trong unittest/JUnit)</td></tr>
  </tbody>
</table></div>`,
          { run: 'class TinhPhiTieuChuan:\n    def tinh(self, kl): return kl * 10000\n\nclass TinhPhiHoaToc:\n    def tinh(self, kl): return kl * 20000 + 15000\n\nclass DonHang:\n    def __init__(self, kl, chien_luoc):\n        self.kl = kl\n        self.chien_luoc = chien_luoc\n    def phi_ship(self): return self.chien_luoc.tinh(self.kl)\n\ndon = DonHang(2, TinhPhiTieuChuan())\nprint("Tiêu chuẩn:", don.phi_ship())\ndon.chien_luoc = TinhPhiHoaToc()\nprint("Đổi sang hỏa tốc lúc chạy:", don.phi_ship())' },
        ],
        tasks: [
          {
            ask: 'Áp dụng <b>Strategy</b>: viết 3 chiến lược tính cước có <code>tinh(kl)</code>: <code>GiaoTieuChuan</code> (<code>kl * 10000</code>), <code>GiaoNhanh</code> (<code>kl * 20000 + 15000</code>), <code>GiaoMienPhi</code> (<code>0</code>); cùng lớp <code>DonGiaoHang(kl, chien_luoc)</code> có <code>doi_chien_luoc(cl)</code> và <code>phi_ship()</code>.',
            start: 'class GiaoTieuChuan:\n    def tinh(self, kl): return kl * 10000\n\nclass DonGiaoHang:\n    ',
            answer: 'class GiaoTieuChuan:\n    def tinh(self, kl): return kl * 10000\n\nclass GiaoNhanh:\n    def tinh(self, kl): return kl * 20000 + 15000\n\nclass GiaoMienPhi:\n    def tinh(self, kl): return 0\n\nclass DonGiaoHang:\n    def __init__(self, kl, chien_luoc):\n        self.kl = kl\n        self.chien_luoc = chien_luoc\n    def doi_chien_luoc(self, cl):\n        self.chien_luoc = cl\n    def phi_ship(self):\n        return self.chien_luoc.tinh(self.kl)',
            tests: [
              { do: 'd = DonGiaoHang(3, GiaoTieuChuan())', call: 'd.phi_ship()', want: '30000' },
              { do: 'd.doi_chien_luoc(GiaoNhanh())', call: 'd.phi_ship()', want: '75000' },
              { do: 'd.doi_chien_luoc(GiaoMienPhi())', call: 'd.phi_ship()', want: '0' },
            ],
            hint: 'DonGiaoHang ủy quyền tính cước cho self.chien_luoc.tinh(self.kl) và cho phép đổi bằng doi_chien_luoc.',
          },
          {
            ask: 'Áp dụng <b>Template Method</b>: viết lớp cha <code>BoXuLy</code> có phương thức khung <code>chay(du_lieu)</code> thực thi đúng 3 bước: <code>x = self.lam_sach(du_lieu)</code> → <code>y = self.bien_doi(x)</code> → <code>return self.dinh_dang(y)</code> (mặc định <code>dinh_dang(y)</code> trả <code>str(y)</code>). Viết lớp con <code>XuLyChuoi(BoXuLy)</code> (cắt khoảng trắng rồi in hoa) và <code>XuLySo(BoXuLy)</code> (chuyển sang <code>int</code> rồi nhân đôi).',
            start: 'class BoXuLy:\n    def chay(self, du_lieu):\n        x = self.lam_sach(du_lieu)\n        y = self.bien_doi(x)\n        return self.dinh_dang(y)\n    def dinh_dang(self, y):\n        return str(y)\n\n',
            answer: 'class BoXuLy:\n    def chay(self, du_lieu):\n        x = self.lam_sach(du_lieu)\n        y = self.bien_doi(x)\n        return self.dinh_dang(y)\n    def dinh_dang(self, y):\n        return str(y)\n\nclass XuLyChuoi(BoXuLy):\n    def lam_sach(self, d): return d.strip()\n    def bien_doi(self, x): return x.upper()\n\nclass XuLySo(BoXuLy):\n    def lam_sach(self, d): return int(d)\n    def bien_doi(self, x): return x * 2',
            tests: [
              { call: 'XuLyChuoi().chay("  quoc lo it ")', want: '"QUOC LO IT"' },
              { call: 'XuLySo().chay(" 21 ")', want: '"42"' },
              { call: 'isinstance(XuLySo(), BoXuLy)', want: 'True' },
            ],
            hint: 'Lớp con chỉ cài 2 bước biến thiên lam_sach và bien_doi, tái sử dụng nguyên khung chay() và dinh_dang() ở lớp cha.',
          },
        ],
      },
      {
        id: 'observer-mediator',
        title: 'Observer & Mediator (Pub/Sub Sự kiện & Trung gian điều phối)',
        lead: 'Observer tự động phát tin tới hàng trăm bên đăng ký khi dữ liệu thay đổi; Mediator gom mạng lưới giao tiếp chằng chịt N×N về đúng một điểm điều phối trung tâm.',
        lab: {
          kind: 'dp-behavioral',
          id: 'dp-beh-om',
          focus: 'observer',
          title: 'Phòng Lab Behavioral: Sự kiện Observer (Pub/Sub) & Phòng Chat Mediator',
          lead: 'Bật/tắt đăng ký từng kênh Observer (Email, Push App, Kho hàng) rồi phát sự kiện để xem thông báo truyền tức thì.',
        },
        body: [
          `<h2>Observer (Publish / Subscribe)</h2>
<p>Chủ thể (<b>Subject / Publisher</b>) giữ danh sách các <b>Observer (Subscriber)</b> mà không cần biết chi tiết họ là ai. Khi có sự kiện mới, Subject chỉ việc lặp gọi <code>observer.update(event)</code>. Toàn bộ lập trình giao diện hiện đại (DOM <code>addEventListener</code>, React state, RxJS, WebSocket Realtime) đều xoay quanh mẫu này! Lưu ý: nhớ hủy đăng ký (<code>unsubscribe</code>) khi đóng màn hình để tránh rò rỉ bộ nhớ.</p>
<h2>Mediator — Xóa mạng lưới phụ thuộc chằng chịt</h2>
<p>Nếu 6 thành phần UI (nút gửi, ô nhập, bộ lọc, bộ đếm...) gọi thẳng chéo sang nhau sẽ tạo <code>N × (N − 1)</code> mối liên kết cứng. <b>Mediator</b> đóng vai trò "tháp điều khiển không lưu": mọi thành phần chỉ báo về Mediator, và Mediator điều phối sang các bên liên quan.</p>`,
          { run: 'class SanPham:\n    def __init__(self, ten):\n        self.ten = ten\n        self._nghe = []\n    def dang_ky(self, o): self._nghe.append(o)\n    def co_hang(self):\n        for o in self._nghe: o.bao(f"{self.ten} đã về kho!")\n\nclass Khach:\n    def __init__(self, ten): self.ten = ten\n    def bao(self, tin): print(f"[{self.ten}] nhận: {tin}")\n\nsp = SanPham("Bàn phím cơ")\nsp.dang_ky(Khach("Lan"))\nsp.dang_ky(Khach("Huy"))\nsp.co_hang()' },
        ],
        tasks: [
          {
            ask: 'Áp dụng <b>Observer</b>: viết <code>NguoiNghe(ten)</code> (có danh sách <code>hop_thu = []</code> và <code>cap_nhat(tin)</code> thêm tin vào <code>hop_thu</code>) cùng <code>KenhThongBao</code> có <code>dang_ky(nghe)</code> (không thêm trùng), <code>huy(nghe)</code> và <code>phat(tin)</code>.',
            start: 'class NguoiNghe:\n    def __init__(self, ten):\n        self.ten = ten\n        self.hop_thu = []\n    def cap_nhat(self, tin):\n        self.hop_thu.append(tin)\n\nclass KenhThongBao:\n    ',
            answer: 'class NguoiNghe:\n    def __init__(self, ten):\n        self.ten = ten\n        self.hop_thu = []\n    def cap_nhat(self, tin):\n        self.hop_thu.append(tin)\n\nclass KenhThongBao:\n    def __init__(self):\n        self._ds = []\n    def dang_ky(self, nghe):\n        if nghe not in self._ds:\n            self._ds.append(nghe)\n    def huy(self, nghe):\n        if nghe in self._ds:\n            self._ds.remove(nghe)\n    def phat(self, tin):\n        for n in self._ds:\n            n.cap_nhat(tin)',
            tests: [
              { do: 'k = KenhThongBao()\na, b = NguoiNghe("Lan"), NguoiNghe("Huy")\nk.dang_ky(a)\nk.dang_ky(a)\nk.dang_ky(b)\nk.phat("Tin 1")\nk.huy(b)\nk.phat("Tin 2")', call: '(a.hop_thu, b.hop_thu)', want: '(["Tin 1", "Tin 2"], ["Tin 1"])' },
            ],
            hint: 'Kiểm tra if nghe not in self._ds trước khi append; trong huy() kiểm tra if nghe in self._ds trước khi remove.',
          },
          {
            ask: 'Áp dụng <b>Mediator</b>: viết <code>ThanhVien(ten)</code> (có danh sách <code>da_nhan = []</code>) và trung gian <code>PhongChat</code> có <code>tham_gia(tv)</code> và <code>gui(nguoi_gui, tin)</code> phát chuỗi <code>f"{nguoi_gui.ten}: {tin}"</code> vào <code>da_nhan</code> của <b>mọi thành viên khác</b> (trừ chính <code>nguoi_gui</code>).',
            start: 'class ThanhVien:\n    def __init__(self, ten):\n        self.ten = ten\n        self.da_nhan = []\n\nclass PhongChat:\n    ',
            answer: 'class ThanhVien:\n    def __init__(self, ten):\n        self.ten = ten\n        self.da_nhan = []\n\nclass PhongChat:\n    def __init__(self):\n        self._tv = []\n    def tham_gia(self, tv):\n        if tv not in self._tv:\n            self._tv.append(tv)\n    def gui(self, nguoi_gui, tin):\n        msg = f"{nguoi_gui.ten}: {tin}"\n        for tv in self._tv:\n            if tv is not nguoi_gui:\n                tv.da_nhan.append(msg)',
            tests: [
              { do: 'p = PhongChat()\na, b, c = ThanhVien("Lan"), ThanhVien("Huy"), ThanhVien("An")\nfor x in (a, b, c): p.tham_gia(x)\np.gui(a, "Chào cả nhóm")', call: '(a.da_nhan, b.da_nhan, c.da_nhan)', want: '([], ["Lan: Chào cả nhóm"], ["Lan: Chào cả nhóm"])' },
            ],
            hint: 'Trong gui(nguoi_gui, tin), lặp qua self._tv và chỉ append cho tv is not nguoi_gui.',
          },
        ],
      },
      {
        id: 'command-memento',
        title: 'Command & Memento (Đóng gói thao tác & Hoàn tác Undo/Redo)',
        lead: 'Làm thế nào trình soạn thảo văn bản hay Photoshop hỗ trợ nhấn Ctrl+Z quay ngược 50 bước? Bí mật nằm ở cặp đôi Command và Memento.',
        lab: {
          kind: 'dp-behavioral',
          id: 'dp-beh-cm',
          focus: 'command',
          title: 'Phòng Lab Behavioral: Ngăn xếp Lệnh Command (Undo/Redo) & Ảnh chụp Memento',
          lead: 'Chạy thử các lệnh chỉnh sửa văn bản rồi bấm Undo ↶ / Redo ↷ để quan sát ngăn xếp Command và ảnh chụp trạng thái Memento.',
        },
        body: [
          `<h2>Command — Biến yêu cầu thành đối tượng độc lập</h2>
<p><b>Command</b> đóng gói toàn bộ thông tin của một thao tác (đối tượng nhận, hành động, tham số) vào một lớp có <code>execute()</code> và <code>undo()</code>. Nhờ thao tác giờ đã là đối tượng dữ liệu, bạn có thể đẩy vào <b>ngăn xếp lịch sử (Undo/Redo)</b>, đẩy vào <b>hàng đợi chạy sau (Job Queue)</b> hoặc ghi thành nhật ký giao dịch.</p>
<h2>Memento — Chụp ảnh trạng thái mà không phá Đóng gói</h2>
<p>Đôi khi không thể "tính ngược" phép toán để Undo (ví dụ phép xóa định dạng phức tạp). <b>Memento</b> để chính đối tượng gốc (<em>Originator</em>) tự chụp một bản lưu bất biến (<code>save() → Snapshot</code>) giao cho người giữ lịch sử (<em>Caretaker</em>), và khi cần chỉ việc gọi <code>restore(snapshot)</code>.</p>`,
          { run: 'class MayTinh:\n    def __init__(self): self.gt = 0\n\nclass LenhCong:\n    def __init__(self, mt, x): self.mt, self.x = mt, x\n    def thuc_hien(self): self.mt.gt += self.x\n    def hoan_tac(self): self.mt.gt -= self.x\n\nmt = MayTinh()\nls = []\nfor x in (10, 5):\n    c = LenhCong(mt, x); c.thuc_hien(); ls.append(c)\nprint("Sau 2 lệnh:", mt.gt)\nls.pop().hoan_tac()\nprint("Sau Undo 1 lần:", mt.gt)' },
        ],
        tasks: [
          {
            ask: 'Áp dụng <b>Command + Undo</b>: viết <code>MayTinh</code> (bắt đầu <code>gia_tri = 0</code>), lệnh <code>LenhCong(mt, x)</code> (<code>thuc_hien</code> cộng <code>x</code>, <code>hoan_tac</code> trừ <code>x</code>), và <code>BoDieuKhien</code> quản lý lịch sử có <code>chay(lenh)</code> và <code>undo()</code> (nếu lịch sử rỗng thì không báo lỗi).',
            start: 'class MayTinh:\n    def __init__(self): self.gia_tri = 0\n\nclass LenhCong:\n    ',
            answer: 'class MayTinh:\n    def __init__(self): self.gia_tri = 0\n\nclass LenhCong:\n    def __init__(self, mt, x):\n        self.mt = mt\n        self.x = x\n    def thuc_hien(self):\n        self.mt.gia_tri += self.x\n    def hoan_tac(self):\n        self.mt.gia_tri -= self.x\n\nclass BoDieuKhien:\n    def __init__(self):\n        self._lich_su = []\n    def chay(self, lenh):\n        lenh.thuc_hien()\n        self._lich_su.append(lenh)\n    def undo(self):\n        if self._lich_su:\n            self._lich_su.pop().hoan_tac()',
            tests: [
              { do: 'mt = MayTinh()\ndk = BoDieuKhien()\ndk.chay(LenhCong(mt, 10))\ndk.chay(LenhCong(mt, 25))', call: 'mt.gia_tri', want: '35' },
              { do: 'dk.undo()', call: 'mt.gia_tri', want: '10' },
              { do: 'dk.undo()\ndk.undo()', call: 'mt.gia_tri', want: '0' },
            ],
            hint: 'BoDieuKhien lưu các lệnh đã chạy trong list làm stack; undo() kiểm tra if self._lich_su rồi pop().hoan_tac().',
          },
          {
            ask: 'Áp dụng <b>Memento</b>: viết lớp <code>BanLuu(noi_dung)</code> (chỉ giữ bản sao chuỗi) và <code>TrinhSoanThao</code> có thuộc tính <code>noi_dung = ""</code>, phương thức <code>viet(them)</code> (nối chuỗi), <code>chup()</code> (trả về đối tượng <code>BanLuu</code>), và <code>khoi_phuc(ban_luu)</code>.',
            start: 'class BanLuu:\n    def __init__(self, noi_dung):\n        self._nd = noi_dung\n\nclass TrinhSoanThao:\n    ',
            answer: 'class BanLuu:\n    def __init__(self, noi_dung):\n        self._nd = noi_dung\n\nclass TrinhSoanThao:\n    def __init__(self):\n        self.noi_dung = ""\n    def viet(self, them):\n        self.noi_dung += them\n    def chup(self):\n        return BanLuu(self.noi_dung)\n    def khoi_phuc(self, ban_luu):\n        self.noi_dung = ban_luu._nd',
            tests: [
              { do: 'ed = TrinhSoanThao()\ned.viet("Xin ")\nsnap1 = ed.chup()\ned.viet("chào bạn!")', call: 'ed.noi_dung', want: '"Xin chào bạn!"' },
              { do: 'ed.khoi_phuc(snap1)', call: 'ed.noi_dung', want: '"Xin "' },
            ],
            hint: 'chup() trả BanLuu(self.noi_dung); khoi_phuc(ban_luu) gán lại self.noi_dung = ban_luu._nd.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 4 — Máy trạng thái, Dây chuyền Middleware & Toàn cảnh 22 GoF',
    text: 'Hoàn thiện trọn bộ 22 mẫu GoF: State, Chain of Responsibility, Iterator, Visitor và ma trận chọn mẫu thiết kế thực chiến.',
    lessons: [
      {
        id: 'state-chain-iterator',
        title: 'State, Chain of Responsibility, Iterator, Visitor & Bản đồ 22 GoF',
        lead: 'Biến máy trạng thái rối rắm thành các lớp gọn gàng với State, xây chuỗi Middleware như Express với Chain of Responsibility và nắm trọn bản đồ chọn nhanh 22 mẫu GoF.',
        lab: {
          kind: 'dp-behavioral',
          id: 'dp-beh-sc',
          focus: 'chain',
          title: 'Phòng Lab Behavioral: Chuỗi Middleware (Chain of Responsibility) & Máy trạng thái (State)',
          lead: 'Bật/tắt Token đăng nhập, quyền Admin và hạn mức Rate Limit để trace request đi qua từng mắt xích Middleware, hoặc điều khiển vòng đời Đơn hàng theo State Pattern.',
        },
        body: [
          `<h2>State vs Strategy &amp; Chain of Responsibility</h2>
<ul>
  <li><b>State (Trạng thái):</b> thay vì nhồi hàng chục câu <code>if self.state == "MOI": ... elif self.state == "DA_TRA": ...</code>, mỗi trạng thái là một lớp riêng tự biết hành vi hợp lệ và tự chuyển đối tượng sang trạng thái kế tiếp!</li>
  <li><b>Chain of Responsibility (Chuỗi trách nhiệm):</b> nối các bộ xử lý thành 1 dây chuyền <code>Auth → RateLimit → Validate → Controller</code>; mỗi mắt xích hoặc chặn/trả lỗi ngay, hoặc chuyển tiếp cho mắt xích kế tiếp (<code>self._sau.xu_ly(req)</code>).</li>
  <li><b>Iterator &amp; Visitor:</b> <b>Iterator</b> duyệt tập hợp mà không lộ cấu trúc bên trong (Python <code>__iter__ / __next__</code>, <code>yield</code>); <b>Visitor</b> cho phép thêm phép toán mới lên cây đối tượng (AST trình biên dịch, xuất PDF/XML) mà không sửa các lớp nút.</li>
</ul>
<h2>Bản đồ chọn nhanh trọn bộ 22 Mẫu GoF</h2>
<div class="prose-table"><table>
  <thead><tr><th>Khi gặp bài toán...</th><th>Mẫu GoF phù hợp</th><th>Nhóm</th></tr></thead>
  <tbody>
    <tr><td>Đúng 1 bản thể toàn cục / Nhân bản đối tượng nặng</td><td><b>Singleton</b> / <b>Prototype</b></td><td>Creational</td></tr>
    <tr><td>Tách khởi tạo lớp cụ thể / Tạo họ sản phẩm đồng bộ / Nhiều tham số tùy chọn</td><td><b>Factory Method</b> / <b>Abstract Factory</b> / <b>Builder</b></td><td>Creational</td></tr>
    <tr><td>Khớp API không tương thích / Che giấu nhiều subsystem phức tạp</td><td><b>Adapter</b> / <b>Facade</b></td><td>Structural</td></tr>
    <tr><td>Bọc thêm hành vi lúc chạy / Gác cổng cache-quyền / Dùng chung dữ liệu tiết kiệm RAM</td><td><b>Decorator</b> / <b>Proxy</b> / <b>Flyweight</b></td><td>Structural</td></tr>
    <tr><td>Cây đệ quy lá-nhánh đồng nhất / Tách 2 chiều mở rộng M×N → M+N</td><td><b>Composite</b> / <b>Bridge</b></td><td>Structural</td></tr>
    <tr><td>Hoán đổi thuật toán / Cố định khung bước / Pub-Sub sự kiện / Trung gian N×N</td><td><b>Strategy</b> / <b>Template Method</b> / <b>Observer</b> / <b>Mediator</b></td><td>Behavioral</td></tr>
    <tr><td>Undo-Redo &amp; hàng đợi / Chụp trạng thái / Máy trạng thái / Dây chuyền Middleware</td><td><b>Command</b> / <b>Memento</b> / <b>State</b> / <b>Chain of Responsibility</b></td><td>Behavioral</td></tr>
    <tr><td>Duyệt tập hợp ẩn cấu trúc / Tách thuật toán ra khỏi cây nút AST</td><td><b>Iterator</b> / <b>Visitor</b></td><td>Behavioral</td></tr>
  </tbody>
</table></div>`,
          { run: 'class BoXuLy:\n    def __init__(self): self._sau = None\n    def noi(self, sau): self._sau = sau; return sau\n    def xu_ly(self, req):\n        return self._sau.xu_ly(req) if self._sau else "OK"\n\nclass KiemTraAuth(BoXuLy):\n    def xu_ly(self, req):\n        if not req.get("user"): return "401 Chưa đăng nhập"\n        return super().xu_ly(req)\n\nclass KiemTraAdmin(BoXuLy):\n    def xu_ly(self, req):\n        if req.get("role") != "admin": return "403 Không có quyền"\n        return super().xu_ly(req)\n\nchuoi = KiemTraAuth()\nchuoi.noi(KiemTraAdmin())\nprint(chuoi.xu_ly({}))\nprint(chuoi.xu_ly({"user": "Lan", "role": "user"}))\nprint(chuoi.xu_ly({"user": "Duy", "role": "admin"}))' },
        ],
        tasks: [
          {
            ask: 'Áp dụng <b>Chain of Responsibility</b>: viết lớp cơ sở <code>BoXuLy</code> (có <code>noi_tiep(sau)</code> trả về <code>sau</code> và <code>xu_ly(req)</code> chuyển sang <code>self._sau</code>) cùng 3 mắt xích: <code>KiemTraDangNhap</code> (thiếu <code>req.get("user")</code> trả <code>"401"</code>), <code>KiemTraQuyen</code> (<code>req.get("role") != "admin"</code> trả <code>"403"</code>), và <code>XuLyChinh</code> (trả <code>"200:" + req["path"]</code>).',
            start: 'class BoXuLy:\n    def __init__(self): self._sau = None\n    def noi_tiep(self, sau):\n        self._sau = sau\n        return sau\n    def xu_ly(self, req):\n        return self._sau.xu_ly(req) if self._sau else None\n\n',
            answer: 'class BoXuLy:\n    def __init__(self): self._sau = None\n    def noi_tiep(self, sau):\n        self._sau = sau\n        return sau\n    def xu_ly(self, req):\n        return self._sau.xu_ly(req) if self._sau else None\n\nclass KiemTraDangNhap(BoXuLy):\n    def xu_ly(self, req):\n        if not req.get("user"): return "401"\n        return super().xu_ly(req)\n\nclass KiemTraQuyen(BoXuLy):\n    def xu_ly(self, req):\n        if req.get("role") != "admin": return "403"\n        return super().xu_ly(req)\n\nclass XuLyChinh(BoXuLy):\n    def xu_ly(self, req):\n        return "200:" + req["path"]',
            tests: [
              { do: 'dau = KiemTraDangNhap()\ndau.noi_tiep(KiemTraQuyen()).noi_tiep(XuLyChinh())', call: 'dau.xu_ly({"path": "/admin"})', want: '"401"' },
              { call: 'dau.xu_ly({"user": "Lan", "role": "user", "path": "/admin"})', want: '"403"' },
              { call: 'dau.xu_ly({"user": "Duy", "role": "admin", "path": "/admin"})', want: '"200:/admin"' },
            ],
            hint: 'Mỗi mắt xích kiểm tra điều kiện của mình; nếu hợp lệ thì gọi return super().xu_ly(req) để truyền tiếp.',
          },
          {
            ask: 'Áp dụng <b>State Pattern</b> cho vòng đời đơn hàng <code>DonHang</code> (bắt đầu ở <code>TrangThaiMoi</code>, tên <code>"MOI"</code>): gọi <code>thanh_toan()</code> ở <code>MOI</code> chuyển sang <code>TrangThaiDaTra</code> (<code>"DA_TRA"</code>) và trả <code>True</code> (gọi ở trạng thái khác trả <code>False</code>); gọi <code>giao()</code> chỉ hợp lệ ở <code>DA_TRA</code>, chuyển sang <code>TrangThaiDaGiao</code> (<code>"DA_GIAO"</code>) và trả <code>True</code> (các trạng thái khác trả <code>False</code>). Cung cấp <code>ten_trang_thai()</code>.',
            start: 'class TrangThaiMoi:\n    ten = "MOI"\n    def thanh_toan(self, don):\n        don.trang_thai = TrangThaiDaTra()\n        return True\n    def giao(self, don): return False\n\n',
            answer: 'class TrangThaiMoi:\n    ten = "MOI"\n    def thanh_toan(self, don):\n        don.trang_thai = TrangThaiDaTra()\n        return True\n    def giao(self, don): return False\n\nclass TrangThaiDaTra:\n    ten = "DA_TRA"\n    def thanh_toan(self, don): return False\n    def giao(self, don):\n        don.trang_thai = TrangThaiDaGiao()\n        return True\n\nclass TrangThaiDaGiao:\n    ten = "DA_GIAO"\n    def thanh_toan(self, don): return False\n    def giao(self, don): return False\n\nclass DonHang:\n    def __init__(self): self.trang_thai = TrangThaiMoi()\n    def thanh_toan(self): return self.trang_thai.thanh_toan(self)\n    def giao(self): return self.trang_thai.giao(self)\n    def ten_trang_thai(self): return self.trang_thai.ten',
            tests: [
              { do: 'd = DonHang()', call: '(d.ten_trang_thai(), d.giao())', want: '("MOI", False)' },
              { call: '(d.thanh_toan(), d.ten_trang_thai())', want: '(True, "DA_TRA")' },
              { call: '(d.thanh_toan(), d.giao(), d.ten_trang_thai())', want: '(False, True, "DA_GIAO")' },
            ],
            hint: 'DonHang không chứa lệnh if — nó ủy quyền thẳng thanh_toan() và giao() cho self.trang_thai.',
          },
        ],
      },
    ],
  },
];

export default {
  id: 'design-patterns',
  title: 'Design Patterns',
  lang: 'Python · OOP',
  text: 'Nguyên lý SOLID và trọn bộ 22 mẫu thiết kế Gang of Four (Creational, Structural, Behavioral) kèm phòng lab mô phỏng trực quan và 24 bài tập tự viết code kiểm thử.',
  need: 'Nên học trước: Lập trình hướng đối tượng.',
  groups: GROUPS,
  lessons: GROUPS.flatMap(g => g.lessons),
};
