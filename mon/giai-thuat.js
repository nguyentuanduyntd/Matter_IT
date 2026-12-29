export default {
  id: 'giai-thuat', title: 'Cấu trúc dữ liệu và giải thuật', lang: 'Python',
  text: 'Chọn đúng cách chứa dữ liệu và cách đi qua nó, để chương trình vẫn nhanh khi dữ liệu lớn gấp nghìn lần.',
  need: 'Nên học trước: Kỹ thuật lập trình.',
  lessons: [
    {
      id: 'do-phuc-tap', title: 'Độ phức tạp: dữ liệu gấp đôi thì chậm mấy lần?',
      lead: 'Chương trình chạy tốt với 100 dòng có thể treo với 100.000 dòng. Ký hiệu O lớn cho biết trước chuyện đó mà không cần đợi tới lúc treo.',
      body: [
        '<h2>Đếm số bước, đừng bấm đồng hồ</h2><p>Máy nhanh máy chậm khác nhau, nhưng số bước thì không đổi. Chạy và xem số bước tăng thế nào khi n tăng gấp đôi:</p>',
        { run: 'def mot_vong(n):\n    buoc = 0\n    for i in range(n):\n        buoc += 1\n    return buoc\n\ndef hai_vong(n):\n    buoc = 0\n    for i in range(n):\n        for j in range(n):\n            buoc += 1\n    return buoc\n\ndef chia_doi(n):\n    buoc = 0\n    while n > 1:\n        n //= 2\n        buoc += 1\n    return buoc\n\nfor n in [100, 200, 400]:\n    print(n, mot_vong(n), hai_vong(n), chia_doi(n))' },
        '<h2>Các mức hay gặp, từ nhanh tới chậm</h2><ul><li><b>O(1):</b> lấy phần tử theo vị trí, tra dictionary. Không phụ thuộc n.</li><li><b>O(log n):</b> mỗi bước bỏ đi một nửa. Một tỉ phần tử chỉ cần khoảng 30 bước.</li><li><b>O(n):</b> đi qua một lượt.</li><li><b>O(n log n):</b> các thuật toán sắp xếp tốt.</li><li><b>O(n²):</b> so mọi cặp. Mười nghìn phần tử là một trăm triệu bước.</li></ul><p>Khi viết O, bỏ hằng số và giữ phần tăng nhanh nhất: 3n² + 5n + 9 là O(n²).</p>',
        '<h2>Vòng lặp ẩn</h2><p><code>x in danh_sach</code> trông như một bước nhưng máy phải dò từng phần tử, tức O(n). Đặt nó trong vòng lặp thành O(n²). Đổi danh sách sang set thì còn O(n).</p>',
      ],
      tasks: [
        { ask: 'Hàm dưới đây đúng nhưng là O(n²), với danh sách 400.000 phần tử sẽ quá giờ. Viết lại để chạy O(n).', start: 'def co_trung(ds):\n    for i in range(len(ds)):\n        for j in range(i + 1, len(ds)):\n            if ds[i] == ds[j]:\n                return True\n    return False', answer: 'def co_trung(ds):\n    return len(set(ds)) != len(ds)', tests: [{ call: 'co_trung([1, 2, 3, 2])', want: 'True' }, { call: 'co_trung([])', want: 'False' }, { call: 'co_trung(list(range(400000)))', want: 'False' }], slow: true, hint: 'Set tự bỏ phần tử trùng. Nếu có trùng thì set sẽ ngắn hơn danh sách.' },
      ],
    },
    {
      id: 'tim-kiem', title: 'Tìm kiếm nhị phân',
      lead: 'Tra từ điển giấy, bạn không lật từng trang. Bạn mở giữa, xem cần sang trái hay phải, rồi lặp lại. Đó chính là tìm kiếm nhị phân.',
      body: [
        '<h2>Mỗi bước bỏ một nửa</h2><p>Điều kiện bắt buộc: dữ liệu đã sắp xếp.</p>',
        { run: 'def tim(ds, x):\n    trai, phai = 0, len(ds) - 1\n    while trai <= phai:\n        giua = (trai + phai) // 2\n        print("Xét đoạn", ds[trai:phai + 1], "giữa là", ds[giua])\n        if ds[giua] == x:\n            return giua\n        if ds[giua] < x:\n            trai = giua + 1\n        else:\n            phai = giua - 1\n    return -1\n\nprint(tim([2, 5, 8, 12, 16, 23, 38, 56], 23))' },
        '<h2>Ba chỗ hay sai</h2><ul><li><code>trai <= phai</code> phải có dấu bằng, nếu không sẽ bỏ sót đoạn còn một phần tử.</li><li>Phải là <code>giua + 1</code> và <code>giua - 1</code>. Viết <code>trai = giua</code> có thể lặp mãi.</li><li>Dữ liệu chưa sắp xếp thì kết quả sai mà không báo lỗi gì.</li></ul><h2>Không chỉ để tìm phần tử</h2><p>Bất cứ câu hỏi nào có dạng "sai, sai, sai, đúng, đúng, đúng" đều tìm nhị phân được. Ví dụ: phiên bản đầu tiên bị lỗi trong 1.000 phiên bản, chỉ cần thử 10 lần.</p>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>vi_tri_dau(ds, x)</code> trả về vị trí đầu tiên có giá trị lớn hơn hoặc bằng x trong danh sách tăng dần. Không có thì trả về <code>len(ds)</code>.', start: 'def vi_tri_dau(ds, x):\n    trai, phai = 0, len(ds)\n    ', answer: 'def vi_tri_dau(ds, x):\n    trai, phai = 0, len(ds)\n    while trai < phai:\n        giua = (trai + phai) // 2\n        if ds[giua] < x:\n            trai = giua + 1\n        else:\n            phai = giua\n    return trai', tests: [{ call: 'vi_tri_dau([1, 3, 3, 5], 3)', want: '1' }, { call: 'vi_tri_dau([1, 3, 5], 4)', want: '2' }, { call: 'vi_tri_dau([1, 3], 9)', want: '2' }, { call: 'vi_tri_dau([], 1)', want: '0' }], hint: 'Khi ds[giua] >= x thì giua có thể là đáp án, nên giữ lại: phai = giua. Vòng lặp chạy khi trai < phai.' },
      ],
    },
    {
      id: 'sap-xep', title: 'Sắp xếp',
      lead: 'Ngoài đời bạn sẽ gọi hàm có sẵn. Học thuật toán sắp xếp là để hiểu hai ý tưởng lớn: so từng cặp và chia để trị.',
      body: [
        '<h2>Chọn dần: dễ hiểu, O(n²)</h2>',
        { run: 'def chon_dan(a):\n    a = a.copy()\n    for i in range(len(a)):\n        nho = i\n        for j in range(i + 1, len(a)):\n            if a[j] < a[nho]:\n                nho = j\n        a[i], a[nho] = a[nho], a[i]\n        print(a)\n    return a\n\nchon_dan([5, 2, 9, 1])' },
        '<h2>Trộn: chia đôi, sắp từng nửa, ghép lại, O(n log n)</h2><p>Ghép hai danh sách đã sắp xếp chỉ cần một lượt: so hai phần tử đầu, lấy cái nhỏ hơn. Chia đôi thì có log n tầng, mỗi tầng ghép hết n phần tử.</p><h2>Dùng hàm có sẵn cho đúng</h2><p><code>sorted(a)</code> trả về danh sách mới, <code>a.sort()</code> sửa tại chỗ và trả về <code>None</code>. Tham số <code>key</code> cho biết so theo gì.</p>',
        { run: 'sv = [("Lan", 8), ("Huy", 9), ("An", 8)]\nprint(sorted(sv, key=lambda s: -s[1]))\nprint(sorted(sv, key=lambda s: (-s[1], s[0])))' },
        '<p>Dòng đầu: Lan vẫn đứng trước An vì cùng 8 điểm và giữ thứ tự cũ. Tính chất đó gọi là ổn định. Dòng sau: bằng điểm thì xếp theo tên.</p>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>tron(a, b)</code> ghép hai danh sách tăng dần thành một danh sách tăng dần. Không dùng <code>sort</code> hay <code>sorted</code>.', start: 'def tron(a, b):\n    kq = []\n    i = j = 0\n    ', answer: 'def tron(a, b):\n    kq = []\n    i = j = 0\n    while i < len(a) and j < len(b):\n        if a[i] <= b[j]:\n            kq.append(a[i])\n            i += 1\n        else:\n            kq.append(b[j])\n            j += 1\n    return kq + a[i:] + b[j:]', tests: [{ call: 'tron([1, 4, 6], [2, 5])', want: '[1, 2, 4, 5, 6]' }, { call: 'tron([], [3])', want: '[3]' }, { call: 'tron([1, 1], [1])', want: '[1, 1, 1]' }], hint: 'Lặp khi cả hai còn phần tử. Khi một bên hết, nối nguyên phần còn lại của bên kia.' },
        { ask: 'Dùng <code>tron</code> để viết <code>sap_xep(a)</code> theo cách chia đôi. Bạn cần chép lại hàm <code>tron</code> vào đây.', start: 'def tron(a, b):\n    \n\ndef sap_xep(a):\n    ', answer: 'def tron(a, b):\n    kq = []\n    i = j = 0\n    while i < len(a) and j < len(b):\n        if a[i] <= b[j]:\n            kq.append(a[i])\n            i += 1\n        else:\n            kq.append(b[j])\n            j += 1\n    return kq + a[i:] + b[j:]\n\ndef sap_xep(a):\n    if len(a) <= 1:\n        return a\n    giua = len(a) // 2\n    return tron(sap_xep(a[:giua]), sap_xep(a[giua:]))', tests: [{ call: 'sap_xep([5, 2, 9, 1, 5])', want: '[1, 2, 5, 5, 9]' }, { call: 'sap_xep([])', want: '[]' }, { call: 'sap_xep(list(range(3000, 0, -1))) == list(range(1, 3001))', want: 'True' }], hint: 'Điều kiện dừng: danh sách có 0 hoặc 1 phần tử. Còn lại thì sắp hai nửa bằng đệ quy rồi trộn.' },
      ],
    },
    {
      id: 'ngan-xep', title: 'Ngăn xếp và hàng đợi',
      lead: 'Hai cách lấy đồ ra: chồng đĩa thì lấy cái mới đặt lên, xếp hàng mua vé thì ai tới trước được trước. Chọn đúng kiểu là bài toán gần như tự giải.',
      body: [
        '<h2>Ngăn xếp (stack): vào sau ra trước</h2><p>Nút Hoàn tác, nút Quay lại của trình duyệt, và cả lời gọi hàm đều là ngăn xếp. Trong Python, danh sách thường là đủ: <code>append</code> để đặt lên, <code>pop</code> để lấy ra.</p>',
        { run: 'lich_su = []\nfor trang in ["trang chủ", "sản phẩm", "giỏ hàng"]:\n    lich_su.append(trang)\nprint("Quay lại từ", lich_su.pop())\nprint("Đang ở", lich_su[-1])' },
        '<h2>Hàng đợi (queue): vào trước ra trước</h2><p>Dùng <code>deque</code>. Đừng dùng <code>ds.pop(0)</code>: mỗi lần lấy phần tử đầu, danh sách phải dồn hết phần sau lên, tốn O(n).</p>',
        { run: 'from collections import deque\nhang = deque(["Lan", "Huy"])\nhang.append("An")\nprint(hang.popleft(), "được phục vụ")\nprint(list(hang))' },
      ],
      tasks: [
        { ask: 'Viết hàm <code>ngoac_dung(s)</code> kiểm tra các dấu <code>()[]{}</code> trong chuỗi có đóng mở đúng cặp không. Bỏ qua ký tự khác.', start: 'def ngoac_dung(s):\n    cap = {")": "(", "]": "[", "}": "{"}\n    chong = []\n    ', answer: 'def ngoac_dung(s):\n    cap = {")": "(", "]": "[", "}": "{"}\n    chong = []\n    for c in s:\n        if c in "([{":\n            chong.append(c)\n        elif c in cap:\n            if not chong or chong.pop() != cap[c]:\n                return False\n    return not chong', tests: [{ call: 'ngoac_dung("a[b(c)]{}")', want: 'True' }, { call: 'ngoac_dung("(]")', want: 'False' }, { call: 'ngoac_dung("([)]")', want: 'False' }, { call: 'ngoac_dung("((")', want: 'False' }, { call: 'ngoac_dung(")")', want: 'False' }], hint: 'Gặp dấu mở thì đặt lên chồng. Gặp dấu đóng thì lấy trên cùng ra so. Cuối cùng chồng phải trống.' },
      ],
    },
    {
      id: 'lien-ket', title: 'Danh sách liên kết',
      lead: 'Thay vì đặt các phần tử cạnh nhau, mỗi phần tử giữ địa chỉ của phần tử kế tiếp. Chèn và xóa nhanh, đổi lại không nhảy thẳng tới giữa được.',
      lab: {
        kind: 'dsa-list',
        title: 'Sơ đồ nút & mũi tên con trỏ trực quan',
        lead: 'Thử chèn/xóa nút và chạy mô phỏng từng bước đảo chiều (truoc, dau, ke) để thấy rõ cách đổi hướng mũi tên mà không làm mất phần còn lại.',
      },
      body: [
        '<h2>Mỗi nút biết nút sau nó</h2>',
        { run: 'class Nut:\n    def __init__(self, gia_tri, sau=None):\n        self.gia_tri = gia_tri\n        self.sau = sau\n\ndau = Nut(1, Nut(2, Nut(3)))\nn = dau\nwhile n:\n    print(n.gia_tri, end=" -> ")\n    n = n.sau\nprint("hết")\n\n# chèn 9 vào sau nút đầu: chỉ đổi hai mũi tên\ndau.sau = Nut(9, dau.sau)\nprint(dau.sau.gia_tri, dau.sau.sau.gia_tri)' },
        '<h2>So với danh sách thường</h2><ul><li>Lấy phần tử thứ k: danh sách thường O(1), liên kết O(k).</li><li>Chèn hoặc xóa khi đã đứng tại chỗ: danh sách thường O(n) vì phải dời, liên kết O(1).</li></ul><p>Ngoài đời danh sách thường gần như luôn thắng vì bộ nhớ liền nhau đọc rất nhanh. Danh sách liên kết quan trọng vì nó là nền cho cây, đồ thị, và dạy bạn làm việc với tham chiếu.</p><h2>Rùa và thỏ</h2><p>Hai con trỏ cùng xuất phát, một đi từng bước, một đi hai bước. Thỏ tới cuối thì rùa ở giữa. Nếu thỏ gặp lại rùa thì danh sách có vòng.</p>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>dao_nguoc(dau)</code> đảo chiều danh sách liên kết và trả về nút đầu mới. Không tạo nút mới. Hai hàm phụ ở dưới dùng để chấm, đừng xóa.', start: 'class Nut:\n    def __init__(self, gia_tri, sau=None):\n        self.gia_tri = gia_tri\n        self.sau = sau\n\ndef dao_nguoc(dau):\n    truoc = None\n    \n\ndef tao(ds):\n    dau = None\n    for x in reversed(ds):\n        dau = Nut(x, dau)\n    return dau\n\ndef liet_ke(dau):\n    kq = []\n    while dau:\n        kq.append(dau.gia_tri)\n        dau = dau.sau\n    return kq', answer: 'class Nut:\n    def __init__(self, gia_tri, sau=None):\n        self.gia_tri = gia_tri\n        self.sau = sau\n\ndef dao_nguoc(dau):\n    truoc = None\n    while dau:\n        ke = dau.sau\n        dau.sau = truoc\n        truoc = dau\n        dau = ke\n    return truoc\n\ndef tao(ds):\n    dau = None\n    for x in reversed(ds):\n        dau = Nut(x, dau)\n    return dau\n\ndef liet_ke(dau):\n    kq = []\n    while dau:\n        kq.append(dau.gia_tri)\n        dau = dau.sau\n    return kq', tests: [{ call: 'liet_ke(dao_nguoc(tao([1, 2, 3])))', want: '[3, 2, 1]' }, { call: 'liet_ke(dao_nguoc(tao([7])))', want: '[7]' }, { call: 'liet_ke(dao_nguoc(None))', want: '[]' }], hint: 'Ở mỗi nút: nhớ nút kế tiếp, quay mũi tên về nút trước, rồi tiến lên. Quên nhớ nút kế tiếp là mất luôn phần còn lại.' },
      ],
    },
    {
      id: 'cay', title: 'Cây tìm kiếm nhị phân',
      lead: 'Thư mục trong máy tính, sơ đồ công ty, chỉ mục của database đều là cây. Loại đầu tiên nên học: cây mà bên trái luôn nhỏ hơn, bên phải luôn lớn hơn.',
      lab: {
        kind: 'dsa-bst',
        title: 'Sơ đồ Cây tìm kiếm nhị phân (BST) & Duyệt DFS / BFS',
        lead: 'Chèn số mới, tìm đường rẽ trái/phải, chạy từng bước duyệt DFS (In/Pre/Post-order) & BFS theo tầng, hoặc tự bấm trực tiếp các nút trên cây để luyện tập.',
      },
      body: [
        '<h2>Tìm bằng cách rẽ trái hoặc phải</h2>',
        { run: 'class Nut:\n    def __init__(self, gt):\n        self.gt, self.trai, self.phai = gt, None, None\n\ndef them(goc, gt):\n    if goc is None:\n        return Nut(gt)\n    if gt < goc.gt:\n        goc.trai = them(goc.trai, gt)\n    elif gt > goc.gt:\n        goc.phai = them(goc.phai, gt)\n    return goc\n\ndef ve(n, muc=0):\n    if n:\n        ve(n.phai, muc + 1)\n        print("    " * muc + str(n.gt))\n        ve(n.trai, muc + 1)\n\ngoc = None\nfor x in [50, 30, 70, 20, 40, 60, 80]:\n    goc = them(goc, x)\nve(goc)' },
        '<p>Hình in ra là cây nằm nghiêng, gốc bên trái. Mỗi bước rẽ bỏ đi một nửa cây, nên tìm tốn O(log n).</p><h2>Cây lệch thì mất tác dụng</h2><p>Thử đổi danh sách thành <code>[10, 20, 30, 40]</code>: mọi nút đều rẽ phải, cây thành một đường thẳng, tìm tốn O(n). Các cây tự cân bằng như AVL, đỏ đen, B-tree sinh ra để chống chuyện này.</p><h2>Ba cách đi qua cây</h2><ul><li><b>Giữa</b> (trái, gốc, phải): ra dãy tăng dần.</li><li><b>Trước</b> (gốc, trái, phải): để chép lại cây.</li><li><b>Sau</b> (trái, phải, gốc): để xóa cây hoặc tính dung lượng thư mục.</li></ul>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>chieu_cao(n)</code> trả về số tầng của cây (cây trống là 0) và <code>theo_thu_tu(n)</code> trả về danh sách giá trị tăng dần. Hàm <code>dung</code> dùng để chấm, giữ nguyên.', start: 'class Nut:\n    def __init__(self, gt):\n        self.gt, self.trai, self.phai = gt, None, None\n\ndef dung(ds):\n    def them(n, gt):\n        if n is None:\n            return Nut(gt)\n        if gt < n.gt:\n            n.trai = them(n.trai, gt)\n        else:\n            n.phai = them(n.phai, gt)\n        return n\n    goc = None\n    for x in ds:\n        goc = them(goc, x)\n    return goc\n\ndef chieu_cao(n):\n    \n\ndef theo_thu_tu(n):\n    ', answer: 'class Nut:\n    def __init__(self, gt):\n        self.gt, self.trai, self.phai = gt, None, None\n\ndef dung(ds):\n    def them(n, gt):\n        if n is None:\n            return Nut(gt)\n        if gt < n.gt:\n            n.trai = them(n.trai, gt)\n        else:\n            n.phai = them(n.phai, gt)\n        return n\n    goc = None\n    for x in ds:\n        goc = them(goc, x)\n    return goc\n\ndef chieu_cao(n):\n    if n is None:\n        return 0\n    return 1 + max(chieu_cao(n.trai), chieu_cao(n.phai))\n\ndef theo_thu_tu(n):\n    if n is None:\n        return []\n    return theo_thu_tu(n.trai) + [n.gt] + theo_thu_tu(n.phai)', tests: [{ call: 'chieu_cao(dung([50, 30, 70, 20]))', want: '3' }, { call: 'chieu_cao(None)', want: '0' }, { call: 'chieu_cao(dung([1, 2, 3, 4]))', want: '4' }, { call: 'theo_thu_tu(dung([50, 30, 70, 20]))', want: '[20, 30, 50, 70]' }], hint: 'Cả hai đều đệ quy với điều kiện dừng là n is None. Chiều cao là 1 cộng chiều cao của nhánh cao hơn.' },
      ],
      drills: [
        {
          ask: 'Quan sát sơ đồ Cây tìm kiếm nhị phân (BST) dưới đây và ghi lại thứ tự các nút theo từng kiểu duyệt (ngăn cách bằng dấu cách hoặc mũi tên <code>-></code>).',
          graph: {
            w: 560, h: 210, startId: '50',
            nodes: [
              { id: '50', x: 280, y: 38 },
              { id: '30', x: 155, y: 104 },
              { id: '70', x: 405, y: 104 },
              { id: '20', x: 92, y: 170 },
              { id: '40', x: 218, y: 170 },
              { id: '60', x: 342, y: 170 },
              { id: '80', x: 468, y: 170 },
            ],
            edges: [
              ['50', '30'], ['50', '70'],
              ['30', '20'], ['30', '40'],
              ['70', '60'], ['70', '80'],
            ],
          },
          fields: [
            { label: 'DFS In-order (Trái → Gốc → Phải)', seq: true, answer: '20 30 40 50 60 70 80', placeholder: 'Ví dụ: 20 30 40 ...', why: 'In-order trên BST luôn cho dãy giá trị tăng dần.' },
            { label: 'DFS Pre-order (Gốc → Trái → Phải)', seq: true, answer: '50 30 20 40 70 60 80', placeholder: 'Ví dụ: 50 30 20 ...', why: 'Thăm gốc trước, đi hết nhánh trái (30, 20, 40) rồi mới sang nhánh phải (70, 60, 80).' },
            { label: 'BFS theo từng tầng (từ trên xuống, trái sang phải)', seq: true, answer: '50 30 70 20 40 60 80', placeholder: 'Ví dụ: 50 30 70 ...', why: 'Tầng 0: 50; tầng 1: 30, 70; tầng 2: 20, 40, 60, 80.' },
          ],
          hint: 'Thử đối chiếu ngay với phòng mô phỏng BST ở đầu bài: bật lần lượt In-order, Pre-order và BFS để xem cây duyệt theo từng bước.',
        },
      ],
    },
    {
      id: 'do-thi', title: 'Đồ thị và tìm đường',
      lead: 'Bản đồ, mạng xã hội, mạng máy tính: các điểm nối với nhau bằng đường. Câu hỏi hay gặp nhất là đi từ A tới B thế nào cho ngắn.',
      lab: {
        kind: 'dsa-graph',
        title: 'Phòng thực hành Đồ thị: BFS · DFS · Dijkstra & Bài tập bấm Node',
        lead: 'Quan sát Hàng đợi (Queue) / Ngăn xếp (Stack) thay đổi từng bước, tự nối hoặc ngắt cạnh để thử nghiệm, hoặc bấm "Bài tập bấm Node" để trực tiếp luyện duyệt BFS/DFS ngay trên sơ đồ.',
      },
      body: [
        '<h2>Lưu danh sách hàng xóm</h2><p>Một dictionary là đủ: khóa là điểm, giá trị là những điểm nối trực tiếp.</p><h2>Loang theo chiều rộng (BFS)</h2><p>Thăm các điểm cách 1 bước trước, rồi 2 bước, rồi 3 bước. Nhờ vậy lần đầu tới được một điểm cũng là đường ít bước nhất. Cần một hàng đợi và một chỗ nhớ điểm đã thăm.</p>',
        { run: 'from collections import deque\nduong = {\n    "Huế": ["Đà Nẵng", "Quảng Trị"],\n    "Đà Nẵng": ["Huế", "Hội An"],\n    "Quảng Trị": ["Huế", "Vinh"],\n    "Hội An": ["Đà Nẵng"],\n    "Vinh": ["Quảng Trị", "Hà Nội"],\n    "Hà Nội": ["Vinh"],\n}\nxa = {"Huế": 0}\nhang = deque(["Huế"])\nwhile hang:\n    noi = hang.popleft()\n    for ke in duong[noi]:\n        if ke not in xa:\n            xa[ke] = xa[noi] + 1\n            hang.append(ke)\nprint(xa)' },
        '<h2>Đi sâu trước (DFS)</h2><p>Đi hết một nhánh rồi mới quay lại, dùng ngăn xếp hoặc đệ quy. Hợp để kiểm tra có đường không, tìm vòng, giải mê cung.</p>',
        '<h2>Khi đường dài ngắn khác nhau</h2><p>BFS chỉ đếm số chặng. Có độ dài thì dùng Dijkstra: luôn mở rộng điểm đang gần nhất, lấy ra bằng hàng đợi ưu tiên (<code>heapq</code>). Google Maps dựa trên ý tưởng này cộng nhiều mẹo tăng tốc.</p>',
      ],
      tasks: [
        { ask: 'Mê cung là danh sách chuỗi, <code>#</code> là tường, <code>.</code> là lối đi. Viết hàm <code>so_buoc(m)</code> trả về số bước ít nhất từ góc trên trái tới góc dưới phải, đi bốn hướng. Không tới được thì trả về -1. Hai góc luôn là lối đi.', start: 'from collections import deque\n\ndef so_buoc(m):\n    h, c = len(m), len(m[0])\n    ', answer: 'from collections import deque\n\ndef so_buoc(m):\n    h, c = len(m), len(m[0])\n    xa = {(0, 0): 0}\n    hang = deque([(0, 0)])\n    while hang:\n        i, j = hang.popleft()\n        if (i, j) == (h - 1, c - 1):\n            return xa[(i, j)]\n        for x, y in [(i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)]:\n            if 0 <= x < h and 0 <= y < c and m[x][y] == "." and (x, y) not in xa:\n                xa[(x, y)] = xa[(i, j)] + 1\n                hang.append((x, y))\n    return -1', tests: [{ call: 'so_buoc(["..", ".."])', want: '2' }, { call: 'so_buoc(["..#", "#..", "##."])', want: '4' }, { call: 'so_buoc([".#", "#."])', want: '-1' }, { call: 'so_buoc(["."])', want: '0' }], hint: 'Mỗi ô (hàng, cột) là một điểm, hàng xóm là bốn ô kề không phải tường. Còn lại giống hệt BFS ở trên.' },
      ],
      drills: [
        {
          ask: 'Cho đồ thị vô hướng 7 nút dưới đây, xuất phát từ nút <b>A</b> (khi xét hàng xóm luôn ưu tiên theo thứ tự chữ cái tăng dần A → Z). Điền thứ tự duyệt BFS, DFS đệ quy và độ dài đường đi ngắn nhất.',
          graph: {
            w: 580, h: 248, startId: 'A',
            nodes: [
              { id: 'A', x: 66, y: 124 },
              { id: 'B', x: 186, y: 54 },
              { id: 'C', x: 186, y: 194 },
              { id: 'D', x: 344, y: 46 },
              { id: 'E', x: 344, y: 124 },
              { id: 'F', x: 344, y: 202 },
              { id: 'G', x: 508, y: 124 },
            ],
            edges: [
              ['A', 'B'], ['A', 'C'],
              ['B', 'D'], ['B', 'E'],
              ['C', 'E'], ['C', 'F'],
              ['D', 'G'], ['E', 'G'], ['F', 'G'],
            ],
          },
          fields: [
            { label: 'Thứ tự duyệt BFS từ A', seq: true, answer: 'A B C D E F G', placeholder: 'Ví dụ: A B C ... hoặc A -> B -> C', why: 'Tầng 0: A; tầng 1: B, C; tầng 2: D, E (từ B), F (từ C, bỏ qua E đã vào hàng đợi); tầng 3: G.' },
            { label: 'Thứ tự duyệt DFS đệ quy từ A', seq: true, answer: 'A B D G E C F', placeholder: 'Ví dụ: A B D ...', why: 'Từ A → B → D → G, tại G đi sang E (nhỏ hơn F) → C → F rồi quay lui.' },
            { label: 'Độ dài ngắn nhất (số cạnh) từ A đến G', answer: '3', accept: ['3 cạnh'], placeholder: 'Nhập số cạnh', why: 'Các đường ngắn nhất như A → B → D → G hoặc A → C → F → G đều gồm đúng 3 cạnh.' },
          ],
          hint: 'Trong BFS, dùng hàng đợi FIFO nên mọi nút ở khoảng cách 1 (B, C) được lấy ra trước khoảng cách 2 (D, E, F). Trong DFS, từ B đi thẳng xuống D rồi G trước khi quay lại nhánh E, C, F.',
        },
        {
          ask: 'Cho đồ thị có chu trình & nhánh cụt gồm 6 nút (1–6), xuất phát từ nút <b>1</b> (ưu tiên hàng xóm có số nhỏ hơn trước). Phân tích trạng thái hàng đợi BFS và nhánh đi sâu DFS.',
          graph: {
            w: 560, h: 220, startId: '1',
            nodes: [
              { id: '1', x: 76, y: 110 },
              { id: '2', x: 208, y: 52 },
              { id: '3', x: 208, y: 168 },
              { id: '4', x: 356, y: 40 },
              { id: '5', x: 356, y: 146 },
              { id: '6', x: 492, y: 146 },
            ],
            edges: [
              ['1', '2'], ['1', '3'],
              ['2', '4'], ['2', '5'],
              ['3', '5'], ['5', '6'],
            ],
          },
          fields: [
            { label: 'Hàng đợi Queue (BFS từ 1) ngay sau khi đã thăm xong nút 1 và nút 2', seq: true, answer: '3 4 5', placeholder: 'Ví dụ: 3 4 5', why: 'Thăm 1 đẩy [2, 3]; lấy 2 ra và đẩy hàng xóm mới 4, 5 vào cuối → Queue còn [3, 4, 5].' },
            { label: 'Thứ tự duyệt DFS đệ quy từ 1', seq: true, answer: '1 2 4 5 3 6', placeholder: 'Ví dụ: 1 2 4 ...', why: '1 → 2 → 4 (cụt, quay lui về 2) → 5 → chọn 3 (nhỏ hơn 6, quay lui về 5) → 6.' },
            { label: 'Thuật toán đảm bảo tìm đường ít cạnh nhất (không trọng số)', options: ['BFS (Hàng đợi)', 'DFS (Ngăn xếp)', 'Tham lam (Greedy)'], answer: 'BFS (Hàng đợi)', why: 'BFS duyệt theo từng lớp khoảng cách nên lần đầu chạm đích luôn ít cạnh nhất.' },
          ],
          hint: 'Tại nút 5 trong DFS, hai hàng xóm chưa thăm là 3 và 6 — vì ưu tiên số nhỏ hơn nên DFS rẽ sang 3 trước rồi mới quay lại 5 để đi tới 6.',
        },
      ],
    },
    {
      id: 'quy-hoach-dong', title: 'Quy hoạch động',
      lead: 'Tên nghe đáng sợ, ý thì đơn giản: chia thành bài nhỏ, giải mỗi bài nhỏ đúng một lần, ghi lại để dùng.',
      body: [
        '<h2>Bài leo cầu thang</h2><p>Mỗi lần bước 1 hoặc 2 bậc. Lên bậc n có bao nhiêu cách? Bước cuối cùng phải đi từ bậc n - 1 hoặc n - 2, nên số cách bằng tổng hai số đó.</p>',
        { run: 'def so_cach(n):\n    cach = [1, 1]\n    for i in range(2, n + 1):\n        cach.append(cach[i - 1] + cach[i - 2])\n    print(cach)\n    return cach[n]\n\nprint(so_cach(10))' },
        '<h2>Ba câu phải trả lời</h2><ol><li>Ô <code>f[i]</code> nghĩa là gì? Phát biểu được bằng một câu thì mới viết code.</li><li>Tính <code>f[i]</code> từ các ô trước thế nào? Thường là hỏi "bước cuối cùng là gì".</li><li>Ô nào biết sẵn đáp án?</li></ol><h2>Tham lam không phải lúc nào cũng đúng</h2><p>Có đồng 1, 3, 4, cần trả 6. Cứ lấy đồng lớn nhất trước thì ra 4 + 1 + 1, ba đồng. Đáp án tốt nhất là 3 + 3, hai đồng. Quy hoạch động xét hết nên không bị lừa.</p>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>it_dong(menh_gia, tien)</code> trả về số đồng tiền ít nhất để có đúng số tiền, mỗi mệnh giá dùng bao nhiêu lần cũng được. Không được thì trả về -1.', start: 'def it_dong(menh_gia, tien):\n    # f[t] là số đồng ít nhất để có đúng t\n    f = [0] + [float("inf")] * tien\n    ', answer: 'def it_dong(menh_gia, tien):\n    f = [0] + [float("inf")] * tien\n    for t in range(1, tien + 1):\n        for m in menh_gia:\n            if m <= t:\n                f[t] = min(f[t], f[t - m] + 1)\n    return f[tien] if f[tien] != float("inf") else -1', tests: [{ call: 'it_dong([1, 3, 4], 6)', want: '2' }, { call: 'it_dong([5], 3)', want: '-1' }, { call: 'it_dong([1, 2, 5], 0)', want: '0' }, { call: 'it_dong([1, 2, 5], 100)', want: '20' }], hint: 'Đồng cuối cùng là m thì trước đó phải có t - m. Vậy f[t] là nhỏ nhất của f[t - m] + 1 với mọi m không lớn hơn t.' },
      ],
    },
  ],
};
