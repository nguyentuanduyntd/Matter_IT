# Quốc Lộ IT

Web học IT bằng tiếng Việt, từ cơ sở lập trình tới system design. HTML/CSS/JS thuần, không cần build.

Chạy thử (phải qua server, mở thẳng tệp sẽ không chạy):

    python -m http.server 4310

Kiểm tra sau khi sửa bài (cần Node và Python 3): `npm test`. Lệnh này chạy thật mọi code mẫu và lời giải bằng Python, SQL, JavaScript, các đề Git bằng `git-sim.js`, và báo nếu code cho sẵn đã đạt mà chưa cần làm gì.

Kiểm tra bộ mô phỏng Git đối chiếu từng bước với Git thật trên máy (cần cài Git): `npm run test:git` (chạy nhanh riêng một bài: `node test-git.mjs ba-noi`, xem Git thật in ra gì: `node test-git.mjs xem hoan-tac/3`).

Bản C++, C#, Java phải gửi tới godbolt.org nên không nằm trong `npm test`. Chạy khi sửa bài, từng ngôn ngữ một, chỉ những bài vừa sửa:

    node test-ngon-ngu.mjs java "co-so/ham|mang/ip" xem

Gửi dồn dập (khoảng 20 lượt cùng lúc) sẽ bị chặn vài phút.

| Tệp | Việc |
| --- | --- |
| `mon/*.js` | Nội dung từng môn. Thêm môn: viết một tệp như `mon/mang.js` rồi khai báo trong `mon/index.js` |
| `app.js` | Trang đầu, trang môn, trang bài, lưu tiến độ (localStorage) |
| `code.js` | Ô viết code, hiện kết quả chấm |
| `runner.js`, `worker.js`, `grader.py` | Chạy và chấm Python, SQL trong trình duyệt bằng Pyodide 0.29.3 tải từ jsDelivr |
| `compile.js` | Chạy JavaScript trong trình duyệt, gửi C++, C#, Java tới Compiler Explorer (godbolt.org) |
| `langs.js` | Đổi bài Python sang ngôn ngữ khác, dựng chương trình chấm, giải thích lỗi |
| `mon/ngon-ngu/*.txt` | Phần viết riêng cho JavaScript, C++, C#, Java |
| `design.js`, `board.js`, `sim.js` | Bảng vẽ kiến trúc và mô phỏng tải của môn System design |
| `git-sim.js`, `git-lab.js`, `mon/git-de.js` | Bộ mô phỏng Git chạy trên trình duyệt, giao diện terminal/đồ thị/bảng ba nơi và 38 đề thực hành + 12 câu luyện đọc của môn Git (`npm run test:git`) |
| `supabase.js`, `supabase/*.sql` | Đăng nhập, đồng bộ, bảng xếp hạng; bảng và quyền trong PostgreSQL (`schema.sql` rồi `bang-xep-hang.sql`). `test-dong-bo.mjs` thử đồng bộ bằng Supabase giả lập |

Chấm bài diễn ra hết trên máy người học, nên lời giải nằm trong mã nguồn trang. Hợp để tự học, không hợp để thi.

## Năm ngôn ngữ

Bài gốc trong `mon/*.js` viết bằng Python. Mỗi ngôn ngữ kia có một tệp chỉ chứa phần khác với bài gốc, còn lại lấy chữ chung và tự đổi tên hàm, tên biến, phép thử. Thêm bài mới thì thêm cả vào bốn tệp, `npm test` sẽ báo nếu thiếu.

    === mon/bai
    --- 0              đoạn thứ 0 của bài: chữ thì viết HTML, code mẫu thì viết code
    --- lead           câu mở đầu, nếu cần khác
    --- t0 start       bài tập 0: start, answer bắt buộc; ask, hint, tests nếu cần khác
    --- q0             câu hỏi 0: dòng đầu là câu hỏi, "- " lựa chọn, "* " đáp án đúng, dòng cuối là lý do

`tests` viết mỗi dòng một phép thử: `hàm(...) => kết quả JSON`, `throws hàm(...)`, hoặc `do lệnh;` để chuẩn bị. C++ và Java chỉ viết lệnh trong `main`; hàm đặt trước dòng `@main`, lớp Java đặt sau dòng `@class`.

Compiler Explorer là dịch vụ miễn phí của bên thứ ba, không cam kết luôn chạy và có giới hạn số lượt theo thời gian. Nếu có nhiều người học cùng lúc thì nên dựng máy biên dịch riêng, chỉ phải đổi địa chỉ trong `compile.js`.
