// Môn Hệ điều hành (Operating Systems): lộ trình 4 chặng · 12 bài · 12 phòng lab mô phỏng trực quan + bài thực hành chấm tự động.
// Biên soạn bài bản theo các nguồn kinh điển: OSTEP (Remzi & Andrea Arpaci-Dusseau), Silberschatz 10th ed., MIT 6.1810 (xv6), Linux Kernel Docs.

const GROUPS = [
  {
    title: 'Chặng 1 — Kiến trúc nhân, Tiến trình, Luồng & Lập lịch CPU',
    text: 'Ảo hóa CPU (OSTEP Part I): cơ chế bảo vệ User/Kernel Mode, System Call, vòng đời PCB, Process vs Thread và 5 thuật toán lập lịch từ FCFS tới MLFQ.',
    lessons: [
      {
        id: 'kien-truc-syscall',
        title: 'Kiến trúc OS, Chế độ User/Kernel và System Call',
        lead: 'Hệ điều hành không chạy thay chương trình của bạn mà đóng vai trò trọng tài: ảo hóa CPU/RAM, bảo vệ phần cứng qua hai chế độ đặc quyền và cấp quyền có kiểm soát qua System Call.',
        lab: {
          kind: 'os-syscall',
          title: 'Mô phỏng Chuyển chế độ Ring 3 ↔ Ring 0, Trap Table & Độ trễ Syscall',
          lead: 'Đi từng bước qua lệnh read(), fork() và Timer Interrupt để xem CPU nâng quyền lên Kernel Mode rồi quay về User Mode như thế nào.',
        },
        body: [
          `<h2>Ba trụ cột cốt lõi của Hệ điều hành (OSTEP)</h2>
<p>Theo giáo trình kinh điển <em>Operating Systems: Three Easy Pieces (OSTEP)</em>, toàn bộ nhiệm vụ của một hệ điều hành hiện đại xoay quanh đúng 3 mảnh ghép:</p>
<ul>
  <li><b>Ảo hóa (Virtualization):</b> biến 1 CPU thành hàng trăm CPU ảo (tiến trình) và biến 1 thanh RAM vật lý thành không gian bộ nhớ riêng biệt cho từng chương trình.</li>
  <li><b>Đồng thời (Concurrency):</b> cho nhiều luồng cùng truy cập dữ liệu dùng chung mà không hỏng trạng thái (Lock, Semaphore, Deadlock).</li>
  <li><b>Bền vững (Persistence):</b> quản lý ổ đĩa HDD/SSD, cấu trúc tệp tin (Inode) và phục hồi dữ liệu an toàn khi mất điện (Journaling).</li>
</ul>
<h2>Chế độ kép (Dual-Mode) &amp; Thực thi trực tiếp có giới hạn (LDE)</h2>
<p>Nếu ứng dụng thường được quyền chạm thẳng vào ổ đĩa hay bộ nhớ của chương trình khác, chỉ một lỗi nhỏ (hoặc mã độc) có thể làm sập cả máy. Phần cứng CPU (x86_64, ARM64) vì thế chia ít nhất 2 mức đặc quyền:</p>
<div class="prose-table"><table>
  <thead><tr><th>Đặc điểm</th><th>User Mode (Ring 3)</th><th>Kernel Mode (Ring 0)</th></tr></thead>
  <tbody>
    <tr><td><b>Đối tượng chạy</b></td><td>Trình duyệt, Node.js, Python, game, shell</td><td>Nhân OS (Linux/Windows kernel), driver phần cứng</td></tr>
    <tr><td><b>Tập lệnh CPU</b></td><td>Chỉ các lệnh tính toán, truy cập vùng RAM riêng</td><td>Toàn quyền: đọc/ghi đĩa, đổi bảng trang <code>CR3</code>, bật/tắt ngắt</td></tr>
    <tr><td><b>Khi vi phạm</b></td><td>CPU bắn ngoại lệ (Trap) → nhân OS giết tiến trình (<code>SIGSEGV</code>)</td><td>Lỗi trong nhân gây <b>Kernel Panic / BSOD</b> (sập toàn máy)</td></tr>
  </tbody>
</table></div>
<p>Cơ chế <b>Limited Direct Execution (LDE)</b> cho chương trình chạy thẳng lệnh máy trên CPU (nhanh tối đa), nhưng ngay khi chương trình cần làm việc nhạy cảm (đọc tệp, mở socket, tạo tiến trình), nó buộc phải gọi <b>System Call</b> (lệnh máy <code>syscall</code> / <code>svc</code>). CPU lập tức nhảy vào <b>Trap Table</b> (được nhân cài sẵn lúc khởi động), nâng đặc quyền lên Ring 0, lưu thanh ghi lên Kernel Stack, chạy hàm xử lý trong nhân rồi hạ về Ring 3 bằng <code>sysret</code>.</p>
<h2>Phân biệt Trap, Interrupt và Exception + Bộ ba fork / exec / wait</h2>
<ul>
  <li><b>Trap (System Call):</b> tiến trình <em>chủ động</em> gọi nhân OS (<code>open</code>, <code>read</code>, <code>write</code>, <code>fork</code>).</li>
  <li><b>Interrupt (Ngắt phần cứng):</b> tín hiệu bất đồng bộ từ bên ngoài — quan trọng nhất là <b>Timer Interrupt</b> (ngắt định thời mỗi vài mili-giây) giúp nhân OS lấy lại quyền điều khiển ngay cả khi ứng dụng rơi vào vòng lặp vô tận <code>while (1)</code>.</li>
  <li><b>Exception (Ngoại lệ):</b> lỗi phát sinh từ chính lệnh đang chạy (chia cho 0, truy cập địa chỉ cấm, <b>Page Fault</b>).</li>
</ul>
<p>Trên Unix/Linux (như nhân <em>xv6</em> trong khóa MIT 6.1810), tạo một chương trình mới tách làm 2 bước: <code>fork()</code> nhân bản tiến trình hiện tại (trả về <code>PID con &gt; 0</code> ở tiến trình cha và trả <code>0</code> ở tiến trình con), tiếp đó tiến trình con gọi <code>exec()</code> để nạp mã thực thi mới đè lên không gian bộ nhớ của mình, trong khi cha có thể gọi <code>wait()</code> chờ con chạy xong. Thiết kế tách đôi này cho phép shell nối đường ống <code>ls | grep .js</code> cực kỳ gọn nhẹ.</p>`,
        ],
        drills: [
          {
            ask: 'Kiểm tra cơ chế bảo vệ phần cứng, ngắt và giao diện <code>fork()</code> của nhân hệ điều hành:',
            fields: [
              { label: 'Ứng dụng người dùng (Chrome, Python) chạy ở chế độ đặc quyền nào?', options: ['User Mode (Ring 3)', 'Kernel Mode (Ring 0)'], answer: 'User Mode (Ring 3)', why: 'User Mode chặn mọi lệnh truy cập trực tiếp phần cứng; mọi yêu cầu I/O phải đi qua System Call.' },
              { label: 'Khi tiến trình gọi thành công fork(), giá trị trả về ở tiến trình CON là gì?', options: ['0', 'PID của chính tiến trình con (> 0)', '-1'], answer: '0', why: 'fork() trả PID của con cho tiến trình cha và trả 0 cho tiến trình con để cả hai tự phân biệt vai trò.' },
              { label: 'Cơ chế nào giúp OS lấy lại CPU khi một chương trình dính vòng lặp vô tận while(1)?', options: ['Timer Interrupt (Ngắt định thời phần cứng)', 'Chương trình tự gọi yield()'], answer: 'Timer Interrupt (Ngắt định thời phần cứng)', why: 'Chip định thời phát ngắt phần cứng theo chu kỳ buộc CPU chuyển lên Ring 0 trả quyền cho bộ lập lịch.' },
            ],
            hint: 'Ring 3 cho ứng dụng, Ring 0 cho nhân; fork() trả 0 ở con; Timer Interrupt là vũ khí cưỡng chế của OS.',
          },
          {
            ask: 'Đo chi phí System Call thực tế: một chương trình cần đọc tệp nặng đúng <b>4 MB (4.194.304 byte)</b>. So sánh cách đọc ngây thơ <code>read(fd, buf, 1)</code> (1 byte mỗi syscall) với đọc theo bộ đệm chuẩn <code>read(fd, buf, 4096)</code> (4 KB mỗi syscall):',
            fields: [
              { label: 'Cách đọc theo khối 4 KB tốn bao nhiêu lần gọi syscall read()?', placeholder: 'Số nguyên', answer: '1024', why: '4.194.304 / 4.096 = 1.024 lần chuyển chế độ Ring 3 ↔ Ring 0.' },
              { label: 'Đọc theo khối 4 KB giảm số lần syscall bao nhiêu lần so với đọc từng 1 byte?', placeholder: 'Số nguyên', answer: '4096', why: '4.194.304 / 1.024 = 4.096 lần — đây là lý do thư viện chuẩn (BufferedReader, stdio) luôn gom dữ liệu vào buffer ở User Space!' },
            ],
            hint: '1 MB = 1.024 KB = 1.048.576 byte; mỗi khối 4 KB = 4.096 byte.',
          },
        ],
      },
      {
        id: 'tien-trinh',
        title: 'Tiến trình, Luồng, PCB và Giao tiếp IPC',
        lead: 'Máy có 8 nhân nhưng đang chạy 300 chương trình. Tìm hiểu cấu trúc PCB, bố cục bộ nhớ Text/Data/Heap/Stack, vòng đời 5 trạng thái và ranh giới giữa Process với Thread.',
        lab: {
          kind: 'os-proc',
          title: 'Mô phỏng Vòng đời Tiến trình 5 trạng thái, Hàng đợi PCB & Process vs Thread',
          lead: 'Tạo tiến trình mới bằng fork(), điều phối lên CPU, bắn yêu cầu I/O hoặc chuyển sang tab so sánh bố cục RAM của Process và Thread.',
        },
        body: [
          `<h2>Bố cục bộ nhớ của Tiến trình &amp; Khối PCB</h2>
<p>Một tệp thực thi nằm trên đĩa chỉ là dữ liệu tĩnh. Khi được nạp vào RAM để chạy, nó trở thành một <b>Tiến trình (Process)</b> gồm 4 vùng nhớ kinh điển (từ địa chỉ thấp lên cao): <b>Text/Code</b> (mã máy chỉ đọc), <b>Data/BSS</b> (biến toàn cục), <b>Heap</b> (cấp phát động <code>malloc/new</code>, mọc lên trên) và <b>Stack</b> (biến cục bộ, địa chỉ trả về hàm, mọc xuống dưới).</p>
<p>Để quản lý hàng trăm tiến trình, nhân OS lưu cho mỗi tiến trình một hồ sơ gọi là <b>PCB (Process Control Block)</b> — trong Linux là struct <code>task_struct</code> — chứa: <code>PID</code>, trạng thái hiện tại, thanh ghi CPU &amp; <code>Program Counter (PC)</code>, con trỏ bảng trang <code>CR3</code>, danh sách File Descriptor đang mở và thông tin lập lịch.</p>
<h2>Vòng đời 5 trạng thái, Zombie và Orphan</h2>
<ul>
  <li><b>New → Ready:</b> tiến trình vừa tạo qua <code>fork()</code> và được xếp vào hàng đợi sẵn sàng chờ CPU.</li>
  <li><b>Running:</b> đang thực thi trên một nhân CPU. Hết lát thời gian (Timer Interrupt) thì quay về <b>Ready</b>.</li>
  <li><b>Blocked (Waiting):</b> đang chờ đọc đĩa, nhận gói tin mạng hay chờ khóa Mutex — nhân OS đưa ra khỏi CPU ngay để tiến trình khác chạy. Khi thiết bị xong việc, ngắt phần cứng đánh thức nó về <b>Ready</b> (không nhảy thẳng lên Running).</li>
  <li><b>Terminated &amp; Zombie:</b> khi con gọi <code>exit()</code>, RAM đã được trả nhưng mục PCB vẫn giữ lại mã thoát chờ cha gọi <code>wait()</code>. Nếu cha quên gọi <code>wait()</code>, tiến trình con kẹt ở trạng thái <b>Zombie (Z)</b>. Ngược lại, nếu cha chết trước con, con thành <b>Orphan</b> và được <code>PID 1 (init/systemd)</code> nhận nuôi dọn dẹp.</li>
</ul>
<h2>Tiến trình (Process) vs Luồng (Thread) &amp; Giao tiếp IPC</h2>
<div class="prose-table"><table>
  <thead><tr><th>Tiêu chí</th><th>Tiến trình (Process)</th><th>Luồng (Thread)</th></tr></thead>
  <tbody>
    <tr><td><b>Không gian nhớ</b></td><td>Hoàn toàn tách biệt (bảng trang riêng)</td><td><b>Dùng chung</b> Code, Data, <b>Heap</b>, FDs; chỉ riêng <b>Stack &amp; Thanh ghi</b></td></tr>
    <tr><td><b>Cô lập lỗi</b></td><td>Cao — 1 tab trình duyệt crash không kéo sập cả app</td><td>Thấp — 1 luồng lỗi bộ nhớ làm sập cả tiến trình</td></tr>
    <tr><td><b>Tạo &amp; chuyển ngữ cảnh</b></td><td>Nặng hơn (tốn bộ nhớ nhân bản &amp; đổi bảng trang)</td><td>Rất nhẹ, dùng chung bảng trang</td></tr>
    <tr><td><b>Trao đổi dữ liệu</b></td><td>Cần cơ chế <b>IPC</b>: Pipe, Socket, Message Queue, <b>Shared Memory</b></td><td>Đọc/ghi trực tiếp vùng Heap (nhanh nhưng bắt buộc đồng bộ bằng khóa)</td></tr>
  </tbody>
</table></div>
<p><b>CPU-bound vs I/O-bound:</b> Nén video hay mã hóa là <b>CPU-bound</b> (mở nhiều luồng hơn số nhân vật lý chỉ tăng chi phí chuyển ngữ cảnh). Gọi 50 API hay đọc 100 tệp là <b>I/O-bound</b> (dùng đa luồng hoặc I/O bất đồng bộ <code>async</code> rút ngắn tổng thời gian hàng chục lần).</p>`,
        ],
        drills: [
          {
            ask: 'Phân loại mô hình thực thi và tài nguyên dùng chung cho 3 tình huống hệ điều hành thực tế:',
            fields: [
              { label: 'Hai luồng (Thread) nằm trong cùng một tiến trình chia sẻ phần nào?', options: ['Bộ nhớ Heap của tiến trình', 'Hoàn toàn tách biệt không chung bộ nhớ'], answer: 'Bộ nhớ Heap của tiến trình', why: 'Các luồng chung Code/Data/Heap/FDs nên trao đổi nhanh nhưng cần khóa khi cùng ghi; mỗi luồng chỉ có Stack và thanh ghi riêng.' },
              { label: 'Chương trình cần gọi 50 API bên ngoài (mỗi API chờ mạng 1 giây) thuộc loại nào?', options: ['CPU-bound (nặng tính toán)', 'I/O-bound (nặng chờ đợi)'], answer: 'I/O-bound (nặng chờ đợi)', why: 'Thời gian nằm ở chờ mạng → dùng nhiều luồng hoặc async rút tổng thời gian xuống gần 1 giây.' },
              { label: 'Vì sao trình duyệt mở mỗi tab trong một Tiến trình (Process) riêng thay vì gộp chung 1 tiến trình?', options: ['Cô lập lỗi: 1 tab treo hoặc crash không kéo sập cả trình duyệt', 'Để tiết kiệm RAM tối đa'], answer: 'Cô lập lỗi: 1 tab treo hoặc crash không kéo sập cả trình duyệt', why: 'Process có không gian địa chỉ riêng nên cô lập sự cố và bảo mật giữa các trang web, đổi lại tốn RAM hơn.' },
            ],
            hint: 'Process cách ly bộ nhớ, Thread dùng chung Heap; chờ mạng/đĩa là I/O-bound.',
          },
          {
            ask: 'Chẩn đoán trạng thái vòng đời tiến trình và chọn kênh IPC phù hợp:',
            fields: [
              { label: 'Tiến trình đang chạy gọi read() chờ dữ liệu từ ổ cứng sẽ chuyển sang trạng thái nào?', options: ['Blocked (Waiting)', 'Ready', 'Zombie'], answer: 'Blocked (Waiting)', why: 'Khi chờ I/O, tiến trình chuyển sang Blocked để nhường nhân CPU cho tiến trình khác trong Ready Queue.' },
              { label: 'Tiến trình con đã gọi exit() nhưng cha không bao giờ gọi wait() sẽ rơi vào trạng thái gì?', options: ['Zombie', 'Orphan', 'Running'], answer: 'Zombie', why: 'Mục PCB của tiến trình con vẫn còn trong bảng tiến trình để giữ mã thoát (exit status) → gọi là Zombie.' },
              { label: 'Kênh IPC nào giữa 2 tiến trình có tốc độ truyền dữ liệu lớn nhanh nhất (ít copy qua nhân OS nhất)?', options: ['Shared Memory (Bộ nhớ dùng chung)', 'Anonymous Pipe', 'TCP Loopback Socket'], answer: 'Shared Memory (Bộ nhớ dùng chung)', why: 'Sau khi nhân OS ánh xạ cùng khung RAM vật lý vào 2 tiến trình, cả hai đọc/ghi trực tiếp không cần syscall copy qua nhân.' },
            ],
            hint: 'Chờ I/O → Blocked; cha quên wait() → Zombie; truyền nhanh nhất không qua copy nhân → Shared Memory.',
          },
        ],
      },
      {
        id: 'lap-lich',
        title: 'Lập lịch CPU: FCFS, SJF, STCF, Round-Robin và MLFQ',
        lead: 'Nhiều việc, ít nhân. Làm sao vừa hoàn thành nhanh tổng thể (Turnaround) vừa phản hồi tức thì khi người dùng gõ phím (Response)?',
        lab: {
          kind: 'os-sched',
          title: 'Mô phỏng Lập lịch CPU (FCFS · SJF · STCF · Round-Robin · MLFQ)',
          lead: 'Thử đủ 5 thuật toán trên 3 kịch bản (Convoy Effect, đến lệch thời điểm, hỗn hợp MLFQ) để so sánh biểu đồ Gantt, Response Time và Turnaround Time.',
        },
        body: [
          `<h2>Hai thước đo luôn đối nghịch nhau</h2>
<ul>
  <li><b>Thời gian hoàn tất (Turnaround Time):</b> <code>T_hoàn_thành − T_đến</code> — ưu tiên hiệu suất tổng thể (máy chủ batch, render).</li>
  <li><b>Thời gian phản hồi (Response Time):</b> <code>T_bắt_đầu_chạy − T_đến</code> — đo độ mượt mà khi người dùng tương tác (desktop, web API).</li>
  <li><b>Thời gian chờ (Waiting Time):</b> <code>Turnaround − Burst</code> — tổng thời gian nằm chờ trong Ready Queue.</li>
</ul>
<h2>So sánh 5 thuật toán lập lịch cốt lõi</h2>
<div class="prose-table"><table>
  <thead><tr><th>Thuật toán</th><th>Cắt ngang?</th><th>Điểm mạnh</th><th>Điểm yếu kinh điển</th></tr></thead>
  <tbody>
    <tr><td><b>FCFS / FIFO</b></td><td>Không</td><td>Đơn giản, không đói CPU</td><td><b>Convoy Effect:</b> 1 việc dài chặn hàng dài việc ngắn phía sau</td></tr>
    <tr><td><b>SJF</b></td><td>Không</td><td>Turnaround trung bình nhỏ nhất nếu đến cùng lúc</td><td>Không biết trước thời gian chạy; việc đến sớm vẫn chặn việc cực ngắn đến sau</td></tr>
    <tr><td><b>STCF (SRTF)</b></td><td><b>Có</b></td><td>Tối ưu Turnaround tuyệt đối (luôn chạy việc còn lại ngắn nhất)</td><td>Response kém với việc dài, nguy cơ <b>Starvation (đói CPU)</b></td></tr>
    <tr><td><b>Round-Robin</b></td><td><b>Có</b></td><td>Response Time cực tốt, công bằng theo Quantum <code>q</code></td><td>Turnaround cao hơn SJF; <code>q</code> quá nhỏ tốn Context Switch, quá lớn thành FCFS</td></tr>
    <tr><td><b>MLFQ</b></td><td><b>Có</b></td><td>Tự học thói quen tiến trình mà <b>không cần biết trước</b> độ dài</td><td>Cần tinh chỉnh số hàng đợi, allotment và chu kỳ <b>Priority Boost</b></td></tr>
  </tbody>
</table></div>
<h2>5 quy tắc vàng của MLFQ (OSTEP Ch. 8) &amp; Linux CFS</h2>
<p><b>Multi-Level Feedback Queue (MLFQ)</b> dùng nhiều hàng đợi ưu tiên từ cao xuống thấp: (1) ưu tiên cao chạy trước; (2) cùng mức thì chạy Round-Robin; (3) việc mới vào luôn ở mức cao nhất; (4) dùng hết hạn mức thời gian (allotment) ở mức hiện tại thì hạ xuống 1 bậc (việc I/O hay nhường CPU sớm sẽ ở lại mức cao nên phản hồi rất nhạy); (5) cứ sau chu kỳ <code>S</code>, <b>Priority Boost</b> đưa toàn bộ tiến trình lên lại mức cao nhất để <b>chống đói CPU (Starvation)</b> và thích nghi khi việc đổi hành vi.</p>
<p>Trong thực tế trên Linux hiện đại, nhân dùng <b>CFS (Completely Fair Scheduler)</b> (và EEVDF từ Linux 6.6): theo dõi thời gian chạy ảo <code>vruntime</code> của mỗi tiến trình trong một cây Đỏ-Đen (Red-Black Tree) và luôn chọn tiến trình có <code>vruntime</code> nhỏ nhất để chia CPU công bằng theo trọng số <code>nice</code>.</p>`,
        ],
        drills: [
          {
            ask: 'Cho 3 việc vào hàng đợi cùng lúc t = 0: <code>A (5 ms)</code>, <code>B (2 ms)</code>, <code>C (3 ms)</code>. Tính thời điểm hoàn thành của từng việc khi dùng <b>Round-Robin với quantum q = 2 ms</b>:',
            fields: [
              { label: 'Việc B xong ở thời điểm nào (ms)?', placeholder: 'Số nguyên', answer: '4', why: '0–2: A còn 3; 2–4: B chạy 2 ms và xong ở t = 4.' },
              { label: 'Việc C xong ở thời điểm nào (ms)?', placeholder: 'Số nguyên', answer: '9', why: '4–6: C còn 1; 6–8: A còn 1; 8–9: C chạy nốt 1 ms → xong ở t = 9.' },
              { label: 'Việc A xong ở thời điểm nào (ms)?', placeholder: 'Số nguyên', answer: '10', why: '9–10: A chạy nốt 1 ms cuối → xong ở t = 10.' },
            ],
            hint: 'Viết lần lượt các lát thời gian: A(2) → B(2, xong!) → C(2) → A(2) → C(1, xong!) → A(1, xong!).',
          },
          {
            ask: 'So sánh SJF (không cắt ngang) và STCF (có cắt ngang) cho 2 việc đến lệch nhau: <code>A (đến t = 0, cần 8 ms)</code> và <code>B (đến t = 1, cần 2 ms)</code>:',
            fields: [
              { label: 'Với SJF (không cắt ngang), Turnaround Time của việc B là bao nhiêu (ms)?', placeholder: 'Số nguyên', answer: '9', why: 'A chạy liền 0→8, sau đó B chạy 8→10. Turnaround(B) = T_xong - T_đến = 10 - 1 = 9 ms.' },
              { label: 'Với STCF (cắt ngang), Turnaround Time của việc B là bao nhiêu (ms)?', placeholder: 'Số nguyên', answer: '2', why: 'Tại t = 1, B đến có rem = 2 < rem(A) = 7 nên B cắt ngang chạy ngay 1→3. Turnaround(B) = 3 - 1 = 2 ms.' },
              { label: 'Trong MLFQ, cơ chế định kỳ đẩy mọi tiến trình lên lại hàng đợi cao nhất để chống Starvation gọi là gì?', options: ['Priority Boost', 'Convoy Effect', 'Busy Waiting'], answer: 'Priority Boost', why: 'Quy tắc 5 của MLFQ: sau chu kỳ S, mọi việc quay lại hàng ưu tiên cao nhất để việc dài không bao giờ bị bỏ đói.' },
            ],
            hint: 'Turnaround = T_hoàn_thành − T_đến. Ở STCF, t=1 thì A còn 7 ms còn B chỉ cần 2 ms nên B chen ngang ngay.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 2 — Đồng bộ hóa, Khóa, Semaphore và Deadlock',
    text: 'Đồng thời (OSTEP Part II): giải phẫu Race Condition ở mức lệnh máy, cơ chế khóa phần cứng CAS/Mutex, Condition Variable, Semaphore và Thuật toán Banker tránh Deadlock.',
    lessons: [
      {
        id: 'dong-bo',
        title: 'Tranh chấp (Race Condition), Miền găng và Khóa phần cứng',
        lead: 'Một dòng code tưởng vô hại như balance -= 100 thực chất gồm 3 lệnh máy rời rạc. Hiểu cách CPU xen kẽ luồng và cách Mutex, Spinlock, Atomic CAS bảo vệ miền găng.',
        lab: {
          kind: 'os-race',
          title: 'Mô phỏng Tranh chấp (Race Condition), Mutex và Atomic CAS từng bước CPU',
          lead: 'Bước từng lệnh LOAD / SUB / STORE của 2 luồng để tận mắt thấy mất tiền khi không khóa, ngủ chờ với Mutex, và retry không khóa với Atomic CAS.',
        },
        body: [
          `<h2>Vì sao một phép trừ lại sinh Race Condition?</h2>
<p>Ở cấp hợp ngữ CPU, phép <code>balance = balance - 100</code> gồm 3 lệnh máy riêng biệt: (1) <code>LOAD R1, [balance]</code> đọc từ RAM vào thanh ghi; (2) <code>SUB R1, 100</code> trừ trong thanh ghi; (3) <code>STORE [balance], R1</code> ghi lại RAM. Nếu Timer Interrupt ngắt giữa bước 2 và 3 để chuyển sang Luồng B, cả hai luồng cùng đọc giá trị cũ và luồng ghi sau sẽ <b>ghi đè mất hoàn toàn cập nhật của luồng trước (Lost Update)</b>.</p>
<p>Đoạn mã truy cập tài nguyên dùng chung gọi là <b>Miền găng (Critical Section)</b>. Một giải pháp khóa đúng phải đạt 3 tiêu chí: <b>Mutual Exclusion</b> (chỉ 1 luồng vào tại một thời điểm), <b>Progress</b> (không bị tắc khi không ai giữ khóa) và <b>Bounded Waiting</b> (không luồng nào phải chờ vô hạn).</p>
<h2>Khóa phần cứng: Spinlock vs Mutex vs Atomic CAS</h2>
<p>Không thể xây khóa an toàn chỉ bằng 1 biến cờ <code>int flag = 0</code> bình thường vì chính thao tác kiểm tra rồi đặt cờ cũng dính Race Condition! CPU hiện đại cung cấp lệnh <b>nguyên tử (Atomic)</b> phần cứng như <code>Test-and-Set</code> và <b><code>Compare-and-Swap (CAS)</code></b> — kiểm tra và đổi giá trị trong đúng 1 nhịp phần cứng không thể bị xen ngang.</p>
<div class="prose-table"><table>
  <thead><tr><th>Cơ chế</th><th>Khi khóa đang bận</th><th>Chi phí &amp; Trường hợp dùng tốt nhất</th></tr></thead>
  <tbody>
    <tr><td><b>Spinlock</b></td><td>Quay vòng <code>while(TAS(&amp;lock));</code> đốt 100% CPU</td><td>Không tốn Context Switch — chỉ dùng trên máy <b>đa nhân</b> cho miền găng cực ngắn (vài chục ns trong nhân OS)</td></tr>
    <tr><td><b>Mutex (Futex)</b></td><td>Đưa luồng vào trạng thái <b>Blocked (ngủ)</b> trong nhân</td><td>Tiết kiệm CPU — chuẩn cho ứng dụng User Space khi có thể chờ lâu (Linux <code>futex</code> thử CAS ở User Space trước, đụng độ mới gọi nhân)</td></tr>
    <tr><td><b>Atomic CAS (Lock-Free)</b></td><td>Không khóa, nếu RAM đã đổi thì đọc lại &amp; thử lại</td><td>Cực nhanh cho bộ đếm (<code>AtomicInteger</code>), hàng đợi không khóa; cần lưu ý lỗi ABA</td></tr>
  </tbody>
</table></div>
<h2>Đảo ngược ưu tiên (Priority Inversion) &amp; Kỷ luật dùng khóa</h2>
<p><b>Priority Inversion</b> xảy ra khi luồng ưu tiên thấp L giữ khóa, luồng ưu tiên cao H phải chờ L, nhưng luồng ưu tiên trung bình M lại chen ngang chạy chiếm CPU của L khiến H bị treo gián tiếp (sự cố nổi tiếng trên tàu tự hành <em>Mars Pathfinder 1997</em>). Cách khắc phục là <b>Priority Inheritance</b> (tạm nâng ưu tiên của L bằng H cho tới khi nhả khóa). Nguyên tắc thực chiến: <b>giữ khóa càng ngắn càng tốt</b> — không bao giờ gọi mạng hay đọc đĩa bên trong miền găng.</p>`,
        ],
        drills: [
          {
            ask: 'Số dư ban đầu trong RAM là <code>1000</code>. Luồng A muốn <b>cộng 300</b>, Luồng B muốn <b>trừ 200</b>, chạy song song không có khóa. Giả sử cả A và B đều kịp <code>LOAD</code> số <code>1000</code> vào thanh ghi riêng; sau đó A ghi xuống RAM trước, rồi B ghi xuống RAM sau cùng:',
            fields: [
              { label: 'Số dư ĐÚNG về mặt nghiệp vụ phải là bao nhiêu?', placeholder: 'Số nguyên', answer: '1100', why: '1000 + 300 - 200 = 1100.' },
              { label: 'Số dư SAI còn lại trong RAM sau khi B ghi đè lên A là bao nhiêu?', placeholder: 'Số nguyên', answer: '800', why: 'A ghi 1300, nhưng ngay sau đó B ghi 1000 - 200 = 800 đè lên → khoản cộng 300 biến mất!' },
            ],
            hint: 'B tính trên giá trị 1000 cũ đọc được trước đó rồi ghi đè sau cùng.',
          },
          {
            ask: 'Chọn cơ chế đồng bộ phù hợp cho 3 tình huống kỹ thuật sau:',
            fields: [
              { label: 'Miền găng có thể phải chờ vài mili-giây trên máy chủ chạy nhiều dịch vụ — nên dùng gì để không đốt CPU?', options: ['Mutex (Blocking Lock / futex)', 'Spinlock (Busy-wait)'], answer: 'Mutex (Blocking Lock / futex)', why: 'Mutex đưa luồng chờ vào trạng thái ngủ (Blocked) trả lại nhân CPU cho việc khác.' },
              { label: 'Cập nhật một biến đếm lượt truy cập (request counter) từ 16 luồng tốc độ cực cao mà không dùng khóa?', options: ['Atomic CAS / fetch_add', 'Spinlock bọc vòng lặp dài'], answer: 'Atomic CAS / fetch_add', why: 'Lệnh nguyên tử phần cứng thực hiện trong 1 thao tác CPU, không cần khóa hay ngủ luồng.' },
              { label: 'Luồng ưu tiên cao phải đứng chờ khóa do luồng ưu tiên thấp giữ, nhưng luồng ưu tiên thấp lại bị luồng ưu tiên trung bình chen CPU — gọi là lỗi gì?', options: ['Priority Inversion', 'Belady Anomaly', 'Thrashing'], answer: 'Priority Inversion', why: 'Đảo ngược ưu tiên — được khắc phục bằng cơ chế kế thừa ưu tiên (Priority Inheritance).' },
            ],
            hint: 'Chờ lâu → ngủ (Mutex); đếm nhẹ → Atomic; luồng ưu tiên cao bị luồng trung bình chặn gián tiếp → Priority Inversion.',
          },
        ],
      },
      {
        id: 'semaphore-ipc',
        title: 'Condition Variable, Semaphore và Bài toán Kinh điển',
        lead: 'Khóa chỉ giúp "không đụng nhau", còn muốn luồng A chờ đúng thời điểm luồng B làm xong (Producer–Consumer, Readers–Writers) thì phải dùng Condition Variable và Semaphore.',
        lab: {
          kind: 'os-prodcons',
          title: 'Mô phỏng Producer–Consumer (Bounded Buffer) & Bẫy Đảo Khóa Semaphore',
          lead: 'Tự tay nạp/lấy phần tử khỏi bộ đệm 4 ô, quan sát biến đếm empty/full/mutex và kích hoạt bẫy Deadlock khi đảo thứ tự khóa.',
        },
        body: [
          `<h2>Condition Variable &amp; Quy tắc luôn dùng vòng lặp while</h2>
<p>Khi Luồng Consumer thấy hàng đợi đang rỗng, nó không nên lặp <code>while (count == 0);</code> đốt CPU, mà gọi <code>cond_wait(&amp;cv, &amp;mtx)</code>: thao tác này <b>tự động nhả khóa <code>mtx</code> và đi ngủ</b> trong một bước nguyên tử. Khi Producer nạp xong hàng và gọi <code>cond_signal(&amp;cv)</code>, Consumer thức dậy và tự lấy lại khóa <code>mtx</code>.</p>
<p><b>Quy tắc sống còn (Mesa Semantics — OSTEP Ch. 30):</b> Luôn kiểm tra điều kiện bằng <code>while (count == 0)</code> chứ <b>tuyệt đối không dùng <code>if</code></b>! Lý do: giữa lúc được đánh thức và lúc lấy lại được khóa, một Consumer khác có thể đã chen vào lấy mất phần tử vừa nạp (hoặc xảy ra <em>Spurious Wakeup</em> — thức dậy giả).</p>
<h2>Semaphore của Dijkstra: wait(P) và signal(V)</h2>
<p><b>Semaphore</b> là một biến đếm nguyên có 2 phép toán nguyên tử: <code>sem_wait()</code> (giảm 1; nếu giá trị &lt; 0 thì đưa luồng vào hàng đợi ngủ) và <code>sem_post()</code> (tăng 1; nếu có luồng đang ngủ thì đánh thức 1 luồng). Khởi tạo bằng <code>1</code> tạo thành <b>Binary Semaphore</b> (giống khóa); khởi tạo bằng <code>N</code> tạo thành <b>Counting Semaphore</b> (giới hạn tối đa <code>N</code> tài nguyên như connection pool).</p>
<h2>Ba bài toán đồng bộ hóa kinh điển</h2>
<div class="prose-table"><table>
  <thead><tr><th>Bài toán</th><th>Cơ chế chuẩn</th><th>Bẫy dễ dính nhất</th></tr></thead>
  <tbody>
    <tr><td><b>Producer–Consumer</b><br>(Bounded Buffer cỡ <code>N</code>)</td><td>3 Semaphore: <code>empty = N</code>, <code>full = 0</code>, <code>mutex = 1</code></td><td><b>Đảo <code>wait(mutex)</code> lên trước <code>wait(empty)</code>:</b> khi bộ đệm đầy, Producer ôm chặt <code>mutex</code> rồi ngủ → Consumer không vào lấy hàng được → <b>Deadlock!</b></td></tr>
    <tr><td><b>Readers–Writers</b></td><td><b>Read-Write Lock (RWLock):</b> nhiều Reader đọc song song, Writer ghi độc quyền</td><td><b>Writer Starvation:</b> Reader vào liên tục khiến Writer chờ mãi không được ghi</td></tr>
    <tr><td><b>Dining Philosophers</b><br>(5 triết gia 5 chiếc đũa)</td><td>Phá tính đối xứng: 4 người lấy đũa trái trước, <b>người cuối lấy đũa phải trước</b> (hoặc lấy đũa số nhỏ trước)</td><td>Cả 5 cùng cầm đũa trái cùng lúc rồi chờ đũa phải → <b>Deadlock vòng tròn</b></td></tr>
  </tbody>
</table></div>`,
        ],
        drills: [
          {
            ask: 'Xây dựng bài toán <b>Producer–Consumer</b> cho một bộ đệm giới hạn (Bounded Buffer) có sức chứa <b>N = 8 ô</b> (ban đầu đang rỗng hoàn toàn). Điền giá trị khởi tạo chuẩn của 3 Semaphore:',
            fields: [
              { label: 'Giá trị khởi tạo của semaphore empty (số ô trống)', placeholder: 'Số nguyên', answer: '8', why: 'Ban đầu có 8 ô trống nên Producer được phép nạp tối đa 8 lần trước khi phải chờ.' },
              { label: 'Giá trị khởi tạo của semaphore full (số ô đã có hàng)', placeholder: 'Số nguyên', answer: '0', why: 'Ban đầu chưa có phần tử nào nên Consumer gọi wait(full) phải ngủ chờ ngay.' },
              { label: 'Giá trị khởi tạo của semaphore mutex (bảo vệ thao tác lên bộ đệm)', placeholder: 'Số nguyên', answer: '1', why: 'Mutex là Binary Semaphore khởi tạo bằng 1 để chỉ 1 luồng chạm vào mảng bộ đệm cùng lúc.' },
            ],
            hint: 'empty = số ô trống ban đầu; full = số ô đang chứa dữ liệu ban đầu; mutex = 1.',
          },
          {
            ask: 'Chẩn đoán 3 lỗi đồng bộ hóa kinh điển trong mã nguồn thực tế:',
            fields: [
              { label: 'Trong Producer, viết wait(mutex) TRƯỚC wait(empty) sẽ gây ra hậu quả gì khi bộ đệm đầy?', options: ['Deadlock vì Producer ôm mutex đi ngủ, Consumer không vào được', 'Chạy nhanh hơn vì ít kiểm tra'], answer: 'Deadlock vì Producer ôm mutex đi ngủ, Consumer không vào được', why: 'Luôn kiểm tra/giảm tài nguyên (empty/full) trước, vào sát đoạn sửa mảng mới khóa mutex.' },
              { label: 'Vì sao khi gọi cond_wait(&cv, &mtx) phải bọc trong vòng lặp while(...) thay vì if(...)?', options: ['Tránh Spurious Wakeup hoặc bị luồng khác lấy mất điều kiện trước khi kịp chạy', 'Vì ngôn ngữ C không cho dùng if với khóa'], answer: 'Tránh Spurious Wakeup hoặc bị luồng khác lấy mất điều kiện trước khi kịp chạy', why: 'Theo Mesa Semantics, sau khi tỉnh dậy luồng bắt buộc kiểm tra lại điều kiện còn thỏa hay không.' },
              { label: 'Bảng cấu hình trong RAM có 99% luồng chỉ đọc và 1% luồng cập nhật — nên chọn loại khóa nào?', options: ['Read-Write Lock (RWLock)', 'Spinlock độc quyền cho cả đọc lẫn ghi'], answer: 'Read-Write Lock (RWLock)', why: 'RWLock cho phép hàng chục Reader đọc song song cùng lúc, chỉ khóa độc quyền khi có Writer.' },
            ],
            hint: 'Khóa phạm vi hẹp nhất; Mesa semantics luôn dùng while; nhiều đọc ít ghi dùng RWLock.',
          },
        ],
      },
      {
        id: 'deadlock',
        title: 'Deadlock, Đồ thị cấp phát tài nguyên và Thuật toán Banker',
        lead: 'Tiến trình A ôm Khóa 1 chờ Khóa 2, tiến trình B ôm Khóa 2 chờ Khóa 1 — cả hai đứng yên vĩnh viễn. Học 4 điều kiện Coffman, Lock Ordering và Thuật toán Banker của Dijkstra.',
        lab: {
          kind: 'os-banker',
          title: 'Mô phỏng Thuật toán Banker (Dijkstra) & Tìm Chuỗi An toàn',
          lead: 'Kiểm tra ma trận Allocation, Max, Need và Available từng bước để xác định hệ thống đang ở Trạng thái An toàn (Safe) hay Nguy hiểm (Unsafe).',
        },
        body: [
          `<h2>Bốn điều kiện Coffman gây Khóa chết (Deadlock)</h2>
<p>Deadlock chỉ có thể xảy ra khi <b>đồng thời thỏa cả 4 điều kiện</b> (chỉ cần phá vỡ 1 điều kiện là triệt tiêu hoàn toàn):</p>
<ol>
  <li><b>Độc quyền (Mutual Exclusion):</b> tài nguyên chỉ do 1 tiến trình giữ tại một thời điểm (ví dụ Mutex).</li>
  <li><b>Giữ và chờ (Hold and Wait):</b> tiến trình đang ôm ít nhất 1 tài nguyên nhưng lại đứng chờ thêm tài nguyên khác.</li>
  <li><b>Không cưỡng đoạt (No Preemption):</b> không thể giật tài nguyên khỏi tay tiến trình đang giữ, phải chờ nó tự nhả.</li>
  <li><b>Chờ vòng tròn (Circular Wait):</b> tồn tại chu trình khép kín <code>P1 → P2 → ... → Pn → P1</code> trong đồ thị chờ (Wait-For Graph).</li>
</ol>
<h2>Bốn chiến lược xử lý Deadlock trong thực tế</h2>
<div class="prose-table"><table>
  <thead><tr><th>Chiến lược</th><th>Cách hoạt động</th><th>Ứng dụng thực tế</th></tr></thead>
  <tbody>
    <tr><td><b>Phòng ngừa (Prevention)</b></td><td>Phá 1 trong 4 điều kiện Coffman — thực chiến nhất là <b>Lock Ordering</b>: quy ước mọi luồng luôn lấy khóa theo thứ tự ID tăng dần (<code>lock(min(A,B))</code> trước) để phá Circular Wait</td><td>Chuyển khoản ngân hàng, nhân Linux, mọi hệ thống đa luồng sản xuất</td></tr>
    <tr><td><b>Né tránh (Avoidance)</b></td><td><b>Thuật toán Banker (Dijkstra):</b> mỗi tiến trình khai báo trước nhu cầu tối đa <code>Max</code>; tính <code>Need = Max − Allocation</code>; chỉ cấp thêm nếu sau khi cấp vẫn tồn tại ít nhất 1 <b>Chuỗi an toàn (Safe Sequence)</b></td><td>Giáo trình OS kinh điển; hệ thống nhúng/thời gian thực biết trước tài nguyên</td></tr>
    <tr><td><b>Phát hiện &amp; Khôi phục</b></td><td>Cho phép Deadlock xảy ra rồi định kỳ quét chu trình trên Wait-For Graph, hủy 1 giao dịch "nạn nhân" để gỡ kẹt</td><td>Hệ quản trị CSDL (PostgreSQL / MySQL InnoDB Deadlock Detector)</td></tr>
    <tr><td><b>Phớt lờ (Ostrich)</b></td><td>Chấp nhận rủi ro cực hiếm thay vì gánh chi phí kiểm tra quá lớn</td><td>Hệ điều hành đa năng (Linux/Windows đẩy trách nhiệm viết khóa đúng về phía ứng dụng)</td></tr>
  </tbody>
</table></div>
<p><b>Lưu ý tinh tế về Thuật toán Banker:</b> Trạng thái <b>Safe</b> đảm bảo <em>chắc chắn không Deadlock</em>. Trạng thái <b>Unsafe</b> <em>không đồng nghĩa lập tức Deadlock</em>, nhưng hệ thống không còn đảm bảo an toàn — nếu mọi tiến trình cùng đòi hết phần <code>Need</code> còn lại thì sẽ chết cứng.</p>`,
        ],
        drills: [
          {
            ask: 'Cho hai đồ thị chờ tài nguyên (Wait-For Graph) dưới đây. Xác định trường hợp nào dính <b>Deadlock</b> (có vòng tròn chờ nhau):',
            context: 'Hệ thống 1: A đợi B, B đợi C, C đợi A\nHệ thống 2: A đợi B, B đợi C, D đợi B',
            fields: [
              { label: 'Hệ thống 1 có xảy ra Deadlock không?', options: ['Có Deadlock', 'Không Deadlock'], answer: 'Có Deadlock', why: 'Tạo thành chu trình khép kín A → B → C → A nên không ai nhúc nhích được.' },
              { label: 'Hệ thống 2 có xảy ra Deadlock không?', options: ['Có Deadlock', 'Không Deadlock'], answer: 'Không Deadlock', why: 'C không đợi ai nên C xong trước và nhả khóa, kế tiếp là B, rồi A và D lần lượt hoàn thành.' },
            ],
            hint: 'Đi theo mũi tên "đợi" từ từng tiến trình: hễ quay lại gặp chính nó là có chu trình Deadlock.',
          },
          {
            ask: 'Áp dụng <b>Thuật toán Banker</b> cho hệ thống có 1 loại tài nguyên tổng cộng <b>10 đơn vị</b> và 3 tiến trình:',
            context: 'P0: Allocation = 3, Max = 7\nP1: Allocation = 2, Max = 4\nP2: Allocation = 3, Max = 9',
            fields: [
              { label: 'Số đơn vị tài nguyên đang còn sẵn (Available) là bao nhiêu?', placeholder: 'Số nguyên', answer: '2', why: 'Tổng 10 − (3 + 2 + 3) = 2 đơn vị đang rảnh.' },
              { label: 'Nhu cầu còn thiếu (Need = Max − Allocation) của P0 là bao nhiêu?', placeholder: 'Số nguyên', answer: '4', why: 'Need(P0) = 7 − 3 = 4 (trong khi P1 cần 2, P2 cần 6).' },
              { label: 'Chuỗi an toàn (Safe Sequence) duy nhất của 3 tiến trình là gì? (ví dụ: P1 -> P0 -> P2)', placeholder: 'P? -> P? -> P?', seq: true, answer: 'P1 -> P0 -> P2', accept: ['P1 P0 P2', 'P1, P0, P2'], why: 'Work=2 chỉ cấp được P1 (Need=2) → Work=2+2=4 cấp được P0 (Need=4) → Work=4+3=7 cấp được P2 (Need=6).' },
            ],
            hint: 'Tính Available = 10 − tổng Allocation, rồi tính Need = Max − Allocation cho từng tiến trình và chọn tiến trình có Need ≤ Work.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 3 — Ảo hóa Bộ nhớ, Phân trang, TLB và Thay trang',
    text: 'Ảo hóa Bộ nhớ (OSTEP Part I-b): từ cấp phát Heap (First/Best/Worst Fit), Phân trang (Paging), TLB Cache, Bảng trang đa cấp tới Thay trang (OPT/FIFO/LRU/Clock) và Nghịch lý Belady.',
    lessons: [
      {
        id: 'cap-phat-bo-nho',
        title: 'Không gian địa chỉ ảo, Phân đoạn và Cấp phát Heap',
        lead: 'Mỗi chương trình đều tưởng mình sở hữu riêng thanh RAM từ 0 tới hàng GB. Tìm hiểu cách MMU dịch Base & Bounds, phân mảnh ngoài và thuật toán cấp phát Heap.',
        lab: {
          kind: 'os-alloc',
          title: 'Mô phỏng Cấp phát Heap (First Fit · Best Fit · Worst Fit & Coalescing)',
          lead: 'Thử gọi malloc(KB) và bấm trực tiếp vào từng khối màu để free(), bật/tắt Coalescing để chứng kiến hiện tượng Phân mảnh ngoài (External Fragmentation).',
        },
        body: [
          `<h2>Không gian địa chỉ ảo &amp; Phần cứng Base + Bounds</h2>
<p>Hệ điều hành tạo ra ảo giác mỗi tiến trình có một <b>không gian địa chỉ riêng</b> bắt đầu từ <code>0</code>. Cách dịch đơn giản nhất của phần cứng <b>MMU (Memory Management Unit)</b> là dùng 2 thanh ghi: <b>Base</b> (địa chỉ vật lý gốc) và <b>Bounds</b> (kích thước tối đa). Khi CPU truy cập địa chỉ ảo <code>VA</code>:</p>
<ol>
  <li>Kiểm tra <code>0 ≤ VA &lt; Bounds</code>. Nếu vượt quá → phần cứng bắn ngay ngoại lệ <b>Segmentation Fault</b> để bảo vệ tiến trình khác.</li>
  <li>Nếu hợp lệ → tính địa chỉ vật lý thật <code>PA = Base + VA</code> trong 1 chu kỳ xung nhịp.</li>
</ol>
<h2>Phân đoạn (Segmentation) &amp; Hai kiểu phân mảnh bộ nhớ</h2>
<p>Base &amp; Bounds nguyên khối gây lãng phí toàn bộ khoảng trống lớn giữa Heap và Stack (<b>Internal Fragmentation</b>). Kỹ thuật <b>Segmentation</b> tách thành 3 cặp Base/Bounds riêng cho Code, Heap, Stack. Đổi lại, khi nhiều tiến trình có kích thước khác nhau vào ra liên tục, RAM bị xé thành hàng chục hố trống nhỏ xen kẽ — dù <em>tổng</em> RAM trống đủ lớn nhưng không có hố liên tục nào đủ cấp → gọi là <b>Phân mảnh ngoài (External Fragmentation)</b>.</p>
<h2>Chiến lược quản lý Free List trong malloc / free</h2>
<div class="prose-table"><table>
  <thead><tr><th>Chiến lược</th><th>Cách chọn hố trống khi <code>malloc(n)</code></th><th>Đánh đổi thực tế</th></tr></thead>
  <tbody>
    <tr><td><b>First Fit</b></td><td>Chọn hố trống <b>đầu tiên</b> đủ lớn (<code>≥ n</code>)</td><td>Nhanh (không cần duyệt hết danh sách), nhưng dễ tạo mảnh vụn nhỏ ở đầu danh sách</td></tr>
    <tr><td><b>Best Fit</b></td><td>Duyệt toàn bộ để chọn hố <b>nhỏ nhất</b> mà vẫn <code>≥ n</code></td><td>Tiết kiệm hố to, nhưng chạy chậm O(N) và hay để lại nhiều mảnh dư li ti vô dụng</td></tr>
    <tr><td><b>Worst Fit</b></td><td>Chọn hố <b>lớn nhất</b> hiện có</td><td>Hy vọng phần dư vẫn đủ lớn để dùng lại; thực tế thường kém hiệu quả hơn First/Best Fit</td></tr>
    <tr><td><b>Buddy / Slab</b></td><td>Chia đôi theo lũy thừa 2 (<code>2^k</code>) hoặc tạo pool theo đúng kích thước struct</td><td><b>Coalescing (gộp hố kề)</b> cực nhanh O(log N) — nền tảng cấp phát bộ nhớ của nhân Linux</td></tr>
  </tbody>
</table></div>
<p>Mỗi khi <code>free()</code> trả lại bộ nhớ, bộ cấp phát phải thực hiện <b>Coalescing</b> (gộp ngay với các hố trống liền kề bên trái/phải) để chống vỡ vụn Heap.</p>`,
        ],
        drills: [
          {
            ask: 'Kiểm tra phần cứng MMU theo cơ chế <b>Base &amp; Bounds</b> cho một tiến trình có <code>Base = 32768</code> và <code>Bounds = 16384</code>:',
            fields: [
              { label: 'Địa chỉ ảo VA = 2000 dịch sang địa chỉ vật lý PA bằng bao nhiêu?', placeholder: 'Số nguyên', answer: '34768', why: '2000 < 16384 (hợp lệ) → PA = Base + VA = 32768 + 2000 = 34768.' },
              { label: 'Nếu tiến trình truy cập địa chỉ ảo VA = 20000 thì chuyện gì xảy ra?', options: ['Segmentation Fault (Ngoại lệ truy cập ngoài giới hạn)', 'Trả về địa chỉ vật lý 52768'], answer: 'Segmentation Fault (Ngoại lệ truy cập ngoài giới hạn)', why: '20000 ≥ Bounds (16384) nên MMU chặn ngay lập tức trước khi chạm tới RAM của tiến trình khác.' },
            ],
            hint: 'Luôn kiểm tra VA < Bounds trước rồi mới cộng PA = Base + VA.',
          },
          {
            ask: 'Danh sách hố trống (Free List) hiện có 3 mảnh rời rạc theo đúng thứ tự: <code>12 KB</code>, <code>30 KB</code>, <code>20 KB</code>. Khi chương trình gọi <code>malloc(18 KB)</code>, mỗi chiến lược sẽ chọn hố nào?',
            fields: [
              { label: 'First Fit chọn hố nào?', options: ['12 KB', '30 KB', '20 KB'], answer: '30 KB', why: 'Hố 12 KB không đủ; hố đầu tiên ≥ 18 KB là 30 KB.' },
              { label: 'Best Fit chọn hố nào?', options: ['12 KB', '30 KB', '20 KB'], answer: '20 KB', why: 'Giữa 30 KB và 20 KB, 20 KB nhỏ hơn (chỉ dư 2 KB) nên Best Fit chọn 20 KB.' },
              { label: 'Tổng trống còn 44 KB nhưng malloc(35 KB) vẫn báo thất bại là hiện tượng gì?', options: ['Phân mảnh ngoài (External Fragmentation)', 'Phân mảnh trong (Internal Fragmentation)'], answer: 'Phân mảnh ngoài (External Fragmentation)', why: 'RAM trống bị xé lẻ thành nhiều mảnh không liên tục nên không đáp ứng được yêu cầu khối liền nhau.' },
            ],
            hint: 'First Fit lấy hố đầu tiên đủ lớn; Best Fit lấy hố sát kích thước yêu cầu nhất.',
          },
        ],
      },
      {
        id: 'phan-trang-tlb',
        title: 'Phân trang (Paging), Bảng trang đa cấp, TLB và Copy-on-Write',
        lead: 'Cắt toàn bộ RAM thành các trang vuông vức 4 KB để triệt tiêu phân mảnh ngoài, tăng tốc dịch địa chỉ 100× bằng bộ đệm phần cứng TLB và nhân bản tiến trình tức thì bằng Copy-on-Write.',
        lab: {
          kind: 'os-tlb',
          title: 'Mô phỏng Dịch địa chỉ MMU (VPN + Offset), Bảng trang & TLB Cache',
          lead: 'Nhập hoặc chọn địa chỉ ảo 16-bit để tách bit VPN/Offset, theo dõi TLB Hit vs Miss vs Page Fault và đo thời gian truy cập hiệu dụng (EAT).',
        },
        body: [
          `<h2>Phân trang (Paging): Tách địa chỉ ảo thành VPN và Offset</h2>
<p>Thay vì cấp các đoạn kích thước lộn xộn, <b>Paging</b> chia không gian ảo thành các <b>Trang (Page)</b> và RAM vật lý thành các <b>Khung (Frame)</b> bằng nhau tuyệt đối (chuẩn x86_64/Linux là <b>4 KB = 4.096 byte = 2<sup>12</sup></b>). Nhờ đó mọi khung trống đều ghép được cho bất kỳ trang nào → <b>xóa sổ hoàn toàn phân mảnh ngoài</b>.</p>
<p>Với kích thước trang <code>2<sup>k</sup></code> byte, phần cứng MMU tự động cắt địa chỉ ảo làm 2 khúc: <code>k</code> bit cuối là <b>Offset</b> (vị trí byte bên trong trang, <em>giữ nguyên không đổi</em>) và các bit đầu là <b>VPN (Virtual Page Number)</b>. MMU tra <code>VPN</code> trong <b>Bảng trang (Page Table)</b> để lấy <b>PFN (Physical Frame Number)</b> rồi ghép lại: <code>PA = (PFN &lt;&lt; k) | Offset</code>.</p>
<p>Mỗi mục <b>PTE (Page Table Entry)</b> ngoài PFN còn lưu các bit cờ quan trọng: <b>Valid/Present</b> (trang có đang nằm trong RAM không), <b>R/W/X</b> (quyền đọc/ghi/thực thi), <b>Dirty</b> (trang đã bị sửa so với đĩa chưa) và <b>Accessed</b> (trang vừa được chạm tới chưa).</p>
<h2>TLB Cache &amp; Công thức Thời gian truy cập hiệu dụng (EAT)</h2>
<p>Bảng trang nằm trong RAM — nếu mỗi lệnh CPU đều phải đọc RAM 1 lần để tra bảng trang rồi mới đọc RAM lần 2 lấy dữ liệu thì máy chậm đi một nửa! Vì thế CPU tích hợp <b>TLB (Translation Lookaside Buffer)</b> — một bộ đệm siêu tốc (~1 ns) ngay trong nhân CPU lưu vài trăm cặp <code>VPN → PFN</code> vừa dùng. Thời gian trung bình mỗi lần đọc RAM tính theo công thức:</p>
<p><code>EAT = h × (t_TLB + t_RAM) + (1 − h) × (t_TLB + 2 × t_RAM)</code> (với <code>h</code> là tỷ lệ TLB Hit, thực tế thường đạt 98–99% nhờ tính cục bộ).</p>
<h2>Bảng trang đa cấp &amp; Copy-on-Write (CoW)</h2>
<div class="prose-table"><table>
  <thead><tr><th>Kỹ thuật</th><th>Vấn đề giải quyết</th><th>Cơ chế cốt lõi</th></tr></thead>
  <tbody>
    <tr><td><b>Bảng trang đa cấp</b><br>(x86_64 dùng 4 cấp)</td><td>Bảng trang phẳng 1 cấp cho mỗi tiến trình 64-bit sẽ ngốn hàng TB RAM vô ích</td><td>Tổ chức dạng cây (Page Directory → Page Table): vùng ảo chưa dùng thì <b>không cấp bảng con</b> → tiết kiệm 99% RAM</td></tr>
    <tr><td><b>Demand Paging</b></td><td>Chương trình nặng 200 MB nhưng mới khởi động chỉ chạy vài hàm đầu</td><td>Đặt <code>Valid = 0</code>; chỉ nạp từng trang 4 KB từ đĩa khi lệnh thực sự chạm vào (Page Fault)</td></tr>
    <tr><td><b>Copy-on-Write (CoW)</b></td><td><code>fork()</code> tiến trình 4 GB RAM rồi gọi ngay <code>exec()</code> sẽ cực kỳ lãng phí nếu copy sạch</td><td>Cha và con trỏ chung khung vật lý với cờ <b>Read-Only</b>; bên nào ghi mới bắn Page Fault để copy riêng đúng trang 4 KB đó</td></tr>
  </tbody>
</table></div>`,
        ],
        drills: [
          {
            ask: 'Một hệ thống dùng kích thước trang <b>4 KB (4.096 byte = 2<sup>12</sup>)</b>. Tiến trình truy cập địa chỉ ảo thập phân <code>VA = 9000</code>, biết trong Bảng trang có mục <code>VPN 2 → PFN 5</code>:',
            fields: [
              { label: 'Phần Offset trong địa chỉ ảo chiếm bao nhiêu bit?', placeholder: 'Số nguyên', answer: '12', why: 'Trang 4 KB = 4096 = 2^12 byte nên cần đúng 12 bit cho Offset.' },
              { label: 'Giá trị VPN và Offset lần lượt là bao nhiêu? (nhập Offset dạng số nguyên)', placeholder: 'Giá trị Offset', answer: '808', why: '9000 = 2 × 4096 + 808 → VPN = 2, Offset = 808.' },
              { label: 'Địa chỉ vật lý (PA) tương ứng (thập phân) là bao nhiêu?', placeholder: 'Số nguyên', answer: '21288', why: 'PA = PFN × 4096 + Offset = 5 × 4096 + 808 = 20480 + 808 = 21288.' },
            ],
            hint: 'VPN = phần nguyên của (9000 / 4096), Offset = phần dư của (9000 % 4096), rồi lấy PFN × 4096 + Offset.',
          },
          {
            ask: 'Tính thời gian truy cập bộ nhớ hiệu dụng (<b>EAT</b>) và nhận diện tối ưu bảng trang:',
            context: 'Thông số phần cứng: thời gian tra TLB = 2 ns, thời gian đọc RAM = 100 ns, tỷ lệ TLB Hit h = 90% (0.9).',
            fields: [
              { label: 'Thời gian truy cập hiệu dụng EAT bằng bao nhiêu (ns)?', placeholder: 'Số nguyên', answer: '112', why: 'Hit (0.9): 2 + 100 = 102 ns; Miss (0.1): 2 + 100 + 100 = 202 ns → EAT = 0.9×102 + 0.1×202 = 91.8 + 20.2 = 112 ns.' },
              { label: 'Kỹ thuật giúp fork() tạo tiến trình con trong vài chục micro-giây mà không copy ngay toàn bộ RAM của cha?', options: ['Copy-on-Write (CoW)', 'Base & Bounds', 'Spinlock'], answer: 'Copy-on-Write (CoW)', why: 'Cha và con dùng chung khung vật lý Read-Only; chỉ khi có thao tác ghi mới nhân bản riêng trang bị sửa.' },
            ],
            hint: 'EAT = 0.9 × (2 + 100) + 0.1 × (2 + 200).',
          },
        ],
      },
      {
        id: 'bo-nho',
        title: 'Thay trang bộ nhớ ảo: OPT, FIFO, LRU, Clock và Thrashing',
        lead: 'Máy 8 GB RAM vẫn mở được 12 GB chương trình. Khi RAM đầy, hệ điều hành đuổi trang nào ra đĩa — và vì sao tăng RAM cho FIFO đôi khi lại gây nhiều lỗi trang hơn?',
        lab: {
          kind: 'os-paging',
          title: 'Mô phỏng Thay trang RAM: FIFO · LRU · Clock · OPT & Nghịch lý Belady',
          lead: 'Quan sát bảng khung RAM từng bước cho cả 4 thuật toán, và thử kéo 3 ↔ 4 khung trên preset Belady để tận mắt thấy Nghịch lý Belady.',
        },
        body: [
          `<h2>Luồng xử lý Lỗi trang (Page Fault)</h2>
<p>Khi CPU truy cập một trang có bit <code>Valid/Present = 0</code> (đang nằm trên đĩa/Swap), phần cứng bắn ngoại lệ <b>Page Fault</b>:</p>
<ol>
  <li>Nhân OS kiểm tra địa chỉ có hợp lệ không (nếu không hợp lệ → giết tiến trình bằng <code>SIGSEGV</code>).</li>
  <li>Tìm một khung RAM trống. Nếu RAM đã đầy, gọi <b>thuật toán thay trang</b> để chọn 1 trang nạn nhân đẩy ra — nếu bit <code>Dirty = 1</code> thì bắt buộc phải ghi lại xuống đĩa trước khi ghi đè.</li>
  <li>Phát lệnh đọc trang cần dùng từ đĩa lên khung RAM đó (tiến trình ngủ ở trạng thái Blocked trong lúc chờ đĩa).</li>
  <li>Cập nhật bảng trang (<code>Valid = 1, PFN = khung mới</code>) và <b>chạy lại đúng lệnh CPU vừa gây lỗi</b>.</li>
</ol>
<h2>So sánh 4 thuật toán thay trang kinh điển</h2>
<div class="prose-table"><table>
  <thead><tr><th>Thuật toán</th><th>Nguyên tắc chọn nạn nhân</th><th>Đặc điểm &amp; Thực tế</th></tr></thead>
  <tbody>
    <tr><td><b>OPT (Belady)</b></td><td>Đuổi trang <b>lâu nhất trong tương lai</b> mới dùng lại</td><td>Số lỗi trang thấp nhất tuyệt đối (chuẩn so sánh), nhưng không thể cài thật vì không biết tương lai</td></tr>
    <tr><td><b>FIFO</b></td><td>Đuổi trang nạp vào <b>sớm nhất</b></td><td>Dễ cài nhất, nhưng có thể đuổi đúng trang nóng đang dùng liên tục và mắc <b>Nghịch lý Belady</b> (tăng số khung RAM lại tăng số lỗi trang!)</td></tr>
    <tr><td><b>LRU</b></td><td>Đuổi trang <b>lâu rồi chưa đụng tới</b> (Least Recently Used)</td><td>Tận dụng tính cục bộ thời gian, không bao giờ bị Nghịch lý Belady; tuy nhiên cập nhật dấu thời gian mỗi lệnh đọc RAM quá đắt cho phần cứng</td></tr>
    <tr><td><b>Clock (Second-Chance)</b></td><td>Xếp các khung thành vòng tròn với 1 bit tham chiếu <code>R</code>; kim quét qua nếu <code>R=1</code> thì xóa về <code>0</code> (cho cơ hội thứ 2), gặp <code>R=0</code> mới đuổi</td><td>Bản xấp xỉ siêu rẻ của LRU — là nền tảng thực tế trong nhân Linux (Active/Inactive list) và Windows</td></tr>
  </tbody>
</table></div>
<h2>Working Set &amp; Thrashing (Sa lầy hoán đổi trang)</h2>
<p>Tập hợp các trang mà tiến trình thực sự truy cập thường xuyên trong một cửa sổ thời gian gọi là <b>Working Set</b>. Khi tổng Working Set của tất cả tiến trình vượt quá RAM vật lý, hệ thống rơi vào <b>Thrashing</b>: vừa nạp trang A xong lại phải đuổi trang B, ngay lệnh sau lại cần trang B! Ổ đĩa/Swap chạy 100% còn hiệu suất CPU rớt về gần 0%. Giải pháp duy nhất: thêm RAM, giảm số tiến trình đồng thời hoặc giới hạn bộ nhớ (cgroup/OOM Killer).</p>`,
        ],
        drills: [
          {
            ask: 'Một máy có <b>3 khung RAM</b> (ban đầu trống) truy cập lần lượt chuỗi trang: <code>1, 2, 3, 1, 4, 1</code>. Tính số lỗi trang (Page Fault) với hai thuật toán:',
            fields: [
              { label: 'Số lỗi trang khi dùng FIFO', placeholder: 'Số nguyên', answer: '5', why: '1(lỗi), 2(lỗi), 3(lỗi), 1(trúng), 4(lỗi, đuổi 1), 1(lỗi, đuổi 2) → tổng 5 lỗi.' },
              { label: 'Số lỗi trang khi dùng LRU', placeholder: 'Số nguyên', answer: '4', why: '1(lỗi), 2(lỗi), 3(lỗi), 1(trúng, 1 mới nhất), 4(lỗi, đuổi 2 cũ nhất), 1(trúng!) → chỉ 4 lỗi.' },
            ],
            hint: 'Tới lượt đọc trang 4, FIFO đuổi trang 1 (vào sớm nhất), còn LRU đuổi trang 2 (vì trang 1 vừa được đọc ở bước ngay trước đó).',
          },
          {
            ask: 'Kiểm chứng <b>Nghịch lý Belady</b> trên chuỗi kinh điển <code>1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5</code> với thuật toán <b>FIFO</b> (có thể mở ngay preset Belady trên phòng lab để đối chiếu):',
            fields: [
              { label: 'Với 3 khung RAM, FIFO phát sinh bao nhiêu lỗi trang?', placeholder: 'Số nguyên', answer: '9', why: '9 lần Page Fault (chỉ HIT ở bước 8: trang 1, bước 9: trang 2, và bước 12: trang 5).' },
              { label: 'Khi tăng lên 4 khung RAM, FIFO phát sinh bao nhiêu lỗi trang?', placeholder: 'Số nguyên', answer: '10', why: 'Tăng lên 10 lần Page Fault (chỉ HIT ở bước 5 và bước 6) — nhiều lỗi hơn cả khi có 3 khung!' },
              { label: 'Thuật toán nào sau đây KHÔNG bao giờ mắc Nghịch lý Belady (thuộc lớp Stack Algorithm)?', options: ['LRU và OPT', 'FIFO'], answer: 'LRU và OPT', why: 'LRU và OPT thỏa tính chất bao hàm (tập trang của k khung luôn nằm trong tập của k+1 khung) nên thêm RAM không bao giờ tệ đi.' },
            ],
            hint: 'Chọn preset "Nghịch lý Belady" trong phòng lab phía trên và kéo thanh số khung từ 3 sang 4.',
          },
        ],
      },
    ],
  },
  {
    title: 'Chặng 4 — Lưu trữ, Hệ thống tệp, Journaling và I/O Hiệu năng cao',
    text: 'Bền vững & Thực chiến Linux (OSTEP Part III): HDD/SSD & RAID, cấu trúc Inode/Hard-Soft Link, Write-Ahead Journaling, epoll/io_uring, Container (Namespaces/cgroups) và chẩn đoán sự cố.',
    lessons: [
      {
        id: 'o-dia-raid',
        title: 'Ổ đĩa HDD/SSD, Lập lịch đầu đọc và RAID 0/1/5/10',
        lead: 'Vì sao đọc tuần tự trên đĩa cứng nhanh gấp 100× đọc ngẫu nhiên, SSD khác HDD ở điểm nào, và doanh nghiệp ghép nhiều ổ đĩa bằng RAID 0/1/5/10 ra sao?',
        lab: {
          kind: 'os-disk',
          title: 'Mô phỏng Lập lịch Đầu đọc HDD (FCFS · SSTF · SCAN · C-SCAN) & Máy tính RAID',
          lead: 'Vẽ đường đi đầu đọc trên trục 0–199 để so sánh tổng quãng đường di chuyển, và chuyển sang tab RAID để tính dung lượng & mức chịu hỏng.',
        },
        body: [
          `<h2>Giải phẫu độ trễ HDD vs NVMe SSD</h2>
<p>Thời gian đọc 1 khối dữ liệu trên ổ cơ học <b>HDD</b> gồm 3 thành phần: <code>T_IO = T_seek + T_rotation + T_transfer</code>. Trong đó <b>Seek time</b> (di chuyển cần đầu đọc tới đúng rãnh cylinder, ~4–9 ms) và <b>Rotational latency</b> (chờ đĩa xoay đúng sector, ~4 ms ở 7.200 RPM) chiếm tới 95% thời gian — khiến I/O ngẫu nhiên cực chậm (~100–200 IOPS), còn đọc/ghi tuần tự nhanh gấp trăm lần.</p>
<p><b>SSD (NAND Flash / NVMe)</b> không có bộ phận cơ học nên truy cập ngẫu nhiên nhanh gấp hàng nghìn lần (~100.000+ IOPS, độ trễ vài chục µs). Tuy nhiên Flash có đặc thù: phải <b>xóa cả Block lớn trước khi ghi đè Page nhỏ</b>. Bộ điều khiển <b>FTL (Flash Translation Layer)</b> ánh xạ logic→vật lý, gom rác (Garbage Collection) và cân bằng độ mòn (<b>Wear Leveling</b>) để kéo dài tuổi thọ chip nhớ.</p>
<h2>Lập lịch đầu đọc ổ đĩa (Disk Scheduling)</h2>
<ul>
  <li><b>FCFS:</b> phục vụ đúng thứ tự đến — công bằng nhưng đầu đọc chạy qua lại liên tục, tổng quãng đường dài nhất.</li>
  <li><b>SSTF (Shortest Seek Time First):</b> luôn chọn yêu cầu gần đầu đọc nhất — giảm mạnh quãng đường, nhưng yêu cầu ở rìa xa có thể bị bỏ đói (Starvation).</li>
  <li><b>SCAN (Thuật toán Thang máy):</b> quét một mạch tới đầu đĩa (0 hoặc 199) rồi đổi chiều quét ngược lại — vừa nhanh vừa không bỏ đói.</li>
  <li><b>C-SCAN (Circular SCAN):</b> chỉ phục vụ theo 1 chiều tăng dần, chạm 199 thì quay ngay về 0 quét lại → thời gian chờ đồng đều hơn SCAN.</li>
</ul>
<h2>Ghép nhiều ổ đĩa: RAID 0, 1, 5 và 10</h2>
<div class="prose-table"><table>
  <thead><tr><th>Mức RAID</th><th>Tối thiểu</th><th>Dung lượng dùng được</th><th>Chịu hỏng</th><th>Đặc trưng &amp; Khi dùng</th></tr></thead>
  <tbody>
    <tr><td><b>RAID 0</b> (Striping)</td><td>2 ổ</td><td><code>N × S</code> (100%)</td><td><b>0 ổ</b> (1 ổ hỏng = mất sạch)</td><td>Tối đa tốc độ đọc/ghi cho dữ liệu tạm, cache, render scratch</td></tr>
    <tr><td><b>RAID 1</b> (Mirroring)</td><td>2 ổ</td><td><code>(N/2) × S</code> (50%)</td><td>1 ổ trong cặp mirror</td><td>Nhân bản an toàn cao, ghi chậm hơn RAID 0</td></tr>
    <tr><td><b>RAID 5</b> (Distributed Parity)</td><td>3 ổ</td><td><code>(N − 1) × S</code></td><td><b>1 ổ bất kỳ</b></td><td>Cân bằng dung lượng và an toàn (lưu chẵn lẻ XOR xoay vòng); ghi ngẫu nhiên tốn <em>Small-Write Penalty</em> (2 đọc + 2 ghi)</td></tr>
    <tr><td><b>RAID 10</b> (1 + 0)</td><td>4 ổ</td><td><code>(N/2) × S</code> (50%)</td><td>1 ổ mỗi cặp mirror</td><td>Chuẩn vàng cho <b>Database sản xuất</b>: vừa nhanh ghi ngẫu nhiên vừa phục hồi cực nhanh</td></tr>
  </tbody>
</table></div>`,
        ],
        drills: [
          {
            ask: 'Đầu đọc ổ đĩa HDD đang đứng tại cylinder <code>50</code>, cần phục vụ 3 yêu cầu trong hàng đợi: <code>80, 20, 60</code>. Tính tổng quãng đường di chuyển đầu đọc (cylinders):',
            fields: [
              { label: 'Tổng quãng đường khi dùng FCFS (50 → 80 → 20 → 60)', placeholder: 'Số nguyên', answer: '130', why: '|80−50| + |20−80| + |60−20| = 30 + 60 + 40 = 130 cylinders.' },
              { label: 'Tổng quãng đường khi dùng SSTF (luôn chọn cylinder gần nhất)', placeholder: 'Số nguyên', answer: '90', why: 'Thứ tự gần nhất: 50 → 60 (10) → 80 (20) → 20 (60) → tổng = 10 + 20 + 60 = 90 cylinders.' },
            ],
            hint: 'Khoảng cách mỗi bước là giá trị tuyệt đối |đích − hiện tại|; với SSTF từ 50 gần 60 nhất (cách 10).',
          },
          {
            ask: 'Một máy chủ gắn <b>4 ổ đĩa</b>, mỗi ổ dung lượng <b>2 TB</b> (tổng dung lượng thô 8 TB). Tính thông số cho các cấu hình RAID:',
            fields: [
              { label: 'Dung lượng dùng được của RAID 5 là bao nhiêu TB?', placeholder: 'Số nguyên (TB)', answer: '6', accept: ['6 TB', '6tb'], why: 'RAID 5 dành tương đương 1 ổ cho Parity: (4 − 1) × 2 TB = 6 TB.' },
              { label: 'Dung lượng dùng được của RAID 10 là bao nhiêu TB?', placeholder: 'Số nguyên (TB)', answer: '4', accept: ['4 TB', '4tb'], why: 'RAID 10 gương đôi 50%: (4 / 2) × 2 TB = 4 TB.' },
              { label: 'Mức RAID nào mất sạch toàn bộ dữ liệu ngay khi hỏng 1 ổ duy nhất?', options: ['RAID 0', 'RAID 1', 'RAID 5', 'RAID 10'], answer: 'RAID 0', why: 'RAID 0 chỉ chia mảnh (striping) không có bản sao hay parity nên không có khả năng chịu lỗi.' },
            ],
            hint: 'RAID 5 dùng (N−1)×S; RAID 10 dùng (N/2)×S; RAID 0 không có dự phòng.',
          },
        ],
      },
      {
        id: 'he-thong-tep',
        title: 'Hệ thống tệp: Inode, Thư mục, Hard/Soft Link và Journaling',
        lead: 'Tên file thực chất không hề nằm trong Inode, xóa bản gốc chưa chắc mất dữ liệu, và vì sao ext4 sống sót sau cú rút điện đột ngột chỉ trong 10 mili-giây?',
        lab: {
          kind: 'os-inode',
          title: 'Mô phỏng Inode, Hard Link vs Symlink & Crash Recovery (ext4 Journaling)',
          lead: 'Thử chạy lệnh rm lên tệp gốc để quan sát nlink của Inode và lỗi Dangling Symlink, rồi chuyển sang tab Journaling để giả lập mất điện giữa chừng.',
        },
        body: [
          `<h2>Bố cục trên đĩa của Hệ thống tệp Unix / ext4</h2>
<p>Một phân vùng đĩa Unix/ext4 tiêu chuẩn chia thành 5 khu vực: <b>Superblock</b> (siêu dữ liệu toàn phân vùng: cỡ khối, số Inode), <b>Inode Bitmap</b> và <b>Data Bitmap</b> (mỗi bit 0/1 đánh dấu ô trống/đã dùng), <b>Inode Table</b> và vùng <b>Data Blocks</b> chiếm phần lớn ổ đĩa.</p>
<p>Mỗi tệp tin được đại diện bằng đúng một số <b>Inode</b> duy nhất. Inode lưu kích thước, quyền (<code>rwx</code>), chủ sở hữu, dấu thời gian, <b>Link Count (<code>nlink</code>)</b> và con trỏ tới các khối dữ liệu (12 con trỏ trực tiếp <b>Direct</b>, kế tiếp là <b>Single / Double / Triple Indirect</b> hoặc <b>Extents</b> trong ext4 để hỗ trợ tệp hàng TB).</p>
<p><b>Điểm quan trọng:</b> Tên tệp <b>không nằm trong Inode</b>! Thư mục thực chất là một tệp đặc biệt chứa bảng ánh xạ <code>(Tên tệp → Số Inode)</code>. Khi mở <code>/home/duy/app.js</code>, nhân đi qua lớp trừu tượng <b>VFS (Virtual File System)</b> tra tuần tự từ Root Inode <code>#2</code> xuống tới Inode của <code>app.js</code>.</p>
<h2>Hard Link (ln) vs Symbolic Link (ln -s)</h2>
<div class="prose-table"><table>
  <thead><tr><th>Tiêu chí</th><th>Hard Link (<code>ln a b</code>)</th><th>Symbolic / Soft Link (<code>ln -s a b</code>)</th></tr></thead>
  <tbody>
    <tr><td><b>Số Inode</b></td><td>Dùng <b>chung đúng 1 Inode</b> với tệp gốc (<code>nlink++</code>)</td><td>Tạo <b>Inode riêng</b> chứa chuỗi đường dẫn tới tệp gốc</td></tr>
    <tr><td><b>Khi xóa tệp gốc (<code>rm a</code>)</b></td><td>Giảm <code>nlink</code> đi 1; <b>dữ liệu vẫn sống nguyên</b> nếu <code>nlink &gt; 0</code></td><td>Link bị gãy thành <b>Dangling Symlink</b> (mở ra báo <code>ENOENT</code>)</td></tr>
    <tr><td><b>Phạm vi</b></td><td>Chỉ trong cùng 1 phân vùng, không gắn lên thư mục</td><td>Trỏ xuyên phân vùng và trỏ tới thư mục thoải mái</td></tr>
  </tbody>
</table></div>
<h2>Tính nhất quán khi mất điện: fsck vs Write-Ahead Journaling</h2>
<p>Ghi thêm 1 khối dữ liệu cần sửa 3 chỗ trên đĩa: <code>Data Block</code>, <code>Data Bitmap</code> và <code>Inode</code>. Nếu mất điện đúng giữa chừng, đĩa sẽ lệch lạc (rò rỉ khối hoặc Inode trỏ vào dữ liệu rác). Hệ thống cũ (<b>ext2</b>) phải chạy <code>fsck</code> quét sạch hàng triệu Inode mất hàng chục phút.</p>
<p>Hệ thống hiện đại (<b>ext4, XFS, NTFS</b>) dùng <b>Write-Ahead Journaling (WAL)</b>: ghi trọn gói siêu dữ liệu + dấu <code>TxBegin/TxEnd</code> tuần tự vào vùng Nhật ký trước, sau đó mới ghi về vị trí thật (Checkpoint). Khi mất điện bật lại, nhân chỉ đọc vài MB Nhật ký và phát lại (Replay) giao dịch đã Commit trong vài mili-giây! Lưu ý: lệnh <code>write()</code> thường chỉ ghi vào <b>OS Page Cache</b> trên RAM — cơ sở dữ liệu bắt buộc gọi <b><code>fsync()</code></b> để ép đẩy dữ liệu xuống đĩa vật lý đảm bảo tính bền vững (Durability).</p>`,
        ],
        drills: [
          {
            ask: 'Một tệp <code>report.pdf</code> có <code>Inode #400</code> (<code>nlink = 1</code>). Bạn chạy lệnh tạo thêm 1 <b>Hard Link</b> <code>bao_cao.pdf</code> và 1 <b>Symlink</b> <code>tat.pdf</code> cùng trỏ tới <code>report.pdf</code>, sau đó xóa tệp gốc bằng <code>rm report.pdf</code>:',
            fields: [
              { label: 'Giá trị nlink của Inode #400 ngay sau khi xóa report.pdf là bao nhiêu?', placeholder: 'Số nguyên', answer: '1', why: 'Tạo Hard Link tăng nlink từ 1 lên 2 (Symlink không tăng nlink); xóa report.pdf giảm nlink từ 2 về 1.' },
              { label: 'Tệp bao_cao.pdf (Hard Link) lúc này thế nào?', options: ['Còn đọc được dữ liệu bình thường', 'Bị lỗi không tìm thấy tệp'], answer: 'Còn đọc được dữ liệu bình thường', why: 'Hard Link trỏ trực tiếp vào Inode #400; chỉ khi nlink giảm về 0 thì OS mới thu hồi dữ liệu.' },
              { label: 'Tệp tat.pdf (Symlink) lúc này thế nào?', options: ['Không đọc được (Dangling Symlink)', 'Vẫn mở bình thường'], answer: 'Không đọc được (Dangling Symlink)', why: 'Symlink chỉ lưu chuỗi đường dẫn "report.pdf" nên khi tên đó biến mất, link bị gãy.' },
            ],
            hint: 'Hard Link tăng nlink và dùng chung Inode; Symlink chỉ là lối tắt theo tên đường dẫn.',
          },
          {
            ask: 'Hiểu sâu về Crash Consistency và OS Page Cache:',
            fields: [
              { label: 'Vì sao ext4 (Journaling) khởi động phục hồi sau mất điện nhanh gấp hàng trăm lần ext2 (fsck)?', options: ['Chỉ cần đọc và phát lại (Replay) vùng nhật ký WAL ngắn thay vì quét toàn bộ ổ đĩa', 'Vì ext4 không lưu dữ liệu xuống ổ cứng'], answer: 'Chỉ cần đọc và phát lại (Replay) vùng nhật ký WAL ngắn thay vì quét toàn bộ ổ đĩa', why: 'Journal ghi gói gọn các giao dịch dở dang trong vài MB thay vì kiểm tra hàng triệu Inode.' },
              { label: 'Lệnh hệ thống nào giúp Database ép đẩy dữ liệu từ OS Page Cache (RAM) xuống đĩa vật lý thật trước khi báo COMMIT thành công?', options: ['fsync()', 'fork()', 'brk()'], answer: 'fsync()', why: 'write() chỉ chép vào Page Cache trên RAM; mất điện sẽ bay sạch nếu chưa gọi fsync().' },
            ],
            hint: 'Journaling chỉ phát lại nhật ký WAL; đẩy Page Cache xuống đĩa là fsync().',
          },
        ],
      },
      {
        id: 'io-linux-container',
        title: 'Mô hình I/O (select/epoll/io_uring), Container & Chẩn đoán OS',
        lead: 'Làm thế nào Nginx hay Node.js gánh 50.000 kết nối đồng thời trên 1 máy, Docker thực chất vận hành ra sao trong nhân Linux, và cách đọc vmstat/iostat khi máy chủ chậm đột ngột.',
        lab: {
          kind: 'os-io',
          title: 'Mô phỏng C10K I/O (Thread vs select vs epoll) & Chẩn đoán Sự cố Linux',
          lead: 'Kéo số kết nối đồng thời lên 50.000 để xem vì sao epoll thắng tuyệt đối, rồi chuyển tab Chẩn đoán để thực hành đọc vmstat, iostat, dmesg và lsof.',
        },
        body: [
          `<h2>Bài toán C10K &amp; Tiến hóa mô hình I/O trên Linux</h2>
<p>Nếu máy chủ dùng mô hình <b>Blocking I/O (1 Thread / kết nối)</b>, phục vụ 20.000 kết nối cùng lúc sẽ cần 20.000 luồng (tốn hàng chục GB RAM riêng cho Stack và kiệt quệ vì Context Switch). Để vượt ngưỡng C10K, các máy chủ hiện đại dùng <b>I/O Multiplexing</b> — 1 luồng duy nhất theo dõi hàng chục nghìn File Descriptor (socket):</p>
<div class="prose-table"><table>
  <thead><tr><th>Cơ chế</th><th>Độ phức tạp</th><th>Giới hạn &amp; Cơ chế bên trong</th></tr></thead>
  <tbody>
    <tr><td><b><code>select()</code> / <code>poll()</code></b></td><td><code>O(N)</code> mỗi lần gọi</td><td><code>select</code> cứng trần <b>1.024 FD</b>; mỗi lần gọi phải copy toàn bộ danh sách <code>N</code> socket vào nhân và quét từng cái dù chỉ 1% có dữ liệu</td></tr>
    <tr><td><b><code>epoll()</code></b> (Linux)<br><code>kqueue()</code> (macOS/BSD)</td><td><b><code>O(K)</code></b> (chỉ duyệt <code>K</code> socket hoạt động)</td><td>Nhân giữ danh sách socket trong cây Đỏ-Đen + <b>Ready List</b> được cập nhật bằng callback khi card mạng có gói tin → nền tảng của <b>Nginx, Node.js (libuv), Redis, Go</b></td></tr>
    <tr><td><b><code>io_uring</code></b> (Linux 5.1+)</td><td>Gần 0 syscall</td><td>Chia sẻ 2 hàng đợi vòng (Submission Queue &amp; Completion Queue) giữa User và Kernel, hỗ trợ I/O bất đồng bộ thật sự cho cả mạng lẫn ổ đĩa</td></tr>
  </tbody>
</table></div>
<p>Kết hợp thêm kỹ thuật <b>Zero-Copy (<code>sendfile()</code>)</b>: nhân chuyển thẳng byte từ Page Cache sang bộ đệm card mạng (NIC DMA) mà <b>không copy vòng qua bộ nhớ User Space</b>, giảm một nửa số lần copy RAM và chuyển chế độ khi phát video/file tĩnh (Kafka, Nginx).</p>
<h2>Container (Docker) dưới góc nhìn Hệ điều hành</h2>
<p>Khác với <b>Máy ảo (VM)</b> chạy hẳn một nhân OS khách trên Hypervisor (tốn GB RAM, khởi động vài chục giây), <b>Container dùng chung trực tiếp nhân Linux của máy chủ</b> (khởi động trong mili-giây) nhờ 3 tính năng có sẵn của nhân:</p>
<ul>
  <li><b>Namespaces:</b> cô lập góc nhìn tài nguyên — mỗi container tưởng mình có cây <code>PID 1</code> riêng, card mạng/IP riêng, hệ thống tệp riêng.</li>
  <li><b>cgroups (Control Groups):</b> giới hạn cứng hạn mức phần cứng (ví dụ tối đa 2 nhân CPU, 1 GB RAM; vượt quá sẽ bị <b>OOM Killer</b> bắn ngay container đó mà không kéo sập máy chủ).</li>
  <li><b>OverlayFS:</b> xếp chồng các lớp image chỉ đọc (Read-Only) với 1 lớp ghi mỏng trên cùng theo cơ chế Copy-on-Write.</li>
</ul>
<h2>Bộ công cụ chẩn đoán Linux sản xuất (Brendan Gregg USE Method)</h2>
<p>Khi máy chủ chậm, đừng đoán mò — hãy kiểm tra 3 chỉ số <b>Utilization (độ bận) · Saturation (hàng chờ) · Errors (lỗi)</b> bằng 4 lệnh kinh điển: <code>vmstat 1</code> (xem <code>r</code> chạy CPU, <code>b</code> kẹt I/O, <code>si/so</code> hoán đổi Swap, <code>wa</code> % chờ đĩa), <code>iostat -xz 1</code> (xem <code>%util</code> và <code>await</code> của từng ổ đĩa), <code>lsof -p &lt;pid&gt;</code> (kiểm tra rò rỉ socket/File Descriptor gây lỗi <code>EMFILE</code>) và <code>dmesg</code> (truy tìm dấu vết OOM Killer).</p>`,
        ],
        drills: [
          {
            ask: 'Kiểm tra kiến trúc I/O hiệu năng cao và nền tảng nhân Linux của Container:',
            fields: [
              { label: 'Cơ chế I/O Multiplexing O(1) trên Linux giúp Nginx và Node.js gánh 50.000 kết nối đồng thời là gì?', options: ['epoll', 'select (giới hạn 1024 FD)', 'Blocking 1 thread mỗi kết nối'], answer: 'epoll', why: 'epoll trả về đúng tập socket đang sẵn sàng (Ready List) thay vì quét lại toàn bộ N socket.' },
              { label: 'Hai tính năng cốt lõi của nhân Linux tạo nên Container (cô lập góc nhìn + giới hạn CPU/RAM)?', options: ['Namespaces và cgroups', 'Hypervisor và BIOS', 'Base & Bounds'], answer: 'Namespaces và cgroups', why: 'Namespaces cô lập PID/Network/Mount; cgroups áp trần CPU và RAM.' },
              { label: 'Syscall giúp gửi tệp tĩnh thẳng từ OS Page Cache sang card mạng mà không copy qua User Space?', options: ['sendfile() (Zero-Copy)', 'fork()', 'sleep()'], answer: 'sendfile() (Zero-Copy)', why: 'Zero-Copy tránh 2 lần copy thừa giữa Kernel Space và User Space cùng số lần chuyển ngữ cảnh.' },
            ],
            hint: 'Linux multiplexing O(1) là epoll; Container = Namespaces + cgroups; Zero-Copy = sendfile().',
          },
          {
            ask: 'Thực hành chẩn đoán 3 sự cố máy chủ Linux thực chiến từ nhật ký hệ thống:',
            fields: [
              { label: 'Lệnh vmstat báo wa = 72%, b = 14 và iostat báo %util = 99.8% — nút thắt nằm ở đâu?', options: ['Nghẽn I/O ổ đĩa', 'Thiếu băng thông mạng', 'Lỗi CPU nóng'], answer: 'Nghẽn I/O ổ đĩa', why: 'Cột wa (iowait) và b (tiến trình Blocked chờ đĩa) tăng vọt kèm %util ổ đĩa 99.8% chứng tỏ đĩa đang bão hòa.' },
              { label: 'Ứng dụng báo "Too many open files (EMFILE)" dù RAM vẫn còn trống 80% — nguyên nhân là gì?', options: ['Chạm giới hạn File Descriptor (ulimit -n) hoặc rò rỉ socket chưa đóng', 'Ổ cứng bị đầy 100%'], answer: 'Chạm giới hạn File Descriptor (ulimit -n) hoặc rò rỉ socket chưa đóng', why: 'Mỗi TCP socket mở đều tiêu tốn 1 File Descriptor; quên đóng connection sẽ nhanh chóng chạm trần ulimit -n.' },
              { label: 'vmstat báo si/so (Swap In/Out) tăng hàng chục nghìn KB/s rồi dmesg hiện "Killed process" — đây là hiện tượng gì?', options: ['Thrashing & Linux OOM Killer', 'Deadlock giữa 2 luồng'], answer: 'Thrashing & Linux OOM Killer', why: 'Hết RAM vật lý gây hoán đổi Swap điên cuồng (Thrashing), sau đó OOM Killer buộc phải giết tiến trình ngốn RAM nhất.' },
            ],
            hint: 'wa/%util là đĩa; EMFILE là File Descriptor; si/so + Killed process là Thrashing & OOM Killer.',
          },
        ],
      },
    ],
  },
];

export default {
  id: 'he-dieu-hanh',
  title: 'Hệ điều hành',
  lang: 'Thực hành OS',
  text: 'Trọn bộ 4 chặng chuẩn OSTEP & Linux: Kiến trúc nhân & Syscall, Tiến trình & Lập lịch MLFQ, Đồng bộ & Banker Deadlock, Bộ nhớ ảo/TLB/Belady, Hệ thống tệp Inode/Journaling và epoll/Container.',
  need: 'Nên học trước: Cấu trúc dữ liệu và giải thuật.',
  groups: GROUPS,
  lessons: GROUPS.flatMap(g => g.lessons),
};
