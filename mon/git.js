// Môn Git và làm việc nhóm: 4 chặng · 12 bài · 38 đề gõ lệnh thực tế + 12 câu luyện đọc.
import { GIT_DRILLS, GIT_LABS } from './git-de.js';

const GROUPS = [
  {
    title: 'Chặng 1 — Một mình trên máy',
    text: 'Lưu được, xem lại được, bỏ đi được. Chưa cần mạng, chưa cần ai.',
    lessons: [
      {
        id: 'ba-noi',
        title: 'Ba nơi của một tệp',
        lead: 'Bạn từng có thư mục toàn tệp tên "bản cuối", "bản cuối thật"? Git thay chúng bằng những mốc có tên, và chỉ lưu thứ bạn chọn.',
        lab: {
          kind: 'git',
          title: 'Terminal Git',
          lead: 'Gõ lệnh Git trực tiếp để đưa tệp đi qua thư mục làm việc, vùng chờ và kho lưu trữ.',
          challenges: GIT_LABS['ba-noi'],
        },
        drills: GIT_DRILLS['ba-noi'],
        body: [
          `<h2>Thư mục làm việc, vùng chờ và kho</h2>
<p>Giả sử bạn quản lý thư mục quán nước gồm <code>menu.txt</code> và <code>gio.txt</code>. Khi mới sửa giá trà đào, bạn chưa muốn lưu ngay giờ đóng cửa vì chủ quán chưa chốt. Nếu sao chép cả thư mục thành một bản mới kiểu <code>quan-nuoc-cuoi-that</code>, hai phần sửa sẽ dính chặt vào nhau và vài ngày sau chính bạn cũng quên bản nào mới nhất.</p>
<p>Git tách quá trình lưu thành ba nơi nối tiếp nhau: <b>thư mục làm việc (working directory)</b> là nơi bạn mở tệp ra gõ chữ hằng ngày; <b>vùng chờ (staging area)</b> là khay chọn trước những tệp sẽ được chụp ở lần lưu tới; và <b>kho (repository)</b> là nơi cất các ảnh chụp cố định gọi là <b>commit</b>. Lệnh <code>git init</code> biến một thư mục thường thành kho Git. Sau đó <code>git add</code> đưa bản hiện tại của tệp vào vùng chờ, còn <code>git commit</code> đóng toàn bộ khay đó thành một mốc lịch sử.</p>
<pre><code>$ git add menu.txt
$ git commit -m "Tăng giá trà đào"
[main 1ad60ca] Tăng giá trà đào
 1 file changed, 1 insertion(+), 1 deletion(-)</code></pre>
<h2>Commit thực chất chứa những gì</h2>
<p>Mỗi commit là một ảnh chụp toàn bộ các tệp đang được theo dõi tại thời điểm bạn gõ lệnh, kèm lời ghi mô tả, tên người làm, thời điểm và đường nối về commit cha ngay trước nó. Tệp nào không đổi thì commit mới chỉ trỏ lại bản cũ chứ không chép trùng nội dung, nên dù bạn tạo hàng trăm mốc thì dung lượng kho vẫn rất nhẹ.</p>
<p>Nhờ chuỗi nối cha con đó, Git dựng lại được toàn bộ tiến trình thay đổi từ ngày đầu lập dự án và giúp bạn đối chiếu hoặc quay về đúng trạng thái của bất kỳ mốc nào.</p>
<h2>git status là lệnh nên gõ thường xuyên nhất</h2>
<p>Khi quên mình đã đưa tệp nào vào vùng chờ, tệp nào đang sửa dở hay tệp nào mới tạo chưa được theo dõi, bạn chỉ cần gõ <code>git status</code>. Lệnh này so sánh từng cặp nơi cạnh nhau và in sẵn gợi ý lệnh tiếp theo ngay trên màn hình:</p>
<pre><code>$ git status
On branch main
Changes to be committed:
  (use "git restore --staged &lt;file&gt;..." to unstage)
	modified:   menu.txt

Changes not staged for commit:
  (use "git add &lt;file&gt;..." to update what will be committed)
  (use "git restore &lt;file&gt;..." to discard changes in working directory)
	modified:   menu.txt</code></pre>
<p>Mục <code>Changes to be committed</code> là phần khác nhau giữa vùng chờ và commit gần nhất. Mục <code>Changes not staged for commit</code> là phần khác nhau giữa thư mục làm việc và vùng chờ. Nếu một tệp hiện ở cả hai mục như ví dụ trên, nghĩa là bạn đã sửa tiếp tệp đó sau khi chạy <code>git add</code>.</p>
<h2>Khai tên và email một lần trên máy thật</h2>
<p>Trong phòng lab trên trang, tên người dùng đã đặt sẵn. Khi cài Git lần đầu trên máy cá nhân, bạn cần khai báo danh tính để mỗi commit ghi đúng tác giả. Bạn chỉ phải chạy hai dòng dưới đây một lần duy nhất cho cả máy:</p>
<pre><code>$ git config --global user.name "Ten Cua Ban"
$ git config --global user.email "ban@example.com"</code></pre>
<p><b>Dễ nhầm:</b> sửa tiếp tệp sau khi đã gõ <code>git add</code> thì bản được lưu khi commit vẫn là bản cũ lúc bạn gõ <code>add</code>. Bạn phải chạy <code>git add</code> thêm một lần nữa để cập nhật vùng chờ trước khi commit.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Getting-Started-What-is-Git%3F" target="_blank" rel="noopener noreferrer">Git Book — What is Git?</a></li>
  <li><a href="https://git-scm.com/book/en/v2/Git-Basics-Recording-Changes-to-the-Repository" target="_blank" rel="noopener noreferrer">Git Book — Recording Changes to the Repository</a></li>
</ul>`,
        ],
      },
      {
        id: 'xem-lai',
        title: 'Xem lại lịch sử',
        lead: 'Khách hỏi món đã biến mất khỏi menu. Lịch sử cho biết ai bỏ nó, lúc nào, trong lần sửa nào.',
        lab: {
          kind: 'git',
          title: 'Terminal Git',
          lead: 'Tra cứu lịch sử bằng log, show, diff, lấy lại tệp từ mốc cũ và gắn nhãn tag.',
          challenges: GIT_LABS['xem-lai'],
        },
        drills: GIT_DRILLS['xem-lai'],
        body: [
          `<h2>Đọc danh sách commit và xem chi tiết một mốc</h2>
<p>Khách tới quán gọi Bạc xỉu nhưng mở <code>menu.txt</code> ra lại không thấy món đó đâu. Thay vì hỏi từng người rồi đoán mò, bạn xem danh sách lịch sử thu gọn bằng <code>git log --oneline</code> để nắm thứ tự các mốc từ mới tới cũ, rồi dùng <code>git show</code> để mở đúng phần thay đổi của từng commit:</p>
<pre><code>$ git log --oneline
3b7aa0f Thêm trà gừng
66a896d Mở cửa sớm hơn
3f2a663 Dọn lại menu
6f15407 Tăng giá cà phê sữa
09267d3 Thêm menu và giờ mở cửa

$ git show HEAD~2
commit 3f2a663f548aa30e66180cd5ae5ae9fce32ef108
Author: ban &lt;ban@quan.example&gt;
Date:   Thu Jan 1 00:02:20 2026 +0700

    Dọn lại menu

diff --git a/menu.txt b/menu.txt
index 24df4f1..927a061 100644
--- a/menu.txt
+++ b/menu.txt
@@ -1,3 +1,2 @@
 Trà đào 35k
 Cà phê sữa 27k
-Bạc xỉu 28k</code></pre>
<p>Trong đoạn đối chiếu (diff), dòng mở đầu bằng <code>@@ -1,3 +1,2 @@</code> cho biết vị trí đoạn thay đổi: bản cũ bắt đầu từ dòng 1 dài 3 dòng, bản mới bắt đầu từ dòng 1 dài 2 dòng. Dòng mở đầu bằng dấu <code>-</code> là dòng bị xóa, dấu <code>+</code> là dòng thêm mới, còn các dòng không dấu là ngữ cảnh xung quanh để bạn định vị nhanh trong tệp.</p>
<h2>Ba kiểu so sánh với git diff</h2>
<p>Tùy bạn muốn kiểm tra cặp nơi nào trong ba nơi của tệp, lệnh <code>git diff</code> đổi đối tượng so sánh theo cờ hoặc tham số đi kèm:</p>
<ul>
  <li><code>git diff</code> (không tham số): so <b>thư mục làm việc</b> với <b>vùng chờ</b>. Nếu bạn vừa <code>git add</code> xong và chưa sửa thêm gì, lệnh này trả về trống vì hai nơi đang giống hệt nhau.</li>
  <li><code>git diff --staged</code>: so <b>vùng chờ</b> với <b>commit cuối cùng</b>, rất nên chạy trước khi gõ commit để chắc chắn mình không đưa nhầm dòng thử nghiệm vào kho.</li>
  <li><code>git diff a b</code>: so trực tiếp hai mốc lịch sử bất kỳ, ví dụ <code>git diff HEAD~2 HEAD</code> để xem toàn bộ thay đổi trong hai commit gần nhất.</li>
</ul>
<h2>Gọi tên một commit và đánh dấu bằng nhãn tag</h2>
<p>Mỗi commit có một mã định danh dài 40 ký tự, nhưng bạn hầu như không cần gõ đủ. Bạn có thể chỉ commit bằng <code>HEAD</code> (chỗ đang đứng), <code>HEAD~1</code> (cha gần nhất), <code>HEAD~2</code> (lùi hai bước), mã rút gọn từ 4 đến 7 ký tự đầu như <code>3f2a663</code>, hoặc gắn một <b>nhãn (tag)</b> cố định cho các mốc đáng nhớ như bản menu đã đem đi in: <code>git tag ban-in-1 HEAD~1</code>. Khác với nhánh luôn bước lên theo commit mới, nhãn tag đứng yên mãi ở đúng commit được gắn.</p>
<p>Khi cần lấy lại riêng một tệp từ commit cũ mà không xóa lịch sử hiện có, bạn chạy <code>git restore --source=HEAD~2 menu.txt</code> rồi commit như bình thường (trên các hướng dẫn cũ bạn có thể gặp cách viết cũ là <code>git checkout HEAD~2 -- menu.txt</code>).</p>
<p><b>Dễ nhầm:</b> <code>HEAD~2</code> nghĩa là lùi hai commit tính từ vị trí đang đứng, không phải commit thứ hai tính từ ngày đầu tạo kho.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Git-Basics-Viewing-the-Commit-History" target="_blank" rel="noopener noreferrer">Git Book — Viewing the Commit History</a></li>
  <li><a href="https://git-scm.com/book/en/v2/Git-Basics-Tagging" target="_blank" rel="noopener noreferrer">Git Book — Tagging</a></li>
</ul>`,
        ],
      },
      {
        id: 'commit-gon',
        title: 'Commit gọn, không lọt rác',
        lead: 'Một commit tốt làm đúng một việc và không kéo theo mật khẩu. Cả hai đều bắt đầu từ vùng chờ.',
        lab: {
          kind: 'git',
          title: 'Terminal Git',
          lead: 'Viết tệp .gitignore, gỡ tệp đã lỡ theo dõi bằng git rm --cached và tách commit sạch theo từng việc.',
          challenges: GIT_LABS['commit-gon'],
        },
        drills: GIT_DRILLS['commit-gon'],
        body: [
          `<h2>Một commit một việc, lời ghi nói rõ thay đổi</h2>
<p>Giả sử buổi sáng bạn vừa tăng giá bạc xỉu trong <code>menu.txt</code> vừa đổi giờ mở cửa sớm hơn trong <code>gio.txt</code>. Nếu gom cả hai vào một commit duy nhất, đến trưa chủ quán đổi ý muốn giữ giờ cũ thì bạn không thể hủy riêng phần sửa giờ bằng một lệnh, mà phải mở tệp lần tìm và sửa tay từng chỗ.</p>
<p>Vùng chờ sinh ra chính để tách việc: bạn <code>git add menu.txt</code> rồi commit với lời ghi <code>Tăng giá bạc xỉu</code>, sau đó mới <code>git add gio.txt</code> và commit <code>Mở cửa sớm hơn</code>. Dòng đầu của lời ghi nên ngắn gọn, nêu thẳng commit này thay đổi điều gì, tránh ghi chung chung kiểu <code>sửa</code> hay <code>update</code> vì vài tuần sau đọc lại không ai hiểu chuyện gì đã xảy ra.</p>
<h2>Chặn tệp rác và mật khẩu bằng .gitignore</h2>
<p>Thư mục dự án ngoài mã nguồn luôn có những thứ không nên đưa vào lịch sử: thư viện tải về từ mạng như <code>node_modules/</code> (nặng hàng trăm megabyte và ai cũng tự cài lại được), tệp sinh tự động khi đóng gói như <code>dist/</code>, tệp nhật ký <code>*.log</code> và đặc biệt là <code>.env</code> chứa mật khẩu cơ sở dữ liệu hay khóa API. Bạn tạo tệp <code>.gitignore</code> ở gốc dự án, liệt kê mỗi mẫu một dòng rồi commit tệp <code>.gitignore</code> đó cho cả nhóm cùng dùng:</p>
<pre><code>*.log
node_modules/
.env
!quan-trong.log</code></pre>
<p>Mẫu kết thúc bằng dấu gạch chéo khớp thư mục ở mọi cấp (cả <code>src/node_modules/</code> cũng bị bỏ qua). Dấu sao khớp chuỗi ký tự bất kỳ trong tên tệp. Dòng bắt đầu bằng dấu chấm than ở phía dưới cho phép lấy lại một tệp cụ thể mà dòng phía trên vừa loại bỏ, trong khi tên tệp khớp trọn chuỗi nên <code>.env</code> sẽ không che mất <code>.env.example</code>.</p>
<h2>Gỡ tệp đã lỡ commit bằng git rm --cached</h2>
<p>Nếu bạn đã lỡ commit <code>.env</code> từ trước rồi mới thêm nó vào <code>.gitignore</code>, Git vẫn tiếp tục theo dõi tệp đó vì <code>.gitignore</code> chỉ áp dụng cho tệp chưa từng được theo dõi. Lệnh <code>git rm --cached</code> gỡ tệp khỏi vùng chờ để các commit sau không còn chứa nó nữa, đồng thời giữ nguyên tệp thật trên máy để chương trình vẫn chạy bình thường:</p>
<pre><code>$ git rm --cached .env
rm '.env'
$ git add .gitignore
$ git commit -m "Thôi theo dõi .env"
[main e95ae8a] Thôi theo dõi .env
 2 files changed, 1 insertion(+), 1 deletion(-)
 delete mode 100644 .env
 create mode 100644 .gitignore</code></pre>
<p>Chú ý cờ <code>--cached</code>: nếu bỏ quên cờ này và chạy <code>git rm .env</code>, Git sẽ xóa luôn tệp <code>.env</code> khỏi ổ đĩa máy bạn.</p>
<p><b>Dễ nhầm:</b> thêm tên tệp vào <code>.gitignore</code> không tự gỡ được tệp đã commit từ trước. Và dù bạn đã gỡ nó ở commit mới, mật khẩu cũ vẫn còn nằm trong lịch sử các commit trước đó nên nếu đã lộ thì phải đổi mật khẩu ngay.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/docs/gitignore" target="_blank" rel="noopener noreferrer">Git Documentation — gitignore</a></li>
</ul>`,
        ],
      },
      {
        id: 'hoan-tac',
        title: 'Quay lại, bỏ đi, đảo ngược',
        lead: 'Có bốn kiểu "bỏ đi" khác nhau. Chọn nhầm một chữ là mất phần đã sửa, nên bài này đáng làm chậm.',
        lab: {
          kind: 'git',
          title: 'Terminal Git',
          lead: 'Thực hành chọn đúng lệnh giữa restore, commit --amend, reset ba mức và revert.',
          challenges: GIT_LABS['hoan-tac'],
        },
        drills: GIT_DRILLS['hoan-tac'],
        body: [
          `<h2>Chọn đúng lệnh theo vị trí thay đổi</h2>
<p>Khi muốn hủy một thay đổi trong Git, việc đầu tiên không phải là gõ đại một lệnh nhớ mang máng mà là trả lời hai câu hỏi: phần sửa đã commit chưa, và nếu đã commit thì đã đẩy lên chỗ dùng chung chưa. Bảng dưới gom đủ các tình huống gặp hằng ngày:</p>
<div class="prose-table"><table>
  <thead><tr><th>Tình huống</th><th>Lệnh nên dùng</th><th>Tác động</th></tr></thead>
  <tbody>
    <tr><td>Chưa <code>add</code>, muốn bỏ phần sửa dở trong tệp</td><td><code>git restore &lt;tệp&gt;</code></td><td>Chép bản ở vùng chờ đè lên thư mục làm việc</td></tr>
    <tr><td>Đã <code>add</code>, muốn rút khỏi vùng chờ nhưng giữ chữ đã sửa</td><td><code>git restore --staged &lt;tệp&gt;</code></td><td>Chỉ đặt lại vùng chờ về giống <code>HEAD</code></td></tr>
    <tr><td>Vừa commit xong, chưa đẩy, thiếu tệp hoặc sai lời ghi</td><td><code>git commit --amend --no-edit</code></td><td>Thay commit cuối bằng một commit mới</td></tr>
    <tr><td>Muốn lùi commit chưa đẩy lên đâu</td><td><code>git reset --soft / --mixed / --hard</code></td><td>Dời nhánh lùi lại tùy theo mức chọn</td></tr>
    <tr><td>Commit sai đã ở giữa lịch sử hoặc đã đẩy lên chung</td><td><code>git revert --no-edit &lt;commit&gt;</code></td><td>Tạo thêm commit mới làm ngược lại commit sai</td></tr>
  </tbody>
</table></div>
<h2>restore, amend và lệnh cũ checkout</h2>
<p>Trong Git hiện đại, <code>git restore</code> chuyên lo việc phục hồi tệp còn <code>git switch</code> chuyên đổi nhánh (trước kia cả hai việc đều gom chung vào lệnh cũ <code>git checkout</code>, nên bạn vẫn sẽ gặp <code>git checkout -- menu.txt</code> trong nhiều bài viết cũ). Nếu bạn lỡ gõ <code>git add .</code> rồi muốn rút riêng <code>gio.txt</code> ra khỏi vùng chờ mà giữ lại toàn bộ chữ vừa sửa, hãy nhớ thêm <code>--staged</code>: thiếu chữ đó là Git ghi đè mất phần đang sửa.</p>
<p>Khi vừa commit xong mới nhớ quên đưa <code>khuyen-mai.txt</code> vào và commit này chưa đẩy lên server, bạn đưa thêm tệp vào vùng chờ rồi dùng <code>--amend</code> để thay luôn commit cuối mà không đẻ thêm một commit thừa:</p>
<pre><code>$ git add khuyen-mai.txt
$ git commit --amend --no-edit
[main 4137ed5] Thêm trà gừng và khuyến mãi
 Date: Thu Jan 1 00:02:20 2026 +0700
 2 files changed, 2 insertions(+)
 create mode 100644 khuyen-mai.txt</code></pre>
<h2>Ba mức của git reset và vai trò của git revert</h2>
<p>Cách nhớ gọn nhất cho ba tùy chọn của <code>git reset</code> là đếm số nơi nó chạm vào trong mô hình ba nơi:</p>
<ul>
  <li><code>git reset --soft HEAD~1</code> chạm <b>một nơi</b>: chỉ dời nhãn nhánh lùi lại, giữ nguyên vùng chờ và thư mục làm việc.</li>
  <li><code>git reset HEAD~1</code> (mặc định là <code>--mixed</code>) chạm <b>hai nơi</b>: dời nhãn nhánh và xóa phần mới khỏi vùng chờ, giữ nguyên nội dung tệp trên máy.</li>
  <li><code>git reset --hard HEAD~1</code> chạm <b>cả ba nơi</b>: dời nhánh, đặt lại vùng chờ và ghi đè sạch thư mục làm việc về giống hệt commit cũ.</li>
</ul>
<p>Còn khi commit sai nằm kẹp giữa lịch sử hoặc đã đẩy cho đồng nghiệp kéo về, bạn không nên dùng <code>reset</code> vì sẽ làm lệch lịch sử của người khác. Thay vào đó, <code>git revert</code> tạo thêm một commit mới đảo ngược đúng phần thay đổi của commit sai mà vẫn giữ nguyên các commit đứng sau nó.</p>
<p><b>Dễ nhầm:</b> phần sửa dở chưa từng đưa vào Git bằng <code>git add</code> mà bị <code>git restore</code> hay <code>git reset --hard</code> đè lên thì Git chưa hề lưu bản đó nên không có cách nào cứu lại.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Git-Basics-Undoing-Things" target="_blank" rel="noopener noreferrer">Git Book — Undoing Things</a></li>
  <li><a href="https://git-scm.com/book/en/v2/Git-Tools-Reset-Demystified" target="_blank" rel="noopener noreferrer">Git Book — Reset Demystified</a></li>
</ul>`,
        ],
      },
    ],
  },
  {
    title: 'Chặng 2 — Nhánh',
    text: 'Thử việc mới mà không làm hỏng bản đang chạy.',
    lessons: [
      {
        id: 'nhanh',
        title: 'Nhánh là một cái nhãn',
        lead: 'Tạo nhánh không chép tệp nào cả. Hiểu đúng điều này thì phần còn lại của Git dễ hẳn.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Tạo nhánh mới, chuyển nhánh bằng git switch và xử lý HEAD lơ lửng.', challenges: GIT_LABS.nhanh },
        drills: GIT_DRILLS.nhanh,
        body: [
          `<h2>Nhánh chỉ là một cái tên dán vào commit</h2>
<p>Quán muốn thử bán thêm menu Tết nhưng bản <code>main</code> đang in ở quầy vẫn phải giữ ổn định để sửa lỗi giá khi cần. Nhiều người mới nghĩ tạo nhánh là sao chép cả thư mục dự án sang chỗ khác. Trong Git không phải vậy: một <b>nhánh (branch)</b> chỉ là một cái nhãn nhẹ trỏ tới đúng một commit. Khi bạn đứng trên nhánh nào rồi tạo commit mới, duy nhất cái nhãn của nhánh đó bước lên một bước, còn các nhánh khác đứng yên tại chỗ.</p>
<p>Nhờ không chép tệp nào cả, việc tạo nhánh mới hay chuyển qua lại giữa hai nhánh chỉ tốn vài mili giây, kể cả khi dự án có hàng chục nghìn tệp.</p>
<h2>HEAD và trạng thái HEAD lơ lửng</h2>
<p>Nếu kho có nhiều nhánh cùng lúc, làm sao Git biết bạn đang đứng ở nhánh nào? Git dùng một con trỏ đặc biệt tên <code>HEAD</code>. Bình thường <code>HEAD</code> trỏ vào tên một nhánh (ví dụ <code>main</code>), và nhánh đó trỏ vào commit mới nhất.</p>
<p>Đôi khi bạn muốn quay lại xem thẳng một commit cũ bằng <code>git switch --detach HEAD~1</code>. Lúc này <code>HEAD</code> trỏ thẳng vào mã commit chứ không trỏ vào nhánh nào nữa, gọi là <b>HEAD lơ lửng (detached HEAD)</b>. Nếu bạn lỡ commit ngay ở đây rồi chuyển về <code>main</code>, commit vừa tạo sẽ không có nhãn nhánh nào giữ lại và Git sẽ cảnh báo. Muốn giữ lại commit đó, bạn chỉ cần gắn một nhánh mới ngay tại chỗ bằng <code>git switch -c ghi-chu</code>.</p>
<h2>Tạo nhánh, chuyển nhánh và đặt tên theo việc</h2>
<p>Để vừa tạo nhánh mới vừa chuyển ngay sang nhánh đó, bạn dùng <code>git switch -c</code> (trên các hướng dẫn cũ thường viết là <code>git checkout -b</code>):</p>
<pre><code>$ git switch -c menu-tet
Switched to a new branch 'menu-tet'
$ git add tet.txt
$ git commit -m "Thêm menu Tết"
[menu-tet 98cad3c] Thêm menu Tết
 1 file changed, 1 insertion(+)
 create mode 100644 tet.txt</code></pre>
<p>Khi đi làm thực tế, hãy đặt tên nhánh ngắn, không dấu, nói rõ công việc đang làm như <code>menu-tet</code>, <code>sua-gio-dong-cua</code> hoặc <code>them-banh</code>, tránh đặt các tên mơ hồ kiểu <code>test1</code> hay <code>lam-tam</code>. Nếu lỡ commit nhầm một việc thử nghiệm lên <code>main</code>, bạn cũng chỉ cần tạo nhánh mới tại chỗ đứng hiện tại rồi dùng <code>git reset --hard HEAD~1</code> để dời <code>main</code> lùi về một bước.</p>
<p><b>Dễ nhầm:</b> lệnh <code>git branch menu-tet</code> chỉ tạo thêm nhãn nhánh chứ không chuyển chỗ đứng của bạn sang đó. Nếu gõ xong mà commit ngay, commit mới vẫn rơi vào nhánh cũ.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Git-Branching-Branches-in-a-Nutshell" target="_blank" rel="noopener noreferrer">Git Book — Branches in a Nutshell</a></li>
</ul>`,
        ],
      },
      {
        id: 'gop-nhanh',
        title: 'Gộp nhánh',
        lead: 'Cùng một lệnh git merge, có lúc sinh thêm commit, có lúc không. Khác nhau ở chỗ main đã đi tiếp hay chưa.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Thực hành gộp tua nhanh, gộp hai cha và dọn nhánh đã gộp.', challenges: GIT_LABS['gop-nhanh'] },
        drills: GIT_DRILLS['gop-nhanh'],
        body: [
          `<h2>Gộp tua nhanh và commit gộp hai cha</h2>
<p>Bạn hoàn thành xong nhánh <code>menu-tet</code> và muốn đưa món mới lên <code>main</code>. Trước hết bạn phải đứng ở nhánh nhận (<code>git switch main</code>), rồi mới gọi <code>git merge menu-tet</code>. Tùy vào việc <code>main</code> có đi tiếp kể từ lúc tách nhánh hay không, Git xử lý theo một trong hai kiểu:</p>
<ul>
  <li><b>Tua nhanh (fast-forward):</b> từ lúc bạn tách <code>menu-tet</code>, nhánh <code>main</code> không có thêm commit nào. Git không cần tạo commit mới mà chỉ việc dời thẳng nhãn <code>main</code> lên đứng chung chỗ với <code>menu-tet</code>.</li>
  <li><b>Commit gộp hai cha (merge commit):</b> cả <code>main</code> (đổi giờ đóng cửa) lẫn <code>menu-tet</code> (thêm <code>tet.txt</code>) đều đã đi tiếp theo hai hướng. Git kết hợp thay đổi của cả hai bên và tạo một commit mới có hai commit cha nối hai đường lịch sử lại với nhau.</li>
</ul>
<p>Nếu bạn muốn luôn lưu lại dấu vết rằng từng có một nhánh tách ra ngay cả khi có thể tua nhanh, hãy thêm cờ <code>--no-ff</code> vào lệnh <code>git merge</code>.</p>
<pre><code>$ git switch main
Switched to branch 'main'
$ git merge menu-tet
Updating 09267d3..98cad3c
Fast-forward
 tet.txt | 1 +
 1 file changed, 1 insertion(+)
 create mode 100644 tet.txt</code></pre>
<h2>Đọc đồ thị nhánh với git log</h2>
<p>Khi kho có nhiều nhánh rẽ ra rồi nhập lại, bạn dùng <code>git log --oneline --graph --all</code> để xem toàn bộ lịch sử dạng sơ đồ chữ đọc từ dưới lên trên theo chiều thời gian:</p>
<pre><code>*   2d1d6a1 Merge branch 'menu-tet'
|\  
| * 98cad3c Thêm menu Tết
* | 6df93b6 Đóng cửa muộn hơn
|/  
* 09267d3 Thêm menu và giờ mở cửa</code></pre>
<p>Mỗi dấu hoa thị là một commit. Nhìn từ dưới lên, <code>09267d3</code> là điểm tách chung của hai nhánh; nhánh phải có <code>98cad3c</code>, nhánh trái có <code>6df93b6</code>; cuối cùng commit gộp <code>2d1d6a1</code> nối hai cha lại thành một đường.</p>
<h2>Kiểm tra và dọn các nhánh đã gộp xong</h2>
<p>Sau khi nhánh <code>sua-gio</code> hay <code>them-tra</code> đã gộp vào <code>main</code>, bạn nên xóa nhãn nhánh cũ đi để danh sách nhánh luôn gọn. Lệnh <code>git branch --merged</code> liệt kê đúng những nhánh đã nằm gọn trong nhánh hiện tại. Lệnh <code>git branch -d</code> chỉ cho phép xóa các nhánh đã gộp và sẽ chặn lại nếu nhánh đó còn commit chưa đưa vào đâu, trong khi <code>git branch -D</code> ép xóa bất chấp nên chỉ dùng khi bạn thật sự muốn bỏ nhánh thử nghiệm.</p>
<p><b>Dễ nhầm:</b> lệnh <code>git merge X</code> luôn gộp nhánh <code>X</code> <b>vào nhánh bạn đang đứng</b>, không phải gộp nhánh đang đứng vào <code>X</code>. Đứng nhầm nhánh là bạn gộp ngược chiều ngay lập tức.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Git-Branching-Basic-Branching-and-Merging" target="_blank" rel="noopener noreferrer">Git Book — Basic Branching and Merging</a></li>
</ul>`,
        ],
      },
      {
        id: 'xung-dot',
        title: 'Khi hai bên sửa cùng một chỗ',
        lead: 'Xung đột không phải lỗi. Git gộp được mọi chỗ khác và dừng lại hỏi bạn đúng chỗ nó không tự quyết được.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Đọc dấu xung đột, sửa tệp, hủy gộp dở bằng --abort và hoàn tất merge.', challenges: GIT_LABS['xung-dot'] },
        drills: GIT_DRILLS['xung-dot'],
        body: [
          `<h2>Vì sao xảy ra xung đột khi gộp</h2>
<p>Khi gộp nhánh <code>gia-moi</code> vào <code>main</code>, Git không chỉ nhìn hai bản mới nhất mà luôn đối chiếu cả hai với <b>bản gốc chung (merge base)</b> ở nơi hai nhánh từng tách nhau. Nếu <code>main</code> sửa dòng đầu tiên còn <code>gia-moi</code> sửa dòng cuối cùng, Git tự gộp sạch sẽ không cần hỏi ai.</p>
<p><b>Xung đột (merge conflict)</b> chỉ xảy ra khi cả hai nhánh cùng sửa vào đúng một dòng hoặc hai dòng sát nhau theo hai cách khác nhau, ví dụ <code>main</code> sửa trà đào thành 39k còn <code>gia-moi</code> sửa thành 42k. Lúc đó Git dừng lại giữa chừng và ghi cả hai phương án vào tệp để con người tự chốt.</p>
<h2>Đọc dấu xung đột, sửa tệp và đóng lần gộp</h2>
<p>Khi gặp xung đột, Git in rõ tên tệp vướng và đánh dấu trực tiếp trong tệp bằng ba dòng ký hiệu:</p>
<pre><code>$ git merge gia-moi
Auto-merging menu.txt
CONFLICT (content): Merge conflict in menu.txt
Automatic merge failed; fix conflicts and then commit the result.</code></pre>
<pre><code>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD
Trà đào 39k
=======
Trà đào 42k
&gt;&gt;&gt;&gt;&gt;&gt;&gt; gia-moi
Cà phê sữa 25k</code></pre>
<p>Phần nằm giữa <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt; HEAD</code> và <code>=======</code> là nội dung của nhánh bạn đang đứng. Phần nằm giữa <code>=======</code> và <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt; gia-moi</code> là nội dung của nhánh đang gộp vào. Những dòng như <code>Cà phê sữa 25k</code> ở ngoài khối dấu đã được Git tự gộp xong. Bạn mở tệp, xóa sạch cả ba dòng dấu rồi thay bằng nội dung chốt cuối cùng (ví dụ <code>Trà đào 40k</code>), lưu lại, gõ <code>git add menu.txt</code> để báo đã xử lý xong, rồi <code>git commit --no-edit</code> để hoàn tất commit gộp.</p>
<p>Nếu giữa chừng bạn phát hiện chưa đủ thông tin để quyết định và muốn hủy ngang lần gộp này, chỉ cần gõ <code>git merge --abort</code>. Mọi tệp và trạng thái kho sẽ trở về nguyên vẹn như trước khi bạn chạy lệnh gộp.</p>
<h2>Cách hạn chế gặp xung đột lớn trong thực tế</h2>
<p>Xung đột nhỏ rất dễ xử lý, thứ làm tốn thời gian là xung đột trải dài hàng trăm dòng. Để tránh rơi vào cảnh đó, mỗi nhánh nên sống ngắn ngày (một đến hai ngày là gộp), thường xuyên kéo thay đổi mới từ <code>main</code> về sớm, và tuyệt đối không chạy công cụ định dạng lại toàn bộ tệp trong cùng một nhánh với phần sửa logic nghiệp vụ.</p>
<p><b>Dễ nhầm:</b> Git không hề kiểm tra xem bạn đã xóa ba dòng dấu <code>&lt;&lt;&lt;&lt;&lt;&lt;&lt;</code>, <code>=======</code>, <code>&gt;&gt;&gt;&gt;&gt;&gt;&gt;</code> hay chưa. Hễ bạn gõ <code>git add</code> là Git tin ngay bạn đã sửa xong và cho commit luôn cả các dấu đó vào mã nguồn.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/addressing-merge-conflicts/resolving-a-merge-conflict-using-the-command-line" target="_blank" rel="noopener noreferrer">GitHub Docs — Resolving a merge conflict using the command line</a></li>
</ul>`,
        ],
      },
    ],
  },
  {
    title: 'Chặng 3 — Làm chung',
    text: 'Từ đây có Lan, có server, và có lúc hai người cùng đẩy.',
    lessons: [
      {
        id: 'kho-chung',
        title: 'Kho trên server',
        lead: 'Mỗi người có trọn bộ lịch sử trên máy mình. Server chỉ là một bản nữa mà cả nhóm hẹn nhau dùng chung.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Thực hành clone, remote add, push -u, fetch và pull với kho trên server.', challenges: GIT_LABS['kho-chung'] },
        drills: GIT_DRILLS['kho-chung'],
        body: [
          `<h2>Mỗi máy giữ trọn bộ lịch sử, server chỉ là điểm hẹn</h2>
<p>Khác với kiểu chia sẻ thư mục trên mạng nội bộ, Git là hệ thống phân tán: máy bạn có đủ mọi commit, máy đồng nghiệp Lan cũng có đủ mọi commit. <b>Kho từ xa (remote repository)</b> trên server thực chất chỉ là một bản sao chung mà cả nhóm quy ước cùng đẩy lên và tải về.</p>
<p>Khi Lan đã đưa dự án quán nước lên địa chỉ <code>https://git.example/quan-nuoc.git</code>, bạn dùng một lệnh duy nhất là <code>git clone &lt;địa-chỉ&gt;</code> để tải trọn lịch sử về máy. Lệnh này tự đặt tên tắt <code>origin</code> cho địa chỉ server và nối sẵn nhánh <code>main</code> của bạn theo dõi nhánh <code>origin/main</code>. Ngược lại, nếu bạn khởi tạo kho trên máy trước còn server đang trống, bạn tự nối bằng <code>git remote add origin &lt;địa-chỉ&gt;</code> rồi đẩy lần đầu bằng <code>git push -u origin main</code> để thiết lập nhánh theo dõi (upstream branch) cho các lần sau.</p>
<h2>Ba cái tên dễ rối: main, origin/main và server</h2>
<p>Khi làm việc nhóm, bạn cần tách bạch đúng ba vị trí khác nhau:</p>
<ul>
  <li><code>main</code> trên máy bạn: nhánh bạn đang làm việc và tạo commit hằng ngày.</li>
  <li><code>main</code> trên server: trạng thái thật mới nhất mà đồng nghiệp vừa đẩy lên.</li>
  <li><code>origin/main</code> trên máy bạn: <b>nhánh theo dõi từ xa (remote-tracking branch)</b> ghi nhớ vị trí của server ở lần gần nhất máy bạn hỏi thăm. Nếu bạn chưa kết nối lại với server, nhãn này đứng yên dù Lan vừa đẩy thêm ba commit mới.</li>
</ul>
<h2>Xem trước bằng git fetch, lấy và gộp bằng git pull</h2>
<p>Khi nghe Lan nhắn vừa cập nhật menu nhưng bạn muốn xem Lan sửa những gì trước khi cho vào nhánh của mình, hãy dùng <code>git fetch</code>. Lệnh này tải các commit mới về máy và dời <code>origin/main</code> lên, tuyệt đối không động tới <code>main</code> hay tệp bạn đang mở:</p>
<pre><code>$ git fetch
From https://git.example/quan-nuoc
   09267d3..5700653  main       -> origin/main
$ git log --oneline main..origin/main
5700653 Lan thêm trà gừng</code></pre>
<p>Khi đã yên tâm muốn đưa phần mới đó vào nhánh đang đứng ngay, bạn dùng <code>git pull</code>. Thực chất <code>git pull</code> chính là chạy <code>git fetch</code> rồi gộp <code>origin/main</code> vào nhánh hiện tại trong cùng một bước.</p>
<p><b>Dễ nhầm:</b> dòng thông báo <code>Your branch is up to date with 'origin/main'</code> trong <code>git status</code> chỉ so với lần <code>git fetch</code> gần nhất, không phải kiểm tra trực tiếp với server ở thời điểm hiện tại.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Git-Basics-Working-with-Remotes" target="_blank" rel="noopener noreferrer">Git Book — Working with Remotes</a></li>
  <li><a href="https://git-scm.com/book/en/v2/Git-Branching-Remote-Branches" target="_blank" rel="noopener noreferrer">Git Book — Remote Branches</a></li>
</ul>`,
        ],
      },
      {
        id: 'push-bi-tu-choi',
        title: 'Push bị từ chối',
        lead: 'Sớm muộn bạn cũng gặp chữ rejected. Git đang giữ hộ phần của đồng nghiệp, đừng vội thêm --force.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Xử lý push bị từ chối khi đồng nghiệp đẩy trước và giải quyết xung đột lúc kéo về.', challenges: GIT_LABS['push-bi-tu-choi'] },
        drills: GIT_DRILLS['push-bi-tu-choi'],
        body: [
          `<h2>Vì sao server từ chối lệnh push của bạn</h2>
<p>Buổi sáng bạn và Lan cùng xuất phát từ một commit trên <code>main</code>. Lan đổi giờ đóng cửa rồi đẩy lên server trước. Mười phút sau, bạn thêm món trà gừng, commit và chạy <code>git push</code> thì nhận ngay thông báo bị chặn:</p>
<pre><code>$ git push
To https://git.example/quan-nuoc.git
 ! [rejected]        main -> main (fetch first)
error: failed to push some refs to 'https://git.example/quan-nuoc.git'</code></pre>
<p>Server không bị lỗi mạng mà đang bảo vệ công sức của Lan. Nếu server nhận commit của bạn lúc này, nhánh <code>main</code> trên server sẽ nhảy sang nhánh của bạn và làm rơi mất commit mà Lan vừa đẩy. Chữ <code>fetch first</code> nhắc rõ: hãy kéo phần của đồng nghiệp về gộp trên máy bạn trước.</p>
<h2>Hai cách kéo về khi hai bên đã lệch nhau</h2>
<p>Trong các bản Git gần đây, khi nhánh máy bạn và nhánh trên server cùng có commit mới (divergent branches), gõ trần <code>git pull</code> sẽ bị dừng lại và yêu cầu bạn chọn rõ chiến lược gộp:</p>
<ul>
  <li><code>git pull --no-rebase</code>: tải commit của Lan về rồi tạo một commit gộp hai cha nối lịch sử của hai người. Đồ thị có hình thoi nhỏ ghi nhận đúng thời điểm hai bên nhập lại.</li>
  <li><code>git pull --rebase</code>: tải commit của Lan về, rồi nhấc commit chưa đẩy của bạn đặt nối tiếp ngay phía trên commit của Lan. Đồ thị phẳng thành một đường thẳng gọn gàng, không có commit gộp thừa.</li>
</ul>
<p>Nếu bạn và Lan cùng sửa vào một dòng giá trong <code>menu.txt</code>, cả hai cách đều sẽ dừng lại báo xung đột. Bạn mở tệp sửa chốt giá đúng, gõ <code>git add menu.txt</code>, rồi gõ <code>git commit --no-edit</code> (nếu đang đi theo <code>--no-rebase</code>) hoặc <code>git rebase --continue</code> (nếu đi theo <code>--rebase</code>). Xong xuôi thì chạy lại <code>git push</code>.</p>
<h2>Nguy cơ của --force và giới hạn của --force-with-lease</h2>
<p>Lệnh <code>git push --force</code> ép server bỏ qua mọi kiểm tra và trỏ thẳng nhánh về commit trên máy bạn, tức là xóa sổ ngay commit của Lan khỏi <code>main</code>. Cờ <code>--force-with-lease</code> an toàn hơn một chút vì nó chỉ cho đẩy đè khi server vẫn đang đứng đúng chỗ <code>origin/main</code> mà máy bạn ghi nhận lần cuối. Nó hữu ích khi bạn vừa dọn lại nhánh riêng của chính mình sau khi rebase, còn với nhánh chung như <code>main</code> thì không nên đẩy đè.</p>
<p><b>Dễ nhầm:</b> nếu bạn chạy <code>git fetch</code> xong rồi mới gõ <code>git push --force-with-lease</code>, nhãn <code>origin/main</code> trên máy vừa cập nhật bằng đúng server nên <code>--force-with-lease</code> sẽ cho qua và vẫn đè mất commit của người khác.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/docs/git-pull" target="_blank" rel="noopener noreferrer">Git Documentation — git-pull</a></li>
  <li><a href="https://git-scm.com/docs/git-push" target="_blank" rel="noopener noreferrer">Git Documentation — git-push</a></li>
</ul>`,
        ],
      },
      {
        id: 'pull-request',
        title: 'Pull request và duyệt code',
        lead: 'Ở phần lớn công ty, bạn không đẩy thẳng lên main. Bạn đẩy nhánh lên, nhờ người đọc, sửa theo góp ý, rồi mới gộp.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Đẩy nhánh mới, cập nhật theo góp ý và dọn sạch nhánh cùng origin/... sau khi gộp.', challenges: GIT_LABS['pull-request'] },
        drills: GIT_DRILLS['pull-request'],
        body: [
          `<h2>Vòng đời một thay đổi khi làm theo nhóm</h2>
<p>Trong dự án có nhiều người cùng sửa, nhánh <code>main</code> thường được khóa quyền đẩy trực tiếp để tránh một lỗi nhỏ làm sập bản đang chạy. Thay vào đó, cả nhóm làm theo luồng <b>pull request</b>: bạn tách một nhánh mới từ <code>main</code> (ví dụ <code>them-banh</code>), commit công việc trên nhánh đó, rồi đẩy nhánh lên server kèm <code>-u</code> để nối nhánh theo dõi:</p>
<pre><code>$ git switch -c them-banh
Switched to a new branch 'them-banh'
$ git add banh.txt
$ git commit -m "Thêm bánh flan"
[them-banh 8c5af52] Thêm bánh flan
 1 file changed, 1 insertion(+)
 create mode 100644 banh.txt
$ git push -u origin them-banh
branch 'them-banh' set up to track 'origin/them-banh'.
To https://git.example/quan-nuoc.git
 * [new branch]      them-banh -> them-banh</code></pre>
<p>Sau khi đẩy xong, bạn lên trang quản lý mã nguồn mở một pull request xin gộp <code>them-banh</code> vào <code>main</code>. Nếu Lan góp ý giá bánh flan phải là 25k thay vì 20k, bạn chỉ cần sửa trên đúng nhánh <code>them-banh</code>, commit thêm và chạy <code>git push</code> là pull request tự động cập nhật, không cần mở cái mới. Khi pull request đã được gộp và xóa nhánh trên server, bạn chuyển về <code>main</code>, kéo về kèm <code>git pull --prune</code> để dọn sạch nhãn <code>origin/them-banh</code> đã mất, rồi xóa nhánh cũ trên máy bằng <code>git branch -d them-banh</code>.</p>
<h2>Ba nút gộp trên GitHub cho ra ba kiểu lịch sử</h2>
<ul>
  <li><b>Create a merge commit:</b> giữ nguyên từng commit trên nhánh và tạo thêm một commit gộp hai cha, giống <code>git merge --no-ff</code>.</li>
  <li><b>Squash and merge:</b> ép toàn bộ năm sáu commit vụn của nhánh thành đúng một commit gọn gàng duy nhất trên <code>main</code>.</li>
  <li><b>Rebase and merge:</b> giữ từng commit của nhánh nhưng đặt nối tiếp thẳng hàng lên đầu <code>main</code>, không tạo commit gộp (mã các commit được viết lại).</li>
</ul>
<h2>Mở pull request dễ đọc và duyệt code có trách nhiệm</h2>
<p>Một pull request tốt nên nhỏ, tập trung đúng một việc, phần mô tả nêu rõ lý do cần đổi và các bước để người duyệt tự kiểm chứng. Khi bạn là người duyệt code cho đồng nghiệp — kể cả khi đoạn code đó được sinh ra bằng AI — đừng chỉ lướt qua rồi bấm chấp thuận. Hãy kéo nhánh về chạy thử, đọc kỹ chỗ xử lý dữ liệu biên và báo lỗi, hỏi rõ đoạn nào chưa hợp lý. Một khi đã bấm nút gộp, cả người viết lẫn người bấm gộp đều cùng chịu trách nhiệm nếu bản mới phát sinh sự cố.</p>
<p><b>Dễ nhầm:</b> pull request là tính năng của các nền tảng lưu kho như GitHub, không phải một lệnh có sẵn của bản thân Git. Trên GitLab, cùng cơ chế đó được gọi là merge request.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://docs.github.com/en/get-started/using-github/github-flow" target="_blank" rel="noopener noreferrer">GitHub Docs — GitHub flow</a></li>
  <li><a href="https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/about-pull-request-merges" target="_blank" rel="noopener noreferrer">GitHub Docs — About pull request merges</a></li>
</ul>`,
        ],
      },
    ],
  },
  {
    title: 'Chặng 4 — Dọn lịch sử và cứu dữ liệu',
    text: 'Những lệnh người ta hay sợ, và lý do không cần sợ.',
    lessons: [
      {
        id: 'rebase-stash',
        title: 'Rebase, cherry-pick, stash',
        lead: 'Trước khi cho người khác xem, bạn được dọn lại lịch sử của riêng mình. Sau khi đã cho xem thì thôi.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Dời nhánh bằng rebase, gom commit bằng reset --soft, cất việc dở bằng stash và cherry-pick.', challenges: GIT_LABS['rebase-stash'] },
        drills: GIT_DRILLS['rebase-stash'],
        body: [
          `<h2>Rebase đặt lại nhánh lên gốc mới</h2>
<p>Trong lúc bạn đang làm hai commit trên nhánh riêng <code>menu-tet</code>, nhánh <code>main</code> đã đi thêm một commit đổi giờ đóng cửa. Nếu muốn lịch sử trước khi gộp thẳng một hàng thay vì rẽ nhánh hình thoi, bạn đứng ở <code>menu-tet</code> và chạy <code>git rebase main</code>. Git nhấc từng commit của <code>menu-tet</code> ra rồi áp lại lần lượt lên đầu <code>main</code>. Vì commit cha thay đổi, mỗi commit được tạo lại sẽ mang một mã mới hoàn toàn.</p>
<pre><code>So sánh đồ thị (đọc từ dưới lên):

Dùng merge:                    Dùng rebase:
*   M  Merge 'menu-tet'        * c2' Thêm mứt dừa
|\                             * c1' Thêm menu Tết
| * c2 Thêm mứt dừa            * b1  Đóng cửa muộn hơn
| * c1 Thêm menu Tết           * a0  Thêm menu và giờ mở cửa
* | b1 Đóng cửa muộn hơn
|/
* a0 Thêm menu và giờ mở cửa</code></pre>
<h2>Gom commit vụn trước khi gửi duyệt</h2>
<p>Khi tự làm trên máy, bạn có thể commit vội ba lần liên tiếp với lời ghi <code>sửa</code>, <code>sửa tiếp</code>, <code>xong</code>. Trước khi đẩy lên cho nhóm đọc, bạn gom gọn cả ba thành một commit sạch bằng <code>git reset --soft HEAD~3</code> rồi <code>git commit -m "Thêm menu Tết"</code>. Vì cờ <code>--soft</code> giữ nguyên toàn bộ thay đổi trong vùng chờ, nội dung cuối cùng không mất một ký tự nào. Trên máy thật, Git còn có <code>git rebase -i</code> để sắp xếp, sửa lời ghi hay gộp commit tùy ý (phòng lab trên trang chưa hỗ trợ chế độ tương tác này nên ta luyện cách gom bằng <code>reset --soft</code>).</p>
<h2>Lấy lẻ bằng cherry-pick và cất việc dở bằng stash</h2>
<p>Đôi khi nhánh <code>thu-nghiem</code> có hai commit nhưng bạn chỉ muốn mang riêng commit sửa lỗi giờ sang <code>main</code> mà chưa đụng tới phần thử bán bánh. Lệnh <code>git cherry-pick thu-nghiem~1</code> chép đúng thay đổi của commit đó thành một commit mới trên nhánh đang đứng.</p>
<p>Còn khi bạn đang sửa dở <code>menu.txt</code> trên <code>menu-tet</code> mà cần chuyển gấp sang <code>main</code> để sửa giờ đóng cửa, lệnh <code>git switch</code> sẽ chặn lại vì sợ đè mất phần dở dang. Lúc này <code>git stash</code> cất gọn thay đổi vào ngăn tạm và làm sạch thư mục (thêm <code>-u</code> nếu muốn cất cả tệp mới chưa từng <code>add</code>). Làm xong việc gấp bên <code>main</code>, bạn quay lại <code>menu-tet</code> và gọi <code>git stash pop</code> để lấy nguyên phần sửa dở ra làm tiếp:</p>
<pre><code>$ git stash
Saved working directory and index state WIP on menu-tet: fbd696e Thêm trà gừng
$ git switch main
Switched to branch 'main'</code></pre>
<p><b>Dễ nhầm:</b> đừng bao giờ rebase một nhánh đã đẩy lên và đang có đồng nghiệp kéo về dùng chung. Việc đổi mã hàng loạt commit cũ sẽ khiến nhánh của người khác lệch hẳn với server ở lần kéo tiếp theo.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/book/en/v2/Git-Branching-Rebasing" target="_blank" rel="noopener noreferrer">Git Book — Rebasing</a></li>
  <li><a href="https://git-scm.com/book/en/v2/Git-Tools-Stashing-and-Cleaning" target="_blank" rel="noopener noreferrer">Git Book — Stashing and Cleaning</a></li>
</ul>`,
        ],
      },
      {
        id: 'cuu-ho',
        title: 'Lỡ tay thì cứu thế nào',
        lead: 'Đã commit thì rất khó mất. Bài này tập lấy lại những thứ tưởng đã mất, trước khi bạn cần tới nó thật.',
        lab: { kind: 'git', title: 'Terminal Git', lead: 'Cứu commit sau reset --hard, dựng lại nhánh đã xóa bằng reflog và sửa commit trên server bằng revert.', challenges: GIT_LABS['cuu-ho'] },
        drills: GIT_DRILLS['cuu-ho'],
        body: [
          `<h2>Nhật ký chuyển chỗ HEAD: git reflog</h2>
<p>Nhiều người sợ <code>git reset --hard</code> hay <code>git branch -D</code> vì thấy commit biến mất khỏi <code>git log</code>. Thực tế, Git không xóa ngay các commit bị bỏ rơi khỏi kho. Theo mặc định, những commit không còn nhánh nào trỏ tới vẫn nằm yên trong kho khoảng 30 ngày trước khi bộ dọn rác (garbage collector) thu hồi.</p>
<p>Chìa khóa để tìm lại chúng là <code>git reflog</code> — cuốn sổ ghi lại mọi vị trí mà con trỏ <code>HEAD</code> từng đi qua trên máy bạn, mới nhất ở dòng trên cùng (<code>HEAD@{0}</code>):</p>
<pre><code>$ git reflog
09267d3 HEAD@{0}: reset: moving to HEAD~2
0881603 HEAD@{1}: commit: Đóng cửa muộn hơn
5e12c99 HEAD@{2}: commit: Thêm trà gừng
09267d3 HEAD@{3}: commit (initial): Thêm menu và giờ mở cửa</code></pre>
<h2>Ba tình huống cứu hộ phổ biến nhất</h2>
<ul>
  <li><b>Lỡ tay reset --hard:</b> nhìn dòng <code>HEAD@{1}</code> ngay trước lệnh reset (hoặc tên tắt <code>ORIG_HEAD</code>), rồi chạy <code>git reset --hard HEAD@{1}</code>. Cả hai commit lẫn tệp trên máy sẽ quay về nguyên vẹn.</li>
  <li><b>Xóa nhầm nhánh chưa gộp bằng -D:</b> tra trong <code>git reflog</code> để tìm dòng commit cuối của nhánh vừa xóa, rồi dựng lại đúng cái nhãn nhánh đó bằng <code>git branch menu-tet HEAD@{1}</code>.</li>
  <li><b>Commit sai đã đẩy lên server:</b> không dùng <code>reset</code> hay <code>push --force</code> vì đồng nghiệp đã tải về. Bạn chạy <code>git revert --no-edit HEAD</code> để tạo commit đảo ngược rồi <code>git push</code> bình thường.</li>
</ul>
<p>Riêng trường hợp lỡ đẩy mật khẩu hay khóa API lên kho công khai: việc đầu tiên là <b>đổi hoặc thu hồi ngay mật khẩu đó</b> vì các máy quét tự động có thể đã đọc được chỉ vài giây sau khi đẩy; dọn lịch sử Git chỉ là bước làm sau.</p>
<h2>Truy vết commit gây lỗi bằng git bisect</h2>
<p>Giả sử dự án vừa phát hiện một lỗi lạ mà tuần trước vẫn chạy tốt, nhưng giữa hai mốc đó có tới 1.000 commit. Thay vì kiểm tra từng commit một mất cả ngày, Git cung cấp <code>git bisect</code> áp dụng đúng thuật toán <b>Tìm kiếm nhị phân</b> bạn đã học ở môn Giải thuật: mỗi bước Git nhảy vào đúng commit ở giữa, bạn kiểm tra rồi báo <code>good</code> hay <code>bad</code> để cắt đôi khoảng tìm kiếm. Với 1.000 commit, bạn chỉ cần thử tối đa khoảng 10 lần là khoanh trúng thủ phạm. Phòng lab trên trang chưa có lệnh này, trên máy thật bạn dùng theo chuỗi sau:</p>
<pre><code>$ git bisect start
$ git bisect bad HEAD
$ git bisect good v1.0
Bisecting: 500 revisions left to test after this (roughly 9 steps)
...
$ git bisect reset</code></pre>
<p><b>Dễ nhầm:</b> sổ <code>reflog</code> chỉ được lưu cục bộ trên máy của bạn và không bao giờ đi theo khi <code>git push</code> hay <code>git clone</code>. Vì vậy commit bị rơi khỏi nhánh chỉ có thể cứu trên đúng chiếc máy đã tạo ra nó.</p>
<h2>Đọc thêm</h2>
<ul>
  <li><a href="https://git-scm.com/docs/git-reflog" target="_blank" rel="noopener noreferrer">Git Documentation — git-reflog</a></li>
  <li><a href="https://git-scm.com/docs/git-gc" target="_blank" rel="noopener noreferrer">Git Documentation — git-gc</a></li>
  <li><a href="https://git-scm.com/docs/git-bisect" target="_blank" rel="noopener noreferrer">Git Documentation — git-bisect</a></li>
  <li><a href="https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository" target="_blank" rel="noopener noreferrer">GitHub Docs — Removing sensitive data from a repository</a></li>
</ul>`,
        ],
      },
    ],
  },
];

export default {
  id: 'git',
  title: 'Git và làm việc nhóm',
  lang: 'Git',
  text: 'Lưu từng mốc của dự án, thử thoải mái trên nhánh riêng, và làm chung với người khác mà không đè lên nhau.',
  need: 'Nên học trước: Cơ sở lập trình.',
  groups: GROUPS,
  lessons: GROUPS.flatMap(g => g.lessons),
};
