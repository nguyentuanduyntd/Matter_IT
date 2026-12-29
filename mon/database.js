// Giáo trình Cơ sở dữ liệu bài bản 4 chặng · 12 bài học (tham chiếu CMU 15-445, SQLite 3.49 Docs,
// PostgreSQL Isolation/MVCC, Use The Index Luke! và Designing Data-Intensive Applications).
// Mọi câu lệnh mẫu và bài tập SQL đều chạy và chấm thật trên SQLite trong trình duyệt.

const SHOP = `
CREATE TABLE khach (id INTEGER PRIMARY KEY, ten TEXT NOT NULL, thanh_pho TEXT);
CREATE TABLE mon (id INTEGER PRIMARY KEY, ten TEXT NOT NULL, loai TEXT NOT NULL, gia INTEGER NOT NULL);
CREATE TABLE don (id INTEGER PRIMARY KEY, khach_id INTEGER NOT NULL REFERENCES khach(id), ngay TEXT NOT NULL);
CREATE TABLE chi_tiet (don_id INTEGER NOT NULL REFERENCES don(id), mon_id INTEGER NOT NULL REFERENCES mon(id), so_luong INTEGER NOT NULL, PRIMARY KEY (don_id, mon_id));
INSERT INTO khach VALUES (1,'Lan','Huế'),(2,'Huy','Đà Nẵng'),(3,'Minh','Hà Nội'),(4,'An','Huế'),(5,'Thu',NULL);
INSERT INTO mon VALUES (1,'Cà phê sữa','đồ uống',25000),(2,'Trà đào','đồ uống',35000),(3,'Bánh mì','đồ ăn',20000),(4,'Bánh flan','đồ ăn',15000),(5,'Nước cam','đồ uống',30000);
INSERT INTO don VALUES (1,1,'2026-11-02'),(2,2,'2026-11-02'),(3,1,'2026-11-05'),(4,3,'2026-11-07'),(5,4,'2026-11-09'),(6,1,'2026-12-01');
INSERT INTO chi_tiet VALUES (1,1,2),(1,3,1),(2,2,1),(3,1,1),(3,4,2),(4,5,3),(5,3,2),(5,1,1),(6,2,2);
`;

// Nội dung bốn bảng mẫu để hiện lên trang, đọc thẳng từ SHOP cho khỏi lệch nhau.
function preview(schema) {
  return [...schema.matchAll(/CREATE TABLE (\w+) \((.*)\);/g)].map(([, name, columns]) => ({
    name,
    columns: [...columns.matchAll(/(\w+) (?:INTEGER|TEXT)/g)].map(m => m[1]),
    rows: [...schema.match(new RegExp(`INSERT INTO ${name} VALUES (.*);`))[1].matchAll(/\(([^)]*)\)/g)].map(m => m[1].split(',').map(v => (v === 'NULL' ? null : v.replace(/'/g, '')))),
  }));
}

const GROUPS = [
  {
    title: 'Chặng 1 — Mô hình Quan hệ & Truy vấn SQL Cốt lõi',
    text: 'Nắm vững cấu trúc bảng quan hệ, thứ tự thực thi SQL, logic 3 giá trị của NULL, CASE WHEN và tổng hợp dữ liệu GROUP BY / HAVING.',
    lessons: [
      {
        id: 'select',
        title: 'Mô hình quan hệ, SELECT, WHERE & Logic 3 giá trị (NULL)',
        lead: 'Cơ sở dữ liệu quan hệ tổ chức dữ liệu thành các bảng (relation) gồm dòng (tuple) và cột (attribute). SQL là ngôn ngữ khai báo: bạn nói muốn lấy gì, bộ tối ưu tự chọn cách tìm nhanh nhất.',
        body: [
          '<h2>Chọn cột (Projection) và Lọc dòng (Selection)</h2><p>Mọi bài SQL trong môn này dùng chung bốn bảng của một quán nước (xem sơ đồ ở ngay trên). Trong đại số quan hệ (CMU 15-445), <code>SELECT</code> là phép chiếu chọn cột, còn <code>WHERE</code> là phép chọn lọc dòng thỏa điều kiện.</p>',
          { run: 'SELECT ten, gia\nFROM mon\nWHERE gia < 30000;' },
          '<h2>Thứ tự thực thi thật của một câu SQL</h2><p>Bạn viết <code>SELECT</code> đầu tiên, nhưng động cơ CSDL luôn chạy theo trình tự logic cố định:</p><div class="prose-table"><table><thead><tr><th>Bước</th><th>Mệnh đề</th><th>Vai trò</th></tr></thead><tbody><tr><td>1</td><td><code>FROM / JOIN</code></td><td>Xác định bảng nguồn và ghép các bảng</td></tr><tr><td>2</td><td><code>WHERE</code></td><td>Lọc từng dòng thô trước khi gom nhóm</td></tr><tr><td>3</td><td><code>GROUP BY</code></td><td>Gom các dòng cùng khóa thành nhóm</td></tr><tr><td>4</td><td><code>HAVING</code></td><td>Lọc trên kết quả đã gom nhóm</td></tr><tr><td>5</td><td><code>SELECT / DISTINCT</code></td><td>Tính biểu thức, đặt alias và loại trùng</td></tr><tr><td>6</td><td><code>ORDER BY / LIMIT</code></td><td>Sắp xếp và cắt số dòng trả về</td></tr></tbody></table></div>',
          '<h2>Các phép lọc hay dùng & Logic 3 giá trị của NULL</h2><ul><li>So sánh: <code>=</code>, <code>&lt;&gt;</code> (hoặc <code>!=</code>), <code>&lt;</code>, <code>&gt;=</code>, nối bằng <code>AND</code>, <code>OR</code>, <code>NOT</code>.</li><li>Khoảng &amp; tập hợp: <code>gia BETWEEN 20000 AND 30000</code> (tính cả 2 đầu), <code>thanh_pho IN (\'Huế\', \'Hà Nội\')</code>.</li><li>Khớp mẫu chuỗi: <code>ten LIKE \'Bánh%\'</code> (<code>%</code> thay cho chuỗi bất kỳ, <code>_</code> thay cho đúng 1 ký tự).</li></ul><p><b>Cạm bẫy kinh điển:</b> <code>NULL</code> nghĩa là <i>không biết</i>, không phải chuỗi rỗng hay số 0. SQL dùng <b>logic 3 giá trị</b> (<code>TRUE / FALSE / UNKNOWN</code>): mọi phép so sánh <code>= NULL</code> hay <code>&lt;&gt; \'Huế\'</code> trên dòng <code>NULL</code> đều cho <code>UNKNOWN</code> và bị <code>WHERE</code> loại bỏ! Phải kiểm tra bằng <code>IS NULL</code> / <code>IS NOT NULL</code> hoặc thay mặc định bằng <code>COALESCE(thanh_pho, \'Chưa rõ\')</code>.</p>',
          { run: "SELECT ten, COALESCE(thanh_pho, '(chưa khai báo)') AS noi_o\nFROM khach\nWHERE thanh_pho <> 'Huế' OR thanh_pho IS NULL;" },
        ],
        tasks: [
          { ask: 'Lấy tên và giá các món thuộc loại <code>đồ uống</code> có giá từ 30.000 trở lên.', start: 'SELECT ', answer: "SELECT ten, gia FROM mon WHERE loai = 'đồ uống' AND gia >= 30000;", hint: 'Hai điều kiện nối bằng AND. Chuỗi đặt trong dấu nháy đơn.' },
          { ask: 'Lấy tên những khách không ở Huế, kể cả người chưa cho biết thành phố.', start: 'SELECT ten\nFROM khach\nWHERE ', answer: "SELECT ten FROM khach WHERE thanh_pho <> 'Huế' OR thanh_pho IS NULL;", hint: 'Điều kiện <> bỏ sót dòng NULL vì ra UNKNOWN. Thêm OR thanh_pho IS NULL.' },
        ],
      },
      {
        id: 'thu-tu',
        title: 'Sắp xếp, Phân trang, Biểu thức & CASE WHEN',
        lead: 'Không có ORDER BY thì CSDL không hứa hẹn thứ tự dòng trả về. Kết hợp ORDER BY, LIMIT và CASE WHEN giúp biến bảng thô thành báo cáo có nghĩa ngay trong SQL.',
        body: [
          '<h2>ORDER BY đa cột, DISTINCT và LIMIT / OFFSET</h2><p>Khi sắp xếp theo nhiều cột (<code>ORDER BY loai ASC, gia DESC</code>), cột đứng sau dùng để phân xử khi cột đứng trước bằng nhau. Dùng <code>LIMIT n OFFSET k</code> để cắt từng trang dữ liệu.</p>',
          { run: 'SELECT ten, loai, gia\nFROM mon\nORDER BY loai ASC, gia DESC;' },
          '<h2>Biểu thức tính toán & phân loại ngay bằng CASE WHEN</h2><p><code>CASE WHEN ... THEN ... ELSE ... END</code> là câu lệnh <code>if / elif / else</code> của SQL — cực kỳ hữu ích khi gắn nhãn phân khúc giá, trạng thái đơn hàng hoặc tính thuế theo nhóm.</p>',
          { run: "SELECT ten, gia,\n  ROUND(gia * 0.9) AS gia_giam,\n  CASE\n    WHEN gia >= 30000 THEN 'Cao cấp'\n    WHEN gia >= 20000 THEN 'Phổ thông'\n    ELSE 'Tiết kiệm'\n  END AS phan_khuc\nFROM mon\nORDER BY gia DESC;" },
          '<h2>Loại dòng trùng với DISTINCT</h2><p>Đặt <code>DISTINCT</code> ngay sau <code>SELECT</code> để loại bỏ các tổ hợp cột trùng lặp.</p>',
          { run: 'SELECT DISTINCT loai FROM mon ORDER BY loai;' },
        ],
        tasks: [
          { ask: 'Lấy tên và giá của hai món đắt nhất, đắt hơn đứng trước.', start: 'SELECT ten, gia\nFROM mon\n', answer: 'SELECT ten, gia FROM mon ORDER BY gia DESC LIMIT 2;', hint: 'ORDER BY gia DESC rồi LIMIT 2.' },
          { ask: 'Lấy danh sách thành phố có khách, không trùng, không có NULL, xếp theo bảng chữ cái.', start: 'SELECT ', answer: 'SELECT DISTINCT thanh_pho FROM khach WHERE thanh_pho IS NOT NULL ORDER BY thanh_pho;', hint: 'DISTINCT đặt ngay sau SELECT. Lọc NULL bằng IS NOT NULL.' },
          { ask: 'Lấy <code>ten</code> và cột phân loại <code>muc</code> cho mọi món: <code>gia &gt;= 25000</code> ghi <code>\'cao\'</code>, ngược lại ghi <code>\'thap\'</code>, xếp theo <code>id</code> tăng dần.', start: 'SELECT ten,\n  CASE\n    \n  END AS muc\nFROM mon\nORDER BY id;', answer: "SELECT ten, CASE WHEN gia >= 25000 THEN 'cao' ELSE 'thap' END AS muc FROM mon ORDER BY id;", hint: "CASE WHEN gia >= 25000 THEN 'cao' ELSE 'thap' END." },
        ],
      },
      {
        id: 'gom-nhom',
        title: 'Hàm tổng hợp, GROUP BY, HAVING & Tổng hợp có điều kiện',
        lead: 'Báo cáo kinh doanh hiếm khi liệt kê từng dòng lẻ. GROUP BY gom dữ liệu theo nhóm, HAVING lọc nhóm đạt ngưỡng, và Conditional Aggregation xoay bảng ngang gọn trong 1 lượt quét.',
        body: [
          '<h2>Năm hàm tổng hợp cơ bản & khác biệt COUNT(*) vs COUNT(cột)</h2><p><code>COUNT(*)</code> đếm mọi dòng kể cả NULL; <code>COUNT(thanh_pho)</code> bỏ qua dòng NULL; <code>COUNT(DISTINCT thanh_pho)</code> đếm số thành phố khác nhau.</p>',
          { run: 'SELECT COUNT(*) AS tong_khach,\n  COUNT(thanh_pho) AS co_dia_chi,\n  COUNT(DISTINCT thanh_pho) AS so_thanh_pho\nFROM khach;' },
          '<h2>GROUP BY và ranh giới WHERE vs HAVING</h2><p>Quy tắc chuẩn SQL (PostgreSQL ép chặt): mọi cột trong <code>SELECT</code> không nằm trong hàm tổng hợp <b>bắt buộc</b> có mặt trong <code>GROUP BY</code>. <code>WHERE</code> lọc từng dòng <i>trước</i> khi gom nhóm (dùng được index), còn <code>HAVING</code> lọc <i>sau</i> khi đã tính xong tổng/đếm của từng nhóm.</p>',
          { run: "SELECT khach_id, COUNT(*) AS so_don\nFROM don\nWHERE ngay >= '2026-11-01'\nGROUP BY khach_id\nHAVING COUNT(*) >= 2;" },
          '<h2>Kỹ thuật Tổng hợp có điều kiện (Conditional Aggregation)</h2><p>Kết hợp <code>SUM(CASE WHEN ... THEN 1 ELSE 0 END)</code> (hoặc <code>COUNT(*) FILTER (WHERE ...)</code> trong SQLite/PostgreSQL) giúp đếm nhiều phân loại cùng lúc chỉ trong một lần quét bảng.</p>',
          { run: "SELECT\n  COUNT(*) AS tong_mon,\n  SUM(CASE WHEN loai = 'đồ uống' THEN 1 ELSE 0 END) AS so_do_uong,\n  SUM(CASE WHEN loai = 'đồ ăn' THEN 1 ELSE 0 END) AS so_do_an,\n  ROUND(AVG(gia)) AS gia_tb\nFROM mon;" },
        ],
        tasks: [
          { ask: 'Mỗi ngày có bao nhiêu đơn? Lấy ngày và số đơn, ngày cũ đứng trước.', start: 'SELECT ngay, \nFROM don\n', answer: 'SELECT ngay, COUNT(*) FROM don GROUP BY ngay ORDER BY ngay;', hint: 'GROUP BY ngay, đếm bằng COUNT(*), sắp xếp ORDER BY ngay.' },
          { ask: 'Lấy mã món (<code>mon_id</code>) và tổng số lượng đã bán của những món bán từ 3 phần trở lên.', start: 'SELECT mon_id, \nFROM chi_tiet\n', answer: 'SELECT mon_id, SUM(so_luong) FROM chi_tiet GROUP BY mon_id HAVING SUM(so_luong) >= 3;', hint: 'Lọc theo tổng đã gom nhóm thì dùng HAVING SUM(so_luong) >= 3.' },
        ],
      },
    ],
  },
  {
    title: 'Chặng 2 — Ghép bảng, Truy vấn lồng, CTE & Hàm cửa sổ',
    text: 'Làm chủ kỹ thuật SQL nâng cao dùng hằng ngày trong Backend & Data Engineering: các kiểu JOIN, tập hợp, CTE đệ quy và Window Functions.',
    lessons: [
      {
        id: 'join',
        title: 'Các kiểu JOIN (INNER, LEFT, FULL, CROSS) & Phép toán Tập hợp',
        lead: 'Dữ liệu chuẩn hóa được tách ra nhiều bảng. JOIN tái hợp chúng theo khóa ngoại; chọn đúng kiểu JOIN quyết định bạn giữ hay làm mất các bản ghi chưa có liên kết.',
        lab: {
          kind: 'db-join',
          title: 'Bộ mô phỏng các kiểu JOIN trực quan theo từng dòng',
          lead: 'Chuyển lần lượt giữa INNER, LEFT, LEFT ANTI-JOIN, RIGHT, FULL OUTER và CROSS JOIN để thấy dòng nào khớp, dòng nào sinh NULL và lý do quên ON gây nổ số dòng.',
        },
        body: [
          '<h2>So sánh 5 kiểu JOIN cốt lõi</h2><div class="prose-table"><table><thead><tr><th>Kiểu JOIN</th><th>Giữ dòng nào?</th><th>Khi nào dùng</th></tr></thead><tbody><tr><td><code>INNER JOIN</code></td><td>Chỉ cặp khớp khóa ở cả hai bảng</td><td>Lấy chi tiết đơn hàng kèm tên món/khách</td></tr><tr><td><code>LEFT JOIN</code></td><td>Toàn bộ bảng trái + khớp bên phải (hoặc <code>NULL</code>)</td><td>Đếm số đơn mọi khách, kể cả khách có 0 đơn</td></tr><tr><td><code>LEFT ANTI-JOIN</code></td><td><code>LEFT JOIN ... WHERE phai.id IS NULL</code></td><td>Tìm khách chưa mua, món chưa bán</td></tr><tr><td><code>FULL OUTER JOIN</code></td><td>Toàn bộ cả hai bảng, không khớp điền <code>NULL</code></td><td>Đối soát chênh lệch 2 nguồn dữ liệu</td></tr><tr><td><code>CROSS JOIN</code></td><td>Tích Đề-các mọi cặp (M × N dòng)</td><td>Sinh ma trận tổ hợp (tránh viết nhầm khi quên <code>ON</code>)</td></tr></tbody></table></div>',
          { run: 'SELECT khach.ten, COUNT(don.id) AS so_don\nFROM khach\nLEFT JOIN don ON don.khach_id = khach.id\nGROUP BY khach.id\nORDER BY so_don DESC, khach.id;' },
          '<p><b>Lưu ý sống còn:</b> khi đếm sau <code>LEFT JOIN</code>, phải dùng <code>COUNT(don.id)</code> chứ không phải <code>COUNT(*)</code> — vì dòng của Thu có <code>don.id = NULL</code>, <code>COUNT(*)</code> sẽ đếm nhầm thành 1 đơn!</p><h2>Ghép nhiều bảng & Phép toán Tập hợp (UNION / INTERSECT / EXCEPT)</h2><p><code>JOIN</code> ghép bảng theo <b>chiều ngang</b> (thêm cột), còn <code>UNION</code> / <code>UNION ALL</code> / <code>INTERSECT</code> / <code>EXCEPT</code> ghép kết quả theo <b>chiều dọc</b> (thêm/lọc dòng). Dùng <code>UNION ALL</code> khi không cần khử trùng vì nhanh hơn <code>UNION</code> (không phải sắp xếp khử trùng).</p>',
          { run: 'SELECT k.ten, m.ten AS mon, c.so_luong, c.so_luong * m.gia AS thanh_tien\nFROM don d\nJOIN khach k ON k.id = d.khach_id\nJOIN chi_tiet c ON c.don_id = d.id\nJOIN mon m ON m.id = c.mon_id\nWHERE d.id = 1;' },
          { run: "SELECT ten, 'Khách Huế' AS nhom FROM khach WHERE thanh_pho = 'Huế'\nUNION ALL\nSELECT ten, 'Đồ ăn' AS nhom FROM mon WHERE loai = 'đồ ăn';" },
        ],
        tasks: [
          { ask: 'Tính tổng tiền của từng đơn. Lấy mã đơn và tổng tiền, xếp theo mã đơn.', start: 'SELECT c.don_id, \nFROM chi_tiet c\nJOIN ', answer: 'SELECT c.don_id, SUM(c.so_luong * m.gia) FROM chi_tiet c JOIN mon m ON m.id = c.mon_id GROUP BY c.don_id ORDER BY c.don_id;', hint: 'Ghép chi_tiet với mon theo mon_id để lấy giá, rồi SUM(so_luong * gia) theo don_id.' },
          { ask: 'Lấy tên những khách chưa từng đặt đơn nào.', start: 'SELECT khach.ten\nFROM khach\nLEFT JOIN ', answer: 'SELECT khach.ten FROM khach LEFT JOIN don ON don.khach_id = khach.id WHERE don.id IS NULL;', hint: 'LEFT JOIN với don, rồi lọc WHERE don.id IS NULL (Anti-Join).' },
        ],
      },
      {
        id: 'cte-subquery',
        title: 'Subquery, EXISTS, CTE (WITH) & Truy vấn Đệ quy (WITH RECURSIVE)',
        lead: 'Khi câu hỏi nghiệp vụ dài nhiều tầng, nhồi hết vào một câu lồng nhau sẽ rất khó đọc. CTE (WITH) tách bài toán thành từng bước tuyến tính, còn WITH RECURSIVE duyệt được cả cây thư mục và đồ thị.',
        body: [
          '<h2>Subquery vô hướng & Cạm bẫy NOT IN gặp NULL</h2><p>Subquery đặt trong <code>WHERE</code> trả về 1 giá trị (scalar) hoặc 1 tập giá trị. Tuy nhiên, nếu danh sách bên trong <code>NOT IN (...)</code> chứa dù chỉ một giá trị <code>NULL</code>, toàn bộ phép so sánh trả về <code>UNKNOWN</code> và kết quả bị <b>trống trơn</b>! Giải pháp chuẩn kỹ sư: luôn ưu tiên <code>NOT EXISTS</code> (chạy kiểu semi-join, dừng ngay khi thấy dòng khớp đầu tiên và miễn nhiễm hoàn toàn với <code>NULL</code>).</p>',
          { run: 'SELECT k.ten\nFROM khach k\nWHERE NOT EXISTS (\n  SELECT 1 FROM don d WHERE d.khach_id = k.id\n);' },
          '<h2>CTE (Common Table Expression — WITH)</h2><p>Đặt tên cho từng bước trung gian bằng <code>WITH</code> giúp truy vấn đọc từ trên xuống dưới rõ ràng như viết hàm nhỏ trong lập trình.</p>',
          { run: 'WITH tien_don AS (\n  SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien\n  FROM chi_tiet c JOIN mon m ON m.id = c.mon_id\n  GROUP BY c.don_id\n)\nSELECT k.ten, SUM(t.tien) AS tong_chi\nFROM tien_don t\nJOIN don d ON d.id = t.don_id\nJOIN khach k ON k.id = d.khach_id\nGROUP BY k.id\nORDER BY tong_chi DESC;' },
          '<h2>CTE Đệ quy (WITH RECURSIVE) — Duyệt cây phân cấp trong SQL</h2><p>Một CTE đệ quy gồm 2 nhánh nối bằng <code>UNION ALL</code>: nhánh <b>cơ sở</b> (điểm xuất phát) và nhánh <b>đệ quy</b> (tự gọi lại chính CTE để đi xuống tầng con). Cực mạnh để duyệt cây danh mục sản phẩm, sơ đồ nhân sự hoặc sinh dãy ngày liên tiếp.</p>',
          { run: "WITH RECURSIVE\ndanh_muc(id, ten, cha_id) AS (\n  VALUES (1,'Menu',NULL),(2,'Đồ uống',1),(3,'Cà phê',2),(4,'Trà trái cây',2),(5,'Đồ ăn',1)\n),\ncay(id, ten, muc, duong_dan) AS (\n  SELECT id, ten, 0, ten FROM danh_muc WHERE cha_id IS NULL\n  UNION ALL\n  SELECT d.id, d.ten, c.muc + 1, c.duong_dan || ' > ' || d.ten\n  FROM danh_muc d JOIN cay c ON d.cha_id = c.id\n)\nSELECT muc, duong_dan FROM cay ORDER BY muc, id;" },
        ],
        tasks: [
          { ask: 'Quán vừa thêm Sinh tố bơ và Xôi gà vào bảng <code>mon</code>. Dùng <code>NOT EXISTS</code> (hoặc subquery) lấy tên các món chưa từng được bán, xếp theo tên.', start: 'SELECT m.ten\nFROM mon m\nWHERE ', answer: 'SELECT m.ten FROM mon m WHERE NOT EXISTS (SELECT 1 FROM chi_tiet c WHERE c.mon_id = m.id) ORDER BY m.ten;', hint: 'WHERE NOT EXISTS (SELECT 1 FROM chi_tiet c WHERE c.mon_id = m.id) ORDER BY m.ten.', schema: "INSERT INTO mon VALUES (6,'Sinh tố bơ','đồ uống',40000),(7,'Xôi gà','đồ ăn',30000);" },
          { ask: 'Dùng <code>WITH</code> tính tổng tiền mỗi đơn, rồi lấy <code>ten</code> khách và <code>tien</code> của đơn có tổng tiền lớn nhất.', start: 'WITH tien_don AS (\n  \n)\nSELECT ', answer: 'WITH tien_don AS (SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien FROM chi_tiet c JOIN mon m ON m.id = c.mon_id GROUP BY c.don_id) SELECT k.ten, t.tien FROM tien_don t JOIN don d ON d.id = t.don_id JOIN khach k ON k.id = d.khach_id ORDER BY t.tien DESC LIMIT 1;', hint: 'CTE tien_don tính SUM(so_luong * gia) theo don_id, rồi JOIN don và khach, ORDER BY t.tien DESC LIMIT 1.' },
        ],
      },
      {
        id: 'window',
        title: 'Hàm cửa sổ (Window Functions): OVER, RANK & LAG/LEAD',
        lead: 'GROUP BY nén cả nhóm thành một dòng nên bạn mất chi tiết từng dòng. Window Functions giữ nguyên từng dòng đồng thời tính được xếp hạng, tổng cộng dồn và so sánh với dòng liền trước.',
        body: [
          '<h2>Mệnh đề OVER (PARTITION BY ... ORDER BY ...)</h2><p><code>PARTITION BY</code> chia bảng thành các cửa sổ độc lập (giống <code>GROUP BY</code> nhưng <b>không gộp dòng</b>); <code>ORDER BY</code> quy định thứ tự bên trong mỗi cửa sổ.</p><h2>ROW_NUMBER vs RANK vs DENSE_RANK</h2><div class="prose-table"><table><thead><tr><th>Hàm</th><th>Khi giá trị bằng nhau (vd 100, 100, 80)</th><th>Dùng khi nào</th></tr></thead><tbody><tr><td><code>ROW_NUMBER()</code></td><td><code>1, 2, 3</code> (luôn duy nhất)</td><td>Lấy đúng Top-K mỗi nhóm (vd 1 món đắt nhất mỗi loại)</td></tr><tr><td><code>RANK()</code></td><td><code>1, 1, 3</code> (nhảy cóc hạng 2)</td><td>Bảng xếp hạng thể thao / giải đấu</td></tr><tr><td><code>DENSE_RANK()</code></td><td><code>1, 1, 2</code> (không nhảy số)</td><td>Tìm mức giá cao thứ 2 không bỏ hạng</td></tr></tbody></table></div>',
          { run: 'SELECT loai, ten, gia,\n  ROW_NUMBER() OVER (PARTITION BY loai ORDER BY gia DESC) AS hang_trong_loai,\n  ROUND(gia * 100.0 / SUM(gia) OVER (PARTITION BY loai), 1) AS phan_tram_nhom\nFROM mon\nORDER BY loai, hang_trong_loai;' },
          '<h2>Tổng cộng dồn (Running Total) & So sánh kỳ trước bằng LAG()</h2><p><code>SUM(tien) OVER (ORDER BY don_id)</code> tự động cộng lũy kế từ dòng đầu tới dòng hiện tại; <code>LAG(tien) OVER (ORDER BY don_id)</code> đọc giá trị của đơn ngay trước đó mà không cần tự <code>SELF JOIN</code>!</p>',
          { run: 'WITH tien_don AS (\n  SELECT c.don_id, d.ngay, SUM(c.so_luong * m.gia) AS tien\n  FROM chi_tiet c JOIN mon m ON m.id = c.mon_id JOIN don d ON d.id = c.don_id\n  GROUP BY c.don_id\n)\nSELECT don_id, ngay, tien,\n  SUM(tien) OVER (ORDER BY don_id) AS doanh_thu_luy_ke,\n  tien - LAG(tien) OVER (ORDER BY don_id) AS chenh_lech_don_truoc\nFROM tien_don\nORDER BY don_id;' },
        ],
        tasks: [
          { ask: 'Dùng hàm cửa sổ lấy <b>món đắt nhất của từng loại</b> (<code>loai</code>, <code>ten</code>, <code>gia</code>), xếp theo <code>loai</code> tăng dần.', start: 'WITH xep_hang AS (\n  SELECT loai, ten, gia,\n    ROW_NUMBER() OVER (\n      \n    ) AS rn\n  FROM mon\n)\nSELECT loai, ten, gia FROM xep_hang WHERE rn = 1 ORDER BY loai;', answer: 'WITH xep_hang AS (SELECT loai, ten, gia, ROW_NUMBER() OVER (PARTITION BY loai ORDER BY gia DESC) AS rn FROM mon) SELECT loai, ten, gia FROM xep_hang WHERE rn = 1 ORDER BY loai;', hint: 'Chia cửa sổ theo loại và sắp giảm dần theo giá: PARTITION BY loai ORDER BY gia DESC.' },
          { ask: 'Tính doanh thu từng đơn và <b>doanh thu cộng dồn</b> theo <code>don_id</code> tăng dần: trả về <code>don_id</code>, <code>tien</code>, <code>luy_ke</code>.', start: 'WITH tien_don AS (\n  SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien\n  FROM chi_tiet c JOIN mon m ON m.id = c.mon_id\n  GROUP BY c.don_id\n)\nSELECT don_id, tien,\n  \nFROM tien_don\nORDER BY don_id;', answer: 'WITH tien_don AS (SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien FROM chi_tiet c JOIN mon m ON m.id = c.mon_id GROUP BY c.don_id) SELECT don_id, tien, SUM(tien) OVER (ORDER BY don_id) AS luy_ke FROM tien_don ORDER BY don_id;', hint: 'Dùng SUM(tien) OVER (ORDER BY don_id) AS luy_ke.' },
        ],
      },
    ],
  },
  {
    title: 'Chặng 3 — Thiết kế Lược đồ, Chuẩn hóa & Giao dịch ACID',
    text: 'Thiết kế bảng chuẩn 1NF–3NF/BCNF, dùng ràng buộc/UPSERT/VIEW/TRIGGER bảo vệ dữ liệu và nắm bản chất ACID, MVCC cùng 4 mức cô lập.',
    lessons: [
      {
        id: 'thiet-ke',
        title: 'Thiết kế bảng, Khóa, Ràng buộc & Chuẩn hóa 1NF → 2NF → 3NF → BCNF',
        lead: 'Thiết kế lược đồ tệ thì truy vấn nào cũng chậm và dữ liệu sớm mâu thuẫn. Nguyên tắc cốt lõi của chuẩn hóa: mỗi sự thật chỉ lưu đúng một chỗ.',
        body: [
          '<h2>Ba bất thường khi nhồi tất cả vào 1 bảng to</h2><ul><li><b>Bất thường cập nhật (Update Anomaly):</b> khách đổi số điện thoại phải sửa 50 dòng đơn hàng — sót 1 dòng là dữ liệu tự mâu thuẫn.</li><li><b>Bất thường thêm (Insert Anomaly):</b> muốn thêm món mới chưa ai mua nhưng không có mã đơn để điền.</li><li><b>Bất thường xóa (Delete Anomaly):</b> xóa đơn duy nhất của một khách làm mất sạch luôn thông tin khách đó.</li></ul>',
          '<h2>Bảng chuẩn hóa 1NF → 2NF → 3NF → BCNF (CMU 15-445)</h2><div class="prose-table"><table><thead><tr><th>Dạng chuẩn</th><th>Điều kiện bắt buộc</th><th>Ví dụ vi phạm &amp; Cách sửa</th></tr></thead><tbody><tr><td><b>1NF</b></td><td>Mỗi ô chỉ chứa 1 giá trị nguyên tử (atomic), không nhét danh sách</td><td>Cột <code>cac_mon = "Cà phê, Bánh mì"</code> → Tách bảng <code>chi_tiet</code></td></tr><tr><td><b>2NF</b></td><td>Đạt 1NF + không phụ thuộc bộ phận vào 1 phần của khóa chính ghép</td><td>Bảng <code>(don_id, mon_id, ten_mon)</code> có <code>ten_mon</code> chỉ phụ thuộc <code>mon_id</code> → Tách <code>ten_mon</code> sang bảng <code>mon</code></td></tr><tr><td><b>3NF</b></td><td>Đạt 2NF + không phụ thuộc bắc cầu giữa các cột không phải khóa</td><td>Bảng <code>khach(id, ma_buu_chinh, ten_tinh)</code> có <code>id → ma_buu_chinh → ten_tinh</code> → Tách bảng <code>buu_chinh</code></td></tr><tr><td><b>BCNF</b></td><td>Mọi vế trái phụ thuộc hàm không tầm thường đều phải là siêu khóa</td><td>Khắc phục trường hợp nhiều khóa ứng viên chồng lấn nhau</td></tr></tbody></table></div><p><b>Thực tế sản xuất:</b> hệ thống giao dịch (OLTP) thường dừng ở <b>3NF</b>; chỉ <b>phi chuẩn hóa có chủ đích (Denormalization)</b> (vd lưu sẵn <code>don_gia_luc_mua</code> trong <code>chi_tiet</code> để hóa đơn cũ không bị đổi khi quán tăng giá, hoặc lưu <code>tong_tien</code>) khi đã đo được bài toán đọc nặng.</p>',
          '<h2>Khóa ngoại & Hành vi toàn vẹn tham chiếu</h2><p>Khóa ngoại (<code>REFERENCES</code>) chặn mọi bản ghi mồ côi ngay ở tầng CSDL. Bạn còn có thể chỉ định <code>ON DELETE RESTRICT</code> (chặn xóa cha nếu còn con), <code>ON DELETE CASCADE</code> (xóa luôn con) hoặc <code>ON DELETE SET NULL</code>. Thử chèn đơn trỏ tới khách 99 không tồn tại:</p>',
          { run: "INSERT INTO don (khach_id, ngay) VALUES (99, '2026-12-01');", err: true },
        ],
        tasks: [
          { ask: 'Tạo bảng <code>sinh_vien</code> (<code>ma</code> số nguyên là khóa chính, <code>ten</code> bắt buộc có) và bảng <code>dang_ky</code> (<code>sv_ma</code> khóa ngoại tới <code>sinh_vien</code>, <code>lop</code> bắt buộc, <code>diem</code> từ 0 tới 10). Mỗi sinh viên chỉ đăng ký một lớp một lần.', start: 'CREATE TABLE sinh_vien (\n  \n);\n\nCREATE TABLE dang_ky (\n  \n);', answer: 'CREATE TABLE sinh_vien (ma INTEGER PRIMARY KEY, ten TEXT NOT NULL); CREATE TABLE dang_ky (sv_ma INTEGER NOT NULL REFERENCES sinh_vien(ma), lop TEXT NOT NULL, diem REAL CHECK (diem BETWEEN 0 AND 10), PRIMARY KEY (sv_ma, lop));', probe: "INSERT INTO sinh_vien (ma, ten) VALUES (1, 'Lan'); INSERT OR IGNORE INTO sinh_vien (ma, ten) VALUES (1, 'Trùng mã'), (2, NULL); INSERT INTO dang_ky (sv_ma, lop, diem) VALUES (1, 'SQL', 9); INSERT OR IGNORE INTO dang_ky (sv_ma, lop, diem) VALUES (1, 'SQL', 8), (1, 'Java', 11), (1, NULL, 5); SELECT 'số sinh viên' AS kiem_tra, COUNT(*) AS ket_qua FROM sinh_vien UNION ALL SELECT 'số đăng ký', COUNT(*) FROM dang_ky UNION ALL SELECT 'khóa ngoại tới sinh_vien', COUNT(*) FROM pragma_foreign_key_list('dang_ky') WHERE \"table\" = 'sinh_vien';", hint: 'Khóa chính ghép: PRIMARY KEY (sv_ma, lop). Khóa ngoại: sv_ma INTEGER NOT NULL REFERENCES sinh_vien(ma). Giới hạn điểm: CHECK (diem BETWEEN 0 AND 10).' },
        ],
        drills: [
          {
            ask: 'Kiểm tra thiết kế 3 lược đồ bảng dưới đây và xác định dạng chuẩn bị vi phạm trực tiếp nhất.',
            context: 'Bảng A: don_hang(don_id, danh_sach_mon)           -- giá trị: "Cà phê, Trà đào"\nBảng B: chi_tiet(don_id, mon_id, ten_mon, so_luong) -- PK = (don_id, mon_id)\nBảng C: nhan_vien(nv_id, phong_id, ten_phong)       -- PK = nv_id, phong_id → ten_phong',
            fields: [
              { label: 'Bảng A vi phạm dạng chuẩn nào?', options: ['1NF (giá trị không nguyên tử)', '2NF (phụ thuộc bộ phận)', '3NF (phụ thuộc bắc cầu)'], answer: '1NF (giá trị không nguyên tử)', why: 'Cột danh_sach_mon chứa nhiều giá trị gộp trong 1 ô chuỗi.' },
              { label: 'Bảng B vi phạm dạng chuẩn nào?', options: ['1NF (giá trị không nguyên tử)', '2NF (phụ thuộc bộ phận)', '3NF (phụ thuộc bắc cầu)'], answer: '2NF (phụ thuộc bộ phận)', why: 'ten_mon chỉ phụ thuộc vào mon_id (1 phần của khóa chính ghép), không phụ thuộc don_id.' },
              { label: 'Bảng C vi phạm dạng chuẩn nào?', options: ['1NF (giá trị không nguyên tử)', '2NF (phụ thuộc bộ phận)', '3NF (phụ thuộc bắc cầu)'], answer: '3NF (phụ thuộc bắc cầu)', why: 'nv_id → phong_id → ten_phong là phụ thuộc bắc cầu qua cột không khóa phong_id.' },
            ],
            hint: '1NF = ô chứa danh sách; 2NF = phụ thuộc 1 phần khóa ghép; 3NF = cột thường phụ thuộc cột thường khác (bắc cầu).',
          },
        ],
      },
      {
        id: 'ghi',
        title: 'Ghi dữ liệu an toàn (INSERT, UPDATE, DELETE, UPSERT), VIEW & TRIGGER',
        lead: 'Lệnh đọc sai thì chạy lại được; lệnh ghi sai là hỏng dữ liệu thật. Nắm quy trình ghi an toàn, UPSERT nguyên tử, bảng ảo VIEW và tự động hóa kiểm toán bằng TRIGGER.',
        body: [
          '<h2>Ba lệnh ghi & Thói quen kiểm tra trước bằng SELECT</h2><p>Trước khi chạy <code>UPDATE</code> hay <code>DELETE</code> trên hệ thống thật, luôn chạy <code>SELECT</code> với đúng mệnh đề <code>WHERE</code> đó để kiểm tra số dòng bị tác động. Trên trang này mỗi lần bấm Chạy CSDL tự khôi phục như ban đầu nên bạn cứ thử thoải mái.</p>',
          { run: "INSERT INTO khach (ten, thanh_pho) VALUES ('Bình', 'Cần Thơ');\nUPDATE khach SET thanh_pho = 'Đà Lạt' WHERE ten = 'Thu';\nDELETE FROM khach WHERE ten = 'Bình';\nSELECT * FROM khach ORDER BY id;" },
          '<h2>UPSERT (INSERT ... ON CONFLICT DO UPDATE)</h2><p>Khi muốn "chưa có thì thêm mới, trùng khóa rồi thì cập nhật", đừng tách thành <code>SELECT</code> rồi <code>INSERT/UPDATE</code> trong code (dễ lỗi tranh chấp race condition). Dùng <b>UPSERT</b> nguyên tử chuẩn SQLite &amp; PostgreSQL:</p>',
          { run: "INSERT INTO chi_tiet (don_id, mon_id, so_luong)\nVALUES (1, 1, 3)\nON CONFLICT(don_id, mon_id)\nDO UPDATE SET so_luong = chi_tiet.so_luong + excluded.so_luong;\nSELECT * FROM chi_tiet WHERE don_id = 1 ORDER BY mon_id;" },
          '<h2>VIEW (Bảng ảo) & TRIGGER (Tự động ghi nhật ký kiểm toán)</h2><p><b>VIEW</b> lưu sẵn một câu <code>SELECT</code> phức tạp dưới dạng bảng ảo để nhiều dịch vụ dùng lại nhất quán. <b>TRIGGER</b> tự kích hoạt ngay trong CSDL mỗi khi có sự kiện <code>INSERT/UPDATE/DELETE</code> — ví dụ tự lưu lịch sử đổi giá mà không sợ app nào quên ghi log:</p>',
          { run: "CREATE TABLE log_gia (mon_id INTEGER, gia_cu INTEGER, gia_moi INTEGER);\nCREATE TRIGGER tg_doi_gia AFTER UPDATE OF gia ON mon\nBEGIN\n  INSERT INTO log_gia VALUES (OLD.id, OLD.gia, NEW.gia);\nEND;\nUPDATE mon SET gia = 28000 WHERE id = 1;\nSELECT * FROM log_gia;" },
        ],
        tasks: [
          { ask: 'Tăng giá mọi món <code>đồ uống</code> thêm 10%.', start: 'UPDATE mon\n', answer: "UPDATE mon SET gia = gia * 1.1 WHERE loai = 'đồ uống';", probe: 'SELECT id, CAST(ROUND(gia) AS INTEGER) FROM mon ORDER BY id;', hint: "SET gia = gia * 1.1 WHERE loai = 'đồ uống'." },
          { ask: 'Khách Minh (id 3) đặt đơn mới mã 7, ngày <code>2026-12-02</code>, gồm 2 Bánh mì (id 3) và 1 Trà đào (id 2). Ghi vào hai bảng trong một giao dịch.', start: 'BEGIN;\n\nCOMMIT;', answer: "BEGIN; INSERT INTO don VALUES (7, 3, '2026-12-02'); INSERT INTO chi_tiet VALUES (7, 3, 2), (7, 2, 1); COMMIT;", probe: 'SELECT d.id, d.khach_id, d.ngay, c.mon_id, c.so_luong FROM don d JOIN chi_tiet c ON c.don_id = d.id WHERE d.id = 7 ORDER BY c.mon_id;', hint: 'Thêm dòng vào don trước, rồi mới thêm vào chi_tiet để không vi phạm khóa ngoại.' },
        ],
      },
      {
        id: 'giao-dich',
        title: 'Giao dịch ACID, MVCC, 4 Mức cô lập (Isolation) & Deadlock',
        lead: 'Khi hàng trăm người dùng cùng đọc và ghi vào một thời điểm, giao dịch ACID và cơ chế MVCC giữ cho tiền không tự bốc hơi và báo cáo không đọc phải dữ liệu nửa vời.',
        lab: {
          kind: 'db-isolation',
          title: 'Phòng mô phỏng 4 Mức cô lập (Isolation Levels) & Tranh chấp giao dịch',
          lead: 'Chọn mức cô lập (Read Uncommitted → Serializable) và 4 kịch bản tranh chấp (Dirty Read, Non-Repeatable Read, Phantom Read, Write Skew) để xem trực tiếp mức nào chặn được lỗi nào.',
        },
        body: [
          '<h2>Bốn trụ cột ACID & Savepoint</h2><ul><li><b>Atomicity (Nguyên tử):</b> gói mọi lệnh trong <code>BEGIN ... COMMIT</code> — hoặc tất cả thành công, hoặc <code>ROLLBACK</code> sạch sẽ (dùng Undo log).</li><li><b>Consistency (Nhất quán):</b> CSDL chỉ chuyển từ trạng thái hợp lệ này sang trạng thái hợp lệ khác (đúng khóa, CHECK, số dư).</li><li><b>Isolation (Cô lập):</b> các giao dịch song song không làm hỏng kết quả của nhau.</li><li><b>Durability (Bền vững):</b> đã <code>COMMIT</code> là còn mãi kể cả mất điện nhờ <b>WAL (Write-Ahead Logging)</b> ghi nhật ký xuống đĩa trước khi xác nhận.</li></ul><p>Trong giao dịch dài, bạn có thể tạo mốc trung gian bằng <code>SAVEPOINT</code> để chỉ hoàn tác một phần nhỏ thay vì hủy cả giao dịch:</p>',
          { run: "BEGIN;\nUPDATE mon SET gia = gia + 5000 WHERE id = 1;\nSAVEPOINT truoc_xoa;\nDELETE FROM chi_tiet;\nROLLBACK TO truoc_xoa;\nCOMMIT;\nSELECT (SELECT gia FROM mon WHERE id = 1) AS gia_ca_phe, (SELECT COUNT(*) FROM chi_tiet) AS so_dong_chi_tiet;" },
          '<h2>MVCC (Multi-Version Concurrency Control) & WAL</h2><p>Thay vì khóa cứng bảng khiến người đọc phải đứng chờ người ghi, PostgreSQL lưu nhiều phiên bản dòng (gắn mã giao dịch <code>xmin / xmax</code>), còn SQLite ở chế độ <code>PRAGMA journal_mode = WAL</code> ghi thay đổi nối tiếp vào tệp <code>-wal</code>. Nhờ vậy <b>đọc không chặn ghi và ghi không chặn đọc</b>.</p>',
          '<h2>Tránh Deadlock (Khóa chết) trong hệ thống thật</h2><p>Deadlock xảy ra khi Tx A giữ khóa tài khoản #1 và chờ #2, còn Tx B giữ #2 và chờ #1. Cách phòng kinh điển nhất: <b>mọi giao dịch luôn khóa dòng theo thứ tự ID tăng dần cố định</b> (luôn <code>SELECT ... FOR UPDATE</code> tài khoản có <code>id</code> nhỏ trước, lớn sau) và giữ thời gian giao dịch thật ngắn (không gọi API mạng ở giữa giao dịch!).</p>',
        ],
        drills: [
          {
            ask: 'Phân tích các tình huống giao dịch đồng thời trên PostgreSQL (MVCC) và chọn phương án đúng.',
            fields: [
              { label: 'Mức cô lập mặc định của PostgreSQL là gì?', options: ['Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable'], answer: 'Read Committed', why: 'Read Committed là mặc định của PostgreSQL, chặn Dirty Read nhưng mỗi câu SELECT lấy snapshot mới.' },
              { label: 'Hai bác sĩ cùng đọc còn 2 người trực rồi cả hai cùng cập nhật dòng của mình thành "nghỉ" (khác dòng). Đây là hiện tượng gì?', options: ['Dirty Read', 'Phantom Read', 'Write Skew (Lệch ghi)', 'Lost Update cùng dòng'], answer: 'Write Skew (Lệch ghi)', why: 'Hai giao dịch đọc tập dữ liệu chồng lấn rồi ghi vào 2 dòng khác nhau, phá vỡ ràng buộc toàn cục.' },
              { label: 'Mức cô lập nào chặn hoàn toàn Write Skew (yêu cầu ứng dụng có logic retry khi gặp lỗi 40001)?', options: ['Read Committed', 'Repeatable Read', 'Serializable'], answer: 'Serializable', why: 'Serializable Snapshot Isolation (SSI) phát hiện chu trình phụ thuộc đọc-ghi và ép retry.' },
              { label: 'Cơ chế nào giúp dữ liệu đã COMMIT không mất khi mất điện đột ngột (Durability)?', options: ['WAL (Write-Ahead Logging)', 'Chỉ lưu trong RAM', 'ORDER BY'], answer: 'WAL (Write-Ahead Logging)', why: 'Mọi thay đổi được ghi tuần tự xuống tệp log WAL trước khi báo COMMIT thành công.' },
            ],
            hint: 'Dùng phòng mô phỏng Isolation Levels ở đầu bài để kiểm chứng lại bảng 4 mức cô lập và kịch bản 2 bác sĩ trực (Write Skew).',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 4 — B+Tree Index, Tối ưu Truy vấn & Kiến trúc SQL / NoSQL',
    text: 'Hiểu bên trong B+Tree, quy tắc Leftmost Prefix, Covering Index, sửa lỗi N+1/OFFSET và chọn đúng họ CSDL theo bài toán (DDIA).',
    lessons: [
      {
        id: 'index',
        title: 'B+Tree Index, Composite Index (Leftmost Prefix) & Covering Index',
        lead: 'Không có index, tìm một đơn hàng trong 1 triệu dòng tốn hàng trăm mili-giây đọc sạch bảng. Đánh đúng Composite & Covering Index rút thời gian xuống dưới 1 mili-giây.',
        lab: {
          kind: 'db-index',
          title: 'Bộ mô phỏng Index Advisor & Query Planner (Bảng 1.000.000 dòng)',
          lead: 'Bật thử từng loại Index (đơn cột, ghép 2 cột, Covering 3 cột, đảo thứ tự cột) và bấm từng câu SELECT để xem kế hoạch SCAN / SEARCH / COVERING INDEX và số trang đĩa phải đọc.',
        },
        body: [
          '<h2>B+Tree hoạt động ra sao trên đĩa?</h2><p>CSDL lưu dữ liệu theo từng <b>trang (page) 4–16 KB</b> trong bộ nhớ đệm (Buffer Pool). Một chỉ mục <b>B+Tree</b> là cây tự cân bằng bậc cao: mỗi nút chứa hàng trăm khóa nên bảng 10 triệu dòng cũng chỉ sâu 3–4 tầng — tìm một bản ghi chỉ tốn 3–4 lần đọc trang (<code>O(log N)</code>). Các nút lá còn nối liền nhau như danh sách liên kết, giúp truy vấn khoảng (<code>BETWEEN</code>, <code>&gt;=</code>) và <code>ORDER BY</code> lướt cực nhanh.</p>',
          '<h2>Ba quy tắc vàng (*Use The Index, Luke!*)</h2><ol><li><b>Leftmost Prefix Rule:</b> Index ghép <code>(khach_id, ngay)</code> hỗ trợ lọc theo <code>khach_id</code> hoặc <code>(khach_id, ngay)</code>, nhưng <b>vô dụng</b> nếu chỉ lọc theo <code>ngay</code>.</li><li><b>Equality First, Range Second:</b> đặt cột so sánh bằng (<code>=</code>, <code>IN</code>) đứng trước cột so sánh khoảng (<code>&gt;=</code>, <code>BETWEEN</code>).</li><li><b>Covering Index (Index-Only Scan):</b> khi mọi cột trong <code>SELECT</code> và <code>WHERE</code> đều nằm gọn trong index, CSDL trả kết quả từ ngay nút lá index mà <b>không cần chạm vào bảng chính</b>!</li></ol><p>Chạy thử <code>EXPLAIN QUERY PLAN</code> để thấy sự khác biệt giữa <code>SCAN</code>, <code>SEARCH USING INDEX</code> và <code>COVERING INDEX</code>:</p>',
          { run: "EXPLAIN QUERY PLAN SELECT ngay FROM don WHERE khach_id = 1;\nCREATE INDEX idx_don_khach_ngay ON don(khach_id, ngay);\nEXPLAIN QUERY PLAN SELECT ngay FROM don WHERE khach_id = 1;" },
          '<h2>Đừng đánh index bừa bãi & Cạm bẫy mất tính Sargable</h2><p>Mỗi lệnh <code>INSERT/UPDATE/DELETE</code> phải cập nhật mọi index trên bảng đó, nên thừa index làm chậm lệnh ghi và tốn RAM. Ngoài ra, tuyệt đối tránh bọc hàm lên cột đã đánh index (<code>WHERE LOWER(ten) = ...</code>, <code>WHERE SUBSTR(ngay,1,7) = ...</code>) hay <code>LIKE \'%trà%\'</code> mở đầu bằng dấu <code>%</code> vì B+Tree không tra được.</p>',
        ],
        tasks: [
          { ask: 'Tạo một <b>Covering Index</b> tên <code>idx_mon_loai_gia</code> trên bảng <code>mon</code> theo hai cột <code>(loai, gia)</code> để truy vấn lọc theo <code>loai</code> và lấy <code>gia</code> chạy bằng <code>COVERING INDEX</code>.', start: 'CREATE INDEX ', answer: 'CREATE INDEX idx_mon_loai_gia ON mon(loai, gia);', probe: "EXPLAIN QUERY PLAN SELECT gia FROM mon WHERE loai = 'đồ uống' AND gia >= 20000;", hint: 'CREATE INDEX idx_mon_loai_gia ON mon(loai, gia); (đặt cột bằng loai trước, cột khoảng gia sau).' },
        ],
        drills: [
          {
            ask: 'Trên bảng <code>orders(id, user_id, status, created_at, total)</code> đang có duy nhất một index ghép: <code>CREATE INDEX idx_u_s_c ON orders(user_id, status, created_at);</code>',
            fields: [
              { label: 'Câu WHERE user_id = 7 AND status = \'paid\' ORDER BY created_at có dùng hiệu quả idx_u_s_c không?', options: ['Có — khớp đúng Leftmost Prefix', 'Không — bỏ sót cột đầu'], answer: 'Có — khớp đúng Leftmost Prefix', why: 'Khớp cả 3 cột từ trái sang phải (bằng, bằng, rồi sắp xếp).' },
              { label: 'Câu WHERE status = \'paid\' AND created_at >= \'2026-01-01\' có dùng được B-Tree search của idx_u_s_c không?', options: ['Có — dùng trực tiếp', 'Không — thiếu cột đầu user_id'], answer: 'Không — thiếu cột đầu user_id', why: 'Vi phạm Leftmost Prefix vì bỏ qua cột dẫn đầu user_id.' },
              { label: 'Để câu SELECT total FROM orders WHERE user_id = 7 AND status = \'paid\' chạy Index-Only Scan, cần làm gì?', options: ['Thêm cột total vào cuối index (hoặc INCLUDE)', 'Dùng SELECT *', 'Bỏ mệnh đề WHERE'], answer: 'Thêm cột total vào cuối index (hoặc INCLUDE)', why: 'Covering Index cần chứa đủ mọi cột xuất hiện trong WHERE và SELECT.' },
            ],
            hint: 'Dùng Bộ mô phỏng Index Advisor ngay phía trên để kiểm chứng quy tắc Leftmost Prefix và Covering Index.',
          },
        ],
      },
      {
        id: 'toi-uu',
        title: 'Đọc EXPLAIN, Sửa lỗi N+1 Query & Phân trang Keyset (Cursor)',
        lead: 'Biết viết SQL chạy đúng mới là bước một. Kỹ sư backend cần nhận diện truy vấn N+1, tránh bẫy OFFSET sâu và xóa bước sắp xếp tạm (TEMP B-TREE) bằng EXPLAIN.',
        body: [
          '<h2>Lỗi kinh điển N+1 Query trong Backend / ORM</h2><p>Rất nhiều web chậm chỉ vì vòng lặp gọi CSDL kiểu này: <b>1 câu</b> lấy 100 đơn hàng, rồi trong vòng <code>for</code> chạy thêm <b>100 câu</b> <code>SELECT * FROM khach WHERE id = ?</code> → tổng 101 chuyến mạng round-trip! Cách sửa: gom thành <b>1 câu <code>JOIN</code></b> hoặc <b>2 câu</b> (1 lấy đơn, 1 lấy tất cả khách bằng <code>WHERE id IN (...)</code>).</p>',
          '<h2>Phân trang OFFSET vs Keyset (Cursor) Pagination</h2><p>Khi người dùng lướt tới trang 5.000, câu <code>LIMIT 20 OFFSET 100000</code> vẫn buộc CSDL đọc và đếm bỏ đi 100.000 dòng đầu rồi mới trả về 20 dòng → càng về sau càng chậm tuyến tính <code>O(N)</code>! Thay vào đó, <b>Keyset Pagination</b> nhớ lại khóa cuối của trang trước (<code>WHERE id &gt; :last_id ORDER BY id LIMIT 20</code>) để nhảy thẳng bằng B+Tree trong <code>O(log N)</code> bất kể trang thứ mấy.</p>',
          { run: '-- Giả sử trang 1 vừa trả về tới don.id = 2, lấy 2 đơn kế tiếp bằng Keyset:\nSELECT id, khach_id, ngay\nFROM don\nWHERE id > 2\nORDER BY id\nLIMIT 2;' },
          '<h2>Xóa USE TEMP B-TREE FOR ORDER BY</h2><p>Khi <code>EXPLAIN QUERY PLAN</code> báo <code>USE TEMP B-TREE FOR ORDER BY</code>, CSDL đang phải tạo cây tạm để sắp xếp toàn bộ kết quả. Thêm đúng index có cột sắp xếp ở cuối giúp trả dòng đã xếp sẵn theo thứ tự B+Tree:</p>',
          { run: "EXPLAIN QUERY PLAN SELECT id, ngay FROM don WHERE khach_id = 1 ORDER BY ngay DESC;\nCREATE INDEX idx_don_k_ngay ON don(khach_id, ngay DESC);\nEXPLAIN QUERY PLAN SELECT id, ngay FROM don WHERE khach_id = 1 ORDER BY ngay DESC;" },
        ],
        tasks: [
          { ask: 'Áp dụng <b>Keyset Pagination</b> trên bảng <code>don</code>: lấy 3 đơn kế tiếp có <code>id &gt; 2</code>, kèm <code>ten</code> khách (<code>d.id</code>, <code>k.ten</code>, <code>d.ngay</code>), sắp xếp theo <code>d.id</code> tăng dần.', start: 'SELECT d.id, k.ten, d.ngay\nFROM don d\nJOIN khach k ON k.id = d.khach_id\n', answer: 'SELECT d.id, k.ten, d.ngay FROM don d JOIN khach k ON k.id = d.khach_id WHERE d.id > 2 ORDER BY d.id LIMIT 3;', hint: 'Dùng WHERE d.id > 2 ORDER BY d.id LIMIT 3 (không dùng OFFSET).' },
        ],
        drills: [
          {
            ask: 'Chẩn đoán 3 tình huống hiệu năng CSDL thực tế trong hệ thống Backend.',
            fields: [
              { label: 'Trang chủ hiển thị 50 bài viết và gọi 1 query lấy 50 bài + 50 query riêng lấy tên tác giả. Lỗi này gọi là gì?', options: ['N+1 Query', 'Dirty Read', 'Cartesian Product'], answer: 'N+1 Query', why: '1 câu lấy danh sách cha + N câu lẻ trong vòng lặp lấy dữ liệu con.' },
              { label: 'API lướt bảng tin vô hạn (infinite scroll) tới bài thứ 500.000 bị chậm 4 giây khi dùng OFFSET. Nên đổi sang kỹ thuật nào?', options: ['Keyset / Cursor Pagination (WHERE id > last_id)', 'Tăng kích thước OFFSET', 'Dùng SELECT *'], answer: 'Keyset / Cursor Pagination (WHERE id > last_id)', why: 'Keyset nhảy thẳng vào vị trí con trỏ trên B+Tree trong O(log N) thay vì quét bỏ 500.000 dòng.' },
              { label: 'Chỉ cần kiểm tra khách 42 có từng đặt đơn hay chưa (không cần biết tổng số đơn), cách nào nhanh hơn?', options: ['SELECT EXISTS(SELECT 1 FROM don WHERE khach_id = 42)', 'SELECT COUNT(*) FROM don WHERE khach_id = 42'], answer: 'SELECT EXISTS(SELECT 1 FROM don WHERE khach_id = 42)', why: 'EXISTS dừng ngay khi chạm dòng khớp đầu tiên; COUNT(*) phải đếm hết mọi đơn của khách.' },
            ],
            hint: 'Ưu tiên giảm số round-trip (tránh N+1), tránh quét bỏ dòng (Keyset) và dừng sớm (EXISTS).',
          },
        ],
      },
      {
        id: 'sql-nosql',
        title: 'SQL vs NoSQL, B+Tree vs LSM-Tree & Chọn đúng CSDL (DDIA)',
        lead: 'Không có một CSDL duy nhất hoàn hảo cho mọi bài toán. Hiểu sự đánh đổi giữa B+Tree và LSM-Tree cùng 5 họ CSDL (SQL, Document, Key-Value, Wide-Column, Graph) giúp bạn chọn đúng công cụ.',
        body: [
          '<h2>Hai động cơ lưu trữ nền tảng: B+Tree vs LSM-Tree</h2><div class="prose-table"><table><thead><tr><th>Tiêu chí</th><th>B+Tree (PostgreSQL, MySQL InnoDB, SQLite)</th><th>LSM-Tree + SSTable (RocksDB, Cassandra)</th></tr></thead><tbody><tr><td><b>Cách ghi</b></td><td>Cập nhật trực tiếp tại chỗ (in-place) vào các trang 4–16 KB</td><td>Ghi nối tiếp vào MemTable (RAM) rồi xả tuần tự thành tệp bất biến (SSTable)</td></tr><tr><td><b>Thế mạnh</b></td><td>Đọc điểm &amp; quét khoảng rất ổn định, dễ khóa giao dịch ACID</td><td>Thông lượng ghi cực cao (ghi tuần tự trên đĩa), nén dung lượng tốt</td></tr><tr><td><b>Đánh đổi</b></td><td>Ghi ngẫu nhiên phân mảnh nhiều hơn</td><td>Đọc có thể phải kiểm tra nhiều tầng SSTable (dùng Bloom Filter giảm chi phí) + tốn CPU compaction nền</td></tr></tbody></table></div>',
          '<h2>Ma trận 5 họ CSDL theo Designing Data-Intensive Applications (DDIA)</h2><div class="prose-table"><table><thead><tr><th>Họ CSDL</th><th>Đại diện</th><th>Mô hình dữ liệu</th><th>Khi nào nên chọn</th></tr></thead><tbody><tr><td><b>Relational (SQL)</b></td><td>PostgreSQL, MySQL, SQLite</td><td>Bảng chuẩn hóa + Khóa ngoại</td><td>Giao dịch tài chính, nhiều quan hệ N–N, cần ACID chặt và truy vấn linh hoạt</td></tr><tr><td><b>Document</b></td><td>MongoDB, CouchDB</td><td>Tài liệu JSON/BSON lồng nhau</td><td>Dữ liệu dạng cây tự chứa (hồ sơ, CMS, catalog sản phẩm), schema thay đổi nhanh</td></tr><tr><td><b>Key-Value</b></td><td>Redis, DynamoDB</td><td>Khóa → Giá trị (RAM/SSD)</td><td>Cache tốc độ dưới 1ms, session đăng nhập, rate limiter, giỏ hàng tạm</td></tr><tr><td><b>Wide-Column</b></td><td>Cassandra, ScyllaDB</td><td>Row Key → Cột theo mốc thời gian</td><td>Ghi khổng lồ IoT, log sự kiện, dữ liệu chuỗi thời gian đa trung tâm</td></tr><tr><td><b>Graph</b></td><td>Neo4j</td><td>Nút (Node) &amp; Cạnh (Edge)</td><td>Mạng xã hội nhiều bậc ("bạn của bạn"), phát hiện vòng gian lận, gợi ý liên kết sâu</td></tr></tbody></table></div><p><b>Ranh giới hiện đại (Polyglot Persistence):</b> các hệ SQL ngày nay như PostgreSQL (<code>JSONB</code>) hay SQLite (<code>json_extract</code>) đều lưu và truy vấn được JSON ngay cạnh bảng quan hệ — bạn không cần vội sang NoSQL chỉ vì có vài trường linh hoạt! Chạy thử hàm JSON ngay trong SQLite:</p>',
          { run: "SELECT ten,\n  json_object('id', id, 'loai', loai, 'gia', gia) AS goi_json,\n  json_extract(json_object('gia', gia, 'thue', gia * 0.1), '$.thue') AS thue_vat\nFROM mon\nORDER BY id;" },
        ],
        drills: [
          {
            ask: 'Áp dụng khung quyết định DDIA để chọn đúng họ CSDL / động cơ lưu trữ cho 4 bài toán thực tế.',
            fields: [
              { label: '1. Hệ thống ví điện tử cần trừ/cộng số dư chặt chẽ, đối chiếu giao dịch nhiều bảng không sai một đồng:', options: ['Relational SQL (PostgreSQL)', 'Key-Value (Redis)', 'Graph (Neo4j)'], answer: 'Relational SQL (PostgreSQL)', why: 'Cần ACID nghiêm ngặt, khóa ngoại và giao dịch đa bảng.' },
              { label: '2. Lưu phiên đăng nhập (session) và đếm số request/giây cho Rate Limiter ở tốc độ < 1 ms:', options: ['Key-Value trong RAM (Redis)', 'Wide-Column (Cassandra)', 'SQLite trên đĩa'], answer: 'Key-Value trong RAM (Redis)', why: 'Tra cứu trực tiếp theo khóa đơn (session_id / ip) với độ trễ dưới 1ms và hỗ trợ TTL.' },
              { label: '3. Nhận 500.000 bản ghi cảm biến IoT mỗi giây trải dài trên nhiều server (ghi siêu nặng):', options: ['Wide-Column dùng LSM-Tree (Cassandra/ScyllaDB)', 'Graph (Neo4j)', 'Một máy SQLite đơn'], answer: 'Wide-Column dùng LSM-Tree (Cassandra/ScyllaDB)', why: 'LSM-Tree tối ưu ghi tuần tự thông lượng cao và mở rộng ngang nhiều node.' },
              { label: '4. Phát hiện đường dây gian lận thẻ tín dụng chung thiết bị / địa chỉ / số điện thoại qua 4–5 tầng quan hệ:', options: ['Graph Database (Neo4j)', 'Key-Value (Redis)', 'Document (MongoDB)'], answer: 'Graph Database (Neo4j)', why: 'Đồ thị duyệt quan hệ nhiều chặng (multi-hop traversal) nhanh vượt trội so với 5 tầng SELF JOIN.' },
            ],
            hint: 'Dựa vào mẫu truy cập (access pattern): ACID nhiều bảng → SQL; tra khóa siêu nhanh/TTL → Key-Value; ghi chuỗi thời gian khổng lồ → LSM-Tree Wide-Column; quan hệ nhiều chặng → Graph.',
          },
        ],
      },
    ],
  },
];

export default {
  id: 'database',
  title: 'Cơ sở dữ liệu',
  lang: 'SQL',
  schema: SHOP,
  tables: preview(SHOP),
  text: 'Bài bản từ mô hình quan hệ, SQL nâng cao (JOIN, CTE đệ quy, Window Functions), chuẩn hóa 1NF–3NF, ACID/MVCC tới B+Tree Index, EXPLAIN và SQL vs NoSQL.',
  need: 'Không bắt buộc biết lập trình, nhưng nên xong Cơ sở lập trình trước.',
  groups: GROUPS,
  lessons: GROUPS.flatMap(g => g.lessons),
};
