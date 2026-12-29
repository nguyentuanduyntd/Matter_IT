export default {
  id: 'he-dieu-hanh', title: 'Hệ điều hành', lang: 'Thực hành OS',
  text: 'Chuyện gì xảy ra bên dưới chương trình của bạn: tiến trình, lập lịch CPU, khóa đồng bộ và bộ nhớ ảo.',
  need: 'Nên học trước: Cấu trúc dữ liệu và giải thuật.',
  lessons: [
    {
      id: 'tien-trinh', title: 'Tiến trình và luồng',
      lead: 'Máy có 8 nhân nhưng đang chạy 300 chương trình. Hệ điều hành chia thời gian nhanh tới mức bạn tưởng chúng chạy cùng lúc.',
      body: [
        '<h2>Tiến trình có nhà riêng, luồng ở chung nhà</h2><ul><li><b>Tiến trình (Process):</b> là chương trình đang chạy, có không gian địa chỉ bộ nhớ riêng biệt. Tiến trình này sập không làm kéo sập tiến trình khác.</li><li><b>Luồng (Thread):</b> nằm bên trong tiến trình và <b>dùng chung bộ nhớ</b> (Heap, biến toàn cục), chỉ có Stack và thanh ghi riêng. Tạo nhanh, trao đổi dữ liệu gọn, nhưng dễ giẫm chân nhau nếu không khóa.</li></ul><p>Trình duyệt hiện đại tách mỗi tab sang tiến trình riêng để một trang web treo không kéo đơ cả cửa sổ — đánh đổi lại là tốn RAM hơn.</p><h2>Ba trạng thái vòng đời</h2><p><b>Đang chạy (Running)</b> trên nhân CPU, <b>Sẵn sàng (Ready)</b> chờ trong hàng đợi tới lượt, hoặc <b>Bị chặn (Blocked/Waiting)</b> vì đang đợi đọc đĩa hay nhận gói tin mạng. Khi bị chặn, tiến trình trả lại CPU ngay để việc khác chạy.</p><h2>Việc nặng CPU (CPU-bound) và việc nặng chờ (I/O-bound)</h2><p>Nén video, mã hóa là <b>CPU-bound</b>: mở nhiều luồng hơn số nhân CPU vật lý cũng không chạy nhanh hơn. Gọi 100 API hay đọc 100 tệp là <b>I/O-bound</b>: chạy đồng thời bằng nhiều luồng hoặc I/O bất đồng bộ (<code>async</code> / event loop) nhanh hơn làm tuần tự gấp hàng chục lần.</p>',
      ],
      drills: [
        {
          ask: 'Phân loại mô hình thực thi và tài nguyên dùng chung cho 3 tình huống hệ điều hành thực tế:',
          fields: [
            { label: 'Hai luồng (Thread) nằm trong cùng một tiến trình chia sẻ phần nào?', options: ['Bộ nhớ Heap của tiến trình', 'Hoàn toàn tách biệt không chung bộ nhớ'], answer: 'Bộ nhớ Heap của tiến trình', why: 'Các luồng chung Heap nên trao đổi nhanh nhưng cần khóa khi cùng ghi.' },
            { label: 'Chương trình cần gọi 50 API bên ngoài (mỗi API chờ mạng 1 giây) thuộc loại nào?', options: ['CPU-bound (nặng tính toán)', 'I/O-bound (nặng chờ đợi)'], answer: 'I/O-bound (nặng chờ đợi)', why: 'Thời gian nằm ở chờ mạng -> dùng nhiều luồng hoặc async rút tổng thời gian xuống gần 1 giây.' },
            { label: 'Vì sao trình duyệt mở mỗi tab trong một Tiến trình (Process) riêng thay vì gộp chung 1 tiến trình?', options: ['Cô lập lỗi: 1 tab treo hoặc crash không kéo sập cả trình duyệt', 'Để tiết kiệm RAM tối đa'], answer: 'Cô lập lỗi: 1 tab treo hoặc crash không kéo sập cả trình duyệt', why: 'Process có không gian bộ nhớ riêng nên cách ly sự cố, đổi lại tốn RAM hơn.' },
          ],
          hint: 'Process cách ly bộ nhớ, Thread dùng chung Heap; chờ mạng/đĩa là I/O-bound, nén video/mã hóa là CPU-bound.',
        },
      ],
    },
    {
      id: 'lap-lich', title: 'Lập lịch CPU',
      lead: 'Nhiều việc, ít nhân. Ai chạy trước, chạy bao lâu? Mỗi thuật toán chia CPU đều có nhóm việc được lợi và nhóm việc phải chờ.',
      lab: {
        kind: 'os-sched',
        title: 'Mô phỏng Lập lịch CPU (FCFS · SJF · Round-Robin)',
        lead: 'Chuyển giữa 3 thuật toán và kéo thanh Quantum q để xem biểu đồ Gantt cùng thời gian chờ trung bình thay đổi ngay lập tức.',
      },
      body: [
        '<h2>Tới trước làm trước (FCFS)</h2><p>Đơn giản, công bằng theo thứ tự đến. Nhưng nếu một việc rất dài (24 giây) đứng đầu hàng, tất cả các việc ngắn phía sau (3 giây, 3 giây) đều phải đứng chờ mòn mỏi (hiệu ứng đoàn xe — <b>Convoy Effect</b>).</p><h2>Ngắn trước (SJF — Shortest Job First)</h2><p>Cho thời gian chờ trung bình nhỏ nhất về mặt toán học. Nhược điểm thực tế: hệ điều hành khó đoán trước chính xác một chương trình chạy bao lâu, và các việc dài có thể bị việc ngắn chen mãi không tới lượt (<b>đói CPU — Starvation</b>).</p><h2>Xoay vòng (Round-Robin)</h2><p>Mỗi việc được cấp một lát thời gian ngắn gọi là <b>Quantum (q)</b>; chạy hết lượt mà chưa xong thì quay về cuối hàng đợi. Không ai phải chờ quá lâu nên máy tính cá nhân và điện thoại phản hồi mượt. Nếu <code>q</code> quá nhỏ thì tốn công chuyển ngữ cảnh (context switch); <code>q</code> quá lớn thì lại trở thành FCFS.</p>',
      ],
      drills: [
        {
          ask: 'Cho 3 việc vào hàng đợi cùng lúc t = 0: <code>A (5 ms)</code>, <code>B (2 ms)</code>, <code>C (3 ms)</code>. Tính thời điểm hoàn thành của từng việc khi dùng <b>Round-Robin với quantum q = 2 ms</b>:',
          fields: [
            { label: 'Việc B xong ở thời điểm nào (ms)?', placeholder: 'Số nguyên', answer: '4', why: '0–2: A còn 3; 2–4: B chạy 2 ms và xong ở t = 4.' },
            { label: 'Việc C xong ở thời điểm nào (ms)?', placeholder: 'Số nguyên', answer: '9', why: '4–6: C còn 1; 6–8: A còn 1; 8–9: C chạy nốt 1 ms -> xong ở t = 9.' },
            { label: 'Việc A xong ở thời điểm nào (ms)?', placeholder: 'Số nguyên', answer: '10', why: '9–10: A chạy nốt 1 ms cuối -> xong ở t = 10.' },
          ],
          hint: 'Viết lần lượt các lát thời gian: A(2) -> B(2, xong!) -> C(2) -> A(2) -> C(1, xong!) -> A(1, xong!).',
        },
      ],
    },
    {
      id: 'dong-bo', title: 'Tranh chấp, Khóa và Deadlock',
      lead: 'Hai luồng cùng rút tiền từ một tài khoản ở cùng một giây. Đọc riêng thì từng bước đều đúng, chạy song song không khóa lại mất tiền.',
      lab: {
        kind: 'os-race',
        title: 'Mô phỏng Tranh chấp dữ liệu (Race Condition) & Khóa Mutex',
        lead: 'Bật/tắt khóa Mutex để xem hai luồng rút 100 và 200 từ số dư 500 cho ra kết quả khác nhau thế nào.',
      },
      body: [
        '<h2>Một phép trừ thật ra gồm ba bước của CPU</h2><p>Thao tác trừ <code>100</code> vào số dư gồm 3 lệnh máy riêng: <b>đọc</b> giá trị từ RAM → <b>trừ</b> trong thanh ghi → <b>ghi</b> lại vào RAM. Hệ điều hành có thể cắt ngang chuyển sang luồng khác đúng lúc hai luồng cùng đọc <code>500</code> — dẫn đến một lần trừ bị ghi đè mất. Lỗi này gọi là <b>tranh chấp (Race Condition)</b>.</p><h2>Khóa (Mutex / Lock)</h2><p>Đoạn truy cập tài nguyên dùng chung gọi là <b>miền găng (Critical Section)</b>. Luồng nào muốn vào phải lấy khóa; luồng khác phải chờ tới khi khóa được trả. Nguyên tắc sống còn: <b>giữ khóa càng ngắn càng tốt</b> — tuyệt đối không gọi mạng hay đọc đĩa lâu trong lúc đang ôm khóa.</p><h2>Bốn điều kiện gây Khóa chết (Deadlock)</h2><p>Tiến trình A ôm Khóa 1 chờ Khóa 2, tiến trình B ôm Khóa 2 chờ Khóa 1 — cả hai treo vĩnh viễn. Deadlock xảy ra khi đủ 4 điều kiện Coffman: <b>độc quyền (Mutual Exclusion)</b>, <b>giữ và chờ (Hold &amp; Wait)</b>, <b>không cưỡng đoạt (No Preemption)</b>, và <b>chờ vòng tròn (Circular Wait)</b>. Phá 1 điều kiện là hết — cách thực tế nhất: <b>mọi luồng luôn xin các khóa theo cùng một thứ tự cố định</b>.</p>',
      ],
      drills: [
        {
          ask: 'Cho hai đồ thị chờ tài nguyên dưới đây. Xác định trường hợp nào dính <b>Deadlock</b> (có vòng tròn chờ nhau):',
          context: 'Hệ thống 1: A đợi B, B đợi C, C đợi A\nHệ thống 2: A đợi B, B đợi C, D đợi B',
          fields: [
            { label: 'Hệ thống 1 có xảy ra Deadlock không?', options: ['Có Deadlock', 'Không Deadlock'], answer: 'Có Deadlock', why: 'Tạo thành chu trình khép kín A -> B -> C -> A nên không ai nhúc nhích được.' },
            { label: 'Hệ thống 2 có xảy ra Deadlock không?', options: ['Có Deadlock', 'Không Deadlock'], answer: 'Không Deadlock', why: 'C không đợi ai nên C xong trước, rồi tới B, rồi A và D lần lượt xong.' },
          ],
          hint: 'Đi theo mũi tên "đợi" từ từng tiến trình: hễ quay lại gặp chính nó là có chu trình Deadlock.',
        },
      ],
    },
    {
      id: 'bo-nho', title: 'Bộ nhớ ảo và Thay trang',
      lead: 'Máy 8 GB RAM vẫn mở được 12 GB chương trình. Hệ điều hành chia bộ nhớ thành từng trang nhỏ và chỉ giữ trong RAM những trang đang cần.',
      lab: {
        kind: 'os-paging',
        title: 'Mô phỏng Thay trang RAM: FIFO vs LRU',
        lead: 'Kéo số khung RAM (2–4 khung) để so sánh số lỗi trang (Page Fault) giữa FIFO và LRU.',
      },
      body: [
        '<h2>Không gian địa chỉ ảo và Bảng trang (Page Table)</h2><p>Mỗi tiến trình đều thấy một vùng nhớ liên tục của riêng mình (địa chỉ ảo). Phần cứng MMU kết hợp <b>Bảng trang</b> ánh xạ địa chỉ ảo sang khung vật lý thật trong RAM. Nhờ vậy chương trình này không thể đọc trộm hay ghi đè RAM của chương trình khác.</p><p>Khi truy cập một trang chưa nằm trong RAM, xảy ra <b>lỗi trang (Page Fault)</b>: hệ điều hành tạm dừng tiến trình và nạp trang từ ổ đĩa lên RAM. Vì RAM nhanh hơn SSD hàng nghìn lần, thiếu RAM khiến máy phải liên tục hoán đổi trang giữa RAM và đĩa (<b>Thrashing</b>) làm máy ì hẳn.</p><h2>RAM đầy thì đẩy trang nào ra?</h2><ul><li><b>FIFO (Vào trước ra trước):</b> đuổi trang nạp vào sớm nhất, bất kể nó vẫn đang được dùng liên tục.</li><li><b>LRU (Ít dùng gần đây nhất):</b> đuổi trang lâu rồi không đụng tới, dựa trên nguyên lý cục bộ thời gian — thứ vừa dùng khả năng cao sắp dùng lại. Chính tư duy LRU này cũng là nền tảng của CPU cache và Redis cache.</li></ul>',
      ],
      drills: [
        {
          ask: 'Một máy có <b>3 khung RAM</b> (ban đầu trống) truy cập lần lượt chuỗi trang: <code>1, 2, 3, 1, 4, 1</code>. Tính số lỗi trang (Page Fault) với hai thuật toán:',
          fields: [
            { label: 'Số lỗi trang khi dùng FIFO', placeholder: 'Số nguyên', answer: '5', why: '1(lỗi), 2(lỗi), 3(lỗi), 1(trúng), 4(lỗi, đuổi 1), 1(lỗi, đuổi 2) -> tổng 5 lỗi.' },
            { label: 'Số lỗi trang khi dùng LRU', placeholder: 'Số nguyên', answer: '4', why: '1(lỗi), 2(lỗi), 3(lỗi), 1(trúng, 1 mới nhất), 4(lỗi, đuổi 2 cũ nhất), 1(trúng!) -> chỉ 4 lỗi.' },
          ],
          hint: 'Tới lượt đọc trang 4, FIFO đuổi trang 1 (vào sớm nhất), còn LRU đuổi trang 2 (vì trang 1 vừa được đọc ở bước ngay trước đó).',
        },
      ],
    },
  ],
};
