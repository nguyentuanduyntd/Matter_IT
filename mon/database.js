// Giáo trình Cơ sở dữ liệu bài bản 4 chặng · 12 bài học (tham chiếu CMU 15-445, SQLite 3.49 Docs,
// PostgreSQL Isolation/MVCC, Use The Index Luke! và Designing Data-Intensive Applications).
// 100% bài tập & phòng lab cho đề bài để người học trực tiếp viết và chạy SQL trên SQLite thật trong trình duyệt.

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

// Nội dung bảng mẫu để hiện lên trang, đọc thẳng từ SQL cho khỏi lệch nhau.
function preview(schema) {
  return [...schema.matchAll(/CREATE TABLE (\w+) \((.*)\);/g)].map(([, name, columns]) => {
    const ins = schema.match(new RegExp(`INSERT INTO ${name} VALUES (.*);`));
    return {
      name,
      columns: [...columns.matchAll(/(\w+) (?:INTEGER|TEXT|REAL)/g)].map(m => m[1]),
      rows: ins ? [...ins[1].matchAll(/\(([^)]*)\)/g)].map(m => m[1].split(',').map(v => (v.trim() === 'NULL' ? null : v.trim().replace(/^'|'$/g, '')))) : [],
    };
  });
}

const ORG_SCHEMA = `
CREATE TABLE nhan_vien (id INTEGER PRIMARY KEY, ten TEXT NOT NULL, sep_id INTEGER);
INSERT INTO nhan_vien VALUES (1,'Giám đốc Lan',NULL),(2,'Trưởng phòng Huy',1),(3,'Trưởng phòng Minh',1),(4,'Kỹ sư An',2),(5,'Kỹ sư Thu',2),(6,'Thiết kế Bình',3);
`;

const RAW_ORDER_SCHEMA = `
CREATE TABLE don_tho (don_id INTEGER, khach_ten TEXT, mon_ten TEXT, so_luong INTEGER);
INSERT INTO don_tho VALUES (1,'Lan','Cà phê sữa',2),(1,'Lan','Bánh mì',1),(2,'Huy','Trà đào',1),(3,'Lan','Trà đào',2);
`;

const AUDIT_SCHEMA = `
CREATE TABLE nhat_ky_gia (mon_id INTEGER, gia_cu INTEGER, gia_moi INTEGER);
`;

const BANK_SCHEMA = `
CREATE TABLE tai_khoan (id INTEGER PRIMARY KEY, chu_tk TEXT NOT NULL, so_du INTEGER NOT NULL CHECK (so_du >= 0));
CREATE TABLE lich_su_gd (id INTEGER PRIMARY KEY AUTOINCREMENT, tu_id INTEGER NOT NULL, den_id INTEGER NOT NULL, so_tien INTEGER NOT NULL);
INSERT INTO tai_khoan VALUES (1,'Lan',500000),(2,'Huy',300000);
`;

const JSON_PROFILE_SCHEMA = `
CREATE TABLE ho_so_json (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
INSERT INTO ho_so_json VALUES (1,'{"ten":"Lan","hang":"VIP","diem":1200}'),(2,'{"ten":"Huy","hang":"Thường","diem":350}'),(3,'{"ten":"Minh","hang":"VIP","diem":980}');
`;

const JSON_ORDER_SCHEMA = `
CREATE TABLE don_json (don_id INTEGER PRIMARY KEY, items TEXT NOT NULL);
INSERT INTO don_json VALUES (1,'["Cà phê sữa","Bánh mì"]'),(2,'["Trà đào","Cà phê sữa"]'),(3,'["Cà phê sữa","Bánh flan","Bánh mì"]');
`;

const JSON_PROD_SCHEMA = `
CREATE TABLE san_pham_json (id INTEGER PRIMARY KEY, info TEXT NOT NULL);
INSERT INTO san_pham_json VALUES (1,'{"ten":"Cà phê đen","gia":20000,"con_hang":1}'),(2,'{"ten":"Trà sen vàng","gia":42000,"con_hang":1}'),(3,'{"ten":"Bánh croissant","gia":28000,"con_hang":0}'),(4,'{"ten":"Sữa chua","gia":25000,"con_hang":1}');
`;

const GROUPS = [
  {
    title: 'Chặng 1 — Mô hình Quan hệ & Truy vấn SQL Cốt lõi',
    text: 'Nắm vững cấu trúc bảng quan hệ, thứ tự thực thi SQL, logic 3 giá trị của NULL, CASE WHEN và tổng hợp dữ liệu GROUP BY / HAVING.',
    lessons: [
      {
        id: 'select',
        title: 'Mô hình quan hệ, SELECT, WHERE & Logic 3 giá trị (NULL)',
        lead: 'Cơ sở dữ liệu quan hệ tổ chức dữ liệu thành các bảng (relation) gồm dòng (tuple) và cột (attribute). SQL là ngôn ngữ khai báo: bạn nói muốn lấy gì, bộ tối ưu tự chọn cách tìm nhanh nhất.',
        lab: {
          kind: 'db-sql',
          id: 'db-sql-select',
          title: 'Phòng Lab SQL: Lọc dữ liệu WHERE, LIKE, IN & xử lý NULL',
          lead: 'Chọn từng đề bài bên dưới, viết câu lệnh SQL và bấm Chạy / Nộp bài để SQLite chấm kết quả trực tiếp.',
          challenges: [
            {
              title: 'Lọc theo khoảng giá & mẫu tên',
              level: 'Cơ bản',
              ask: 'Lấy <code>ten</code> và <code>gia</code> của các món trong bảng <code>mon</code> có tên bắt đầu bằng <code>\'Bánh\'</code> <b>hoặc</b> có giá nằm trong khoảng từ <code>20000</code> đến <code>30000</code> (tính cả 2 đầu), sắp xếp theo <code>id</code> tăng dần.',
              start: 'SELECT ten, gia\nFROM mon\nWHERE ',
              answer: "SELECT ten, gia FROM mon WHERE ten LIKE 'Bánh%' OR gia BETWEEN 20000 AND 30000 ORDER BY id;",
              hint: "Kết hợp ten LIKE 'Bánh%' OR gia BETWEEN 20000 AND 30000, cuối cùng ORDER BY id.",
            },
            {
              title: 'Khử NULL bằng COALESCE',
              level: 'Trung bình',
              ask: 'Lấy <code>ten</code> và cột <code>noi_o</code> của tất cả khách hàng trong bảng <code>khach</code>: nếu <code>thanh_pho</code> bị <code>NULL</code> thì thay bằng chuỗi <code>\'Chưa rõ\'</code>, sắp xếp theo <code>id</code> tăng dần.',
              start: 'SELECT ten, \nFROM khach\nORDER BY id;',
              answer: "SELECT ten, COALESCE(thanh_pho, 'Chưa rõ') AS noi_o FROM khach ORDER BY id;",
              hint: "Dùng hàm COALESCE(thanh_pho, 'Chưa rõ') AS noi_o.",
            },
            {
              title: 'Lọc tập hợp IN kết hợp phủ định',
              level: 'Nâng cao',
              ask: 'Lấy <code>id</code>, <code>ten</code>, <code>thanh_pho</code> của các khách ở <code>\'Huế\'</code> hoặc <code>\'Đà Nẵng\'</code> nhưng <b>không phải</b> khách tên <code>\'An\'</code>, sắp xếp theo <code>id</code> tăng dần.',
              start: 'SELECT id, ten, thanh_pho\nFROM khach\nWHERE ',
              answer: "SELECT id, ten, thanh_pho FROM khach WHERE thanh_pho IN ('Huế', 'Đà Nẵng') AND ten <> 'An' ORDER BY id;",
              hint: "Dùng thanh_pho IN ('Huế', 'Đà Nẵng') AND ten <> 'An'.",
            },
          ],
        },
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
        lab: {
          kind: 'db-sql',
          id: 'db-sql-thu-tu',
          title: 'Phòng Lab SQL: Phân trang LIMIT/OFFSET, Biểu thức & CASE WHEN',
          lead: 'Thực hành viết câu lệnh sắp xếp nhiều cột, cắt trang và biến đổi giá trị trực tiếp bằng CASE WHEN.',
          challenges: [
            {
              title: 'Phân trang trang thứ 2 (LIMIT / OFFSET)',
              level: 'Cơ bản',
              ask: 'Mỗi trang hiển thị 2 món. Lấy <code>ten</code> và <code>gia</code> của <b>trang thứ 2</b> (bỏ qua 2 món đắt nhất, lấy 2 món kế tiếp) khi sắp xếp theo <code>gia DESC, id ASC</code>.',
              start: 'SELECT ten, gia\nFROM mon\nORDER BY ',
              answer: 'SELECT ten, gia FROM mon ORDER BY gia DESC, id ASC LIMIT 2 OFFSET 2;',
              hint: 'Dùng ORDER BY gia DESC, id ASC LIMIT 2 OFFSET 2.',
            },
            {
              title: 'Tính giá khuyến mãi theo loại bằng CASE WHEN',
              level: 'Trung bình',
              ask: 'Quán giảm 20% riêng cho <code>đồ uống</code>, giữ nguyên giá <code>đồ ăn</code>. Lấy <code>ten</code>, <code>loai</code> và <code>gia_sau</code> (số nguyên) cho mọi món, sắp xếp theo <code>id</code> tăng dần.',
              start: 'SELECT ten, loai,\n  CASE\n    \n  END AS gia_sau\nFROM mon\nORDER BY id;',
              answer: "SELECT ten, loai, CAST(CASE WHEN loai = 'đồ uống' THEN gia * 80 / 100 ELSE gia END AS INTEGER) AS gia_sau FROM mon ORDER BY id;",
              hint: "CASE WHEN loai = 'đồ uống' THEN gia * 80 / 100 ELSE gia END (hoặc CAST(gia * 0.8 AS INTEGER)).",
            },
            {
              title: 'Gắn nhãn 3 phân khúc giá & sắp xếp đa cột',
              level: 'Nâng cao',
              ask: 'Lấy <code>ten</code>, <code>gia</code> và cột <code>nhom</code>: giá <code>&gt;= 30000</code> là <code>\'Cao\'</code>, từ <code>20000</code> trở lên là <code>\'Vừa\'</code>, còn lại là <code>\'Rẻ\'</code>. Xếp theo <code>gia DESC, ten ASC</code>.',
              start: 'SELECT ten, gia,\n  CASE\n    \n  END AS nhom\nFROM mon\nORDER BY ',
              answer: "SELECT ten, gia, CASE WHEN gia >= 30000 THEN 'Cao' WHEN gia >= 20000 THEN 'Vừa' ELSE 'Rẻ' END AS nhom FROM mon ORDER BY gia DESC, ten ASC;",
              hint: 'Viết nhánh >= 30000 trước nhánh >= 20000 vì CASE dừng ở điều kiện WHEN đúng đầu tiên.',
            },
          ],
        },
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
        lab: {
          kind: 'db-sql',
          id: 'db-sql-gom-nhom',
          title: 'Phòng Lab SQL: GROUP BY, HAVING & Conditional Aggregation',
          lead: 'Viết truy vấn báo cáo gom nhóm, tách bạch điều kiện lọc trước nhóm (WHERE) với lọc sau nhóm (HAVING).',
          challenges: [
            {
              title: 'Thống kê min/max/đếm theo từng loại món',
              level: 'Cơ bản',
              ask: 'Với mỗi <code>loai</code> trong bảng <code>mon</code>, lấy <code>loai</code>, số lượng món (<code>so_mon</code>), giá thấp nhất (<code>min_gia</code>) và giá cao nhất (<code>max_gia</code>), xếp theo <code>loai</code> tăng dần.',
              start: 'SELECT loai,\n  \nFROM mon\nGROUP BY ',
              answer: 'SELECT loai, COUNT(*) AS so_mon, MIN(gia) AS min_gia, MAX(gia) AS max_gia FROM mon GROUP BY loai ORDER BY loai;',
              hint: 'Dùng COUNT(*), MIN(gia), MAX(gia) cùng GROUP BY loai ORDER BY loai.',
            },
            {
              title: 'Kết hợp WHERE và HAVING lọc khách quen tháng 11',
              level: 'Trung bình',
              ask: 'Từ bảng <code>don</code>, chỉ tính các đơn trong <b>tháng 11/2026</b> (<code>ngay &gt;= \'2026-11-01\' AND ngay &lt; \'2026-12-01\'</code>), lấy <code>khach_id</code> và <code>so_don</code> của khách đặt <b>từ 2 đơn trở lên</b>, xếp theo <code>khach_id</code>.',
              start: 'SELECT khach_id, COUNT(*) AS so_don\nFROM don\nWHERE \nGROUP BY ',
              answer: "SELECT khach_id, COUNT(*) AS so_don FROM don WHERE ngay >= '2026-11-01' AND ngay < '2026-12-01' GROUP BY khach_id HAVING COUNT(*) >= 2 ORDER BY khach_id;",
              hint: 'Lọc ngày bằng WHERE trước khi GROUP BY khach_id, rồi lọc số đơn bằng HAVING COUNT(*) >= 2.',
            },
            {
              title: 'Tổng hợp có điều kiện trong 1 lượt quét',
              level: 'Nâng cao',
              ask: 'Chỉ dùng <b>1 câu SELECT</b> trên bảng <code>mon</code> trả về đúng 1 dòng gồm 3 cột: <code>tong_mon</code> (tổng số món), <code>mon_tu_25k</code> (số món có <code>gia &gt;= 25000</code>), và <code>tong_gia_do_uong</code> (tổng cột <code>gia</code> của riêng các món <code>đồ uống</code>).',
              start: 'SELECT\n  COUNT(*) AS tong_mon,\n  \nFROM mon;',
              answer: "SELECT COUNT(*) AS tong_mon, SUM(CASE WHEN gia >= 25000 THEN 1 ELSE 0 END) AS mon_tu_25k, SUM(CASE WHEN loai = 'đồ uống' THEN gia ELSE 0 END) AS tong_gia_do_uong FROM mon;",
              hint: "Dùng SUM(CASE WHEN gia >= 25000 THEN 1 ELSE 0 END) và SUM(CASE WHEN loai = 'đồ uống' THEN gia ELSE 0 END).",
            },
          ],
        },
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
          kind: 'db-sql',
          id: 'db-sql-join',
          sim: 'db-join',
          title: 'Phòng Lab SQL: Viết truy vấn JOIN nhiều bảng & Phép tập hợp',
          lead: 'Viết code SQL giải 3 bài toán ghép bảng thực tế, hoặc chuyển sang tab Mô phỏng trực quan để xem từng dòng khớp.',
          challenges: [
            {
              title: 'LEFT JOIN đếm đơn kể cả khách 0 đơn',
              level: 'Cơ bản',
              ask: 'Lấy <code>k.ten</code> và số đơn hàng <code>so_don</code> của <b>mọi</b> khách hàng (khách chưa đặt đơn vẫn phải hiện với <code>0</code>), xếp theo <code>so_don DESC, k.id ASC</code>.',
              start: 'SELECT k.ten, \nFROM khach k\nLEFT JOIN ',
              answer: 'SELECT k.ten, COUNT(d.id) AS so_don FROM khach k LEFT JOIN don d ON d.khach_id = k.id GROUP BY k.id ORDER BY so_don DESC, k.id ASC;',
              hint: 'Phải dùng COUNT(d.id) thay vì COUNT(*) để khách không có đơn ra 0 thay vì 1.',
            },
            {
              title: 'JOIN 4 bảng tính tổng chi tiêu từng khách',
              level: 'Trung bình',
              ask: 'Ghép 4 bảng <code>khach</code>, <code>don</code>, <code>chi_tiet</code>, <code>mon</code> để lấy <code>k.ten</code> và tổng tiền đã chi (<code>tong_tien</code>) của các khách đã mua hàng, xếp theo <code>tong_tien DESC, k.id ASC</code>.',
              start: 'SELECT k.ten, SUM(c.so_luong * m.gia) AS tong_tien\nFROM khach k\nJOIN ',
              answer: 'SELECT k.ten, SUM(c.so_luong * m.gia) AS tong_tien FROM khach k JOIN don d ON d.khach_id = k.id JOIN chi_tiet c ON c.don_id = d.id JOIN mon m ON m.id = c.mon_id GROUP BY k.id ORDER BY tong_tien DESC, k.id ASC;',
              hint: 'Nối tuần tự khach → don (khach_id) → chi_tiet (don_id) → mon (mon_id) rồi GROUP BY k.id.',
            },
            {
              title: 'Dùng phép tập hợp EXCEPT tìm ID chưa phát sinh đơn',
              level: 'Nâng cao',
              ask: 'Dùng toán tử tập hợp <code>EXCEPT</code> giữa <code>khach</code> và <code>don</code> để lấy <code>id</code> của những khách chưa hề có đơn hàng nào, xếp theo <code>id</code> tăng dần.',
              start: 'SELECT id FROM khach\nEXCEPT\n',
              answer: 'SELECT id FROM khach EXCEPT SELECT khach_id FROM don ORDER BY 1;',
              hint: 'SELECT id FROM khach EXCEPT SELECT khach_id FROM don ORDER BY 1;',
            },
          ],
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
        lab: {
          kind: 'db-sql',
          id: 'db-sql-cte',
          title: 'Phòng Lab SQL: Subquery, CTE (WITH) & Truy vấn Đệ quy',
          lead: 'Luyện tách bài toán nhiều tầng bằng CTE và duyệt cây sơ đồ nhân sự thực tế bằng WITH RECURSIVE.',
          challenges: [
            {
              title: 'Scalar Subquery lọc món trên giá trung bình',
              level: 'Cơ bản',
              ask: 'Lấy <code>ten</code> và <code>gia</code> của những món có giá <b>cao hơn giá trung bình</b> của toàn bảng <code>mon</code>, xếp theo <code>gia DESC, id ASC</code>.',
              start: 'SELECT ten, gia\nFROM mon\nWHERE gia > (\n  \n)\nORDER BY gia DESC, id ASC;',
              answer: 'SELECT ten, gia FROM mon WHERE gia > (SELECT AVG(gia) FROM mon) ORDER BY gia DESC, id ASC;',
              hint: 'Đặt (SELECT AVG(gia) FROM mon) bên phải dấu > trong mệnh đề WHERE.',
            },
            {
              title: 'CTE lọc các đơn vượt giá trị trung bình',
              level: 'Trung bình',
              ask: 'Dùng CTE <code>tien_don</code> tính tổng tiền mỗi đơn, sau đó lấy <code>don_id</code> và <code>tien</code> của những đơn có <b>tổng tiền lớn hơn mức trung bình</b> của các đơn, xếp theo <code>don_id</code> tăng dần.',
              start: 'WITH tien_don AS (\n  SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien\n  FROM chi_tiet c JOIN mon m ON m.id = c.mon_id\n  GROUP BY c.don_id\n)\nSELECT ',
              answer: 'WITH tien_don AS (SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien FROM chi_tiet c JOIN mon m ON m.id = c.mon_id GROUP BY c.don_id) SELECT don_id, tien FROM tien_don WHERE tien > (SELECT AVG(tien) FROM tien_don) ORDER BY don_id;',
              hint: 'Trong câu SELECT ngoài, dùng WHERE tien > (SELECT AVG(tien) FROM tien_don).',
            },
            {
              title: 'WITH RECURSIVE duyệt cây tổ chức nhân sự',
              level: 'Nâng cao',
              ask: 'Trên bảng bổ sung <code>nhan_vien(id, ten, sep_id)</code> bên dưới, viết <code>WITH RECURSIVE</code> tính cấp bậc <code>cap</code> của mọi nhân viên (Giám đốc <code>sep_id IS NULL</code> ở cấp <code>0</code>, cấp dưới cộng thêm 1). Trả về <code>ten, cap</code> xếp theo <code>cap ASC, id ASC</code>.',
              schema: ORG_SCHEMA,
              extraTables: preview(ORG_SCHEMA),
              start: 'WITH RECURSIVE cay(id, ten, cap) AS (\n  SELECT id, ten, 0 FROM nhan_vien WHERE sep_id IS NULL\n  UNION ALL\n  \n)\nSELECT ten, cap FROM cay ORDER BY cap, id;',
              answer: 'WITH RECURSIVE cay(id, ten, cap) AS (SELECT id, ten, 0 FROM nhan_vien WHERE sep_id IS NULL UNION ALL SELECT n.id, n.ten, c.cap + 1 FROM nhan_vien n JOIN cay c ON n.sep_id = c.id) SELECT ten, cap FROM cay ORDER BY cap, id;',
              hint: 'Nhánh đệ quy: SELECT n.id, n.ten, c.cap + 1 FROM nhan_vien n JOIN cay c ON n.sep_id = c.id.',
            },
          ],
        },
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
        lab: {
          kind: 'db-sql',
          id: 'db-sql-window',
          title: 'Phòng Lab SQL: Xếp hạng DENSE_RANK, So sánh LAG & Tỷ trọng PARTITION BY',
          lead: 'Viết các truy vấn phân tích dữ liệu (Analytics SQL) dùng hàm cửa sổ ngay trên SQLite.',
          challenges: [
            {
              title: 'Xếp hạng món theo giá bằng DENSE_RANK()',
              level: 'Cơ bản',
              ask: 'Lấy <code>ten</code>, <code>gia</code> và hạng <code>hang</code> của mọi món theo giá giảm dần bằng <code>DENSE_RANK()</code>, sắp xếp theo <code>hang ASC, id ASC</code>.',
              start: 'SELECT ten, gia,\n  \nFROM mon\nORDER BY hang, id;',
              answer: 'SELECT ten, gia, DENSE_RANK() OVER (ORDER BY gia DESC) AS hang FROM mon ORDER BY hang, id;',
              hint: 'Dùng DENSE_RANK() OVER (ORDER BY gia DESC) AS hang.',
            },
            {
              title: 'So sánh từng đơn với đơn liền trước bằng LAG()',
              level: 'Trung bình',
              ask: 'Từ CTE <code>tien_don(don_id, tien)</code>, trả về <code>don_id</code>, <code>tien</code> và cột <code>don_truoc</code> là giá trị <code>tien</code> của đơn đứng ngay trước theo thứ tự <code>don_id</code> (đơn đầu là <code>NULL</code>), xếp theo <code>don_id</code>.',
              start: 'WITH tien_don AS (\n  SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien\n  FROM chi_tiet c JOIN mon m ON m.id = c.mon_id\n  GROUP BY c.don_id\n)\nSELECT don_id, tien,\n  \nFROM tien_don\nORDER BY don_id;',
              answer: 'WITH tien_don AS (SELECT c.don_id, SUM(c.so_luong * m.gia) AS tien FROM chi_tiet c JOIN mon m ON m.id = c.mon_id GROUP BY c.don_id) SELECT don_id, tien, LAG(tien) OVER (ORDER BY don_id) AS don_truoc FROM tien_don ORDER BY don_id;',
              hint: 'Dùng LAG(tien) OVER (ORDER BY don_id) AS don_truoc.',
            },
            {
              title: 'Tổng doanh thu nhóm loại ngay cạnh từng món',
              level: 'Nâng cao',
              ask: 'Tính tổng doanh thu từng món đã bán (<code>loai</code>, <code>ten</code>, <code>doanh_thu</code>), sau đó dùng <code>SUM(...) OVER (PARTITION BY loai)</code> để hiển thị thêm cột <code>tong_loai</code> bên cạnh mỗi món. Xếp theo <code>loai ASC, doanh_thu DESC, ten ASC</code>.',
              start: 'WITH dt_mon AS (\n  SELECT m.loai, m.ten, SUM(c.so_luong * m.gia) AS doanh_thu\n  FROM chi_tiet c JOIN mon m ON m.id = c.mon_id\n  GROUP BY m.id\n)\nSELECT loai, ten, doanh_thu,\n  \nFROM dt_mon\nORDER BY loai, doanh_thu DESC, ten;',
              answer: 'WITH dt_mon AS (SELECT m.loai, m.ten, SUM(c.so_luong * m.gia) AS doanh_thu FROM chi_tiet c JOIN mon m ON m.id = c.mon_id GROUP BY m.id) SELECT loai, ten, doanh_thu, SUM(doanh_thu) OVER (PARTITION BY loai) AS tong_loai FROM dt_mon ORDER BY loai, doanh_thu DESC, ten;',
              hint: 'Thêm SUM(doanh_thu) OVER (PARTITION BY loai) AS tong_loai.',
            },
          ],
        },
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
        lab: {
          kind: 'db-sql',
          id: 'db-sql-thiet-ke',
          title: 'Phòng Lab SQL: Viết DDL CREATE TABLE, Khóa ngoại CASCADE & Chuẩn hóa bảng',
          lead: 'Tự viết DDL thiết kế bảng có ràng buộc chặt (UNIQUE, CHECK, DEFAULT, ON DELETE CASCADE) và tách bảng thô sang chuẩn hóa.',
          challenges: [
            {
              title: 'Tạo bảng san_pham với UNIQUE, CHECK & DEFAULT',
              level: 'Cơ bản',
              ask: 'Tạo bảng <code>san_pham</code> gồm: <code>ma</code> (INTEGER PRIMARY KEY), <code>ten</code> (TEXT NOT NULL UNIQUE), <code>gia</code> (INTEGER NOT NULL, <code>CHECK (gia &gt; 0)</code>), và <code>ton_kho</code> (INTEGER NOT NULL <code>DEFAULT 0</code>, <code>CHECK (ton_kho &gt;= 0)</code>).',
              start: 'CREATE TABLE san_pham (\n  \n);',
              answer: 'CREATE TABLE san_pham (ma INTEGER PRIMARY KEY, ten TEXT NOT NULL UNIQUE, gia INTEGER NOT NULL CHECK (gia > 0), ton_kho INTEGER NOT NULL DEFAULT 0 CHECK (ton_kho >= 0));',
              probe: "INSERT INTO san_pham (ma, ten, gia) VALUES (1, 'Bút bi', 5000); INSERT OR IGNORE INTO san_pham (ma, ten, gia, ton_kho) VALUES (2, 'Bút bi', 6000, 1), (3, 'Vở', 0, 5), (4, 'Thước', 4000, -1); SELECT ma, ten, gia, ton_kho FROM san_pham ORDER BY ma;",
              hint: 'Dùng UNIQUE trên cột ten, DEFAULT 0 trên ton_kho, và CHECK (gia > 0), CHECK (ton_kho >= 0).',
            },
            {
              title: 'Thiết lập khóa ngoại ON DELETE CASCADE',
              level: 'Trung bình',
              ask: 'Tạo 2 bảng <code>phong_ban(id INTEGER PRIMARY KEY, ten TEXT NOT NULL)</code> và <code>nhan_su(id INTEGER PRIMARY KEY, ten TEXT NOT NULL, phong_id INTEGER NOT NULL REFERENCES phong_ban(id) ON DELETE CASCADE)</code> sao cho xóa phòng ban sẽ tự xóa nhân sự thuộc phòng đó.',
              start: 'CREATE TABLE phong_ban (\n  \n);\n\nCREATE TABLE nhan_su (\n  \n);',
              answer: 'CREATE TABLE phong_ban (id INTEGER PRIMARY KEY, ten TEXT NOT NULL); CREATE TABLE nhan_su (id INTEGER PRIMARY KEY, ten TEXT NOT NULL, phong_id INTEGER NOT NULL REFERENCES phong_ban(id) ON DELETE CASCADE);',
              probe: "INSERT INTO phong_ban VALUES (1,'Kỹ thuật'),(2,'Vận hành'); INSERT INTO nhan_su VALUES (1,'Lan',1),(2,'Huy',1),(3,'Minh',2); DELETE FROM phong_ban WHERE id = 1; SELECT id, ten, phong_id FROM nhan_su ORDER BY id;",
              hint: 'Gắn REFERENCES phong_ban(id) ON DELETE CASCADE trên cột phong_id của bảng nhan_su.',
            },
            {
              title: 'Chuẩn hóa tách bảng don_tho sang 2 bảng chuẩn',
              level: 'Nâng cao',
              ask: 'Bảng <code>don_tho</code> bên dưới đang lặp tên khách nhiều lần. Tạo 2 bảng chuẩn hóa <code>khach_chuan(ten TEXT PRIMARY KEY)</code> và <code>don_chuan(don_id INTEGER, khach_ten TEXT NOT NULL REFERENCES khach_chuan(ten), mon_ten TEXT, so_luong INTEGER, PRIMARY KEY (don_id, mon_ten))</code>, rồi chép dữ liệu không trùng từ <code>don_tho</code> vào cả 2 bảng.',
              schema: RAW_ORDER_SCHEMA,
              extraTables: preview(RAW_ORDER_SCHEMA),
              start: 'CREATE TABLE khach_chuan (\n  ten TEXT PRIMARY KEY\n);\nCREATE TABLE don_chuan (\n  \n);\n\nINSERT INTO khach_chuan ',
              answer: 'CREATE TABLE khach_chuan (ten TEXT PRIMARY KEY); CREATE TABLE don_chuan (don_id INTEGER, khach_ten TEXT NOT NULL REFERENCES khach_chuan(ten), mon_ten TEXT, so_luong INTEGER, PRIMARY KEY (don_id, mon_ten)); INSERT INTO khach_chuan SELECT DISTINCT khach_ten FROM don_tho; INSERT INTO don_chuan SELECT don_id, khach_ten, mon_ten, so_luong FROM don_tho;',
              probe: "SELECT 'khach' AS bang, COUNT(*) AS so_dong FROM khach_chuan UNION ALL SELECT 'don', COUNT(*) FROM don_chuan UNION ALL SELECT 'fk', COUNT(*) FROM pragma_foreign_key_list('don_chuan') WHERE \"table\" = 'khach_chuan';",
              hint: 'Nạp khach_chuan trước bằng INSERT INTO khach_chuan SELECT DISTINCT khach_ten FROM don_tho; rồi mới nạp don_chuan.',
            },
          ],
        },
        body: [
          '<h2>Ba bất thường khi nhồi tất cả vào 1 bảng to</h2><ul><li><b>Bất thường cập nhật (Update Anomaly):</b> khách đổi số điện thoại phải sửa 50 dòng đơn hàng — sót 1 dòng là dữ liệu tự mâu thuẫn.</li><li><b>Bất thường thêm (Insert Anomaly):</b> muốn thêm món mới chưa ai mua nhưng không có mã đơn để điền.</li><li><b>Bất thường xóa (Delete Anomaly):</b> xóa đơn duy nhất của một khách làm mất sạch luôn thông tin khách đó.</li></ul>',
          '<h2>Bảng chuẩn hóa 1NF → 2NF → 3NF → BCNF (CMU 15-445)</h2><div class="prose-table"><table><thead><tr><th>Dạng chuẩn</th><th>Điều kiện bắt buộc</th><th>Ví dụ vi phạm &amp; Cách sửa</th></tr></thead><tbody><tr><td><b>1NF</b></td><td>Mỗi ô chỉ chứa 1 giá trị nguyên tử (atomic), không nhét danh sách</td><td>Cột <code>cac_mon = "Cà phê, Bánh mì"</code> → Tách bảng <code>chi_tiet</code></td></tr><tr><td><b>2NF</b></td><td>Đạt 1NF + không phụ thuộc bộ phận vào 1 phần của khóa chính ghép</td><td>Bảng <code>(don_id, mon_id, ten_mon)</code> có <code>ten_mon</code> chỉ phụ thuộc <code>mon_id</code> → Tách <code>ten_mon</code> sang bảng <code>mon</code></td></tr><tr><td><b>3NF</b></td><td>Đạt 2NF + không phụ thuộc bắc cầu giữa các cột không phải khóa</td><td>Bảng <code>khach(id, ma_buu_chinh, ten_tinh)</code> có <code>id → ma_buu_chinh → ten_tinh</code> → Tách bảng <code>buu_chinh</code></td></tr><tr><td><b>BCNF</b></td><td>Mọi vế trái phụ thuộc hàm không tầm thường đều phải là siêu khóa</td><td>Khắc phục trường hợp nhiều khóa ứng viên chồng lấn nhau</td></tr></tbody></table></div><p><b>Thực tế sản xuất:</b> hệ thống giao dịch (OLTP) thường dừng ở <b>3NF</b>; chỉ <b>phi chuẩn hóa có chủ đích (Denormalization)</b> (vd lưu sẵn <code>don_gia_luc_mua</code> trong <code>chi_tiet</code> để hóa đơn cũ không bị đổi khi quán tăng giá, hoặc lưu <code>tong_tien</code>) khi đã đo được bài toán đọc nặng.</p>',
          '<h2>Khóa ngoại & Hành vi toàn vẹn tham chiếu</h2><p>Khóa ngoại (<code>REFERENCES</code>) chặn mọi bản ghi mồ côi ngay ở tầng CSDL. Bạn còn có thể chỉ định <code>ON DELETE RESTRICT</code> (chặn xóa cha nếu còn con), <code>ON DELETE CASCADE</code> (xóa luôn con) hoặc <code>ON DELETE SET NULL</code>. Thử chèn đơn trỏ tới khách 99 không tồn tại:</p>',
          { run: "INSERT INTO don (khach_id, ngay) VALUES (99, '2026-12-01');", err: true },
        ],
        tasks: [
          { ask: 'Tạo bảng <code>sinh_vien</code> (<code>ma</code> số nguyên là khóa chính, <code>ten</code> bắt buộc có) và bảng <code>dang_ky</code> (<code>sv_ma</code> khóa ngoại tới <code>sinh_vien</code>, <code>lop</code> bắt buộc, <code>diem</code> từ 0 tới 10). Mỗi sinh viên chỉ đăng ký một lớp một lần.', start: 'CREATE TABLE sinh_vien (\n  \n);\n\nCREATE TABLE dang_ky (\n  \n);', answer: 'CREATE TABLE sinh_vien (ma INTEGER PRIMARY KEY, ten TEXT NOT NULL); CREATE TABLE dang_ky (sv_ma INTEGER NOT NULL REFERENCES sinh_vien(ma), lop TEXT NOT NULL, diem REAL CHECK (diem BETWEEN 0 AND 10), PRIMARY KEY (sv_ma, lop));', probe: "INSERT INTO sinh_vien (ma, ten) VALUES (1, 'Lan'); INSERT OR IGNORE INTO sinh_vien (ma, ten) VALUES (1, 'Trùng mã'), (2, NULL); INSERT INTO dang_ky (sv_ma, lop, diem) VALUES (1, 'SQL', 9); INSERT OR IGNORE INTO dang_ky (sv_ma, lop, diem) VALUES (1, 'SQL', 8), (1, 'Java', 11), (1, NULL, 5); SELECT 'số sinh viên' AS kiem_tra, COUNT(*) AS ket_qua FROM sinh_vien UNION ALL SELECT 'số đăng ký', COUNT(*) FROM dang_ky UNION ALL SELECT 'khóa ngoại tới sinh_vien', COUNT(*) FROM pragma_foreign_key_list('dang_ky') WHERE \"table\" = 'sinh_vien';", hint: 'Khóa chính ghép: PRIMARY KEY (sv_ma, lop). Khóa ngoại: sv_ma INTEGER NOT NULL REFERENCES sinh_vien(ma). Giới hạn điểm: CHECK (diem BETWEEN 0 AND 10).' },
          { ask: 'Áp dụng chuẩn <b>3NF</b> tách phụ thuộc bắc cầu <code>id → ma_buu_chinh → ten_tinh</code>: tạo bảng <code>buu_chinh(ma TEXT PRIMARY KEY, ten_tinh TEXT NOT NULL)</code> và bảng <code>dia_chi_khach(id INTEGER PRIMARY KEY, ten TEXT NOT NULL, ma_buu_chinh TEXT NOT NULL REFERENCES buu_chinh(ma))</code>.', start: 'CREATE TABLE buu_chinh (\n  \n);\n\nCREATE TABLE dia_chi_khach (\n  \n);', answer: 'CREATE TABLE buu_chinh (ma TEXT PRIMARY KEY, ten_tinh TEXT NOT NULL); CREATE TABLE dia_chi_khach (id INTEGER PRIMARY KEY, ten TEXT NOT NULL, ma_buu_chinh TEXT NOT NULL REFERENCES buu_chinh(ma));', probe: "INSERT INTO buu_chinh VALUES ('530000','Thừa Thiên Huế'); INSERT INTO dia_chi_khach VALUES (1,'Lan','530000'); SELECT d.ten, b.ten_tinh, (SELECT COUNT(*) FROM pragma_foreign_key_list('dia_chi_khach') WHERE \"table\" = 'buu_chinh') AS co_fk FROM dia_chi_khach d JOIN buu_chinh b ON b.ma = d.ma_buu_chinh;", hint: 'Gắn REFERENCES buu_chinh(ma) lên cột ma_buu_chinh trong bảng dia_chi_khach.' },
        ],
      },
      {
        id: 'ghi',
        title: 'Ghi dữ liệu an toàn (INSERT, UPDATE, DELETE, UPSERT), VIEW & TRIGGER',
        lead: 'Lệnh đọc sai thì chạy lại được; lệnh ghi sai là hỏng dữ liệu thật. Nắm quy trình ghi an toàn, UPSERT nguyên tử, bảng ảo VIEW và tự động hóa kiểm toán bằng TRIGGER.',
        lab: {
          kind: 'db-sql',
          id: 'db-sql-ghi',
          title: 'Phòng Lab SQL: UPSERT nguyên tử, VIEW báo cáo & TRIGGER kiểm toán',
          lead: 'Tự viết lệnh UPSERT cộng dồn số lượng, đóng gói bảng ảo VIEW và viết TRIGGER tự ghi log khi giá thay đổi.',
          challenges: [
            {
              title: 'UPSERT cộng dồn số lượng món vào đơn',
              level: 'Cơ bản',
              ask: 'Dùng <code>INSERT ... ON CONFLICT(don_id, mon_id) DO UPDATE</code> để thêm 2 dòng vào <code>chi_tiet</code>: <code>(1, 1, 3)</code> (trùng món đã có → cộng dồn <code>so_luong</code>) và <code>(1, 2, 1)</code> (món mới → chèn mới).',
              start: 'INSERT INTO chi_tiet (don_id, mon_id, so_luong)\nVALUES (1, 1, 3), (1, 2, 1)\nON CONFLICT',
              answer: 'INSERT INTO chi_tiet (don_id, mon_id, so_luong) VALUES (1, 1, 3), (1, 2, 1) ON CONFLICT(don_id, mon_id) DO UPDATE SET so_luong = chi_tiet.so_luong + excluded.so_luong;',
              probe: 'SELECT don_id, mon_id, so_luong FROM chi_tiet WHERE don_id = 1 ORDER BY mon_id;',
              hint: 'ON CONFLICT(don_id, mon_id) DO UPDATE SET so_luong = chi_tiet.so_luong + excluded.so_luong;',
            },
            {
              title: 'Tạo VIEW tổng hợp chi tiêu theo khách',
              level: 'Trung bình',
              ask: 'Tạo bảng ảo <code>CREATE VIEW v_doanh_thu_khach AS ...</code> trả về 3 cột <code>khach_id</code>, <code>ten</code>, <code>tong_tien</code> cho <b>mọi</b> khách hàng (khách chưa có đơn thì <code>tong_tien = 0</code>).',
              start: 'CREATE VIEW v_doanh_thu_khach AS\nSELECT k.id AS khach_id, k.ten,\n  \nFROM khach k\nLEFT JOIN ',
              answer: 'CREATE VIEW v_doanh_thu_khach AS SELECT k.id AS khach_id, k.ten, COALESCE(SUM(c.so_luong * m.gia), 0) AS tong_tien FROM khach k LEFT JOIN don d ON d.khach_id = k.id LEFT JOIN chi_tiet c ON c.don_id = d.id LEFT JOIN mon m ON m.id = c.mon_id GROUP BY k.id;',
              probe: 'SELECT khach_id, ten, tong_tien FROM v_doanh_thu_khach ORDER BY khach_id;',
              hint: 'LEFT JOIN lần lượt khach → don → chi_tiet → mon và bọc COALESCE(SUM(c.so_luong * m.gia), 0).',
            },
            {
              title: 'Viết TRIGGER tự ghi lịch sử thay đổi giá',
              level: 'Nâng cao',
              ask: 'Bảng <code>nhat_ky_gia(mon_id, gia_cu, gia_moi)</code> đã tạo sẵn. Hãy tạo trigger <code>tg_nhat_ky_gia</code> (<code>AFTER UPDATE OF gia ON mon</code>) tự chèn <code>(OLD.id, OLD.gia, NEW.gia)</code> vào <code>nhat_ky_gia</code> mỗi khi cột <code>gia</code> bị cập nhật.',
              schema: AUDIT_SCHEMA,
              extraTables: [{ name: 'nhat_ky_gia', columns: ['mon_id', 'gia_cu', 'gia_moi'], rows: [] }],
              start: 'CREATE TRIGGER tg_nhat_ky_gia\nAFTER UPDATE OF gia ON mon\nBEGIN\n  \nEND;',
              answer: 'CREATE TRIGGER tg_nhat_ky_gia AFTER UPDATE OF gia ON mon BEGIN INSERT INTO nhat_ky_gia (mon_id, gia_cu, gia_moi) VALUES (OLD.id, OLD.gia, NEW.gia); END;',
              probe: 'UPDATE mon SET gia = 32000 WHERE id = 1; UPDATE mon SET gia = 22000 WHERE id = 3; SELECT mon_id, gia_cu, gia_moi FROM nhat_ky_gia ORDER BY mon_id;',
              hint: 'Bên trong BEGIN ... END; viết INSERT INTO nhat_ky_gia VALUES (OLD.id, OLD.gia, NEW.gia);',
            },
          ],
        },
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
          kind: 'db-sql',
          id: 'db-sql-giao-dich',
          sim: 'db-isolation',
          title: 'Phòng Lab SQL: Viết Giao dịch ACID, SAVEPOINT & Bảo toàn số dư',
          lead: 'Viết code SQL cho giao dịch chuyển khoản nguyên tử, SAVEPOINT và ràng buộc nhất quán; hoặc chuyển tab Mô phỏng để kiểm tra 4 mức cô lập MVCC.',
          challenges: [
            {
              title: 'Giao dịch chuyển khoản ngân hàng nguyên tử',
              level: 'Cơ bản',
              ask: 'Trên 2 bảng bổ sung <code>tai_khoan</code> và <code>lich_su_gd</code>, viết 1 giao dịch <code>BEGIN; ... COMMIT;</code> chuyển <code>200000</code> từ tài khoản <code>id = 1</code> (Lan) sang <code>id = 2</code> (Huy), đồng thời ghi 1 dòng <code>(tu_id=1, den_id=2, so_tien=200000)</code> vào <code>lich_su_gd</code>.',
              schema: BANK_SCHEMA,
              extraTables: preview(BANK_SCHEMA),
              start: 'BEGIN;\n  UPDATE tai_khoan SET so_du = \n  \nCOMMIT;',
              answer: 'BEGIN; UPDATE tai_khoan SET so_du = so_du - 200000 WHERE id = 1; UPDATE tai_khoan SET so_du = so_du + 200000 WHERE id = 2; INSERT INTO lich_su_gd (tu_id, den_id, so_tien) VALUES (1, 2, 200000); COMMIT;',
              probe: "SELECT 'tk' AS loai, id, so_du AS gia_tri FROM tai_khoan UNION ALL SELECT 'log', tu_id * 10 + den_id, so_tien FROM lich_su_gd ORDER BY loai, id;",
              hint: 'Trừ 200000 ở id=1, cộng 200000 ở id=2, rồi INSERT INTO lich_su_gd (tu_id, den_id, so_tien) VALUES (1, 2, 200000);',
            },
            {
              title: 'Hoàn tác cục bộ bằng SAVEPOINT',
              level: 'Trung bình',
              ask: 'Giao dịch bên dưới đang lỡ giảm giá toàn bộ <code>đồ ăn</code> đi <code>10000</code>. Hãy thêm <code>SAVEPOINT sp_giam;</code> trước lệnh giảm giá đồ ăn và gọi <code>ROLLBACK TO sp_giam;</code> ngay sau nó để <b>chỉ giữ lại</b> lệnh tăng giá món <code>id = 1</code> thêm <code>5000</code> trước khi <code>COMMIT;</code>.',
              start: "BEGIN;\n  UPDATE mon SET gia = gia + 5000 WHERE id = 1;\n  UPDATE mon SET gia = gia - 10000 WHERE loai = 'đồ ăn';\nCOMMIT;",
              answer: "BEGIN; UPDATE mon SET gia = gia + 5000 WHERE id = 1; SAVEPOINT sp_giam; UPDATE mon SET gia = gia - 10000 WHERE loai = 'đồ ăn'; ROLLBACK TO sp_giam; COMMIT;",
              probe: 'SELECT id, gia FROM mon ORDER BY id;',
              hint: 'Đặt SAVEPOINT sp_giam; ngay trước UPDATE ... đồ ăn và ROLLBACK TO sp_giam; ngay trước COMMIT;.',
            },
            {
              title: 'Bảo vệ tính Nhất quán (Consistency) bằng CHECK >= 0',
              level: 'Nâng cao',
              ask: 'Tạo bảng <code>vi(id INTEGER PRIMARY KEY, so_du INTEGER NOT NULL CHECK (so_du &gt;= 0))</code>, nạp <code>(1, 100)</code> và <code>(2, 50)</code>, rồi thực hiện giao dịch <code>BEGIN; ... COMMIT;</code> chuyển <code>40</code> từ ví <code>1</code> sang ví <code>2</code>.',
              start: 'CREATE TABLE vi (\n  \n);\nINSERT INTO vi VALUES (1, 100), (2, 50);\nBEGIN;\n  \nCOMMIT;',
              answer: 'CREATE TABLE vi (id INTEGER PRIMARY KEY, so_du INTEGER NOT NULL CHECK (so_du >= 0)); INSERT INTO vi VALUES (1, 100), (2, 50); BEGIN; UPDATE vi SET so_du = so_du - 40 WHERE id = 1; UPDATE vi SET so_du = so_du + 40 WHERE id = 2; COMMIT;',
              probe: 'UPDATE OR IGNORE vi SET so_du = so_du - 200 WHERE id = 1; SELECT id, so_du FROM vi ORDER BY id;',
              hint: 'Đừng quên ràng buộc CHECK (so_du >= 0) — bộ chấm sẽ thử trừ âm 200 để kiểm tra xem bảng của bạn có chặn được số dư âm hay không!',
            },
          ],
        },
        body: [
          '<h2>Bốn trụ cột ACID & Savepoint</h2><ul><li><b>Atomicity (Nguyên tử):</b> gói mọi lệnh trong <code>BEGIN ... COMMIT</code> — hoặc tất cả thành công, hoặc <code>ROLLBACK</code> sạch sẽ (dùng Undo log).</li><li><b>Consistency (Nhất quán):</b> CSDL chỉ chuyển từ trạng thái hợp lệ này sang trạng thái hợp lệ khác (đúng khóa, CHECK, số dư).</li><li><b>Isolation (Cô lập):</b> các giao dịch song song không làm hỏng kết quả của nhau.</li><li><b>Durability (Bền vững):</b> đã <code>COMMIT</code> là còn mãi kể cả mất điện nhờ <b>WAL (Write-Ahead Logging)</b> ghi nhật ký xuống đĩa trước khi xác nhận.</li></ul><p>Trong giao dịch dài, bạn có thể tạo mốc trung gian bằng <code>SAVEPOINT</code> để chỉ hoàn tác một phần nhỏ thay vì hủy cả giao dịch:</p>',
          { run: "BEGIN;\nUPDATE mon SET gia = gia + 5000 WHERE id = 1;\nSAVEPOINT truoc_xoa;\nDELETE FROM chi_tiet;\nROLLBACK TO truoc_xoa;\nCOMMIT;\nSELECT (SELECT gia FROM mon WHERE id = 1) AS gia_ca_phe, (SELECT COUNT(*) FROM chi_tiet) AS so_dong_chi_tiet;" },
          '<h2>MVCC (Multi-Version Concurrency Control) & WAL</h2><p>Thay vì khóa cứng bảng khiến người đọc phải đứng chờ người ghi, PostgreSQL lưu nhiều phiên bản dòng (gắn mã giao dịch <code>xmin / xmax</code>), còn SQLite ở chế độ <code>PRAGMA journal_mode = WAL</code> ghi thay đổi nối tiếp vào tệp <code>-wal</code>. Nhờ vậy <b>đọc không chặn ghi và ghi không chặn đọc</b>.</p>',
          '<h2>Tránh Deadlock (Khóa chết) trong hệ thống thật</h2><p>Deadlock xảy ra khi Tx A giữ khóa tài khoản #1 và chờ #2, còn Tx B giữ #2 và chờ #1. Cách phòng kinh điển nhất: <b>mọi giao dịch luôn khóa dòng theo thứ tự ID tăng dần cố định</b> (luôn <code>SELECT ... FOR UPDATE</code> tài khoản có <code>id</code> nhỏ trước, lớn sau) và giữ thời gian giao dịch thật ngắn (không gọi API mạng ở giữa giao dịch!).</p>',
        ],
        tasks: [
          { ask: 'Viết giao dịch <code>BEGIN; ... COMMIT;</code> chuyển <code>150000</code> từ tài khoản <code>id = 1</code> sang <code>id = 2</code> trong bảng <code>tai_khoan</code> (đã khởi tạo sẵn Lan: 500.000, Huy: 300.000).', schema: BANK_SCHEMA, start: 'BEGIN;\n\nCOMMIT;', answer: 'BEGIN; UPDATE tai_khoan SET so_du = so_du - 150000 WHERE id = 1; UPDATE tai_khoan SET so_du = so_du + 150000 WHERE id = 2; COMMIT;', probe: 'SELECT id, so_du FROM tai_khoan ORDER BY id;', hint: 'Trừ 150000 cho id = 1 và cộng 150000 cho id = 2 trong cùng khối BEGIN ... COMMIT.' },
          { ask: 'Giao dịch mẫu đang lỡ chạy <code>DELETE FROM chi_tiet;</code>. Hãy bọc lệnh xóa nhầm đó bằng <code>SAVEPOINT an_toan;</code> và <code>ROLLBACK TO an_toan;</code> để cứu nguyên bảng <code>chi_tiet</code> trong khi vẫn giữ lệnh cập nhật <code>thanh_pho = \'Đà Lạt\'</code> cho khách <code>id = 5</code>.', start: "BEGIN;\nUPDATE khach SET thanh_pho = 'Đà Lạt' WHERE id = 5;\nDELETE FROM chi_tiet;\nCOMMIT;", answer: "BEGIN; UPDATE khach SET thanh_pho = 'Đà Lạt' WHERE id = 5; SAVEPOINT an_toan; DELETE FROM chi_tiet; ROLLBACK TO an_toan; COMMIT;", probe: "SELECT (SELECT thanh_pho FROM khach WHERE id = 5) AS tp_thu, (SELECT COUNT(*) FROM chi_tiet) AS so_ct;", hint: 'SAVEPOINT an_toan; → DELETE FROM chi_tiet; → ROLLBACK TO an_toan; → COMMIT;' },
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
          kind: 'db-sql',
          id: 'db-sql-index',
          sim: 'db-index',
          title: 'Phòng Lab SQL: Đánh B+Tree Index, Composite & Covering Index thật trên SQLite',
          lead: 'Tự viết lệnh CREATE INDEX và để SQLite EXPLAIN QUERY PLAN chấm trực tiếp xem truy vấn đã đạt SEARCH / COVERING INDEX chưa; hoặc bật tab Mô phỏng 1M dòng.',
          challenges: [
            {
              title: 'Tạo Single-Column Index loại bỏ Full Table Scan',
              level: 'Cơ bản',
              ask: 'Tạo chỉ mục tên <code>idx_khach_tp</code> trên cột <code>thanh_pho</code> của bảng <code>khach</code> để câu <code>SELECT id, ten FROM khach WHERE thanh_pho = \'Huế\'</code> chuyển từ <code>SCAN</code> sang <code>SEARCH USING INDEX</code>.',
              start: 'CREATE INDEX ',
              answer: 'CREATE INDEX idx_khach_tp ON khach(thanh_pho);',
              probe: "EXPLAIN QUERY PLAN SELECT id, ten FROM khach WHERE thanh_pho = 'Huế';",
              hint: 'CREATE INDEX idx_khach_tp ON khach(thanh_pho);',
            },
            {
              title: 'Composite Index theo quy tắc Equality First, Range Second',
              level: 'Trung bình',
              ask: 'Tạo index ghép tên <code>idx_don_khach_ngay</code> trên bảng <code>don</code> theo đúng thứ tự cột <code>(khach_id, ngay)</code> cho truy vấn <code>WHERE khach_id = 1 AND ngay &gt;= \'2026-11-01\'</code>.',
              start: 'CREATE INDEX ',
              answer: 'CREATE INDEX idx_don_khach_ngay ON don(khach_id, ngay);',
              probe: "EXPLAIN QUERY PLAN SELECT id, ngay FROM don WHERE khach_id = 1 AND ngay >= '2026-11-01';",
              hint: 'Đặt cột so sánh bằng (khach_id) trước, cột khoảng (ngay) sau: ON don(khach_id, ngay).',
            },
            {
              title: 'Covering Index (Index-Only Scan) 3 cột',
              level: 'Nâng cao',
              ask: 'Tạo Covering Index tên <code>idx_mon_loai_gia_ten</code> trên bảng <code>mon(loai, gia, ten)</code> sao cho câu <code>SELECT ten, gia FROM mon WHERE loai = \'đồ uống\' AND gia &gt;= 25000</code> chạy hoàn toàn bằng <code>COVERING INDEX</code> không cần đọc vào bảng chính.',
              start: 'CREATE INDEX ',
              answer: 'CREATE INDEX idx_mon_loai_gia_ten ON mon(loai, gia, ten);',
              probe: "EXPLAIN QUERY PLAN SELECT ten, gia FROM mon WHERE loai = 'đồ uống' AND gia >= 25000;",
              hint: 'Đưa đủ 3 cột theo thứ tự bằng → khoảng → cột SELECT: ON mon(loai, gia, ten).',
            },
          ],
        },
        body: [
          '<h2>B+Tree hoạt động ra sao trên đĩa?</h2><p>CSDL lưu dữ liệu theo từng <b>trang (page) 4–16 KB</b> trong bộ nhớ đệm (Buffer Pool). Một chỉ mục <b>B+Tree</b> là cây tự cân bằng bậc cao: mỗi nút chứa hàng trăm khóa nên bảng 10 triệu dòng cũng chỉ sâu 3–4 tầng — tìm một bản ghi chỉ tốn 3–4 lần đọc trang (<code>O(log N)</code>). Các nút lá còn nối liền nhau như danh sách liên kết, giúp truy vấn khoảng (<code>BETWEEN</code>, <code>&gt;=</code>) và <code>ORDER BY</code> lướt cực nhanh.</p>',
          '<h2>Ba quy tắc vàng (*Use The Index, Luke!*)</h2><ol><li><b>Leftmost Prefix Rule:</b> Index ghép <code>(khach_id, ngay)</code> hỗ trợ lọc theo <code>khach_id</code> hoặc <code>(khach_id, ngay)</code>, nhưng <b>vô dụng</b> nếu chỉ lọc theo <code>ngay</code>.</li><li><b>Equality First, Range Second:</b> đặt cột so sánh bằng (<code>=</code>, <code>IN</code>) đứng trước cột so sánh khoảng (<code>&gt;=</code>, <code>BETWEEN</code>).</li><li><b>Covering Index (Index-Only Scan):</b> khi mọi cột trong <code>SELECT</code> và <code>WHERE</code> đều nằm gọn trong index, CSDL trả kết quả từ ngay nút lá index mà <b>không cần chạm vào bảng chính</b>!</li></ol><p>Chạy thử <code>EXPLAIN QUERY PLAN</code> để thấy sự khác biệt giữa <code>SCAN</code>, <code>SEARCH USING INDEX</code> và <code>COVERING INDEX</code>:</p>',
          { run: "EXPLAIN QUERY PLAN SELECT ngay FROM don WHERE khach_id = 1;\nCREATE INDEX idx_don_khach_ngay ON don(khach_id, ngay);\nEXPLAIN QUERY PLAN SELECT ngay FROM don WHERE khach_id = 1;" },
          '<h2>Đừng đánh index bừa bãi & Cạm bẫy mất tính Sargable</h2><p>Mỗi lệnh <code>INSERT/UPDATE/DELETE</code> phải cập nhật mọi index trên bảng đó, nên thừa index làm chậm lệnh ghi và tốn RAM. Ngoài ra, tuyệt đối tránh bọc hàm lên cột đã đánh index (<code>WHERE LOWER(ten) = ...</code>, <code>WHERE SUBSTR(ngay,1,7) = ...</code>) hay <code>LIKE \'%trà%\'</code> mở đầu bằng dấu <code>%</code> vì B+Tree không tra được.</p>',
        ],
        tasks: [
          { ask: 'Tạo một <b>Covering Index</b> tên <code>idx_mon_loai_gia</code> trên bảng <code>mon</code> theo hai cột <code>(loai, gia)</code> để truy vấn lọc theo <code>loai</code> và lấy <code>gia</code> chạy bằng <code>COVERING INDEX</code>.', start: 'CREATE INDEX ', answer: 'CREATE INDEX idx_mon_loai_gia ON mon(loai, gia);', probe: "EXPLAIN QUERY PLAN SELECT gia FROM mon WHERE loai = 'đồ uống' AND gia >= 20000;", hint: 'CREATE INDEX idx_mon_loai_gia ON mon(loai, gia); (đặt cột bằng loai trước, cột khoảng gia sau).' },
          { ask: 'Viết lại câu lọc đơn tháng 11/2026 từ dạng mất index <code>WHERE SUBSTR(ngay, 1, 7) = \'2026-11\'</code> sang dạng <b>Sargable</b> dùng so sánh khoảng trên cột <code>ngay</code>: lấy <code>id, ngay</code> từ bảng <code>don</code>, xếp theo <code>id</code>.', start: 'SELECT id, ngay\nFROM don\nWHERE ', answer: "SELECT id, ngay FROM don WHERE ngay >= '2026-11-01' AND ngay < '2026-12-01' ORDER BY id;", hint: "Viết ngay >= '2026-11-01' AND ngay < '2026-12-01' thay vì bọc hàm SUBSTR lên cột ngay." },
        ],
      },
      {
        id: 'toi-uu',
        title: 'Đọc EXPLAIN, Sửa lỗi N+1 Query & Phân trang Keyset (Cursor)',
        lead: 'Biết viết SQL chạy đúng mới là bước một. Kỹ sư backend cần nhận diện truy vấn N+1, tránh bẫy OFFSET sâu và xóa bước sắp xếp tạm (TEMP B-TREE) bằng EXPLAIN.',
        lab: {
          kind: 'db-sql',
          id: 'db-sql-toi-uu',
          title: 'Phòng Lab SQL: Khử N+1 Query, Xóa TEMP B-TREE & Keyset đa cột',
          lead: 'Tối ưu 3 mẫu truy vấn backend hay gây chậm sản xuất nhất trực tiếp trên SQLite.',
          challenges: [
            {
              title: 'Gom N+1 Query thành 1 câu JOIN duy nhất',
              level: 'Cơ bản',
              ask: 'Thay vì chạy 1 query lấy danh sách đơn rồi N query lẻ lấy tên khách và tổng số lượng món, hãy viết <b>1 câu SQL duy nhất</b> trả về <code>d.id</code>, <code>k.ten</code>, <code>d.ngay</code> và <code>SUM(c.so_luong) AS tong_mon</code>, xếp theo <code>d.id</code>.',
              start: 'SELECT d.id, k.ten, d.ngay, \nFROM don d\nJOIN ',
              answer: 'SELECT d.id, k.ten, d.ngay, SUM(c.so_luong) AS tong_mon FROM don d JOIN khach k ON k.id = d.khach_id JOIN chi_tiet c ON c.don_id = d.id GROUP BY d.id ORDER BY d.id;',
              hint: 'JOIN khach và chi_tiet rồi GROUP BY d.id ORDER BY d.id.',
            },
            {
              title: 'Xóa USE TEMP B-TREE FOR ORDER BY bằng Index',
              level: 'Trung bình',
              ask: 'Tạo chỉ mục tên <code>idx_don_k_ngay_desc</code> trên <code>don(khach_id, ngay DESC)</code> để câu <code>SELECT id, ngay FROM don WHERE khach_id = 1 ORDER BY ngay DESC</code> đọc thẳng theo thứ tự B+Tree mà không còn bước sắp xếp tạm.',
              start: 'CREATE INDEX ',
              answer: 'CREATE INDEX idx_don_k_ngay_desc ON don(khach_id, ngay DESC);',
              probe: 'EXPLAIN QUERY PLAN SELECT id, ngay FROM don WHERE khach_id = 1 ORDER BY ngay DESC;',
              hint: 'CREATE INDEX idx_don_k_ngay_desc ON don(khach_id, ngay DESC);',
            },
            {
              title: 'Keyset Pagination đa cột (gia DESC, id ASC)',
              level: 'Nâng cao',
              ask: 'Bảng <code>mon</code> đang phân trang theo <code>ORDER BY gia DESC, id ASC</code>. Biết trang 1 kết thúc ở con trỏ <code>(gia = 30000, id = 5)</code>, viết câu <b>Keyset Pagination</b> (không dùng <code>OFFSET</code>) lấy 2 món của trang 2: <code>id, ten, gia</code>.',
              start: 'SELECT id, ten, gia\nFROM mon\nWHERE \nORDER BY gia DESC, id ASC\nLIMIT 2;',
              answer: 'SELECT id, ten, gia FROM mon WHERE gia < 30000 OR (gia = 30000 AND id > 5) ORDER BY gia DESC, id ASC LIMIT 2;',
              hint: 'Điều kiện con trỏ 2 cột: WHERE gia < 30000 OR (gia = 30000 AND id > 5).',
            },
          ],
        },
        body: [
          '<h2>Lỗi kinh điển N+1 Query trong Backend / ORM</h2><p>Rất nhiều web chậm chỉ vì vòng lặp gọi CSDL kiểu này: <b>1 câu</b> lấy 100 đơn hàng, rồi trong vòng <code>for</code> chạy thêm <b>100 câu</b> <code>SELECT * FROM khach WHERE id = ?</code> → tổng 101 chuyến mạng round-trip! Cách sửa: gom thành <b>1 câu <code>JOIN</code></b> hoặc <b>2 câu</b> (1 lấy đơn, 1 lấy tất cả khách bằng <code>WHERE id IN (...)</code>).</p>',
          '<h2>Phân trang OFFSET vs Keyset (Cursor) Pagination</h2><p>Khi người dùng lướt tới trang 5.000, câu <code>LIMIT 20 OFFSET 100000</code> vẫn buộc CSDL đọc và đếm bỏ đi 100.000 dòng đầu rồi mới trả về 20 dòng → càng về sau càng chậm tuyến tính <code>O(N)</code>! Thay vào đó, <b>Keyset Pagination</b> nhớ lại khóa cuối của trang trước (<code>WHERE id &gt; :last_id ORDER BY id LIMIT 20</code>) để nhảy thẳng bằng B+Tree trong <code>O(log N)</code> bất kể trang thứ mấy.</p>',
          { run: '-- Giả sử trang 1 vừa trả về tới don.id = 2, lấy 2 đơn kế tiếp bằng Keyset:\nSELECT id, khach_id, ngay\nFROM don\nWHERE id > 2\nORDER BY id\nLIMIT 2;' },
          '<h2>Xóa USE TEMP B-TREE FOR ORDER BY</h2><p>Khi <code>EXPLAIN QUERY PLAN</code> báo <code>USE TEMP B-TREE FOR ORDER BY</code>, CSDL đang phải tạo cây tạm để sắp xếp toàn bộ kết quả. Thêm đúng index có cột sắp xếp ở cuối giúp trả dòng đã xếp sẵn theo thứ tự B+Tree:</p>',
          { run: "EXPLAIN QUERY PLAN SELECT id, ngay FROM don WHERE khach_id = 1 ORDER BY ngay DESC;\nCREATE INDEX idx_don_k_ngay ON don(khach_id, ngay DESC);\nEXPLAIN QUERY PLAN SELECT id, ngay FROM don WHERE khach_id = 1 ORDER BY ngay DESC;" },
        ],
        tasks: [
          { ask: 'Áp dụng <b>Keyset Pagination</b> trên bảng <code>don</code>: lấy 3 đơn kế tiếp có <code>id &gt; 2</code>, kèm <code>ten</code> khách (<code>d.id</code>, <code>k.ten</code>, <code>d.ngay</code>), sắp xếp theo <code>d.id</code> tăng dần.', start: 'SELECT d.id, k.ten, d.ngay\nFROM don d\nJOIN khach k ON k.id = d.khach_id\n', answer: 'SELECT d.id, k.ten, d.ngay FROM don d JOIN khach k ON k.id = d.khach_id WHERE d.id > 2 ORDER BY d.id LIMIT 3;', hint: 'Dùng WHERE d.id > 2 ORDER BY d.id LIMIT 3 (không dùng OFFSET).' },
          { ask: 'Thay vì <code>COUNT(*)</code> đếm hết mọi đơn, hãy dùng <code>SELECT EXISTS(...) AS co_don</code> để kiểm tra nhanh khách <code>khach_id = 4</code> có từng đặt đơn hay chưa (trả về <code>1</code> hoặc <code>0</code>).', start: 'SELECT EXISTS(\n  \n) AS co_don;', answer: 'SELECT EXISTS(SELECT 1 FROM don WHERE khach_id = 4) AS co_don;', hint: 'SELECT EXISTS(SELECT 1 FROM don WHERE khach_id = 4) AS co_don;' },
        ],
      },
      {
        id: 'sql-nosql',
        title: 'SQL vs NoSQL, B+Tree vs LSM-Tree & JSON trong SQL Hiện đại',
        lead: 'Không có một CSDL duy nhất hoàn hảo cho mọi bài toán. Hiểu sự đánh đổi giữa B+Tree và LSM-Tree, 5 họ CSDL (DDIA) và thực hành truy vấn dữ liệu JSON (Document-in-SQL) ngay trong SQLite.',
        lab: {
          kind: 'db-sql',
          id: 'db-sql-nosql',
          title: 'Phòng Lab SQL: Truy vấn Document JSON (json_extract · json_object · json_each)',
          lead: 'Thực hành xử lý dữ liệu bán cấu trúc JSON trực tiếp trong SQL giống PostgreSQL JSONB / SQLite JSON1.',
          challenges: [
            {
              title: 'Lọc bản ghi JSON bằng json_extract()',
              level: 'Cơ bản',
              ask: 'Trên bảng bổ sung <code>ho_so_json(id, data)</code>, dùng <code>json_extract()</code> lấy <code>id</code>, <code>ten</code> (<code>$.ten</code>) và <code>diem</code> (<code>$.diem</code>) của những khách có hạng <code>$.hang = \'VIP\'</code>, xếp theo <code>id</code>.',
              schema: JSON_PROFILE_SCHEMA,
              extraTables: preview(JSON_PROFILE_SCHEMA),
              start: "SELECT id,\n  json_extract(data, '$.ten') AS ten,\n  \nFROM ho_so_json\nWHERE ",
              answer: "SELECT id, json_extract(data, '$.ten') AS ten, json_extract(data, '$.diem') AS diem FROM ho_so_json WHERE json_extract(data, '$.hang') = 'VIP' ORDER BY id;",
              hint: "Dùng json_extract(data, '$.hang') = 'VIP' trong WHERE và json_extract(data, '$.diem') trong SELECT.",
            },
            {
              title: 'Đóng gói bản ghi quan hệ thành JSON API bằng json_object()',
              level: 'Trung bình',
              ask: 'Từ bảng <code>mon</code>, lấy <code>id</code> và cột <code>payload</code> dạng chuỗi JSON gồm đúng 3 khóa theo thứ tự <code>\'ten\'</code>, <code>\'gia\'</code> cho các món thuộc <code>loai = \'đồ ăn\'</code>, xếp theo <code>id</code>.',
              start: "SELECT id,\n  json_object(\n    \n  ) AS payload\nFROM mon\nWHERE ",
              answer: "SELECT id, json_object('ten', ten, 'gia', gia) AS payload FROM mon WHERE loai = 'đồ ăn' ORDER BY id;",
              hint: "json_object('ten', ten, 'gia', gia) AS payload WHERE loai = 'đồ ăn' ORDER BY id.",
            },
            {
              title: 'Bung mảng JSON thành dòng quan hệ bằng json_each()',
              level: 'Nâng cao',
              ask: 'Trên bảng bổ sung <code>don_json(don_id, items)</code> lưu mảng JSON các món, hãy <code>JOIN json_each(don_json.items) AS j</code> để đếm số lần xuất hiện của từng tên món (<code>j.value AS ten_mon</code>, <code>COUNT(*) AS so_lan</code>), xếp theo <code>so_lan DESC, ten_mon ASC</code>.',
              schema: JSON_ORDER_SCHEMA,
              extraTables: preview(JSON_ORDER_SCHEMA),
              start: 'SELECT j.value AS ten_mon, COUNT(*) AS so_lan\nFROM don_json\nJOIN json_each(',
              answer: 'SELECT j.value AS ten_mon, COUNT(*) AS so_lan FROM don_json JOIN json_each(don_json.items) AS j GROUP BY j.value ORDER BY so_lan DESC, ten_mon ASC;',
              hint: 'JOIN json_each(don_json.items) AS j rồi GROUP BY j.value ORDER BY so_lan DESC, ten_mon ASC.',
            },
          ],
        },
        body: [
          '<h2>Hai động cơ lưu trữ nền tảng: B+Tree vs LSM-Tree</h2><div class="prose-table"><table><thead><tr><th>Tiêu chí</th><th>B+Tree (PostgreSQL, MySQL InnoDB, SQLite)</th><th>LSM-Tree + SSTable (RocksDB, Cassandra)</th></tr></thead><tbody><tr><td><b>Cách ghi</b></td><td>Cập nhật trực tiếp tại chỗ (in-place) vào các trang 4–16 KB</td><td>Ghi nối tiếp vào MemTable (RAM) rồi xả tuần tự thành tệp bất biến (SSTable)</td></tr><tr><td><b>Thế mạnh</b></td><td>Đọc điểm &amp; quét khoảng rất ổn định, dễ khóa giao dịch ACID</td><td>Thông lượng ghi cực cao (ghi tuần tự trên đĩa), nén dung lượng tốt</td></tr><tr><td><b>Đánh đổi</b></td><td>Ghi ngẫu nhiên phân mảnh nhiều hơn</td><td>Đọc có thể phải kiểm tra nhiều tầng SSTable (dùng Bloom Filter giảm chi phí) + tốn CPU compaction nền</td></tr></tbody></table></div>',
          '<h2>Ma trận 5 họ CSDL theo Designing Data-Intensive Applications (DDIA)</h2><div class="prose-table"><table><thead><tr><th>Họ CSDL</th><th>Đại diện</th><th>Mô hình dữ liệu</th><th>Khi nào nên chọn</th></tr></thead><tbody><tr><td><b>Relational (SQL)</b></td><td>PostgreSQL, MySQL, SQLite</td><td>Bảng chuẩn hóa + Khóa ngoại</td><td>Giao dịch tài chính, nhiều quan hệ N–N, cần ACID chặt và truy vấn linh hoạt</td></tr><tr><td><b>Document</b></td><td>MongoDB, CouchDB</td><td>Tài liệu JSON/BSON lồng nhau</td><td>Dữ liệu dạng cây tự chứa (hồ sơ, CMS, catalog sản phẩm), schema thay đổi nhanh</td></tr><tr><td><b>Key-Value</b></td><td>Redis, DynamoDB</td><td>Khóa → Giá trị (RAM/SSD)</td><td>Cache tốc độ dưới 1ms, session đăng nhập, rate limiter, giỏ hàng tạm</td></tr><tr><td><b>Wide-Column</b></td><td>Cassandra, ScyllaDB</td><td>Row Key → Cột theo mốc thời gian</td><td>Ghi khổng lồ IoT, log sự kiện, dữ liệu chuỗi thời gian đa trung tâm</td></tr><tr><td><b>Graph</b></td><td>Neo4j</td><td>Nút (Node) &amp; Cạnh (Edge)</td><td>Mạng xã hội nhiều bậc ("bạn của bạn"), phát hiện vòng gian lận, gợi ý liên kết sâu</td></tr></tbody></table></div><p><b>Ranh giới hiện đại (Polyglot Persistence):</b> các hệ SQL ngày nay như PostgreSQL (<code>JSONB</code>) hay SQLite (<code>json_extract</code>, <code>json_each</code>, <code>json_group_array</code>) đều lưu và truy vấn được JSON ngay cạnh bảng quan hệ — bạn không cần vội sang NoSQL chỉ vì có vài trường linh hoạt! Chạy thử hàm JSON ngay trong SQLite:</p>',
          { run: "SELECT ten,\n  json_object('id', id, 'loai', loai, 'gia', gia) AS goi_json,\n  json_extract(json_object('gia', gia, 'thue', gia * 0.1), '$.thue') AS thue_vat\nFROM mon\nORDER BY id;" },
        ],
        tasks: [
          { ask: 'Trên bảng <code>san_pham_json(id, info)</code> (đã nạp sẵn dữ liệu JSON gồm <code>ten</code>, <code>gia</code>, <code>con_hang</code>), lọc các sản phẩm còn hàng (<code>$.con_hang = 1</code>) và có <code>$.gia &lt;= 30000</code>: trả về <code>id</code> và <code>ten</code> (<code>$.ten</code>), xếp theo <code>id</code>.', schema: JSON_PROD_SCHEMA, start: "SELECT id, json_extract(info, '$.ten') AS ten\nFROM san_pham_json\nWHERE ", answer: "SELECT id, json_extract(info, '$.ten') AS ten FROM san_pham_json WHERE json_extract(info, '$.con_hang') = 1 AND json_extract(info, '$.gia') <= 30000 ORDER BY id;", hint: "WHERE json_extract(info, '$.con_hang') = 1 AND json_extract(info, '$.gia') <= 30000 ORDER BY id;" },
          { ask: 'Gom tên các món trong bảng <code>mon</code> thành mảng JSON theo từng <code>loai</code> bằng <code>json_group_array(ten)</code>: trả về <code>loai</code> và <code>ds_mon</code>, xếp theo <code>loai</code> tăng dần (giữ đúng thứ tự <code>id</code> trong mỗi mảng).', start: 'WITH sap_xep AS (\n  SELECT loai, ten FROM mon ORDER BY id\n)\nSELECT loai, \nFROM sap_xep\nGROUP BY ', answer: 'WITH sap_xep AS (SELECT loai, ten FROM mon ORDER BY id) SELECT loai, json_group_array(ten) AS ds_mon FROM sap_xep GROUP BY loai ORDER BY loai;', hint: 'Dùng json_group_array(ten) AS ds_mon kết hợp GROUP BY loai ORDER BY loai.' },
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
  text: 'Bài bản từ mô hình quan hệ, SQL nâng cao (JOIN, CTE đệ quy, Window Functions), chuẩn hóa 1NF–3NF, ACID/MVCC tới B+Tree Index, EXPLAIN và SQL/JSON — 100% thực hành viết code SQL chấm tự động.',
  need: 'Không bắt buộc biết lập trình, nhưng nên xong Cơ sở lập trình trước.',
  groups: GROUPS,
  lessons: GROUPS.flatMap(g => g.lessons),
};
