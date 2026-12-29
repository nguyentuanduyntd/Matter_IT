// body: chuỗi HTML hoặc { run: code mẫu chạy được, in: dữ liệu nhập }.
// tasks.tests: { in, out } chấm cả chương trình; { do?, call, want } chấm hàm. a trong quiz là vị trí đáp án đúng.
export default {
  id: 'co-so', title: 'Cơ sở lập trình', lang: 'Python',
  text: 'Viết những chương trình đầu tiên: biến, rẽ nhánh, vòng lặp, danh sách, hàm.',
  need: 'Không cần biết gì trước.',
  lessons: [
    {
      id: 'bien', title: 'Biến và in ra màn hình',
      lead: 'Chương trình là danh sách việc cần làm, máy chạy từ trên xuống dưới. Hai thứ đầu tiên cần có: cách in ra màn hình và cách nhớ một giá trị.',
      body: [
        '<h2>In ra màn hình</h2><p><code>print</code> in những gì nằm trong ngoặc. Chữ phải đặt trong dấu nháy, số thì không. Bấm Chạy, rồi sửa code và chạy lại.</p>',
        { run: 'print("Xin chào")\nprint(3 + 4)\nprint("Tổng là", 3 + 4)' },
        '<h2>Biến là một cái tên gắn vào giá trị</h2><p>Dấu <code>=</code> không có nghĩa là "bằng", mà là "gán": tính vế phải rồi gắn tên bên trái vào kết quả. Gán lại thì tên trỏ sang giá trị mới.</p>',
        { run: 'gia = 25000\nso_ly = 3\ntong = gia * so_ly\nprint("Tổng tiền:", tong)\n\ngia = 30000\nprint("Tổng vẫn là:", tong)' },
        '<p>Đổi <code>gia</code> ở dòng 6 không làm <code>tong</code> đổi theo, vì phép nhân đã tính xong ở dòng 3. Máy không nhớ công thức, chỉ nhớ kết quả.</p><h2>Các phép tính</h2><ul><li><code>+</code> <code>-</code> <code>*</code> và <code>/</code> (chia ra số thập phân)</li><li><code>//</code> chia lấy phần nguyên: <code>17 // 5</code> là 3</li><li><code>%</code> chia lấy dư: <code>17 % 5</code> là 2</li><li><code>**</code> lũy thừa: <code>2 ** 10</code> là 1024</li></ul>',
      ],
      tasks: [
        { ask: 'Hình chữ nhật có chiều dài 12, chiều rộng 5. In ra diện tích ở dòng thứ nhất và chu vi ở dòng thứ hai.', start: 'dai = 12\nrong = 5\n', answer: 'dai = 12\nrong = 5\nprint(dai * rong)\nprint((dai + rong) * 2)', tests: [{ out: '60\n34' }], hint: 'Chu vi là tổng hai cạnh nhân 2. Nhớ đặt phép cộng trong ngoặc để nó được tính trước.' },
        { ask: 'Có 200 phút. In ra số giờ chẵn và số phút lẻ trên cùng một dòng, cách nhau một dấu cách.', start: 'phut = 200\n', answer: 'phut = 200\nprint(phut // 60, phut % 60)', tests: [{ out: '3 20' }], hint: 'Số giờ là chia lấy phần nguyên cho 60, số phút còn lại là phần dư.' },
      ],
    },
    {
      id: 'nhap', title: 'Nhập dữ liệu và kiểu dữ liệu',
      lead: 'Chương trình hữu ích khi nó nhận dữ liệu từ người dùng. Cái bẫy đầu tiên của mọi người mới học: thứ nhận được luôn là chữ, kể cả khi người ta gõ số.',
      body: [
        '<h2>input luôn trả về chuỗi</h2><p>Ô "Dữ liệu nhập" bên dưới thay cho việc gõ phím, mỗi dòng là một lần gõ. Chạy thử và xem kết quả lạ ở dòng đầu.</p>',
        { run: 'a = input("Số thứ nhất: ")\nb = input("Số thứ hai: ")\nprint(a + b)\nprint(int(a) + int(b))', in: '3\n4' },
        '<p>Cộng hai chuỗi là nối chúng lại, nên "3" + "4" ra "34". Muốn tính toán thì đổi sang số trước.</p><h2>Bốn kiểu hay gặp</h2><ul><li><code>int</code>: số nguyên, như 42</li><li><code>float</code>: số thập phân, như 3.5 (dấu chấm, không phải dấu phẩy)</li><li><code>str</code>: chuỗi, như "Huế"</li><li><code>bool</code>: <code>True</code> hoặc <code>False</code></li></ul><p>Đổi kiểu bằng chính tên kiểu: <code>int("42")</code>, <code>float("3.5")</code>, <code>str(42)</code>.</p><h2>Chèn giá trị vào câu</h2><p>Đặt chữ <code>f</code> trước dấu nháy, rồi ghi tên biến trong ngoặc nhọn. <code>:.2f</code> nghĩa là làm tròn hai chữ số thập phân.</p>',
        { run: 'ten = "Lan"\ndiem = 25 / 3\nprint(f"{ten} được {diem:.2f} điểm")' },
      ],
      tasks: [
        { ask: 'Nhập hai số nguyên, mỗi số một dòng. In ra tích của chúng.', start: 'a = input()\nb = input()\n', answer: 'a = int(input())\nb = int(input())\nprint(a * b)', tests: [{ in: '6\n7', out: '42' }, { in: '-3\n5', out: '-15' }], hint: 'Bọc input() trong int() để có số.' },
        { ask: 'Nhập cân nặng (kg) rồi chiều cao (m), là số thập phân. In chỉ số BMI, làm tròn một chữ số thập phân. BMI là cân nặng chia cho bình phương chiều cao.', start: 'can = float(input())\n', answer: 'can = float(input())\ncao = float(input())\nprint(f"{can / cao ** 2:.1f}")', tests: [{ in: '60\n1.7', out: '20.8' }, { in: '45.5\n1.55', out: '18.9' }], hint: 'Bình phương viết là cao ** 2. Làm tròn bằng f"{...:.1f}".' },
      ],
    },
    {
      id: 're-nhanh', title: 'Rẽ nhánh với if',
      lead: 'Cùng một chương trình nhưng gặp tình huống khác nhau thì làm việc khác nhau. Đó là việc của if.',
      body: [
        '<h2>if, elif, else</h2><p>Máy xét điều kiện từ trên xuống và chỉ chạy nhánh đầu tiên đúng. Các dòng thụt vào là các dòng thuộc nhánh đó.</p>',
        { run: 'diem = float(input("Điểm: "))\nif diem >= 8:\n    print("Giỏi")\nelif diem >= 6.5:\n    print("Khá")\nelif diem >= 5:\n    print("Trung bình")\nelse:\n    print("Học lại")', in: '7' },
        '<p>Vì đã qua nhánh thứ nhất nên tới <code>elif diem >= 6.5</code> ta biết chắc điểm nhỏ hơn 8, không cần viết lại. Đảo thứ tự các nhánh thì chương trình sai: thử đưa <code>>= 5</code> lên đầu xem.</p><h2>So sánh và kết hợp</h2><ul><li><code>==</code> bằng nhau, <code>!=</code> khác nhau. Một dấu <code>=</code> là gán, hai dấu là so sánh.</li><li><code>and</code>: cả hai cùng đúng. <code>or</code>: ít nhất một cái đúng. <code>not</code>: đảo lại.</li></ul>',
        { run: 'tuoi = 20\nco_ve = False\nprint(tuoi >= 18 and co_ve)\nprint(tuoi >= 18 or co_ve)\nprint(not co_ve)' },
      ],
      tasks: [
        { ask: 'Nhập một số nguyên. In <code>chan</code> nếu số đó chẵn, <code>le</code> nếu lẻ.', start: 'n = int(input())\n', answer: 'n = int(input())\nif n % 2 == 0:\n    print("chan")\nelse:\n    print("le")', tests: [{ in: '8', out: 'chan' }, { in: '7', out: 'le' }, { in: '0', out: 'chan' }], hint: 'Số chẵn là số chia 2 dư 0.' },
        { ask: 'Nhập một năm. In <code>nhuan</code> hoặc <code>khong</code>. Năm nhuận chia hết cho 4 nhưng không chia hết cho 100, trừ khi chia hết cho 400.', start: 'nam = int(input())\n', answer: 'nam = int(input())\nif nam % 400 == 0 or (nam % 4 == 0 and nam % 100 != 0):\n    print("nhuan")\nelse:\n    print("khong")', tests: [{ in: '2024', out: 'nhuan' }, { in: '1900', out: 'khong' }, { in: '2000', out: 'nhuan' }, { in: '2023', out: 'khong' }], hint: 'Có hai trường hợp nhuận, nối bằng or: chia hết 400, hoặc (chia hết 4 và không chia hết 100).' },
      ],
    },
    {
      id: 'vong-for', title: 'Vòng lặp for',
      lead: 'Khi biết trước cần lặp bao nhiêu lần hoặc cần đi qua từng phần tử, dùng for.',
      body: [
        '<h2>range đếm tới trước số cuối</h2><p><code>range(5)</code> cho 0, 1, 2, 3, 4. <code>range(1, 6)</code> cho 1 tới 5. <code>range(10, 0, -2)</code> đếm lùi 10, 8, 6, 4, 2. Số cuối không bao giờ được lấy.</p>',
        { run: 'for i in range(1, 4):\n    print("Lần", i)\nprint("Xong")' },
        '<h2>Biến cộng dồn</h2><p>Rất nhiều bài toán có chung một khuôn: tạo biến trước vòng lặp, cập nhật nó trong vòng lặp, dùng nó sau vòng lặp.</p>',
        { run: 'tong = 0\nfor i in range(1, 6):\n    tong = tong + i\n    print("i =", i, "tong =", tong)\nprint("Kết quả:", tong)' },
        '<p>Đặt <code>tong = 0</code> vào trong vòng lặp là lỗi kinh điển: mỗi vòng nó lại về 0. Thử thụt dòng đó vào trong để xem.</p>',
      ],
      tasks: [
        { ask: 'Nhập số nguyên dương n. In ra tổng các số chẵn từ 1 đến n.', start: 'n = int(input())\n', answer: 'n = int(input())\ntong = 0\nfor i in range(2, n + 1, 2):\n    tong += i\nprint(tong)', tests: [{ in: '10', out: '30' }, { in: '7', out: '12' }, { in: '1', out: '0' }], hint: 'range(2, n + 1, 2) đi qua đúng các số chẵn. Nhớ n + 1 để lấy cả n.' },
        { ask: 'Nhập n. In tam giác n dòng, dòng thứ i có i dấu sao.', start: 'n = int(input())\n', answer: 'n = int(input())\nfor i in range(1, n + 1):\n    print("*" * i)', tests: [{ in: '3', out: '*\n**\n***' }, { in: '1', out: '*' }], hint: 'Chuỗi nhân với số sẽ lặp lại: "*" * 3 là "***".' },
      ],
    },
    {
      id: 'vong-while', title: 'Vòng lặp while',
      lead: 'Khi không biết trước phải lặp mấy lần, chỉ biết "lặp tới khi nào thì thôi", dùng while.',
      body: [
        '<h2>Lặp khi điều kiện còn đúng</h2>',
        { run: 'tien = 100\nnam = 0\nwhile tien < 200:\n    tien = tien * 1.07\n    nam = nam + 1\nprint("Lãi 7% mỗi năm thì gấp đôi sau", nam, "năm")' },
        '<p>Trong thân vòng lặp phải có gì đó làm điều kiện thay đổi. Quên thì vòng lặp chạy mãi. Trang này tự dừng chương trình sau 6 giây, còn trên máy bạn thì bấm Ctrl+C.</p><h2>break và continue</h2><p><code>break</code> thoát hẳn khỏi vòng lặp. <code>continue</code> bỏ phần còn lại của lượt này và sang lượt sau.</p>',
        { run: 'while True:\n    dong = input("Nhập số, gõ het để dừng: ")\n    if dong == "het":\n        break\n    print("Bình phương:", int(dong) ** 2)', in: '4\n9\nhet' },
      ],
      tasks: [
        { ask: 'Nhập số nguyên dương n. In ra tổng các chữ số của nó.', start: 'n = int(input())\ntong = 0\n', answer: 'n = int(input())\ntong = 0\nwhile n > 0:\n    tong += n % 10\n    n //= 10\nprint(tong)', tests: [{ in: '1234', out: '10' }, { in: '9', out: '9' }, { in: '1000', out: '1' }], hint: 'n % 10 là chữ số cuối, n // 10 là phần còn lại sau khi bỏ chữ số cuối.' },
        { ask: 'Nhập nhiều số nguyên, mỗi số một dòng, kết thúc bằng số 0. In ra số lớn nhất, không tính số 0 ở cuối. Luôn có ít nhất một số khác 0.', start: 'so = int(input())\n', answer: 'so = int(input())\nlon = so\nwhile so != 0:\n    if so > lon:\n        lon = so\n    so = int(input())\nprint(lon)', tests: [{ in: '3\n9\n4\n0', out: '9' }, { in: '-5\n-2\n-8\n0', out: '-2' }], hint: 'Đừng khởi tạo số lớn nhất bằng 0, vì các số có thể đều âm. Lấy luôn số đầu tiên.' },
      ],
    },
    {
      id: 'danh-sach', title: 'Danh sách',
      lead: 'Lưu điểm của 40 sinh viên bằng 40 biến là không ổn. Danh sách giữ nhiều giá trị dưới một cái tên.',
      body: [
        '<h2>Vị trí bắt đầu từ 0</h2><p>Danh sách n phần tử có vị trí từ 0 đến n - 1. Vị trí -1 là phần tử cuối.</p>',
        { run: 'diem = [7, 9, 4]\nprint(diem[0], diem[-1], len(diem))\ndiem.append(10)\ndiem[2] = 5\nprint(diem)\nprint(diem[1:3])' },
        '<p><code>diem[1:3]</code> lấy từ vị trí 1 tới trước vị trí 3, cùng quy tắc với <code>range</code>.</p><h2>Đi qua danh sách</h2><p>Cần giá trị thì lặp thẳng trên danh sách. Cần cả vị trí thì dùng <code>enumerate</code>.</p>',
        { run: 'mon = ["Toán", "Lý", "Hóa"]\nfor m in mon:\n    print(m)\nfor i, m in enumerate(mon):\n    print(i, m)' },
        '<h2>Hai tên, một danh sách</h2><p>Gán <code>b = a</code> không chép danh sách, cả hai tên cùng trỏ vào một chỗ. Muốn có bản riêng thì <code>b = a.copy()</code>.</p>',
        { run: 'a = [1, 2]\nb = a\nb.append(3)\nprint(a)' },
      ],
      tasks: [
        { ask: 'Nhập một dòng gồm nhiều số nguyên cách nhau bởi dấu cách. In ra trung bình cộng, làm tròn hai chữ số thập phân.', start: 'so = [int(x) for x in input().split()]\n', answer: 'so = [int(x) for x in input().split()]\ntong = 0\nfor x in so:\n    tong += x\nprint(f"{tong / len(so):.2f}")', tests: [{ in: '7 8 9', out: '8.00' }, { in: '1 2', out: '1.50' }], hint: 'Cộng dồn rồi chia cho len(so). Dòng có sẵn đã tách và đổi sang số giúp bạn.' },
        { ask: 'Nhập một dòng số nguyên. In lại các số theo thứ tự cũ nhưng bỏ những số đã xuất hiện trước đó, cách nhau bởi dấu cách.', start: 'so = input().split()\nket_qua = []\n', answer: 'so = input().split()\nket_qua = []\nfor x in so:\n    if x not in ket_qua:\n        ket_qua.append(x)\nprint(" ".join(ket_qua))', tests: [{ in: '3 1 3 2 1', out: '3 1 2' }, { in: '5 5 5', out: '5' }], hint: 'Kiểm tra x not in ket_qua trước khi thêm. In bằng " ".join(ket_qua).' },
      ],
    },
    {
      id: 'chuoi', title: 'Xử lý chuỗi',
      lead: 'Tên, email, tin nhắn, mã đơn hàng đều là chuỗi. Phần lớn code ngoài đời là cắt, ghép và kiểm tra chuỗi.',
      body: [
        '<h2>Chuỗi giống danh sách ký tự</h2><p>Lấy từng ký tự và cắt đoạn như danh sách. Khác ở chỗ chuỗi không sửa được tại chỗ, mọi thao tác đều tạo chuỗi mới.</p>',
        { run: 's = "Học lập trình"\nprint(len(s), s[0], s[-1])\nprint(s[4:7])\nprint(s[::-1])\nfor ky_tu in "abc":\n    print(ky_tu)' },
        '<h2>Những phương thức dùng hằng ngày</h2><ul><li><code>strip()</code> bỏ khoảng trắng hai đầu, <code>lower()</code> đổi ra chữ thường</li><li><code>split(",")</code> cắt thành danh sách, <code>",".join(ds)</code> ghép lại</li><li><code>replace("a", "b")</code> thay thế, <code>"an" in s</code> kiểm tra có chứa không</li></ul>',
        { run: 'dong = "  Lan, Huy ,Minh "\nten = []\nfor phan in dong.split(","):\n    ten.append(phan.strip())\nprint(ten)\nprint(" - ".join(ten))' },
      ],
      tasks: [
        { ask: 'Nhập một chuỗi không dấu. In <code>co</code> nếu nó đọc xuôi hay ngược đều như nhau, <code>khong</code> nếu không. Bỏ qua khoảng trắng và chữ hoa chữ thường.', start: 's = input()\n', answer: 's = input().lower().replace(" ", "")\nprint("co" if s == s[::-1] else "khong")', tests: [{ in: 'Never odd or even', out: 'co' }, { in: 'hello', out: 'khong' }, { in: 'A', out: 'co' }], hint: 'Làm sạch trước bằng lower() và replace(" ", ""), rồi so với s[::-1].' },
        { ask: 'Nhập họ tên có thể thừa khoảng trắng và viết hoa lộn xộn. In lại cho chuẩn: mỗi từ viết hoa chữ đầu, cách nhau đúng một dấu cách.', start: 'ten = input()\n', answer: 'ten = input()\nprint(" ".join(t.capitalize() for t in ten.split()))', tests: [{ in: '  nguyen   VAN an ', out: 'Nguyen Van An' }, { in: 'lan', out: 'Lan' }], hint: 'split() không có tham số sẽ tự bỏ mọi khoảng trắng thừa. capitalize() viết hoa chữ đầu.' },
      ],
    },
    {
      id: 'ham', title: 'Hàm',
      lead: 'Hàm là một đoạn code có tên, nhận đầu vào và trả về kết quả. Viết một lần, dùng nhiều nơi, sai thì sửa một chỗ.',
      body: [
        '<h2>def và return</h2>',
        { run: 'def tien_dien(so_kwh):\n    if so_kwh <= 100:\n        return so_kwh * 2000\n    return 100 * 2000 + (so_kwh - 100) * 2500\n\nprint(tien_dien(80))\nprint(tien_dien(150))' },
        '<p>Gặp <code>return</code> là hàm dừng ngay và trả kết quả về nơi gọi. Vì vậy sau <code>if</code> có <code>return</code> thì không cần <code>else</code>.</p><h2>return khác print</h2><p><code>print</code> cho người xem, <code>return</code> cho chương trình dùng tiếp. Hàm chỉ print mà không return thì trả về <code>None</code>.</p>',
        { run: 'def cong_in(a, b):\n    print(a + b)\n\ndef cong(a, b):\n    return a + b\n\nx = cong_in(2, 3)\ny = cong(2, 3)\nprint("x là", x, "còn y là", y)' },
        '<h2>Biến trong hàm sống trong hàm</h2><p>Biến tạo trong hàm biến mất khi hàm kết thúc và không đụng tới biến cùng tên bên ngoài. Hàm cần gì thì nhận qua tham số.</p><p>Từ bài này trở đi, đề sẽ yêu cầu viết hàm. Bạn không cần gọi <code>input</code> hay <code>print</code>, trang sẽ tự gọi hàm của bạn với nhiều giá trị để chấm.</p>',
      ],
      tasks: [
        { ask: 'Viết hàm <code>la_nguyen_to(n)</code> trả về <code>True</code> nếu n là số nguyên tố, ngược lại <code>False</code>.', start: 'def la_nguyen_to(n):\n    ', answer: 'def la_nguyen_to(n):\n    if n < 2:\n        return False\n    for i in range(2, int(n ** 0.5) + 1):\n        if n % i == 0:\n            return False\n    return True', tests: [{ call: 'la_nguyen_to(7)', want: 'True' }, { call: 'la_nguyen_to(9)', want: 'False' }, { call: 'la_nguyen_to(1)', want: 'False' }, { call: 'la_nguyen_to(2)', want: 'True' }, { call: 'la_nguyen_to(97)', want: 'True' }], hint: 'Số nhỏ hơn 2 không phải nguyên tố. Thử chia cho các số từ 2, gặp số chia hết thì return False ngay. Hết vòng lặp mới return True.' },
        { ask: 'Viết hàm <code>dem_nguyen_am(s)</code> trả về số nguyên âm a, e, i, o, u trong chuỗi không dấu s, không phân biệt hoa thường.', start: 'def dem_nguyen_am(s):\n    ', answer: 'def dem_nguyen_am(s):\n    dem = 0\n    for c in s.lower():\n        if c in "aeiou":\n            dem += 1\n    return dem', tests: [{ call: 'dem_nguyen_am("Xin chao")', want: '3' }, { call: 'dem_nguyen_am("AEIOU")', want: '5' }, { call: 'dem_nguyen_am("")', want: '0' }], hint: 'Kiểm tra một ký tự có phải nguyên âm: c in "aeiou".' },
      ],
    },
  ],
};
