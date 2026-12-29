export default {
  id: 'ky-thuat', title: 'Kỹ thuật lập trình', lang: 'Python',
  text: 'Chia nhỏ bài toán, chọn chỗ chứa dữ liệu, đệ quy, xử lý lỗi và gỡ lỗi.',
  need: 'Nên học trước: Cơ sở lập trình.',
  lessons: [
    {
      id: 'chia-nho', title: 'Chia bài toán thành hàm nhỏ',
      lead: 'Bài khó thường là vài bài dễ dính vào nhau. Kỹ năng quan trọng nhất của môn này là tách chúng ra.',
      body: [
        '<h2>Viết hàm chính trước, bằng những hàm chưa có</h2><p>Đề: in bảng xếp loại của lớp. Đừng viết một mạch. Hỏi "nếu đã có sẵn các hàm cần thiết thì hàm chính trông thế nào", rồi mới viết từng hàm.</p>',
        { run: 'def trung_binh(diem):\n    return sum(diem) / len(diem)\n\ndef xep_loai(tb):\n    if tb >= 8:\n        return "Giỏi"\n    if tb >= 6.5:\n        return "Khá"\n    return "Trung bình"\n\ndef in_bang(lop):\n    for ten, diem in lop:\n        tb = trung_binh(diem)\n        print(f"{ten:<6}{tb:>5.1f}  {xep_loai(tb)}")\n\nin_bang([("Lan", [9, 8, 9]), ("Huy", [6, 7, 7]), ("Minh", [5, 6, 4])])' },
        '<p>Mỗi hàm làm một việc nên thử riêng được. Bảng sai điểm thì xem <code>trung_binh</code>, sai chữ thì xem <code>xep_loai</code>.</p><h2>Dấu hiệu cần tách hàm</h2><ul><li>Phải viết chú thích "phần này để..." phía trên một đoạn code. Đoạn đó xứng đáng có tên.</li><li>Cùng một đoạn xuất hiện lần thứ hai.</li><li>Thụt vào quá ba lớp.</li></ul><p>Đặt tên theo việc hàm làm: <code>tinh_thue</code>, <code>la_hop_le</code>. Tên như <code>xu_ly</code> hay <code>ham1</code> không nói được gì.</p>',
      ],
      tasks: [
        { ask: 'Mật khẩu mạnh khi dài ít nhất 8 ký tự, có ít nhất một chữ số và ít nhất một chữ hoa. Viết ba hàm <code>co_so(s)</code>, <code>co_hoa(s)</code>, <code>mat_khau_manh(s)</code>, hàm thứ ba dùng lại hai hàm đầu.', start: 'def co_so(s):\n    \n\ndef co_hoa(s):\n    \n\ndef mat_khau_manh(s):\n    ', answer: 'def co_so(s):\n    return any(c.isdigit() for c in s)\n\ndef co_hoa(s):\n    return any(c.isupper() for c in s)\n\ndef mat_khau_manh(s):\n    return len(s) >= 8 and co_so(s) and co_hoa(s)', tests: [{ call: 'co_so("abc1")', want: 'True' }, { call: 'co_hoa("abc")', want: 'False' }, { call: 'mat_khau_manh("Hanoi2026")', want: 'True' }, { call: 'mat_khau_manh("hanoi2026")', want: 'False' }, { call: 'mat_khau_manh("Ha2026")', want: 'False' }], hint: 'c.isdigit() kiểm tra chữ số, c.isupper() kiểm tra chữ hoa. Lặp qua từng ký tự, gặp là return True.' },
      ],
    },
    {
      id: 'tu-dien', title: 'Tra cứu theo khóa',
      lead: 'Danh sách tìm theo vị trí. Nhưng ngoài đời ta tìm theo tên, theo mã, theo số điện thoại. Dictionary làm việc đó, và làm rất nhanh.',
      body: [
        '<h2>Cặp khóa và giá trị</h2>',
        { run: 'gia = {"tra sua": 35000, "ca phe": 25000}\ngia["nuoc cam"] = 30000\nprint(gia["ca phe"])\nprint(gia.get("sinh to", 0))\nfor mon, tien in gia.items():\n    print(mon, tien)' },
        '<p><code>gia["sinh to"]</code> sẽ báo lỗi vì không có khóa đó, còn <code>get</code> cho phép đặt giá trị thay thế.</p><h2>Khuôn đếm</h2><p>Đếm số lần xuất hiện là bài gặp đi gặp lại. Nhớ khuôn này:</p>',
        { run: 'dem = {}\nfor c in "banana":\n    dem[c] = dem.get(c, 0) + 1\nprint(dem)' },
        '<h2>Set: chỉ quan tâm có hay không</h2><p>Set không có phần tử trùng và kiểm tra <code>in</code> gần như tức thì dù có triệu phần tử. Với danh sách, máy phải dò từng cái.</p>',
        { run: 'lop_a = {"Lan", "Huy", "Minh"}\nlop_b = {"Huy", "An"}\nprint(lop_a & lop_b)   # có ở cả hai\nprint(len(lop_a | lop_b))   # gộp lại\nprint("Lan" in lop_b)' },
      ],
      tasks: [
        { ask: 'Viết hàm <code>dem_tu(cau)</code> trả về dictionary cho biết mỗi từ xuất hiện mấy lần, không phân biệt hoa thường. Các từ cách nhau bởi dấu cách.', start: 'def dem_tu(cau):\n    ', answer: 'def dem_tu(cau):\n    dem = {}\n    for tu in cau.lower().split():\n        dem[tu] = dem.get(tu, 0) + 1\n    return dem', tests: [{ call: 'dem_tu("an com an ca")', want: '{"an": 2, "com": 1, "ca": 1}' }, { call: 'dem_tu("A a")', want: '{"a": 2}' }, { call: 'dem_tu("")', want: '{}' }], hint: 'Dùng khuôn đếm ở trên, lặp trên cau.lower().split().' },
        { ask: 'Viết hàm <code>hai_so(ds, dich)</code> trả về <code>True</code> nếu có hai phần tử ở hai vị trí khác nhau cộng lại bằng <code>dich</code>. Chỉ dùng một vòng lặp.', start: 'def hai_so(ds, dich):\n    da_gap = set()\n    ', answer: 'def hai_so(ds, dich):\n    da_gap = set()\n    for x in ds:\n        if dich - x in da_gap:\n            return True\n        da_gap.add(x)\n    return False', tests: [{ call: 'hai_so([2, 7, 11], 9)', want: 'True' }, { call: 'hai_so([3, 4], 6)', want: 'False' }, { call: 'hai_so([3, 3], 6)', want: 'True' }, { call: 'hai_so([], 5)', want: 'False' }], hint: 'Đang đứng ở x thì cần tìm dich - x trong những số đã đi qua. Kiểm tra trước, thêm x vào set sau.' },
      ],
    },
    {
      id: 'mang-hai-chieu', title: 'Mảng hai chiều',
      lead: 'Bàn cờ, ảnh, bảng điểm đều có hàng và cột. Ta biểu diễn chúng bằng danh sách chứa danh sách.',
      body: [
        '<h2>Hàng trước, cột sau</h2><p><code>a[i][j]</code> là hàng i, cột j. <code>len(a)</code> là số hàng, <code>len(a[0])</code> là số cột.</p>',
        { run: 'a = [\n    [1, 2, 3],\n    [4, 5, 6],\n]\nprint(a[1][2])\nfor hang in a:\n    print(sum(hang), hang)\nfor j in range(len(a[0])):\n    print("Cột", j, "tổng", sum(a[i][j] for i in range(len(a))))' },
        '<h2>Bẫy khi tạo bảng trống</h2><p><code>[[0] * 3] * 2</code> tạo hai tên cho cùng một hàng. Sửa hàng này thì hàng kia đổi theo. Phải tạo từng hàng riêng.</p>',
        { run: 'sai = [[0] * 3] * 2\nsai[0][0] = 9\nprint(sai)\n\ndung = [[0] * 3 for _ in range(2)]\ndung[0][0] = 9\nprint(dung)' },
      ],
      tasks: [
        { ask: 'Viết hàm <code>chuyen_vi(a)</code> trả về ma trận mới, trong đó hàng của a thành cột.', start: 'def chuyen_vi(a):\n    ', answer: 'def chuyen_vi(a):\n    return [[a[i][j] for i in range(len(a))] for j in range(len(a[0]))]', tests: [{ call: 'chuyen_vi([[1, 2, 3], [4, 5, 6]])', want: '[[1, 4], [2, 5], [3, 6]]' }, { call: 'chuyen_vi([[7]])', want: '[[7]]' }], hint: 'Kết quả có len(a[0]) hàng. Hàng thứ j của nó gồm a[0][j], a[1][j], a[2][j]...' },
        { ask: 'Bảng dò mìn: 1 là có mìn, 0 là trống. Viết hàm <code>dem_min(b, h, c)</code> trả về số mìn trong tám ô quanh ô hàng h cột c. Coi chừng ô ở mép bảng.', start: 'def dem_min(b, h, c):\n    ', answer: 'def dem_min(b, h, c):\n    dem = 0\n    for i in range(h - 1, h + 2):\n        for j in range(c - 1, c + 2):\n            if (i, j) != (h, c) and 0 <= i < len(b) and 0 <= j < len(b[0]):\n                dem += b[i][j]\n    return dem', tests: [{ call: 'dem_min([[1, 0, 1], [0, 1, 0], [0, 0, 1]], 1, 1)', want: '3' }, { call: 'dem_min([[1, 0, 1], [0, 1, 0], [0, 0, 1]], 0, 0)', want: '1' }, { call: 'dem_min([[1, 0], [0, 0]], 1, 1)', want: '1' }], hint: 'Lặp i từ h - 1 tới h + 1 và j từ c - 1 tới c + 1. Bỏ ô chính giữa và ô nằm ngoài bảng. Chỉ số âm không báo lỗi trong Python nên phải tự kiểm tra 0 <= i.' },
      ],
    },
    {
      id: 'de-quy', title: 'Đệ quy',
      lead: 'Hàm gọi lại chính nó với bài toán nhỏ hơn, tới khi bài toán nhỏ đến mức trả lời ngay được.',
      body: [
        '<h2>Hai phần bắt buộc</h2><ol><li><b>Điều kiện dừng:</b> trường hợp nhỏ nhất, trả lời ngay.</li><li><b>Bước thu nhỏ:</b> gọi lại với đầu vào gần điều kiện dừng hơn.</li></ol>',
        { run: 'def giai_thua(n, muc=0):\n    print("  " * muc + f"giai_thua({n})")\n    if n == 0:\n        return 1\n    ket_qua = n * giai_thua(n - 1, muc + 1)\n    print("  " * muc + f"-> {ket_qua}")\n    return ket_qua\n\ngiai_thua(4)' },
        '<p>Các lời gọi xếp chồng lên nhau: lời gọi ngoài phải đợi lời gọi trong xong. Python cho chồng khoảng 1.000 lớp, quá thì báo <code>RecursionError</code>.</p>',
        '<h2>Hãy tin lời gọi bên trong</h2><p>Đừng cố lần theo hết các lớp trong đầu. Giả sử hàm đã đúng với bài toán nhỏ hơn, và chỉ nghĩ cách dùng kết quả đó.</p><h2>Tính đi tính lại</h2><p>Fibonacci viết thẳng theo công thức gọi trùng rất nhiều. Lưu kết quả đã tính thì hết.</p>',
        { run: 'goi = 0\ndef fib(n):\n    global goi\n    goi += 1\n    return n if n < 2 else fib(n - 1) + fib(n - 2)\nprint(fib(20), "sau", goi, "lần gọi")\n\nnho = {}\ndef fib2(n):\n    if n < 2:\n        return n\n    if n not in nho:\n        nho[n] = fib2(n - 1) + fib2(n - 2)\n    return nho[n]\nprint(fib2(20), "chỉ tính", len(nho), "lần")' },
      ],
      tasks: [
        { ask: 'Viết hàm đệ quy <code>dem_nguoc(n)</code> trả về danh sách từ n về 0. Không dùng vòng lặp.', start: 'def dem_nguoc(n):\n    ', answer: 'def dem_nguoc(n):\n    if n == 0:\n        return [0]\n    return [n] + dem_nguoc(n - 1)', tests: [{ call: 'dem_nguoc(3)', want: '[3, 2, 1, 0]' }, { call: 'dem_nguoc(0)', want: '[0]' }], hint: 'Khi n là 0 thì trả về [0]. Còn lại là [n] nối với kết quả của n - 1.' },
        { ask: 'Danh sách có thể chứa danh sách con, lồng bao nhiêu lớp cũng được. Viết hàm <code>tong_long(ds)</code> trả về tổng mọi số.', start: 'def tong_long(ds):\n    tong = 0\n    for x in ds:\n        ', answer: 'def tong_long(ds):\n    tong = 0\n    for x in ds:\n        if isinstance(x, list):\n            tong += tong_long(x)\n        else:\n            tong += x\n    return tong', tests: [{ call: 'tong_long([1, [2, 3], [[4], 5]])', want: '15' }, { call: 'tong_long([])', want: '0' }, { call: 'tong_long([[[[7]]]])', want: '7' }], hint: 'isinstance(x, list) cho biết x có phải danh sách không. Nếu phải thì gọi lại chính tong_long(x).' },
      ],
    },
    {
      id: 'ngoai-le', title: 'Ngoại lệ và kiểm tra đầu vào',
      lead: 'Người dùng gõ chữ vào ô số, file không tồn tại, mạng đứt. Chương trình tốt đoán trước chuyện đó thay vì chết.',
      body: [
        '<h2>try và except</h2>',
        { run: 'def doc_tuoi(s):\n    try:\n        tuoi = int(s)\n    except ValueError:\n        return None\n    return tuoi if 0 <= tuoi <= 150 else None\n\nfor s in ["20", "hai mươi", "-5"]:\n    print(s, "->", doc_tuoi(s))' },
        '<p>Chỉ bắt đúng loại lỗi mình biết cách xử lý. Viết <code>except:</code> trống sẽ nuốt luôn cả lỗi gõ sai tên biến, và bạn sẽ mất cả buổi tìm.</p><h2>Tự báo lỗi bằng raise</h2><p>Hàm nhận dữ liệu vô lý thì báo ngay tại chỗ. Trả về một con số sai rồi để chỗ khác hỏng thì khó tìm hơn nhiều.</p>',
        { run: 'def chia_tien(tong, so_nguoi):\n    if so_nguoi <= 0:\n        raise ValueError("số người phải lớn hơn 0")\n    return tong / so_nguoi\n\ntry:\n    print(chia_tien(300000, 0))\nexcept ValueError as e:\n    print("Không chia được:", e)' },
        '<h2>Kiểm tra ở cửa vào</h2><p>Dữ liệu từ bên ngoài (người dùng, file, mạng) thì kiểm tra một lần lúc nhận. Vào trong rồi thì các hàm tin nhau, không cần kiểm tra lại khắp nơi.</p>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>tong_hop_le(ds)</code> nhận danh sách chuỗi, trả về tổng những chuỗi đổi được sang số nguyên và bỏ qua phần còn lại.', start: 'def tong_hop_le(ds):\n    ', answer: 'def tong_hop_le(ds):\n    tong = 0\n    for s in ds:\n        try:\n            tong += int(s)\n        except ValueError:\n            pass\n    return tong', tests: [{ call: 'tong_hop_le(["1", "hai", "3"])', want: '4' }, { call: 'tong_hop_le(["-5", "", "2.5"])', want: '-5' }, { call: 'tong_hop_le([])', want: '0' }], hint: 'Đặt try bên trong vòng lặp. Đặt bên ngoài thì gặp lỗi đầu tiên là bỏ luôn phần sau.' },
        { ask: 'Viết hàm <code>rut_tien(so_du, so_tien)</code> trả về số dư mới. Báo <code>ValueError</code> nếu số tiền không lớn hơn 0 hoặc vượt quá số dư.', start: 'def rut_tien(so_du, so_tien):\n    ', answer: 'def rut_tien(so_du, so_tien):\n    if so_tien <= 0:\n        raise ValueError("số tiền phải lớn hơn 0")\n    if so_tien > so_du:\n        raise ValueError("không đủ số dư")\n    return so_du - so_tien', tests: [{ call: 'rut_tien(100, 30)', want: '70' }, { call: 'rut_tien(100, 100)', want: '0' }, { throws: 'rut_tien(100, 200)' }, { throws: 'rut_tien(100, -5)' }, { throws: 'rut_tien(100, 0)' }], hint: 'Kiểm tra hai điều kiện sai trước bằng if và raise ValueError("..."), rồi mới return.' },
      ],
    },
    {
      id: 'go-loi', title: 'Đọc lỗi và gỡ lỗi',
      lead: 'Lập trình viên dành nhiều thời gian sửa code hơn viết code. Gỡ lỗi có phương pháp, không phải đoán mò.',
      body: [
        '<h2>Đọc thông báo lỗi từ dưới lên</h2><p>Dòng cuối cho biết loại lỗi và lý do. Các dòng trên chỉ đường đi, tới dòng code nào thì hỏng. Chạy thử đoạn này:</p>',
        { run: 'def trung_binh(ds):\n    return sum(ds) / len(ds)\n\nprint(trung_binh([8, 9]))\nprint(trung_binh([]))', err: true },
        '<p>Lỗi hiện ở dòng 2, nhưng dòng 2 không sai. Nguyên nhân là danh sách rỗng ở dòng 5. Nơi phát lỗi và nơi gây lỗi thường khác nhau.</p>',
        '<h2>Bốn bước</h2><ol><li>Tìm đầu vào nhỏ nhất vẫn gây lỗi.</li><li>Nói ra mình nghĩ giá trị ở giữa phải là bao nhiêu.</li><li>In giá trị thật ra để so. Chỗ đầu tiên khác nhau là chỗ có lỗi.</li><li>Sửa một thứ, chạy lại. Đừng sửa ba chỗ cùng lúc.</li></ol><h2>Thử ở biên</h2><p>Lỗi hay trốn ở danh sách rỗng, danh sách một phần tử, số 0, số âm, phần tử đầu và phần tử cuối. Viết sẵn vài phép thử:</p>',
        { run: 'def lon_nhat(ds):\n    lon = ds[0]\n    for x in ds:\n        if x > lon:\n            lon = x\n    return lon\n\nassert lon_nhat([3, 9, 4]) == 9\nassert lon_nhat([-5, -2]) == -2\nassert lon_nhat([7]) == 7\nprint("Mọi phép thử đều đạt")' },
      ],
      tasks: [
        { ask: 'Hàm này phải trả về vị trí đầu tiên của x trong danh sách, hoặc -1 nếu không có. Nó đang sai. Tìm và sửa.', start: 'def tim(ds, x):\n    for i in range(len(ds)):\n        if ds[i] == x:\n            return i\n        else:\n            return -1', answer: 'def tim(ds, x):\n    for i in range(len(ds)):\n        if ds[i] == x:\n            return i\n    return -1', tests: [{ call: 'tim([4, 7, 9], 4)', want: '0' }, { call: 'tim([4, 7, 9], 9)', want: '2' }, { call: 'tim([4, 7], 5)', want: '-1' }, { call: 'tim([], 5)', want: '-1' }], hint: 'Với [4, 7, 9] và x = 9, vòng lặp chạy được mấy lượt trước khi gặp return?' },
        { ask: 'Hàm này phải xóa mọi số âm và trả về danh sách còn lại. Thử với [-1, -2, 3] sẽ thấy sai. Sửa nó.', start: 'def bo_am(ds):\n    for x in ds:\n        if x < 0:\n            ds.remove(x)\n    return ds', answer: 'def bo_am(ds):\n    return [x for x in ds if x >= 0]', tests: [{ call: 'bo_am([-1, -2, 3])', want: '[3]' }, { call: 'bo_am([5, -1, 0])', want: '[5, 0]' }, { call: 'bo_am([-1, -1, -1])', want: '[]' }], hint: 'Xóa phần tử trong lúc đang lặp làm các phần tử sau dồn lên và bị bỏ qua. Hãy tạo danh sách mới chứa các số không âm.' },
      ],
    },
  ],
};
