import { breakOne, graph } from '../sim.js';

const simple = (app = 1, db = 1) => graph(`client lb app*${app} db*${db}`, 'client>lb lb>app app>db');
const cached = (app, cache = 1) => graph(`client lb app*${app} cache*${cache} db`, 'client>lb lb>app app>cache app>db');

// demo.start: mức tải lúc mở bài, tính theo tỉ lệ của demo.traffic.
export const LESSONS = {
  'uoc-luong': {
    title: 'Một triệu người dùng là bao nhiêu request?',
    lead: 'Trước khi vẽ bất cứ khối nào, hãy đổi câu "app có một triệu người dùng" thành số request mỗi giây. Con số đó quyết định bạn cần một máy hay một trăm máy.',
    calc: true,
    body: `
      <h2>Công thức chỉ có một phép chia</h2>
      <p>Lấy số người dùng mỗi ngày, nhân số việc mỗi người làm, chia cho số giây trong ngày. Một ngày có 86.400 giây, khi nhẩm cứ làm tròn thành 100.000.</p>
      <p>Kết quả là mức trung bình. Hệ thống không sập vào lúc trung bình, nó sập vào giờ cao điểm. Nhân thêm 3 đến 10 lần tùy loại app: app chat tăng đều, app đặt đồ ăn dồn hết vào 11 giờ trưa.</p>
      <h2>Bốn câu phải hỏi trước khi thiết kế</h2>
      <ul>
        <li>Giờ cao điểm có bao nhiêu request mỗi giây?</li>
        <li>Đọc nhiều hay ghi nhiều? Mạng xã hội thường đọc gấp trăm lần ghi, còn hệ thống nhận dữ liệu cảm biến thì ngược lại.</li>
        <li>Mỗi bản ghi nặng bao nhiêu, giữ trong mấy năm? Một triệu ảnh 2 MB mỗi ngày là 2 TB mỗi ngày.</li>
        <li>Chậm bao lâu thì người dùng bỏ đi? Sai số liệu vài giây có chấp nhận được không?</li>
      </ul>
      <p>Không cần đúng từng con số. Cần biết mình đang ở mức trăm, nghìn hay trăm nghìn, vì mỗi mức là một kiến trúc khác.</p>`,
    drills: [
      {
        ask: 'Dùng máy tính ước lượng ngay phía trên (hoặc tự nhẩm theo công thức làm tròn 1 ngày = 100.000 giây) cho một ứng dụng đặt đồ ăn:',
        context: 'Người dùng/ngày: 2.000.000 | Mỗi người gửi: 10 request/ngày\nHệ số giờ cao điểm (11h trưa): gấp 5 lần trung bình\nMỗi ngày lưu thêm 500.000 ảnh món ăn, mỗi ảnh 2 MB.',
        fields: [
          { label: 'Số request trung bình mỗi giây (nhẩm nhanh theo 100.000 giây/ngày, hoặc chính xác 231)?', placeholder: 'Ví dụ: 200', answer: '200', accept: ['231', '230', '200/s', '231/s'], why: '20.000.000 / 100.000 = 200/s (chia chính xác 86.400 ra ~231/s).' },
          { label: 'Mức tải giờ cao điểm (gấp 5 lần mức trung bình 200/s)?', placeholder: 'Ví dụ: 1000', answer: '1000', accept: ['1.000', '1155', '1157', '1000/s'], why: '200 × 5 = 1.000 request/giây (hoặc 231 × 5 ≈ 1.155/s). Hệ thống phải chịu được con số này chứ không phải mức trung bình.' },
          { label: 'Dung lượng ảnh phát sinh mỗi ngày (tính theo TB)?', placeholder: 'Ví dụ: 1', answer: '1', accept: ['1 tb', '1tb'], why: '500.000 × 2 MB = 1.000.000 MB ≈ 1 TB/ngày.' },
        ],
        hint: 'Tổng lượt/ngày = 2 triệu × 10 = 20 triệu. Chia 100.000 ra 200/s, nhân hệ số cao điểm 5 ra 1.000/s. 1.000.000 MB = 1 TB.',
      },
    ],
  },
  'diem-nghen': {
    title: 'Chỗ yếu nhất quyết định cả hệ thống',
    lead: 'Request đi qua nhiều khối nối tiếp nhau. Khối nào đầy trước thì cả hệ thống dừng ở đó, dù các khối còn lại đang rảnh.',
    demo: {
      ask: 'Kéo tải lên quá 500 ở cách thứ nhất, rồi thử mua thêm máy.',
      traffic: { read: 3000 }, start: 0.1,
      variants: [{ label: '1 app server', graph: simple(1) }, { label: '8 app server', graph: simple(8) }, { label: '8 app server, 2 shard', graph: simple(8, 2) }],
    },
    body: `
      <h2>Sửa xong chỗ này thì chỗ khác nghẽn</h2>
      <p>Với một app server, hệ thống dừng ở 500 request mỗi giây. Thêm máy lên 8 thì app chịu được 4.000, nhưng bạn chỉ lên được 2.000 vì giờ tới lượt database đầy. Mua thêm app server lúc này là phí tiền.</p>
      <p>Vì thế câu hỏi đúng không phải "nên dùng công nghệ gì" mà là "khối nào đang đầy". Tìm nó, sửa nó, rồi đo lại.</p>
      <h2>Chậm trước, sập sau</h2>
      <p>Để ý độ trễ khi bạn kéo tải: tới một nửa sức nó chỉ nhích nhẹ, qua khoảng 80% thì tăng dựng đứng. Máy càng bận thì request mới càng phải xếp hàng lâu.</p>
      <p>Người vận hành thường giữ máy ở khoảng 60–70% sức. Phần trống đó để dành cho lúc tải tăng bất ngờ hoặc một máy hỏng.</p>
      <h2>Độ trễ và thông lượng</h2>
      <p>Độ trễ (latency) là một request mất bao lâu. Thông lượng (throughput) là mỗi giây xong bao nhiêu request. Ngoài đời người ta đo độ trễ bằng p95 hoặc p99, tức mức mà 95% hay 99% request nhanh hơn, vì số trung bình giấu mất nhóm người dùng đang chờ lâu nhất.</p>`,
    drills: [
      {
        ask: 'Dựa vào sơ đồ mô phỏng phía trên (mỗi App server chịu 500/s, mỗi Database chịu 2.000/s), tính thông lượng tối đa và xác định nút thắt:',
        fields: [
          { label: 'Hệ thống có 8 App server (tổng 4.000/s) nối vào 1 Database (2.000/s). Thông lượng tối đa (req/s) là bao nhiêu?', placeholder: 'Số nguyên', answer: '2000', accept: ['2.000', '2000/s'], why: 'Nối tiếp nên min(4.000, 2.000) = 2.000/s; lúc này Database là điểm nghẽn.' },
          { label: 'Nếu mở rộng lên 2 shard Database (tổng 4.000/s) và giữ 8 App server, muốn giữ tải an toàn ở 70% sức thì chịu êm được tối đa bao nhiêu req/s?', placeholder: 'Số nguyên', answer: '2800', accept: ['2.800', '2800/s'], why: '4.000 × 70% = 2.800 req/s để độ trễ không vọt lên dựng đứng.' },
        ],
        hint: 'Chuỗi nối tiếp lấy giá trị nhỏ nhất giữa tổng sức App và tổng sức Database. Mức an toàn 70% của 4.000 là 4.000 × 0,7.',
      },
    ],
  },
  'them-may': {
    title: 'Mua máy to hơn hay mua thêm máy',
    lead: 'Có hai cách tăng sức: thay bằng máy mạnh hơn (scale up) hoặc thêm nhiều máy giống nhau (scale out). Cách thứ hai đi được xa hơn, nhưng app phải viết đúng kiểu.',
    demo: {
      ask: 'Cùng 4 app server. Bật load balancer lên và xem khác nhau thế nào.',
      traffic: { read: 2500 }, start: 0.4,
      variants: [{ label: '4 máy, không load balancer', graph: graph('client app*4 db', 'client>app app>db') }, { label: '4 máy, có load balancer', graph: simple(4) }],
    },
    body: `
      <h2>Máy to hơn: nhanh gọn nhưng có trần</h2>
      <p>Không phải sửa dòng code nào, chỉ đổi gói máy chủ. Với dự án nhỏ đây thường là lựa chọn đúng. Nhược điểm: máy càng to giá càng đắt vọt, tới một cỡ là hết để mua, và máy đó hỏng thì cả hệ thống nghỉ.</p>
      <h2>Thêm máy: app không được nhớ gì trong bụng</h2>
      <p>Người dùng đăng nhập ở máy A, request sau rơi vào máy B. Nếu phiên đăng nhập nằm trong RAM của máy A thì máy B không biết họ là ai.</p>
      <p>Cách giải quyết là làm app không giữ trạng thái (stateless): phiên đăng nhập để ở cache chung hoặc trong token, file tải lên để ở kho file, dữ liệu để ở database. Khi đó máy nào cũng như nhau, thêm bớt lúc nào cũng được.</p>
      <h2>Có máy rồi vẫn cần người chia việc</h2>
      <p>Bốn máy mà người dùng chỉ biết địa chỉ một máy thì ba máy kia ngồi không. Đó là việc của load balancer, học ở bài sau.</p>`,
    drills: [
      {
        ask: 'Một hệ thống đang chuyển từ 1 máy sang 4 máy App server chạy sau Load Balancer (Scale out). Xác định nơi đặt đúng từng loại dữ liệu để App trở nên stateless:',
        fields: [
          { label: 'Phiên đăng nhập & giỏ hàng tạm nên chuyển từ RAM từng máy ra đâu?', options: ['Cache chung (Redis) hoặc Token', 'Ổ đĩa cục bộ của từng App server'], answer: 'Cache chung (Redis) hoặc Token', why: 'Mọi App server đều đọc được trạng thái chung, request rơi vào máy nào cũng xử lý đúng.' },
          { label: 'Ảnh đại diện người dùng tải lên nên lưu ở đâu?', options: ['Thư mục local trên máy nhận request', 'Kho file chung (Object Storage như S3/R2)'], answer: 'Kho file chung (Object Storage như S3/R2)', why: 'Lưu ở local khiến các máy khác không thấy file đó.' },
          { label: 'Nếu có 4 App server (mỗi máy 500/s) nhưng KHÔNG có Load Balancer, hệ thống thực tế chỉ chịu được bao nhiêu req/s?', placeholder: 'Số nguyên', answer: '500', accept: ['500/s'], why: 'Toàn bộ request đổ vào 1 máy duy nhất, 3 máy kia ngồi không.' },
        ],
        hint: 'Thử chuyển qua lại 2 phương án trong sơ đồ mô phỏng phía trên để thấy khác biệt giữa có và không có Load Balancer.',
      },
    ],
  },
  'load-balancer': {
    title: 'Load balancer chia việc thế nào',
    lead: 'Load balancer đứng trước các app server, nhận mọi request rồi chuyển cho một máy còn sống. Người dùng chỉ thấy một địa chỉ.',
    demo: {
      ask: 'Giữ nguyên mức tải và làm hỏng một máy. Còn bao nhiêu chỗ dư?',
      traffic: { read: 2000 }, start: 0.7,
      variants: [{ label: '4 máy chạy tốt', graph: simple(4) }, { label: 'Hỏng 1 trong 4 máy', graph: breakOne(simple(4), 'app') }, { label: 'Hỏng 2 trong 4 máy', graph: breakOne(breakOne(simple(4), 'app'), 'app') }],
    },
    body: `
      <h2>Kiểm tra máy còn sống không</h2>
      <p>Cứ vài giây load balancer gọi thử một đường dẫn như <code>/health</code> trên từng máy. Máy nào không trả lời vài lần liền thì bị rút ra, trả lời lại thì được đưa vào. Nhờ vậy một máy chết không kéo theo cả hệ thống, miễn là các máy còn lại đủ sức gánh.</p>
      <p>Quy tắc hay dùng là N+1: tính cần N máy cho giờ cao điểm thì mua N+1.</p>
      <h2>Ba cách chia phổ biến</h2>
      <ul>
        <li><b>Lần lượt (round robin):</b> máy 1, 2, 3 rồi quay lại. Hợp khi request nặng nhẹ ngang nhau.</li>
        <li><b>Ít kết nối nhất (least connections):</b> gửi cho máy đang rảnh nhất. Hợp khi có request nhanh, có request chậm.</li>
        <li><b>Theo khóa (hash):</b> cùng một người dùng luôn vào cùng một máy. Hữu ích cho cache cục bộ và WebSocket, đổi lại dễ lệch tải.</li>
      </ul>
      <h2>Tầng 4 và tầng 7</h2>
      <p>Load balancer tầng 4 chỉ nhìn địa chỉ IP và cổng, rất nhanh. Tầng 7 đọc được nội dung HTTP nên chia theo đường dẫn được: <code>/api</code> vào nhóm máy này, <code>/images</code> vào nhóm khác. Nginx và ALB của AWS làm tầng 7.</p>
      <p>Bản thân load balancer cũng có thể hỏng. Dịch vụ thuê ngoài thường đã chạy sẵn nhiều bản. Tự dựng thì bạn cần ít nhất hai.</p>`,
    drills: [
      {
        ask: 'Thực hành tính dự phòng N+1 và chọn cấu hình Load Balancer cho cụm backend:',
        context: 'Tải giờ cao điểm: 2.000 req/s | Mỗi App server chịu tối đa: 500 req/s.\nHệ thống có cả API ngắn (10 ms) lẫn API xuất báo cáo dài (5 giây), và cần định tuyến /api khác /images.',
        fields: [
          { label: 'Để vẫn gánh trọn 2.000 req/s ngay cả khi 1 App server bất ngờ chết (quy tắc N+1), cần tối thiểu bao nhiêu App server?', placeholder: 'Số nguyên', answer: '5', accept: ['5 máy'], why: 'Cần N = 2000 / 500 = 4 máy chạy thường, cộng thêm 1 máy dự phòng = 5 máy.' },
          { label: 'Thuật toán chia tải nào phù hợp nhất khi request nhanh/chậm chênh lệch lớn?', options: ['Round Robin (lần lượt)', 'Least Connections (ít kết nối nhất)'], answer: 'Least Connections (ít kết nối nhất)', why: 'Least Connections đẩy request mới tới máy đang rảnh, tránh dồn nhiều tác vụ 5 giây vào một máy.' },
          { label: 'Để chia riêng đường dẫn /api và /images sang hai cụm server khác nhau, cần Load Balancer tầng mấy?', options: ['Tầng 4 (TCP/UDP)', 'Tầng 7 (HTTP)'], answer: 'Tầng 7 (HTTP)', why: 'Chỉ Load Balancer tầng 7 mới đọc được đường dẫn URL và header HTTP.' },
        ],
        hint: 'Tính N = tải / sức 1 máy rồi cộng 1 dự phòng. Đọc đường dẫn HTTP là việc của tầng 7.',
      },
    ],
  },
  cache: {
    title: 'Cache: đừng hỏi database cùng một câu hai lần',
    lead: 'Phần lớn lượt đọc rơi vào một phần nhỏ dữ liệu: bài hot, sản phẩm bán chạy. Giữ phần đó trong RAM thì database nhẹ đi gấp nhiều lần.',
    demo: {
      ask: 'Bật cache rồi nhìn con số đi vào database.',
      traffic: { read: 8000, hot: 0.9 }, start: 0.5,
      variants: [{ label: 'Không cache', graph: simple(20) }, { label: 'Có cache', graph: cached(20) }],
    },
    body: `
      <h2>Cache-aside, cách dùng phổ biến nhất</h2>
      <ol>
        <li>App hỏi cache. Có thì trả luôn, gọi là hit.</li>
        <li>Không có, tức miss, thì hỏi database.</li>
        <li>Ghi kết quả vào cache kèm hạn dùng (TTL), rồi trả cho người dùng.</li>
      </ol>
      <p>Tỉ lệ hit 90% nghĩa là database chỉ còn nhận 10% lượt đọc. Lên 99% thì còn 1%, tức giảm thêm mười lần. Vài phần trăm cuối đáng giá hơn bạn nghĩ.</p>
      <h2>Khó nhất là xóa cho đúng lúc</h2>
      <p>Người dùng đổi tên, database có tên mới nhưng cache vẫn giữ tên cũ. Cách thường dùng: ghi database xong thì xóa khóa đó trong cache, và luôn đặt TTL để lỡ quên xóa thì nó cũng tự hết hạn.</p>
      <p>Thứ không được sai dù một giây, như số dư tài khoản hay số vé còn lại, thì đọc từ database khi ra quyết định.</p>
      <h2>Ba kiểu sự cố hay được hỏi</h2>
      <ul>
        <li><b>Dồn cục (stampede):</b> khóa hot hết hạn, nghìn request cùng lao xuống database. Cho một request đi lấy, số còn lại đợi.</li>
        <li><b>Hết hạn đồng loạt:</b> nạp cache cùng lúc nên hết hạn cùng lúc. Cộng thêm một khoảng ngẫu nhiên vào TTL.</li>
        <li><b>Hỏi thứ không tồn tại:</b> lần nào cũng miss. Lưu luôn câu trả lời "không có" với TTL ngắn.</li>
      </ul>`,
    drills: [
      {
        ask: 'Thực hành tính lưu lượng dồn xuống Database và xử lý sự cố Cache:',
        context: 'Trang thương mại điện tử có 10.000 lượt đọc/giây. Đặt Redis Cache phía trước Database.',
        fields: [
          { label: 'Khi tỉ lệ Cache Hit đạt 95%, Database thực tế chỉ còn phải gánh bao nhiêu lượt đọc/giây?', placeholder: 'Số nguyên', answer: '500', accept: ['500/s'], why: 'Chỉ 5% trượt cache (miss): 10.000 × 5% = 500 lượt/giây.' },
          { label: 'Nếu cải thiện Hit Rate từ 95% lên 99%, Database chỉ còn nhận bao nhiêu lượt đọc/giây?', placeholder: 'Số nguyên', answer: '100', accept: ['100/s'], why: '1% của 10.000 là 100/s — nhẹ hơn thêm 5 lần nữa.' },
          { label: 'Cách ngăn 10.000 khóa cache nạp cùng lúc hết hạn đúng cùng một giây?', options: ['Cộng thêm khoảng ngẫu nhiên (jitter) vào TTL', 'Đặt TTL = 0 cho mọi khóa'], answer: 'Cộng thêm khoảng ngẫu nhiên (jitter) vào TTL', why: 'Thêm jitter làm thời điểm hết hạn rải đều, tránh sập database đồng loạt.' },
        ],
        hint: 'Tải xuống DB = Tổng lượt đọc × (100% - Hit Rate).',
      },
    ],
  },
  cdn: {
    title: 'CDN và kho file: đừng bắt app server bê ảnh',
    lead: 'Một trang web có một request lấy dữ liệu và vài chục request lấy ảnh, CSS, video. Nhóm thứ hai không cần code của bạn chạy, nên đừng để nó đi qua app.',
    demo: {
      ask: 'Cùng một lượng ảnh, ba chỗ để khác nhau.',
      traffic: { read: 500, file: 9000 }, start: 0.2,
      variants: [
        { label: 'Ảnh trong database', graph: simple(6) },
        { label: 'Ảnh ở kho file', graph: graph('client lb app*6 db storage', 'client>lb lb>app app>db app>storage') },
        { label: 'Có thêm CDN', graph: graph('client cdn lb app*6 db storage', 'client>cdn client>lb cdn>storage lb>app app>db') },
      ],
    },
    body: `
      <h2>Kho file (object storage)</h2>
      <p>Database giỏi tìm kiếm và giữ dữ liệu nhỏ, chặt chẽ. Ảnh 2 MB để trong đó làm bản sao lưu phình to và chiếm RAM của những truy vấn khác. Hãy để file ở kho như S3, R2, còn database chỉ lưu đường dẫn.</p>
      <p>Khi người dùng tải ảnh lên, app cấp một đường dẫn có chữ ký, hạn vài phút (presigned URL), rồi trình duyệt gửi thẳng file lên kho. App server không phải chuyển hộ byte nào.</p>
      <h2>CDN</h2>
      <p>CDN là hàng trăm điểm đặt máy khắp thế giới. Người ở Đà Nẵng tải ảnh từ điểm gần nhất thay vì từ máy chủ ở Singapore hay Mỹ. Lần đầu CDN lấy từ kho gốc, các lần sau trả từ bản sao.</p>
      <h2>Đổi file thì đổi tên</h2>
      <p>File đã nằm trong CDN và trong trình duyệt thì khó gọi về. Thay vì xóa cache, hãy đặt tên theo nội dung, ví dụ <code>app.3f9c1.css</code>, và cho giữ thật lâu. Sửa file thì ra tên mới, người dùng tự lấy bản mới.</p>`,
    drills: [
      {
        ask: 'Thiết kế luồng tải lên & phân phối tệp tĩnh cho web chia sẻ video/ảnh:',
        fields: [
          { label: 'Người dùng tải video 500 MB lên — luồng nào giúp App server không bị nghẽn băng thông?', options: ['Trình duyệt gửi qua App rồi App đẩy sang S3', 'App cấp Presigned URL, trình duyệt gửi thẳng lên kho file (S3/R2)'], answer: 'App cấp Presigned URL, trình duyệt gửi thẳng lên kho file (S3/R2)', why: 'App chỉ ký URL mất vài mili-giây, không phải chuyển hộ 500 MB.' },
          { label: 'Database nên lưu gì đối với mỗi ảnh/video tải lên?', options: ['Toàn bộ dữ liệu nhị phân (BLOB)', 'Đường dẫn URL và metadata (kích thước, người đăng)'], answer: 'Đường dẫn URL và metadata (kích thước, người đăng)', why: 'Giữ Database nhẹ, backup nhanh và không tốn RAM cho tệp tĩnh.' },
          { label: 'Để cập nhật tệp CSS/JS ngay lập tức dù đã bật cache dài hạn trên CDN & trình duyệt, ta làm gì?', options: ['Đặt tên tệp gắn mã băm nội dung (ví dụ app.3f9c1.css)', 'Tắt hoàn toàn CDN'], answer: 'Đặt tên tệp gắn mã băm nội dung (ví dụ app.3f9c1.css)', why: 'Tên mới coi như tệp mới, mọi lớp cache tải ngay bản mới.' },
        ],
        hint: 'Xem 3 mục Kho file (Presigned URL), CDN và Đổi file thì đổi tên ngay phía trên.',
      },
    ],
  },
  replica: {
    title: 'Read replica: chép database ra để đọc',
    lead: 'Khi cache không đỡ hết phần đọc, tạo thêm bản sao của database chỉ để đọc. Mọi lệnh ghi vẫn vào bản gốc rồi được chép sang.',
    demo: {
      ask: 'Hai loại tải khác nhau. Replica cứu được loại nào?',
      traffic: { read: 5000, write: 300 }, start: 0.3,
      variants: [
        { label: 'Đọc nhiều, 1 database', graph: simple(16) },
        { label: 'Đọc nhiều, thêm 4 replica', graph: graph('client lb app*16 db replica*4', 'client>lb lb>app app>db app>replica db>replica') },
        { label: 'Ghi nhiều, vẫn 4 replica', traffic: { read: 300, write: 5000 }, graph: graph('client lb app*16 db replica*4', 'client>lb lb>app app>db app>replica db>replica') },
      ],
    },
    body: `
      <h2>Đỡ phần đọc, không đỡ phần ghi</h2>
      <p>Mỗi replica phải chép lại toàn bộ lệnh ghi của bản gốc. Ghi 5.000 mỗi giây thì cả bản gốc lẫn từng replica đều nhận 5.000. Thêm replica lúc đó chỉ thêm máy cùng quá tải.</p>
      <h2>Bản sao luôn trễ một chút</h2>
      <p>Thường là vài mili giây, lúc bận có thể vài giây. Hậu quả hay gặp: người dùng vừa đăng bình luận, tải lại trang thì không thấy đâu, vì lượt đọc rơi vào replica chưa kịp chép.</p>
      <p>Cách xử lý: trong vài giây sau khi một người vừa ghi, cho người đó đọc từ bản gốc. Những người khác thấy trễ một chút cũng không sao.</p>
      <h2>Kiêm luôn dự phòng</h2>
      <p>Bản gốc hỏng thì một replica được đôn lên thay (failover). Nếu chép kiểu bất đồng bộ, vài lệnh ghi cuối cùng có thể mất. Chép đồng bộ thì không mất, đổi lại mỗi lệnh ghi phải chờ thêm một máy xác nhận.</p>`,
    drills: [
      {
        ask: 'Thử cả 3 kịch bản trên mô phỏng phía trên và chẩn đoán hai bài toán Read Replica:',
        fields: [
          { label: 'Hệ thống có 1 DB gốc + 4 Read Replica, mỗi máy chịu 2.000/s. Khi tải ghi tăng lên 5.000/s thì thêm Replica có hết quá tải không?', options: ['Hết quá tải vì chia đều cho 5 máy', 'Vẫn quá tải vì mọi lệnh ghi vẫn đi qua DB gốc và phải chép lại vào từng Replica'], answer: 'Vẫn quá tải vì mọi lệnh ghi vẫn đi qua DB gốc và phải chép lại vào từng Replica', why: 'Replica chỉ gánh thêm phần đọc, không chia bớt phần ghi.' },
          { label: 'Khách vừa sửa tên hồ sơ, bấm F5 lại thấy tên cũ do đọc trúng Replica chưa chép kịp. Cách xử lý chuẩn là gì?', options: ['Cho chính người vừa ghi đọc từ DB gốc trong vài giây đầu', 'Xóa hết các Replica'], answer: 'Cho chính người vừa ghi đọc từ DB gốc trong vài giây đầu', why: 'Đảm bảo read-your-own-writes cho chủ tài khoản trong khi mọi người khác vẫn đọc Replica.' },
        ],
        hint: 'Chuyển sang kịch bản "Ghi nhiều, vẫn 4 replica" ở mô phỏng để quan sát tải vào DB gốc.',
      },
    ],
  },
  sharding: {
    title: 'Sharding: chia dữ liệu ra nhiều database',
    lead: 'Khi phần ghi vượt sức một máy, không bản sao nào cứu được. Phải cắt dữ liệu thành nhiều phần, mỗi database giữ một phần.',
    demo: {
      ask: 'Cùng số tiền cho database. Bản sao hay chia phần?',
      traffic: { read: 1000, write: 5000 }, start: 0.4,
      variants: [
        { label: '1 database, 4 replica', graph: graph('client lb app*16 db replica*4', 'client>lb lb>app app>db app>replica db>replica') },
        { label: 'Chia 4 shard', graph: simple(16, 4) },
      ],
    },
    body: `
      <h2>Chọn khóa chia là quyết định khó sửa nhất</h2>
      <p>Khóa chia (shard key) cho biết một dòng dữ liệu nằm ở máy nào. Khóa tốt phải chia đều và khớp với câu hỏi hay gặp.</p>
      <ul>
        <li><b>Theo <code>user_id</code>:</b> mọi thứ của một người nằm chung một shard, mở trang cá nhân chỉ hỏi một máy.</li>
        <li><b>Theo ngày tạo:</b> nghe gọn, nhưng hôm nay ai cũng ghi vào shard của hôm nay, các shard khác ngồi không.</li>
        <li><b>Theo quốc gia:</b> shard Việt Nam đầy trong khi shard Lào trống.</li>
      </ul>
      <h2>Cái giá phải trả</h2>
      <p>Truy vấn chạm nhiều shard phải hỏi từng máy rồi gộp lại. JOIN và transaction qua nhiều shard rất khó. Thêm shard mới phải dời dữ liệu, nên người ta dùng consistent hashing để chỉ dời một phần nhỏ thay vì xáo hết.</p>
      <p>Vì thế sharding là bước cuối. Hãy thử trước: đánh index, sửa truy vấn chậm, thêm cache, thêm replica, đổi sang máy to hơn.</p>
      <h2>SQL hay NoSQL</h2>
      <p>SQL như PostgreSQL, MySQL hợp với dữ liệu có quan hệ và cần transaction: đơn hàng, thanh toán. NoSQL kiểu Cassandra, DynamoDB có sẵn việc chia dữ liệu, hợp với ghi rất nhiều và câu hỏi đơn giản biết trước: tin nhắn, nhật ký. Không rõ thì bắt đầu bằng SQL.</p>`,
    drills: [
      {
        ask: 'Thực hành chọn chiến lược chia tải Database và Shard Key:',
        fields: [
          { label: 'Tải ghi đạt 6.000/s, mỗi máy DB chịu tối đa 2.000/s. Cần tối thiểu bao nhiêu Shard để gánh hết phần ghi?', placeholder: 'Số nguyên', answer: '3', accept: ['3 shard'], why: '6.000 / 2.000 = 3 shard (thực tế nên dùng 4–5 shard để giữ ngưỡng 60–70%).' },
          { label: 'Ứng dụng nhắn tin hay truy vấn "lấy 50 tin mới nhất của phòng chat X". Nên chọn Shard Key nào?', options: ['Ngày gửi tin', 'Mã phòng chat (conversation_id)', 'Quốc gia người dùng'], answer: 'Mã phòng chat (conversation_id)', why: 'Mọi tin của cùng một phòng chat nằm trên đúng 1 shard nên truy vấn cực nhanh và dữ liệu chia đều.' },
          { label: 'Database mới chạy 300 truy vấn/giây đã chậm rì — việc cần làm ĐẦU TIÊN là gì?', options: ['Chia ngay 8 shard', 'Kiểm tra câu truy vấn chậm và đánh Index'], answer: 'Kiểm tra câu truy vấn chậm và đánh Index', why: 'Sharding là bước cuối cùng sau khi đã tối ưu truy vấn, index, cache và replica.' },
        ],
        hint: 'Chia tổng tải ghi cho sức 1 DB. Khóa chia phải gom được dữ liệu hay hỏi chung về cùng 1 shard mà không tạo điểm nóng.',
      },
    ],
  },
  'hang-doi': {
    title: 'Hàng đợi: nhận việc ngay, làm sau',
    lead: 'Không phải việc nào cũng cần xong trước khi trả lời người dùng. Gửi email, xử lý ảnh, ghi thống kê đều có thể xếp hàng cho worker làm dần.',
    demo: {
      ask: 'Lượng ghi vọt lên giờ cao điểm. Xem database ở hai cách.',
      traffic: { write: 5000 }, start: 0.7,
      variants: [
        { label: 'Ghi thẳng database', graph: simple(16) },
        { label: 'Qua hàng đợi, 3 worker', graph: graph('client lb app*16 queue worker*3 db', 'client>lb lb>app app>queue queue>worker worker>db') },
      ],
    },
    body: `
      <h2>Hàng đợi san phẳng đỉnh tải</h2>
      <p>Cao điểm có 5.000 việc mỗi giây nhưng chỉ kéo dài mười phút. Thay vì mua database chịu được 5.000, để hàng đợi giữ phần dư và worker làm đều 1.500 mỗi giây. Người dùng được trả lời ngay là "đã nhận".</p>
      <p>Đổi lại, kết quả đến trễ. Phải theo dõi độ dài hàng đợi: nếu nó tăng cả ngày không giảm thì worker không đủ, và hàng đợi chỉ đang giấu vấn đề.</p>
      <h2>Mỗi việc có thể được giao hai lần</h2>
      <p>Worker làm xong nhưng chết trước khi kịp báo xong, hàng đợi tưởng chưa làm nên giao lại. Hầu hết hàng đợi bảo đảm "ít nhất một lần", không phải "đúng một lần".</p>
      <p>Vậy nên việc phải làm lại được mà không hại gì (idempotent). Gắn mỗi việc một mã, trước khi làm kiểm tra mã đó đã xong chưa. Thiếu bước này thì khách bị trừ tiền hai lần.</p>
      <h2>Việc hỏng mãi thì để riêng</h2>
      <p>Một việc lỗi năm lần liền thì chuyển sang hàng đợi lỗi (dead letter queue) để người xem, đừng để nó quay vòng chặn các việc khác.</p>`,
    drills: [
      {
        ask: 'Thực hành tính backlog hàng đợi và xử lý trùng lặp tin nhắn:',
        context: 'Đợt mở bán kéo dài 10 giây có 5.000 đơn/giây đổ vào hàng đợi. 3 Worker xử lý đều 1.500 đơn/giây.',
        fields: [
          { label: 'Trong 10 giây cao điểm, có bao nhiêu đơn còn nằm tồn trong hàng đợi (backlog) ở giây thứ 10?', placeholder: 'Số nguyên', answer: '35000', accept: ['35.000'], why: 'Mỗi giây dư 5.000 - 1.500 = 3.500 đơn; sau 10 giây tồn 35.000 đơn.' },
          { label: 'Để Worker nhận lại cùng một thông điệp thanh toán (at-least-once) mà không trừ tiền hai lần, cần làm gì?', options: ['Gắn mã giao dịch (idempotency key) và kiểm tra mã đã xử lý chưa', 'Chỉ chạy đúng 1 Worker'], answer: 'Gắn mã giao dịch (idempotency key) và kiểm tra mã đã xử lý chưa', why: 'Chạy 1 Worker vẫn có thể chết sau khi trừ tiền; chỉ khóa chống trùng theo mã giao dịch mới an toàn.' },
          { label: 'Một tác vụ lỗi liên tiếp 5 lần nên đưa vào đâu để không làm tắc cả hàng đợi?', options: ['Dead Letter Queue (hàng đợi lỗi)', 'Đẩy lại lên đầu hàng đợi mãi mãi'], answer: 'Dead Letter Queue (hàng đợi lỗi)', why: 'Tách riêng vào Dead Letter Queue giúp kỹ sư kiểm tra sau mà không chặn các đơn hợp lệ.' },
        ],
        hint: 'Backlog mỗi giây = tải vào - tốc độ worker làm. Nhân với 10 giây.',
      },
    ],
  },
  'rate-limit': {
    title: 'Rate limit: từ chối sớm để cứu số còn lại',
    lead: 'Một con bot gửi nghìn request mỗi giây sẽ chiếm chỗ của người dùng thật. Hãy chặn nó ở cổng, trước khi app server tốn công xử lý.',
    demo: {
      ask: 'Hai phần ba số request ở đây là bot. Đặt cổng chặn vào xem.',
      traffic: { read: 1500, bot: 3000 }, start: 0.8,
      variants: [
        { label: 'Mở cửa tự do', graph: simple(5) },
        { label: 'Có API Gateway', graph: graph('client gateway lb app*5 db', 'client>gateway gateway>lb lb>app app>db') },
      ],
    },
    body: `
      <h2>Xô token (token bucket)</h2>
      <p>Mỗi người dùng có một cái xô chứa tối đa 20 token, mỗi giây được rót thêm 5. Mỗi request lấy đi một token, hết token thì bị từ chối. Cách này cho phép bấm nhanh một lúc nhưng không cho giữ tốc độ đó mãi.</p>
      <p>Chạy nhiều gateway thì số token phải để ở chỗ chung, thường là Redis. Nếu mỗi máy đếm riêng, người dùng có hạn mức nhân với số máy.</p>
      <h2>Từ chối cho tử tế</h2>
      <p>Trả mã <code>429 Too Many Requests</code> kèm header <code>Retry-After</code> cho biết bao giờ thử lại. Phía gọi phải chờ lâu dần giữa các lần thử (exponential backoff) và cộng thêm một khoảng ngẫu nhiên, nếu không nghìn máy sẽ cùng quay lại một lúc.</p>
      <h2>Giới hạn theo cái gì</h2>
      <p>Theo tài khoản hoặc khóa API thì công bằng nhất. Theo IP dễ chặn oan: cả ký túc xá có thể chung một địa chỉ. Trang đăng nhập nên giới hạn cả theo tài khoản lẫn IP để chống dò mật khẩu.</p>
      <p>Trong mô phỏng, gateway chặn được hết bot. Ngoài đời bot giỏi sẽ giả người thật, nên cổng chặn chỉ giảm bớt chứ không dọn sạch.</p>`,
    drills: [
      {
        ask: 'Thực hành thiết kế bộ giới hạn tần suất (Rate Limiter) phân tán:',
        context: 'Cụm API có 10 máy API Gateway chạy song song phía sau Load Balancer. Hạn mức mong muốn: 100 request/phút mỗi khóa API.',
        fields: [
          { label: 'Nếu mỗi Gateway tự đếm trong RAM riêng, một khách có thể lách gửi tối đa bao nhiêu request/phút?', placeholder: 'Số nguyên', answer: '1000', accept: ['1.000'], why: '10 máy × 100 = 1.000 request/phút! Muốn đếm chuẩn phải đặt bộ đếm chung trên Redis.' },
          { label: 'Khi từ chối request vượt hạn mức, Gateway trả mã trạng thái HTTP nào?', placeholder: 'Ví dụ: 400', answer: '429', accept: ['429 too many requests'], why: '429 Too Many Requests kèm header Retry-After.' },
          { label: 'Vì sao chặn đơn thuần theo IP dễ gây oan cho người dùng thật ở trường học/công ty?', options: ['Vì hàng trăm người cùng mạng nội bộ dùng chung một IP công cộng qua NAT', 'Vì IP đổi sau mỗi 1 giây'], answer: 'Vì hàng trăm người cùng mạng nội bộ dùng chung một IP công cộng qua NAT', why: 'NAT gộp cả văn phòng/ký túc xá ra cùng 1 IP công cộng nên cần ưu tiên giới hạn theo tài khoản hoặc API key.' },
        ],
        hint: 'Nếu không có bộ đếm chung (Redis), hạn mức thực tế bị nhân lên theo số máy Gateway.',
      },
    ],
  },
  'du-phong': {
    title: 'Máy nào rồi cũng hỏng',
    lead: 'Đừng hỏi "có hỏng không" mà hỏi "hỏng cái này thì còn gì chạy". Khối nào chết mà kéo cả hệ thống chết theo gọi là điểm chết duy nhất (single point of failure).',
    demo: {
      ask: 'Tắt cache đi. Database có gánh nổi phần đọc dồn xuống không?',
      traffic: { read: 5000, write: 200, hot: 0.9 }, start: 0.9,
      variants: [
        { label: 'Mọi máy chạy tốt', graph: cached(16) },
        { label: 'Cache duy nhất hỏng', graph: breakOne(cached(16), 'cache') },
        { label: 'Có 4 cache, hỏng 1', graph: breakOne(cached(16, 4), 'cache') },
      ],
    },
    body: `
      <h2>Hỏng dây chuyền</h2>
      <p>Cache chết không làm mất dữ liệu, nhưng toàn bộ lượt đọc rơi xuống database vốn chỉ quen nhận 10%. Database sập theo, app server chờ database rồi cũng cạn kết nối. Một khối phụ kéo sập cả hệ thống.</p>
      <p>Khi thiết kế, đi qua từng khối và hỏi: tắt nó thì tải dồn đi đâu, chỗ đó chịu nổi không?</p>
      <h2>Vài con số nên thuộc</h2>
      <ul>
        <li>Chạy được 99,9% thời gian nghĩa là được phép ngừng khoảng 43 phút mỗi tháng.</li>
        <li>99,99% là khoảng 4 phút mỗi tháng.</li>
        <li>Ba khối nối tiếp, mỗi khối 99,9%, thì cả chuỗi chỉ còn khoảng 99,7%.</li>
        <li>Hai khối chạy song song, mỗi khối 99%, thì lên được 99,99% nếu chúng không hỏng cùng một nguyên nhân.</li>
      </ul>
      <h2>Hỏng cho êm</h2>
      <p>Đặt thời gian chờ tối đa (timeout) cho mọi lời gọi ra ngoài. Nơi nào lỗi liên tục thì ngừng gọi một lúc (circuit breaker). Phần phụ chết thì ẩn nó đi: mục "có thể bạn thích" lỗi thì vẫn phải cho khách thanh toán.</p>`,
    drills: [
      {
        ask: 'Thực hành tính độ sẵn sàng (SLA) và thiết kế chống lỗi dây chuyền:',
        fields: [
          { label: 'Hệ thống cam kết độ sẵn sàng 99,99% thì được phép ngừng hoạt động tối đa khoảng mấy phút mỗi tháng?', placeholder: 'Số phút', answer: '4', accept: ['4 phút', '~4', '4.3', '4,3'], why: '0,01% của 43.200 phút/tháng ≈ 4,3 phút.' },
          { label: 'Ba dịch vụ nối tiếp bắt buộc, mỗi cái 99,9% — độ sẵn sàng của cả chuỗi còn khoảng bao nhiêu phần trăm?', options: ['99,99%', '99,9%', '99,7%'], answer: '99,7%', why: '0,999 × 0,999 × 0,999 ≈ 99,7%.' },
          { label: 'Dịch vụ phụ "Gợi ý sản phẩm" bị treo làm trang thanh toán treo theo — giải pháp đúng?', options: ['Đặt timeout ngắn + Circuit Breaker và ẩn phần gợi ý khi lỗi', 'Tăng timeout lên 60 giây để cố chờ'], answer: 'Đặt timeout ngắn + Circuit Breaker và ẩn phần gợi ý khi lỗi', why: 'Cách ly lỗi (graceful degradation) giúp luồng cốt lõi vẫn hoạt động bình thường.' },
        ],
        hint: 'Chuỗi nối tiếp nhân xác suất sống với nhau; phần phụ hỏng tuyệt đối không được kéo sập luồng thanh toán chính.',
      },
    ],
  },
  'nhat-quan': {
    title: 'Đúng ngay hay luôn trả lời',
    lead: 'Dữ liệu nằm ở nhiều máy thì sẽ có lúc các máy mất liên lạc với nhau. Khi đó bạn chỉ chọn được một: từ chối trả lời, hoặc trả lời mà có thể sai.',
    body: `
      <h2>Định lý CAP, nói bằng ví dụ</h2>
      <p>Hai kho ở Hà Nội và Sài Gòn cùng bán chiếc vé cuối cùng. Đường mạng giữa hai kho đứt.</p>
      <ul>
        <li><b>Chọn nhất quán (CP):</b> kho không hỏi được bên kia thì ngừng bán. Mất vài khách nhưng không bao giờ bán một vé cho hai người.</li>
        <li><b>Chọn sẵn sàng (AP):</b> cả hai vẫn bán, nối lại mạng thì xử lý trùng sau. Không mất khách nhưng có lúc phải xin lỗi.</li>
      </ul>
      <p>Đứt mạng (chữ P) là chuyện sẽ xảy ra, không phải thứ để chọn. Câu hỏi thật chỉ là C hay A, và chỉ trong lúc mạng đứt.</p>
      <h2>Mỗi phần của hệ thống chọn một kiểu</h2>
      <ul>
        <li>Tiền, vé, tồn kho lúc chốt đơn: nhất quán.</li>
        <li>Lượt thích, số người xem, bảng tin: sẵn sàng. Lệch vài giây không ai để ý.</li>
      </ul>
      <p>"Cả hệ thống dùng eventual consistency" là câu trả lời yếu. "Bảng tin chấp nhận trễ 5 giây, còn trừ tiền thì chạy trong transaction" là câu trả lời tốt.</p>
      <h2>Chống bán trùng</h2>
      <p>Cách gọn nhất là để database quyết định trong một lệnh: <code>UPDATE ve SET nguoi_mua = 7 WHERE id = 42 AND nguoi_mua IS NULL</code>. Lệnh nào đổi được một dòng thì thắng, lệnh kia đổi không dòng nào thì báo hết vé. Đọc trước rồi mới ghi thì hai người có thể cùng thấy vé còn trống.</p>`,
    drills: [
      {
        ask: 'Chọn đúng mô hình CAP (CP vs AP) và cơ chế chốt dữ liệu cho 3 tính năng thực tế:',
        fields: [
          { label: 'Bộ đếm lượt xem video / lượt thích bài viết khi đứt mạng giữa hai vùng?', options: ['CP (ngừng đếm và báo lỗi)', 'AP (vẫn phục vụ và gộp số sau — eventual consistency)'], answer: 'AP (vẫn phục vụ và gộp số sau — eventual consistency)', why: 'Lệch vài lượt xem trong vài giây không hại ai, còn chặn người xem thì giảm trải nghiệm.' },
          { label: 'Trừ tiền ví điện tử và chốt chiếc vé hòa nhạc cuối cùng?', options: ['CP (ưu tiên nhất quán tuyệt đối)', 'AP (cho cả hai cùng mua rồi xin lỗi sau)'], answer: 'CP (ưu tiên nhất quán tuyệt đối)', why: 'Tuyệt đối không được bán 1 vé cho 2 người hay tiêu 2 lần cùng 1 số dư.' },
          { label: 'Cách chống hai request đồng thời mua trùng chiếc vé cuối cùng an toàn nhất trên SQL?', options: ['SELECT kiểm tra trước rồi mới UPDATE ở ứng dụng', 'Dùng một lệnh UPDATE nguyên tử kèm điều kiện WHERE nguoi_mua IS NULL'], answer: 'Dùng một lệnh UPDATE nguyên tử kèm điều kiện WHERE nguoi_mua IS NULL', why: 'Kiểm tra và ghi gộp trong 1 lệnh nguyên tử của Database nên chỉ đúng 1 người thắng.' },
        ],
        hint: 'Tiền/vé/tồn kho chốt đơn cần CP và thao tác nguyên tử; bảng tin/lượt xem chọn AP.',
      },
    ],
  },
  'phong-van': {
    title: 'Trả lời một đề system design trong 45 phút',
    lead: 'Đề phỏng vấn kiểu "thiết kế YouTube" không có đáp án duy nhất. Người hỏi muốn xem bạn thu hẹp bài toán, tính toán và giải thích lựa chọn ra sao.',
    body: `
      <h2>Chia thời gian</h2>
      <ol>
        <li><b>5 phút, hỏi lại đề:</b> làm tính năng nào, bỏ tính năng nào, bao nhiêu người dùng, chậm bao lâu là quá.</li>
        <li><b>5 phút, ước lượng:</b> request mỗi giây lúc cao điểm, tỉ lệ đọc ghi, dung lượng mỗi năm.</li>
        <li><b>5 phút, API và dữ liệu:</b> ba tới năm API chính, vài bảng chính và cách tra cứu.</li>
        <li><b>10 phút, bản vẽ đơn giản nhất chạy được:</b> đi theo một request từ đầu tới cuối.</li>
        <li><b>15 phút, đào sâu:</b> tìm chỗ nghẽn đầu tiên theo con số đã tính, sửa, rồi tới chỗ tiếp theo.</li>
        <li><b>5 phút, tự phê bình:</b> chỗ nào chết là chết hết, theo dõi bằng chỉ số nào, tải tăng gấp mười thì sửa gì.</li>
      </ol>
      <h2>Nói lựa chọn kèm cái giá</h2>
      <p>Mẫu câu dùng được cho mọi khối: "Em chọn A vì yêu cầu B. Đổi lại chịu C. Nếu D thay đổi thì em chuyển sang E."</p>
      <p>Ví dụ: "Em đặt cache trước database vì đọc gấp trăm lần ghi. Đổi lại tên người dùng có thể cũ tối đa một phút. Nếu cần đúng ngay thì em xóa khóa trong cache mỗi lần ghi."</p>
      <h2>Lỗi hay gặp</h2>
      <ul>
        <li>Vẽ ngay Kafka và microservices khi chưa biết tải là bao nhiêu.</li>
        <li>Thêm khối mà không nói nó giải quyết con số nào.</li>
        <li>Im lặng suy nghĩ. Người hỏi chỉ chấm được phần bạn nói ra.</li>
      </ul>`,
    drills: [
      {
        ask: 'Thực hành xử lý đúng nhịp một buổi phỏng vấn System Design 45 phút:',
        fields: [
          { label: 'Vừa nghe đề "Thiết kế app gọi xe", việc ĐẦU TIÊN trong 5 phút đầu là gì?', options: ['Vẽ ngay Load Balancer, Kafka và 4 Database', 'Hỏi rõ phạm vi tính năng, số người dùng, yêu cầu độ trễ'], answer: 'Hỏi rõ phạm vi tính năng, số người dùng, yêu cầu độ trễ', why: 'Chưa chốt phạm vi và con số tải thì không biết khối nào cần, khối nào thừa.' },
          { label: 'Cách bảo vệ lựa chọn đặt Redis Cache nào thuyết phục nhất?', options: ['"Em dùng Redis vì nó nhanh và công ty lớn hay dùng."', '"Đọc 6.000/s vượt sức DB 2.000/s nên em đặt Cache; đổi lại dữ liệu có thể trễ 60s."'], answer: '"Đọc 6.000/s vượt sức DB 2.000/s nên em đặt Cache; đổi lại dữ liệu có thể trễ 60s."', why: 'Gắn chặt với con số tải cụ thể và nêu rõ cái giá đánh đổi (trade-off).' },
        ],
        hint: 'Luôn đi theo trình tự: Phạm vi -> Con số ước lượng -> Bản vẽ tối giản -> Mở rộng theo nút thắt -> Trade-off.',
      },
    ],
  },
};
