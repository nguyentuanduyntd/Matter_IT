export default {
  id: 'huong-doi-tuong', title: 'Lập trình hướng đối tượng', lang: 'Python',
  text: 'Gom dữ liệu và hành vi vào một chỗ để chương trình lớn vẫn hiểu được.',
  need: 'Nên học trước: Kỹ thuật lập trình.',
  lessons: [
    {
      id: 'lop', title: 'Lớp và đối tượng',
      lead: 'Lớp là bản thiết kế, đối tượng là thứ làm ra từ bản thiết kế đó. Mỗi đối tượng giữ dữ liệu riêng nhưng dùng chung cách hoạt động.',
      body: [
        '<h2>Từ vài biến rời thành một đối tượng</h2>',
        { run: 'class SinhVien:\n    def __init__(self, ten, diem):\n        self.ten = ten\n        self.diem = diem\n\n    def dau(self):\n        return self.diem >= 5\n\na = SinhVien("Lan", 8)\nb = SinhVien("Huy", 4)\nprint(a.ten, a.dau())\nprint(b.ten, b.dau())' },
        '<ul><li><code>__init__</code> chạy khi tạo đối tượng, dùng để đặt giá trị ban đầu.</li><li><code>self</code> là chính đối tượng đang được gọi. <code>a.dau()</code> thật ra là <code>SinhVien.dau(a)</code>.</li><li><code>self.ten</code> là thuộc tính, sống cùng đối tượng. Biến <code>ten</code> không có <code>self</code> thì mất khi hàm kết thúc.</li></ul><h2>In cho dễ đọc</h2><p>Thêm <code>__repr__</code> thì khi in ra sẽ thấy nội dung thay vì một địa chỉ bộ nhớ.</p>',
        { run: 'class Diem:\n    def __init__(self, x, y):\n        self.x, self.y = x, y\n\n    def __repr__(self):\n        return f"({self.x}, {self.y})"\n\nprint([Diem(1, 2), Diem(3, 4)])' },
      ],
      tasks: [
        { ask: 'Viết lớp <code>HinhChuNhat</code> tạo bằng chiều dài và chiều rộng, có hai phương thức <code>dien_tich()</code> và <code>la_vuong()</code>.', start: 'class HinhChuNhat:\n    def __init__(self, dai, rong):\n        ', answer: 'class HinhChuNhat:\n    def __init__(self, dai, rong):\n        self.dai = dai\n        self.rong = rong\n\n    def dien_tich(self):\n        return self.dai * self.rong\n\n    def la_vuong(self):\n        return self.dai == self.rong', tests: [{ call: 'HinhChuNhat(4, 5).dien_tich()', want: '20' }, { call: 'HinhChuNhat(3, 3).la_vuong()', want: 'True' }, { call: 'HinhChuNhat(3, 4).la_vuong()', want: 'False' }], hint: 'Lưu vào self.dai, self.rong trong __init__. Các phương thức nhận self và dùng lại hai giá trị đó.' },
      ],
    },
    {
      id: 'dong-goi', title: 'Đóng gói: giữ dữ liệu luôn hợp lệ',
      lead: 'Nếu ai cũng sửa thẳng số dư được thì sớm muộn sẽ có tài khoản âm tiền. Đóng gói là chỉ cho sửa qua những cánh cửa có kiểm tra.',
      body: [
        '<h2>Mọi thay đổi đi qua phương thức</h2>',
        { run: 'class TaiKhoan:\n    def __init__(self):\n        self._so_du = 0   # gạch dưới: đừng đụng từ bên ngoài\n\n    def nap(self, tien):\n        if tien <= 0:\n            raise ValueError("số tiền phải lớn hơn 0")\n        self._so_du += tien\n\n    @property\n    def so_du(self):\n        return self._so_du\n\ntk = TaiKhoan()\ntk.nap(500)\nprint(tk.so_du)\ntry:\n    tk.nap(-100)\nexcept ValueError as e:\n    print("Từ chối:", e)' },
        '<p>Luật "số tiền phải lớn hơn 0" nằm ở đúng một chỗ. Dù mười màn hình khác nhau cùng gọi <code>nap</code>, không màn hình nào lách được.</p>',
        '<h2>Python dựa vào quy ước</h2><p>Java và C# có <code>private</code> để cấm hẳn. Python dùng dấu gạch dưới ở đầu tên như một lời nhắc. <code>@property</code> cho phép đọc <code>tk.so_du</code> như thuộc tính nhưng gán vào thì báo lỗi.</p>',
      ],
      tasks: [
        { ask: 'Viết lớp <code>GioHang</code> có <code>them(ten, gia, so_luong)</code> và <code>tong()</code>. Thêm trùng tên thì cộng dồn số lượng. Báo <code>ValueError</code> nếu số lượng nhỏ hơn 1.', start: 'class GioHang:\n    def __init__(self):\n        self._mon = {}\n', answer: 'class GioHang:\n    def __init__(self):\n        self._mon = {}\n\n    def them(self, ten, gia, so_luong):\n        if so_luong < 1:\n            raise ValueError("số lượng phải từ 1")\n        cu = self._mon.get(ten, (gia, 0))[1]\n        self._mon[ten] = (gia, cu + so_luong)\n\n    def tong(self):\n        return sum(gia * sl for gia, sl in self._mon.values())', tests: [{ do: 'g = GioHang()\ng.them("but", 5000, 2)\ng.them("vo", 10000, 1)', call: 'g.tong()', want: '20000' }, { do: 'g.them("but", 5000, 3)', call: 'g.tong()', want: '35000' }, { call: 'GioHang().tong()', want: '0' }, { throws: 'GioHang().them("but", 5000, 0)' }], hint: 'Lưu mỗi món thành cặp (giá, số lượng) trong dictionary với khóa là tên. Lấy số lượng cũ bằng get, mặc định là 0.' },
      ],
    },
    {
      id: 'ke-thua', title: 'Kế thừa và đa hình',
      lead: 'Nhiều loại thứ khác nhau nhưng cùng trả lời được một câu hỏi. Nơi hỏi không cần biết mình đang hỏi loại nào.',
      body: [
        '<h2>Lớp con dùng lại lớp cha</h2>',
        { run: 'class NhanVien:\n    def __init__(self, ten, luong_cb):\n        self.ten = ten\n        self.luong_cb = luong_cb\n\n    def luong(self):\n        return self.luong_cb\n\nclass BanHang(NhanVien):\n    def __init__(self, ten, luong_cb, doanh_so):\n        super().__init__(ten, luong_cb)\n        self.doanh_so = doanh_so\n\n    def luong(self):\n        return super().luong() + self.doanh_so * 0.05\n\nfor nv in [NhanVien("Lan", 10), BanHang("Huy", 8, 100)]:\n    print(nv.ten, nv.luong())' },
        '<p>Vòng lặp ở cuối chỉ gọi <code>nv.luong()</code>, mỗi đối tượng tự biết cách tính. Đó là đa hình. Thêm loại nhân viên thứ ba thì không phải sửa vòng lặp.</p><h2>So với một chuỗi if</h2><p>Nếu viết <code>if loai == "ban_hang"</code> ở khắp nơi thì mỗi lần thêm loại mới phải đi sửa tất cả. Quên một chỗ là có lỗi.</p><h2>Khi nào đừng kế thừa</h2><p>Chỉ kế thừa khi câu "A <b>là một</b> B" đúng. Nhân viên bán hàng là một nhân viên: đúng. Xe hơi là một động cơ: sai, xe hơi <b>có</b> động cơ. Trường hợp "có" thì để đối tượng kia làm thuộc tính.</p>',
      ],
      tasks: [
        { ask: 'Viết lớp <code>Hinh</code> có <code>dien_tich()</code> trả về 0, hai lớp con <code>Vuong(canh)</code> và <code>Tron(r)</code> tính đúng diện tích (lấy pi là 3.14), và hàm <code>tong_dien_tich(ds)</code> không chứa lệnh if nào.', start: 'class Hinh:\n    def dien_tich(self):\n        return 0\n\nclass Vuong(Hinh):\n    ', answer: 'class Hinh:\n    def dien_tich(self):\n        return 0\n\nclass Vuong(Hinh):\n    def __init__(self, canh):\n        self.canh = canh\n\n    def dien_tich(self):\n        return self.canh ** 2\n\nclass Tron(Hinh):\n    def __init__(self, r):\n        self.r = r\n\n    def dien_tich(self):\n        return 3.14 * self.r ** 2\n\ndef tong_dien_tich(ds):\n    return sum(h.dien_tich() for h in ds)', tests: [{ call: 'Vuong(3).dien_tich()', want: '9' }, { call: 'Tron(2).dien_tich()', want: '12.56' }, { call: 'tong_dien_tich([Vuong(2), Tron(1), Hinh()])', want: '7.14' }, { call: 'isinstance(Tron(1), Hinh)', want: 'True' }], hint: 'Mỗi lớp con có __init__ riêng và viết lại dien_tich. Hàm tổng chỉ cần gọi h.dien_tich() cho từng hình.' },
      ],
    },
    {
      id: 'thiet-ke-lop', title: 'Ghép các lớp lại với nhau',
      lead: 'Chương trình thật có nhiều lớp làm việc cùng nhau. Khó nhất là quyết định lớp nào chịu trách nhiệm việc gì.',
      body: [
        '<h2>Mỗi lớp một trách nhiệm</h2><p>Câu hỏi để thử: "vì lý do gì lớp này phải sửa?". Nếu có hai lý do không liên quan, ví dụ đổi cách tính tiền và đổi mẫu email, thì nên là hai lớp.</p><h2>Đưa phần thay đổi từ ngoài vào</h2><p>Đơn hàng cần giảm giá, mà cách giảm thì tháng nào cũng khác. Thay vì viết sẵn trong đơn hàng, ta truyền vào.</p>',
        { run: 'class GiamPhanTram:\n    def __init__(self, phan_tram):\n        self.phan_tram = phan_tram\n    def ap_dung(self, tien):\n        return tien * (100 - self.phan_tram) / 100\n\nclass GiamTien:\n    def __init__(self, so_tien):\n        self.so_tien = so_tien\n    def ap_dung(self, tien):\n        return max(0, tien - self.so_tien)\n\nclass DonHang:\n    def __init__(self, tien, khuyen_mai=None):\n        self.tien = tien\n        self.khuyen_mai = khuyen_mai\n    def phai_tra(self):\n        return self.khuyen_mai.ap_dung(self.tien) if self.khuyen_mai else self.tien\n\nfor km in [None, GiamPhanTram(20), GiamTien(30)]:\n    print(DonHang(100, km).phai_tra())' },
        '<p>Tháng sau có kiểu "mua 2 tính 1" thì viết thêm một lớp, không sửa <code>DonHang</code>. Sách gọi cách này là Strategy.</p><h2>Đừng vẽ quá tay</h2><p>Chỉ có một kiểu giảm giá thì một câu <code>if</code> là đủ. Tách lớp khi loại thứ hai thật sự xuất hiện.</p>',
      ],
      tasks: [
        { ask: 'Viết lớp <code>ThuVien</code> có <code>them_sach(ten)</code>, <code>muon(ten, nguoi)</code> trả về <code>True</code> nếu mượn được, <code>tra(ten)</code>, và <code>dang_muon(nguoi)</code> trả về danh sách sách người đó đang giữ, xếp theo bảng chữ cái. Sách không có hoặc đã có người mượn thì không mượn được.', start: 'class ThuVien:\n    def __init__(self):\n        self._sach = {}   # tên sách -> người đang mượn, None là còn trên kệ\n', answer: 'class ThuVien:\n    def __init__(self):\n        self._sach = {}\n\n    def them_sach(self, ten):\n        self._sach.setdefault(ten, None)\n\n    def muon(self, ten, nguoi):\n        if ten not in self._sach or self._sach[ten] is not None:\n            return False\n        self._sach[ten] = nguoi\n        return True\n\n    def tra(self, ten):\n        if ten in self._sach:\n            self._sach[ten] = None\n\n    def dang_muon(self, nguoi):\n        return sorted(ten for ten, ai in self._sach.items() if ai == nguoi)', tests: [{ do: 'tv = ThuVien()\ntv.them_sach("SQL")\ntv.them_sach("Python")', call: 'tv.muon("SQL", "Lan")', want: 'True' }, { call: 'tv.muon("SQL", "Huy")', want: 'False' }, { call: 'tv.muon("Java", "Huy")', want: 'False' }, { do: 'tv.muon("Python", "Lan")', call: 'tv.dang_muon("Lan")', want: '["Python", "SQL"]' }, { do: 'tv.tra("SQL")', call: 'tv.muon("SQL", "Huy")', want: 'True' }], hint: 'Một dictionary là đủ: khóa là tên sách, giá trị là người mượn hoặc None. Mượn được khi có khóa và giá trị đang là None.' },
      ],
    },
  ],
};
