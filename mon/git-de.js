// Đề thực hành môn Git: người học gõ lệnh trong terminal giả lập, đề chấm trạng thái kho sau khi gõ.
// Mọi đề đã chạy trên Git thật bằng test-git.mjs. Sửa đề nào thì chạy lại: node test-git.mjs
//
// Một bước là một trong ba dạng:
//   'git add .'                      lệnh gõ trong terminal
//   { write: 'menu.txt', text: '…' } sửa tệp ở khung soạn thảo (text: null là xóa tệp)
//   { lan: [ …các bước… ] }          Lan, đồng nghiệp, làm trên máy của Lan
// { fails: 'git merge x' } là lệnh mà Git thật trả về lỗi, và như thế là đúng ý đề.
//
// setup: chuẩn bị trước khi người học bắt đầu. answer: lời giải mẫu. other: cách khác cũng đúng. wrong: cách sai phải bị trượt.
// goals: từng điều kiện, hiện cho người học thấy đạt hay chưa. s là ảnh chụp kho, xem mục 4 của bản giao việc.

export const URL_KHO = 'https://git.example/quan-nuoc.git';

const write = (path, text) => ({ write: path, text });
const lan = (...steps) => ({ lan: steps });
const fails = cmd => ({ fails: cmd });

/* ---------- Hỏi ảnh chụp kho ---------- */
const up = (s, id, seen = new Set()) => {
  const stack = [id];
  while (stack.length) {
    const x = stack.pop();
    if (!x || seen.has(x)) continue;
    seen.add(x);
    stack.push(...s.commits[x].parents);
  }
  return seen;
};
const at = (s, ref) => s.commits[ref === 'HEAD' ? s.at : s.branches[ref] ?? s.tags[ref] ?? s.remotes[ref]];
const onServer = (s, ref) => s.commits[s.server[ref]];
const msgs = (s, id) => [...up(s, id)].map(x => s.commits[x].msg);
const has = (s, id, ...want) => { const m = msgs(s, id); return want.every(w => m.includes(w)); };
const count = (s, ref) => up(s, s.branches[ref]).size;
const same = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
const clean = s => s.doing === '' && !s.conflicts.length && !s.untracked.length && same(s.index, s.work) && same(s.index, at(s, 'HEAD')?.files ?? {});
const marked = text => /^(<{7}|={7}|>{7})/m.test(text ?? '');

/* ---------- Dữ liệu dùng chung ---------- */
const MENU = 'Trà đào 35k\nCà phê sữa 25k\nBạc xỉu 28k\n';
const GIO = 'Mở cửa 7h\nĐóng cửa 22h\n';
const start = [write('menu.txt', MENU), write('gio.txt', GIO), 'git init', 'git add .', 'git commit -m "Thêm menu và giờ mở cửa"'];
const shared = [...start, `git remote add origin ${URL_KHO}`, 'git push -u origin main', lan(`git clone ${URL_KHO}`)];
const MENU_TET = `${MENU}Trà gừng 30k\n`;

export const GIT_LABS = {
  /* ===== Chặng 1. Một mình trên máy ===== */
  'ba-noi': [
    {
      title: 'Ảnh chụp đầu tiên', level: 'Cơ bản',
      ask: 'Thư mục quán nước mới có một tệp <code>menu.txt</code>, chưa có Git. Biến nó thành kho Git rồi lưu <code>menu.txt</code> thành một commit, lời ghi <code>Thêm menu</code>.',
      hint: 'Ba lệnh theo thứ tự: tạo kho, đưa tệp vào vùng chờ, rồi chụp lại. Quên bước giữa thì Git báo không có gì để commit.',
      setup: [write('menu.txt', MENU)],
      answer: ['git init', 'git add menu.txt', 'git commit -m "Thêm menu"'],
      other: [['git init', 'git add .', 'git commit -m "Thêm menu"']],
      wrong: [['git init', 'git commit -m "Thêm menu"'], ['git init', 'git add menu.txt']],
      goals: [
        { t: 'Thư mục đã là kho Git', ok: s => s.repo },
        { t: 'Có một commit với lời ghi "Thêm menu"', ok: s => !!s.at && at(s, 'HEAD').msg === 'Thêm menu' },
        { t: 'Commit đó chứa menu.txt', ok: s => !!s.at && at(s, 'HEAD').files['menu.txt'] === MENU },
      ],
    },
    {
      title: 'Chỉ lưu một tệp', level: 'Cơ bản',
      ask: 'Bạn vừa sửa cả <code>menu.txt</code> lẫn <code>gio.txt</code>, nhưng giờ mở cửa thì chủ quán chưa chốt. Commit riêng <code>menu.txt</code> với lời ghi <code>Tăng giá trà đào</code>, để <code>gio.txt</code> sửa dở ở ngoài.',
      hint: 'git add nhận tên tệp. Gõ git status sau mỗi bước để xem tệp nào đang ở đâu.',
      setup: [...start, write('menu.txt', MENU.replace('35k', '39k')), write('gio.txt', GIO.replace('22h', '23h'))],
      answer: ['git add menu.txt', 'git commit -m "Tăng giá trà đào"'],
      wrong: [['git add .', 'git commit -m "Tăng giá trà đào"'], ['git commit -am "Tăng giá trà đào"']],
      goals: [
        { t: 'Commit mới có lời ghi "Tăng giá trà đào"', ok: s => at(s, 'HEAD').msg === 'Tăng giá trà đào' },
        { t: 'Commit chứa giá mới của trà đào', ok: s => at(s, 'HEAD').files['menu.txt'].includes('39k') },
        { t: 'Giờ mới chưa bị commit', ok: s => at(s, 'HEAD').files['gio.txt'] === GIO && s.index['gio.txt'] === GIO },
        { t: 'Phần sửa dở của gio.txt vẫn còn trên máy', ok: s => s.work['gio.txt'].includes('23h') },
      ],
    },
    {
      title: 'Sửa thêm sau khi đã add', level: 'Trung bình',
      ask: 'Bạn thêm món Trà gừng, gõ <code>git add</code>, rồi mới thấy sai giá và sửa lại thành 30k. Hãy commit sao cho bản được lưu là bản <b>30k</b>, lời ghi <code>Thêm trà gừng</code>.',
      hint: 'git add chụp nội dung tệp tại đúng lúc bạn gõ. Sửa tiếp thì vùng chờ vẫn giữ bản cũ. Gõ git status sẽ thấy menu.txt hiện ở cả hai mục.',
      setup: [...start, write('menu.txt', `${MENU}Trà gừng 300k\n`), 'git add menu.txt', write('menu.txt', MENU_TET)],
      answer: ['git add menu.txt', 'git commit -m "Thêm trà gừng"'],
      other: [['git commit -am "Thêm trà gừng"']],
      wrong: [['git commit -m "Thêm trà gừng"']],
      goals: [
        { t: 'Commit mới có lời ghi "Thêm trà gừng"', ok: s => at(s, 'HEAD').msg === 'Thêm trà gừng' },
        { t: 'Bản trong commit ghi 30k, không phải 300k', ok: s => at(s, 'HEAD').files['menu.txt'] === MENU_TET },
        { t: 'Không còn gì sửa dở', ok: clean },
      ],
    },
  ],

  'xem-lai': [
    {
      title: 'Tìm commit làm mất món', level: 'Trung bình',
      ask: 'Khách hỏi Bạc xỉu mà menu không còn món này. Dùng <code>git log</code> và <code>git show</code> tìm commit đã xóa nó, rồi gắn nhãn <code>mat-mon</code> vào đúng commit đó.',
      hint: 'git show HEAD~1 cho xem commit đó đổi những gì. Dòng bắt đầu bằng dấu trừ là dòng bị xóa. Gắn nhãn: git tag <tên> <commit>.',
      setup: [...start,
        write('menu.txt', MENU.replace('25k', '27k')), 'git commit -am "Tăng giá cà phê sữa"',
        write('menu.txt', 'Trà đào 35k\nCà phê sữa 27k\n'), 'git commit -am "Dọn lại menu"',
        write('gio.txt', GIO.replace('7h', '6h30')), 'git commit -am "Mở cửa sớm hơn"',
        write('menu.txt', 'Trà đào 35k\nCà phê sữa 27k\nTrà gừng 30k\n'), 'git commit -am "Thêm trà gừng"'],
      answer: ['git log --oneline', 'git show HEAD~2', 'git tag mat-mon HEAD~2'],
      wrong: [['git tag mat-mon'], ['git tag mat-mon HEAD~3']],
      goals: [
        { t: 'Có nhãn mat-mon', ok: s => !!s.tags['mat-mon'] },
        { t: 'Nhãn nằm đúng commit đã xóa Bạc xỉu', ok: s => at(s, 'mat-mon')?.msg === 'Dọn lại menu' },
      ],
    },
    {
      title: 'Lấy lại menu cũ', level: 'Trung bình',
      ask: 'Menu ở <b>hai commit trước</b> mới đúng. Lấy lại riêng <code>menu.txt</code> của bản đó, giữ nguyên <code>gio.txt</code> hiện tại, rồi commit với lời ghi <code>Lấy lại menu cũ</code>.',
      hint: 'git restore --source=<commit> <tệp> chép tệp từ một commit cũ ra thư mục làm việc. Lịch sử không bị quay ngược.',
      setup: [...start,
        write('menu.txt', 'Trà đào 99k\n'), 'git commit -am "Đổi menu"',
        write('gio.txt', GIO.replace('22h', '23h')), 'git commit -am "Đóng cửa muộn hơn"'],
      answer: ['git restore --source=HEAD~2 menu.txt', 'git commit -am "Lấy lại menu cũ"'],
      other: [['git checkout HEAD~2 -- menu.txt', 'git commit -m "Lấy lại menu cũ"']],
      wrong: [['git reset --hard HEAD~2'], ['git restore --source=HEAD~2 menu.txt']],
      goals: [
        { t: 'Có commit mới "Lấy lại menu cũ"', ok: s => at(s, 'HEAD').msg === 'Lấy lại menu cũ' },
        { t: 'menu.txt giống bản đầu tiên', ok: s => at(s, 'HEAD').files['menu.txt'] === MENU },
        { t: 'gio.txt vẫn là giờ mới', ok: s => at(s, 'HEAD').files['gio.txt'].includes('23h') },
        { t: 'Không mất commit nào', ok: s => has(s, s.at, 'Đổi menu', 'Đóng cửa muộn hơn') },
      ],
    },
    {
      title: 'Đánh dấu bản đã in', level: 'Cơ bản',
      ask: 'Tờ menu dán ở quầy được in từ <b>commit ngay trước</b> commit mới nhất. Gắn nhãn <code>ban-in-1</code> vào commit đó để sau này tìm lại.',
      hint: 'HEAD là commit đang đứng, HEAD~1 là commit ngay trước nó.',
      setup: [...start, write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"', write('gio.txt', GIO.replace('7h', '8h')), 'git commit -am "Mở cửa muộn hơn"'],
      answer: ['git tag ban-in-1 HEAD~1'],
      wrong: [['git tag ban-in-1'], ['git branch ban-in-1 HEAD~1']],
      goals: [
        { t: 'Có nhãn ban-in-1', ok: s => !!s.tags['ban-in-1'] },
        { t: 'Nhãn nằm ở commit "Thêm trà gừng"', ok: s => at(s, 'ban-in-1')?.msg === 'Thêm trà gừng' },
      ],
    },
  ],

  'commit-gon': [
    {
      title: 'Đừng lưu tệp rác', level: 'Cơ bản',
      ask: 'Dự án có <code>app.js</code>, thư mục thư viện tải về <code>node_modules</code> và tệp <code>.env</code> chứa mật khẩu. Viết <code>.gitignore</code> để Git bỏ qua hai thứ sau, rồi commit phần còn lại.',
      hint: 'Mỗi dòng trong .gitignore là một mẫu. Tên thư mục kết thúc bằng dấu gạch chéo: node_modules/',
      setup: ['git init', write('app.js', 'console.log("quán nước");\n'), write('node_modules/thu-vien.js', '// tải về\n'), write('.env', 'MAT_KHAU=tradao123\n')],
      answer: [write('.gitignore', 'node_modules/\n.env\n'), 'git add .', 'git commit -m "Thêm app và gitignore"'],
      wrong: [['git add .', 'git commit -m "Thêm app"'], [write('.env', null), write('.gitignore', 'node_modules/\n'), 'git add .', 'git commit -m "Thêm app"'], ['git add app.js', 'git commit -m "Thêm app"']],
      goals: [
        { t: 'app.js và .gitignore đã được commit', ok: s => !!s.at && !!at(s, 'HEAD').files['app.js'] && !!at(s, 'HEAD').files['.gitignore'] },
        { t: '.env và node_modules không nằm trong commit nào', ok: s => !Object.values(s.commits).some(c => Object.keys(c.files).some(f => f === '.env' || f.startsWith('node_modules/'))) },
        { t: 'Git không còn báo tệp lạ', ok: s => s.repo && !s.untracked.length },
        { t: '.env vẫn còn trên máy', ok: s => !!s.work['.env'] },
      ],
    },
    {
      title: 'Lỡ theo dõi .env từ trước', level: 'Trung bình',
      ask: 'Tệp <code>.env</code> đã lỡ nằm trong commit cũ. Làm cho Git <b>thôi theo dõi</b> nó từ commit sau trở đi, thêm nó vào <code>.gitignore</code>, và <b>giữ nguyên tệp trên máy</b>.',
      hint: '.gitignore chỉ có tác dụng với tệp chưa được theo dõi. git rm --cached gỡ tệp khỏi Git mà không xóa trên đĩa.',
      setup: ['git init', write('app.js', 'console.log("quán nước");\n'), write('.env', 'MAT_KHAU=tradao123\n'), 'git add .', 'git commit -m "Thêm app"'],
      answer: [write('.gitignore', '.env\n'), 'git rm --cached .env', 'git add .gitignore', 'git commit -m "Thôi theo dõi .env"'],
      wrong: [[write('.gitignore', '.env\n'), 'git add .', 'git commit -m "Thôi theo dõi .env"'], [write('.gitignore', '.env\n'), 'git rm .env', 'git add .', 'git commit -m "Thôi theo dõi .env"']],
      goals: [
        { t: 'Commit mới nhất không còn .env', ok: s => !at(s, 'HEAD').files['.env'] && !s.index['.env'] },
        { t: '.gitignore đã được commit và có .env', ok: s => /^\.env$/m.test(at(s, 'HEAD').files['.gitignore'] ?? '') },
        { t: '.env vẫn còn trên máy', ok: s => !!s.work['.env'] },
      ],
    },
    {
      title: 'Hai việc, hai commit', level: 'Trung bình',
      ask: 'Bạn sửa hai việc không liên quan: giá trong <code>menu.txt</code> và giờ trong <code>gio.txt</code>. Tách thành hai commit, mỗi commit đúng một tệp, theo thứ tự lời ghi <code>Tăng giá bạc xỉu</code> rồi <code>Mở cửa sớm hơn</code>.',
      hint: 'Vùng chờ sinh ra để làm việc này: add tệp thứ nhất, commit, rồi add tệp thứ hai, commit.',
      setup: [...start, write('menu.txt', MENU.replace('28k', '30k')), write('gio.txt', GIO.replace('7h', '6h30'))],
      answer: ['git add menu.txt', 'git commit -m "Tăng giá bạc xỉu"', 'git add gio.txt', 'git commit -m "Mở cửa sớm hơn"'],
      wrong: [['git commit -am "Tăng giá bạc xỉu"'], ['git add .', 'git commit -m "Tăng giá bạc xỉu"', 'git commit --allow-empty -m "Mở cửa sớm hơn"']],
      goals: [
        { t: 'Có thêm đúng hai commit', ok: s => count(s, 'main') === 3 },
        { t: 'Commit "Tăng giá bạc xỉu" chỉ đổi menu.txt', ok: s => { const c = Object.values(s.commits).find(x => x.msg === 'Tăng giá bạc xỉu'); return !!c && c.files['menu.txt'].includes('30k') && c.files['gio.txt'] === GIO; } },
        { t: 'Commit mới nhất là "Mở cửa sớm hơn", có đủ hai phần sửa', ok: s => { const c = at(s, 'HEAD'); return c.msg === 'Mở cửa sớm hơn' && c.files['gio.txt'].includes('6h30') && c.files['menu.txt'].includes('30k'); } },
      ],
    },
  ],

  'hoan-tac': [
    {
      title: 'Bỏ phần sửa dở', level: 'Cơ bản',
      ask: 'Con mèo đi qua bàn phím làm hỏng <code>menu.txt</code>. Bạn chưa add, chưa commit. Đưa tệp về đúng bản đã commit gần nhất.',
      hint: 'git status gợi ý luôn lệnh cần dùng. Phần sửa bị bỏ theo cách này không lấy lại được.',
      setup: [...start, write('menu.txt', 'Trà đàkkkkkkk\n')],
      answer: ['git restore menu.txt'],
      other: [['git checkout -- menu.txt'], ['git reset --hard']],
      wrong: [['git add menu.txt'], ['git commit -am "Sửa menu"']],
      goals: [
        { t: 'menu.txt đã về như cũ', ok: s => s.work['menu.txt'] === MENU },
        { t: 'Không sinh thêm commit nào', ok: s => count(s, 'main') === 1 },
        { t: 'Không còn gì sửa dở', ok: clean },
      ],
    },
    {
      title: 'Rút khỏi vùng chờ', level: 'Cơ bản',
      ask: 'Bạn gõ <code>git add .</code> và lỡ đưa cả <code>gio.txt</code> vào vùng chờ. Rút riêng <code>gio.txt</code> ra, <b>giữ nguyên phần đã sửa</b> trong tệp. Chưa cần commit.',
      hint: 'git restore --staged chỉ động vào vùng chờ. Thiếu chữ --staged là mất phần sửa trong tệp.',
      setup: [...start, write('menu.txt', MENU_TET), write('gio.txt', GIO.replace('22h', '23h')), 'git add .'],
      answer: ['git restore --staged gio.txt'],
      other: [['git reset gio.txt'], ['git reset', 'git add menu.txt']],
      wrong: [['git restore --staged --worktree gio.txt'], ['git reset'], ['git reset --hard']],
      goals: [
        { t: 'gio.txt không còn trong vùng chờ', ok: s => s.index['gio.txt'] === GIO },
        { t: 'Phần sửa của gio.txt vẫn còn trên máy', ok: s => s.work['gio.txt'].includes('23h') },
        { t: 'menu.txt vẫn nằm trong vùng chờ', ok: s => s.index['menu.txt'] === MENU_TET },
      ],
    },
    {
      title: 'Commit xong mới nhớ thiếu tệp', level: 'Trung bình',
      ask: 'Commit vừa rồi quên <code>khuyen-mai.txt</code>. Bạn chưa đẩy lên đâu cả. Đưa tệp đó vào <b>chính commit vừa rồi</b>, giữ nguyên lời ghi, không tạo thêm commit.',
      hint: 'git commit --amend thay commit cuối bằng một commit mới. Thêm --no-edit để giữ lời ghi.',
      setup: [...start, write('menu.txt', MENU_TET), write('khuyen-mai.txt', 'Mua 2 tặng 1 thứ Hai\n'), 'git add menu.txt', 'git commit -m "Thêm trà gừng và khuyến mãi"'],
      answer: ['git add khuyen-mai.txt', 'git commit --amend --no-edit'],
      other: [['git reset --soft HEAD~1', 'git add .', 'git commit -m "Thêm trà gừng và khuyến mãi"']],
      wrong: [['git add .', 'git commit -m "Thêm khuyến mãi"'], ['git commit --amend --no-edit']],
      goals: [
        { t: 'Vẫn chỉ có hai commit', ok: s => count(s, 'main') === 2 },
        { t: 'Commit cuối có cả hai tệp', ok: s => at(s, 'HEAD').files['menu.txt'] === MENU_TET && !!at(s, 'HEAD').files['khuyen-mai.txt'] },
        { t: 'Lời ghi giữ nguyên', ok: s => at(s, 'HEAD').msg === 'Thêm trà gừng và khuyến mãi' },
      ],
    },
    {
      title: 'Đảo lại một commit ở giữa', level: 'Nâng cao',
      ask: 'Commit <code>Giảm giá nửa tiền</code> là sai, nhưng sau nó đã có một commit đúng. Hủy tác dụng của riêng commit sai đó mà <b>không xóa lịch sử</b>.',
      hint: 'git revert tạo một commit mới làm ngược lại commit bạn chỉ. Commit sai đang ở HEAD~1.',
      setup: [...start,
        write('menu.txt', 'Trà đào 17k\nCà phê sữa 12k\nBạc xỉu 14k\n'), 'git commit -am "Giảm giá nửa tiền"',
        write('gio.txt', GIO.replace('22h', '23h')), 'git commit -am "Đóng cửa muộn hơn"'],
      answer: ['git revert --no-edit HEAD~1'],
      other: [['git restore --source=HEAD~2 menu.txt', 'git commit -am "Trả lại giá cũ"']],
      wrong: [['git reset --hard HEAD~2'], ['git revert --no-edit HEAD']],
      goals: [
        { t: 'Giá đã về như cũ', ok: s => at(s, 'HEAD').files['menu.txt'] === MENU },
        { t: 'Giờ đóng cửa mới vẫn còn', ok: s => at(s, 'HEAD').files['gio.txt'].includes('23h') },
        { t: 'Lịch sử còn đủ, thêm đúng một commit', ok: s => count(s, 'main') === 4 && has(s, s.at, 'Giảm giá nửa tiền', 'Đóng cửa muộn hơn') },
      ],
    },
  ],

  /* ===== Chặng 2. Nhánh ===== */
  nhanh: [
    {
      title: 'Nhánh cho việc mới', level: 'Cơ bản',
      ask: 'Tạo nhánh <code>menu-tet</code>, chuyển sang đó, tạo tệp <code>tet.txt</code> (viết gì cũng được) và commit với lời ghi <code>Thêm menu Tết</code>. Nhánh <code>main</code> phải đứng yên.',
      hint: 'git switch -c vừa tạo vừa chuyển. git branch chỉ tạo, không chuyển, nên commit sau đó vẫn rơi vào nhánh cũ.',
      setup: start,
      answer: ['git switch -c menu-tet', write('tet.txt', 'Trà gừng 30k\n'), 'git add tet.txt', 'git commit -m "Thêm menu Tết"'],
      other: [['git checkout -b menu-tet', write('tet.txt', 'Mứt gừng\n'), 'git add .', 'git commit -m "Thêm menu Tết"']],
      wrong: [['git branch menu-tet', write('tet.txt', 'Trà gừng 30k\n'), 'git add tet.txt', 'git commit -m "Thêm menu Tết"'], ['git switch -c menu-tet']],
      goals: [
        { t: 'Có nhánh menu-tet và đang đứng trên nó', ok: s => s.head === 'menu-tet' && !!s.branches['menu-tet'] },
        { t: 'Commit "Thêm menu Tết" nằm trên menu-tet, có tet.txt', ok: s => at(s, 'menu-tet')?.msg === 'Thêm menu Tết' && 'tet.txt' in at(s, 'menu-tet').files },
        { t: 'main không đổi', ok: s => count(s, 'main') === 1 },
      ],
    },
    {
      title: 'Lỡ commit vào main', level: 'Nâng cao',
      ask: 'Commit <code>Thử menu mới</code> đáng lẽ nằm ở nhánh riêng nhưng bạn lại làm trên <code>main</code>. Chuyển nó sang nhánh mới <code>thu-menu</code> và đưa <code>main</code> lùi về commit trước đó.',
      hint: 'Nhánh chỉ là cái nhãn dán vào một commit. Dán nhãn mới vào chỗ đang đứng trước, rồi mới dời nhãn main lùi lại.',
      setup: [...start, write('menu.txt', MENU_TET), 'git commit -am "Thử menu mới"'],
      answer: ['git branch thu-menu', 'git reset --hard HEAD~1'],
      other: [['git switch -c thu-menu', 'git branch -f main HEAD~1']],
      wrong: [['git reset --hard HEAD~1', 'git branch thu-menu'], ['git branch thu-menu']],
      goals: [
        { t: 'Nhánh thu-menu có commit "Thử menu mới"', ok: s => at(s, 'thu-menu')?.msg === 'Thử menu mới' },
        { t: 'main đã lùi về commit trước', ok: s => count(s, 'main') === 1 },
        { t: 'Không còn gì sửa dở', ok: clean },
      ],
    },
    {
      title: 'Đứng lơ lửng ngoài nhánh', level: 'Nâng cao',
      ask: 'Bạn quay về commit cũ để xem, rồi commit luôn ở đó, nên commit <code>Ghi chú món cũ</code> không thuộc nhánh nào. Giữ nó lại bằng nhánh mới tên <code>ghi-chu</code>.',
      hint: 'git status ghi "HEAD detached". Tạo nhánh ngay tại chỗ đang đứng là commit có chỗ bám.',
      setup: [...start, write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"', 'git switch --detach HEAD~1', write('ghi-chu.txt', 'Bạc xỉu bán chạy nhất\n'), 'git add .', 'git commit -m "Ghi chú món cũ"'],
      answer: ['git switch -c ghi-chu'],
      other: [['git branch ghi-chu', 'git switch main'], ['git switch main', 'git branch ghi-chu HEAD@{1}']],
      wrong: [['git switch main'], ['git switch main', 'git branch ghi-chu']],
      goals: [
        { t: 'Nhánh ghi-chu trỏ vào commit "Ghi chú món cũ"', ok: s => at(s, 'ghi-chu')?.msg === 'Ghi chú món cũ' },
        { t: 'Đang đứng trên một nhánh, không còn lơ lửng', ok: s => !!s.head },
      ],
    },
  ],

  'gop-nhanh': [
    {
      title: 'Gộp kiểu tua nhanh', level: 'Cơ bản',
      ask: 'Nhánh <code>menu-tet</code> đã xong, <code>main</code> chưa có gì mới từ lúc tách. Bạn đang đứng ở <code>menu-tet</code>. Đưa <code>main</code> lên ngang <code>menu-tet</code>, không tạo commit gộp.',
      hint: 'git merge gộp nhánh kia vào nhánh bạn đang đứng. Muốn main nhận thì phải đứng ở main.',
      setup: [...start, 'git switch -c menu-tet', write('tet.txt', 'Trà gừng 30k\n'), 'git add .', 'git commit -m "Thêm menu Tết"'],
      answer: ['git switch main', 'git merge menu-tet'],
      wrong: [['git merge main'], ['git switch main', 'git merge --no-ff menu-tet']],
      goals: [
        { t: 'main và menu-tet cùng trỏ một commit', ok: s => s.branches.main === s.branches['menu-tet'] },
        { t: 'main có commit "Thêm menu Tết"', ok: s => has(s, s.branches.main, 'Thêm menu Tết') },
        { t: 'Không có commit gộp nào', ok: s => !Object.values(s.commits).some(c => c.parents.length > 1) },
      ],
    },
    {
      title: 'Gộp khi hai bên đều đi tiếp', level: 'Trung bình',
      ask: 'Từ lúc tách nhánh, cả <code>main</code> lẫn <code>menu-tet</code> đều có commit mới. Gộp <code>menu-tet</code> vào <code>main</code>.',
      hint: 'Lệnh giống hệt lần trước. Vì main đã đi tiếp, Git tự tạo một commit có hai cha.',
      setup: [...start, 'git switch -c menu-tet', write('tet.txt', 'Trà gừng 30k\n'), 'git add .', 'git commit -m "Thêm menu Tết"', 'git switch main', write('gio.txt', GIO.replace('22h', '23h')), 'git commit -am "Đóng cửa muộn hơn"', 'git switch menu-tet'],
      answer: ['git switch main', 'git merge --no-edit menu-tet'],
      other: [['git switch main', 'git merge menu-tet']],
      wrong: [['git merge --no-edit main'], ['git switch main']],
      goals: [
        { t: 'main có commit gộp với hai cha', ok: s => at(s, 'main').parents.length === 2 },
        { t: 'main có đủ phần của hai bên', ok: s => 'tet.txt' in at(s, 'main').files && at(s, 'main').files['gio.txt'].includes('23h') },
        { t: 'menu-tet đứng yên', ok: s => at(s, 'menu-tet').msg === 'Thêm menu Tết' },
      ],
    },
    {
      title: 'Dọn nhánh đã gộp', level: 'Trung bình',
      ask: 'Có ba nhánh cũ. Hai nhánh đã gộp vào <code>main</code>, một nhánh thì chưa. Xóa đúng hai nhánh đã gộp.',
      hint: 'git branch --merged liệt kê nhánh đã gộp. git branch -d từ chối xóa nhánh chưa gộp, còn -D thì xóa luôn.',
      setup: [...start,
        'git switch -c sua-gio', write('gio.txt', GIO.replace('7h', '8h')), 'git commit -am "Mở cửa muộn hơn"', 'git switch main', 'git merge sua-gio',
        'git switch -c them-tra', write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"', 'git switch main', 'git merge them-tra',
        'git switch -c lam-banh', write('banh.txt', 'Bánh flan 20k\n'), 'git add .', 'git commit -m "Thử bán bánh"', 'git switch main'],
      answer: ['git branch --merged', 'git branch -d sua-gio them-tra'],
      other: [['git branch -d sua-gio', 'git branch -d them-tra']],
      wrong: [['git branch -D sua-gio them-tra lam-banh'], ['git branch -d sua-gio']],
      goals: [
        { t: 'sua-gio và them-tra đã xóa', ok: s => !s.branches['sua-gio'] && !s.branches['them-tra'] },
        { t: 'lam-banh vẫn còn', ok: s => at(s, 'lam-banh')?.msg === 'Thử bán bánh' },
        { t: 'main không đổi', ok: s => count(s, 'main') === 3 },
      ],
    },
  ],

  'xung-dot': [
    {
      title: 'Hai giá cho một món', level: 'Trung bình',
      ask: '<code>main</code> sửa trà đào thành 39k, nhánh <code>gia-moi</code> sửa thành 42k. Gộp <code>gia-moi</code> vào <code>main</code>. Chủ quán chốt <b>40k</b>.',
      hint: 'Gõ git merge sẽ báo CONFLICT. Mở menu.txt, thay cả khối từ <<<<<<< tới >>>>>>> bằng một dòng đúng, rồi add và commit.',
      setup: [...start, 'git switch -c gia-moi', write('menu.txt', MENU.replace('35k', '42k')), 'git commit -am "Trà đào 42k"', 'git switch main', write('menu.txt', MENU.replace('35k', '39k')), 'git commit -am "Trà đào 39k"'],
      answer: [fails('git merge gia-moi'), write('menu.txt', MENU.replace('35k', '40k')), 'git add menu.txt', 'git commit --no-edit'],
      other: [[fails('git merge gia-moi'), write('menu.txt', MENU.replace('35k', '40k')), 'git commit -am "Gộp giá mới, chốt 40k"']],
      wrong: [[fails('git merge gia-moi'), 'git add menu.txt', 'git commit --no-edit'], [fails('git merge gia-moi'), 'git merge --abort'], [write('menu.txt', MENU.replace('35k', '40k')), 'git commit -am "Trà đào 40k"']],
      goals: [
        { t: 'Đã gộp xong, main có commit hai cha', ok: s => s.doing === '' && at(s, 'main').parents.length === 2 },
        { t: 'Giá trà đào là 40k', ok: s => at(s, 'main').files['menu.txt'] === MENU.replace('35k', '40k') },
        { t: 'Không sót dấu xung đột', ok: s => !marked(at(s, 'main').files['menu.txt']) },
      ],
    },
    {
      title: 'Dừng lại, chưa gộp nữa', level: 'Cơ bản',
      ask: 'Bạn đang gộp dở thì vướng xung đột, mà người biết giá lại đi vắng. Hủy lần gộp này, đưa mọi thứ về như trước khi gõ <code>git merge</code>.',
      hint: 'git status lúc này có ghi sẵn lệnh để bỏ lần gộp.',
      setup: [...start, 'git switch -c gia-moi', write('menu.txt', MENU.replace('35k', '42k')), 'git commit -am "Trà đào 42k"', 'git switch main', write('menu.txt', MENU.replace('35k', '39k')), 'git commit -am "Trà đào 39k"', fails('git merge gia-moi')],
      answer: ['git merge --abort'],
      other: [['git reset --hard']],
      wrong: [['git commit -am "Gộp tạm"'], ['git restore --staged menu.txt']],
      goals: [
        { t: 'Không còn đang gộp dở', ok: s => s.doing === '' && !s.conflicts.length },
        { t: 'menu.txt về bản 39k của main', ok: s => s.work['menu.txt'] === MENU.replace('35k', '39k') && clean(s) },
        { t: 'Không sinh thêm commit', ok: s => count(s, 'main') === 2 },
      ],
    },
    {
      title: 'Mỗi chỗ giữ một bên', level: 'Nâng cao',
      ask: 'Gộp nhánh <code>lan-sua</code> vào <code>main</code>, tệp <code>menu.txt</code> vướng hai chỗ. Trà đào lấy giá của <code>main</code> (39k), Bạc xỉu lấy giá của <code>lan-sua</code> (32k). Giữ nguyên các dòng khác.',
      hint: 'Phần trên dấu ======= là của nhánh đang đứng, phần dưới là của nhánh đang gộp vào. Xử lý từng khối một.',
      setup: [write('menu.txt', 'Trà đào 35k\nTrà vải 35k\nTrà chanh 20k\nCà phê đen 18k\nCà phê sữa 25k\nBạc xỉu 28k\n'), 'git init', 'git add .', 'git commit -m "Thêm menu"',
        'git switch -c lan-sua', write('menu.txt', 'Trà đào 45k\nTrà vải 35k\nTrà chanh 20k\nCà phê đen 18k\nCà phê sữa 25k\nBạc xỉu 32k\n'), 'git commit -am "Lan sửa giá"',
        'git switch main', write('menu.txt', 'Trà đào 39k\nTrà vải 35k\nTrà chanh 20k\nCà phê đen 18k\nCà phê sữa 25k\nBạc xỉu 29k\n'), 'git commit -am "Sửa giá đầu tháng"'],
      answer: [fails('git merge lan-sua'), write('menu.txt', 'Trà đào 39k\nTrà vải 35k\nTrà chanh 20k\nCà phê đen 18k\nCà phê sữa 25k\nBạc xỉu 32k\n'), 'git add menu.txt', 'git commit --no-edit'],
      wrong: [[fails('git merge lan-sua'), 'git restore --ours menu.txt', 'git add menu.txt', 'git commit --no-edit'], [fails('git merge lan-sua'), 'git restore --theirs menu.txt', 'git add menu.txt', 'git commit --no-edit']],
      goals: [
        { t: 'Đã gộp xong, main có commit hai cha', ok: s => s.doing === '' && at(s, 'main').parents.length === 2 },
        { t: 'Trà đào 39k', ok: s => /^Trà đào 39k$/m.test(at(s, 'main').files['menu.txt']) },
        { t: 'Bạc xỉu 32k', ok: s => /^Bạc xỉu 32k$/m.test(at(s, 'main').files['menu.txt']) },
        { t: 'Còn đủ sáu món, không sót dấu xung đột', ok: s => at(s, 'main').files['menu.txt'].trim().split('\n').length === 6 && !marked(at(s, 'main').files['menu.txt']) },
      ],
    },
  ],

  /* ===== Chặng 3. Làm chung ===== */
  'kho-chung': [
    {
      title: 'Lấy kho về máy', level: 'Cơ bản',
      ask: `Lan đã đưa dự án lên <code>${URL_KHO}</code>. Lấy cả kho về máy bạn.`,
      hint: 'Một lệnh là đủ. Nó tải toàn bộ lịch sử và đặt sẵn tên origin cho địa chỉ kia. Phòng lab tự mở thư mục vừa tải về.',
      setup: [lan(write('menu.txt', MENU), 'git init', 'git add .', 'git commit -m "Thêm menu"', write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"', `git remote add origin ${URL_KHO}`, 'git push -u origin main')],
      answer: [`git clone ${URL_KHO}`],
      wrong: [['git init'], ['git init', `git remote add origin ${URL_KHO}`]],
      goals: [
        { t: 'Máy bạn có đủ hai commit của Lan', ok: s => !!s.branches.main && has(s, s.branches.main, 'Thêm menu', 'Thêm trà gừng') },
        { t: 'main đang theo dõi origin/main', ok: s => s.upstream.main === 'origin/main' },
      ],
    },
    {
      title: 'Đưa kho lên lần đầu', level: 'Cơ bản',
      ask: `Kho trên server còn trống. Nối kho của bạn với <code>${URL_KHO}</code>, đặt tên là <code>origin</code>, rồi đẩy <code>main</code> lên và cho nó theo dõi <code>origin/main</code>.`,
      hint: 'git remote add <tên> <địa chỉ>. Lần đẩy đầu thêm -u để các lần sau chỉ cần gõ git push.',
      setup: start,
      answer: [`git remote add origin ${URL_KHO}`, 'git push -u origin main'],
      wrong: [[`git remote add origin ${URL_KHO}`], [`git remote add origin ${URL_KHO}`, 'git push origin main']],
      goals: [
        { t: 'Server có nhánh main giống máy bạn', ok: s => !!s.server.main && s.server.main === s.branches.main },
        { t: 'main đang theo dõi origin/main', ok: s => s.upstream.main === 'origin/main' },
      ],
    },
    {
      title: 'Xem trước, chưa gộp', level: 'Trung bình',
      ask: 'Lan vừa đẩy lên một commit. Tải nó về để xem, nhưng <b>chưa cho nó chạm vào</b> nhánh <code>main</code> của bạn.',
      hint: 'git fetch chỉ cập nhật origin/main. git pull là fetch rồi gộp luôn.',
      setup: [...shared, lan(write('menu.txt', MENU_TET), 'git commit -am "Lan thêm trà gừng"', 'git push')],
      answer: ['git fetch', 'git log --oneline main..origin/main'],
      other: [['git fetch origin']],
      wrong: [['git pull'], ['git status']],
      goals: [
        { t: 'origin/main đã có commit của Lan', ok: s => at(s, 'origin/main').msg === 'Lan thêm trà gừng' },
        { t: 'main của bạn chưa đổi', ok: s => count(s, 'main') === 1 && s.work['menu.txt'] === MENU },
      ],
    },
    {
      title: 'Lấy phần mới của Lan', level: 'Cơ bản',
      ask: 'Lan vừa đẩy lên một commit, bạn thì chưa sửa gì. Đưa <code>main</code> của bạn lên ngang server.',
      hint: 'Bạn không có commit riêng nào nên main chỉ việc tua lên, không có commit gộp.',
      setup: [...shared, lan(write('menu.txt', MENU_TET), 'git commit -am "Lan thêm trà gừng"', 'git push')],
      answer: ['git pull'],
      other: [['git fetch', 'git merge origin/main'], ['git pull --rebase']],
      wrong: [['git fetch'], ['git push']],
      goals: [
        { t: 'main của bạn ngang server', ok: s => s.branches.main === s.server.main && at(s, 'main').msg === 'Lan thêm trà gừng' },
        { t: 'menu.txt trên máy có trà gừng', ok: s => s.work['menu.txt'] === MENU_TET },
      ],
    },
  ],

  'push-bi-tu-choi': [
    {
      title: 'Lan đẩy trước bạn', level: 'Trung bình',
      ask: 'Bạn có một commit chưa đẩy. Lan vừa đẩy commit khác lên trước. Đưa commit của bạn lên server mà <b>không làm mất phần của Lan</b>.',
      hint: 'git push sẽ bị từ chối. Lấy phần của Lan về trước. Hai bên lệch nhau nên git pull bắt bạn chọn: --rebase hoặc --no-rebase.',
      setup: [...shared, lan(write('gio.txt', GIO.replace('22h', '23h')), 'git commit -am "Lan đổi giờ đóng cửa"', 'git push'), write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"'],
      answer: [fails('git push'), 'git pull --rebase', 'git push'],
      other: [['git pull --no-rebase --no-edit', 'git push'], ['git fetch', 'git rebase origin/main', 'git push'], ['git fetch', 'git merge --no-edit origin/main', 'git push']],
      wrong: [['git push'], ['git push --force'], ['git pull', 'git push'], ['git pull --rebase']],
      goals: [
        { t: 'Server có commit của bạn', ok: s => has(s, s.server.main, 'Thêm trà gừng') },
        { t: 'Server vẫn còn commit của Lan', ok: s => has(s, s.server.main, 'Lan đổi giờ đóng cửa') },
        { t: 'main của bạn ngang server', ok: s => s.branches.main === s.server.main },
      ],
    },
    {
      title: 'Kéo về thì đụng nhau', level: 'Nâng cao',
      ask: 'Bạn sửa trà đào thành 39k, Lan sửa thành 42k và đã đẩy lên trước. Lấy phần của Lan về, chốt giá <b>40k</b>, rồi đẩy lên.',
      hint: 'Dù chọn --rebase hay --no-rebase đều gặp xung đột. Sửa tệp, add, rồi git commit (nếu merge) hoặc git rebase --continue (nếu rebase).',
      setup: [...shared, lan(write('menu.txt', MENU.replace('35k', '42k')), 'git commit -am "Lan sửa trà đào 42k"', 'git push'), write('menu.txt', MENU.replace('35k', '39k')), 'git commit -am "Trà đào 39k"'],
      answer: [fails('git pull --no-rebase'), write('menu.txt', MENU.replace('35k', '40k')), 'git add menu.txt', 'git commit --no-edit', 'git push'],
      other: [[fails('git pull --rebase'), write('menu.txt', MENU.replace('35k', '40k')), 'git add menu.txt', 'git rebase --continue', 'git push']],
      wrong: [['git push --force'], [fails('git pull --no-rebase'), 'git add menu.txt', 'git commit --no-edit', 'git push'], [fails('git pull --rebase'), 'git rebase --abort', 'git push']],
      goals: [
        { t: 'Server có giá 40k, không sót dấu xung đột', ok: s => onServer(s, 'main').files['menu.txt'] === MENU.replace('35k', '40k') },
        { t: 'Server vẫn còn commit của Lan', ok: s => has(s, s.server.main, 'Lan sửa trà đào 42k') },
        { t: 'main của bạn ngang server, không dở dang', ok: s => s.branches.main === s.server.main && clean(s) },
      ],
    },
  ],

  'pull-request': [
    {
      title: 'Đẩy nhánh lên để duyệt', level: 'Trung bình',
      ask: 'Nhóm không cho đẩy thẳng lên <code>main</code>. Làm việc trên nhánh <code>them-banh</code>: thêm tệp <code>banh.txt</code>, commit <code>Thêm bánh flan</code>, rồi đẩy nhánh đó lên server và cho nó theo dõi nhánh trên server.',
      hint: 'Trình tự: tạo nhánh, sửa, add, commit, rồi git push -u origin <tên nhánh>. Sau bước này mới mở pull request trên web.',
      setup: shared,
      answer: ['git switch -c them-banh', write('banh.txt', 'Bánh flan 20k\n'), 'git add banh.txt', 'git commit -m "Thêm bánh flan"', 'git push -u origin them-banh'],
      wrong: [[write('banh.txt', 'Bánh flan 20k\n'), 'git add banh.txt', 'git commit -m "Thêm bánh flan"', 'git push'], ['git switch -c them-banh', write('banh.txt', 'Bánh flan 20k\n'), 'git add banh.txt', 'git commit -m "Thêm bánh flan"', 'git push']],
      goals: [
        { t: 'Server có nhánh them-banh với commit "Thêm bánh flan"', ok: s => onServer(s, 'them-banh')?.msg === 'Thêm bánh flan' && 'banh.txt' in onServer(s, 'them-banh').files },
        { t: 'main trên server không đổi', ok: s => up(s, s.server.main).size === 1 },
        { t: 'them-banh đang theo dõi origin/them-banh', ok: s => s.upstream['them-banh'] === 'origin/them-banh' },
      ],
    },
    {
      title: 'Sửa theo góp ý', level: 'Trung bình',
      ask: 'Lan góp ý trên pull request: bánh flan phải ghi <b>25k</b>. Sửa <code>banh.txt</code>, commit <code>Sửa giá bánh flan</code> và cập nhật <b>chính pull request đó</b>.',
      hint: 'Pull request bám theo nhánh. Đẩy thêm commit lên cùng nhánh là nó tự cập nhật, không cần mở cái mới.',
      setup: [...shared, 'git switch -c them-banh', write('banh.txt', 'Bánh flan 20k\n'), 'git add .', 'git commit -m "Thêm bánh flan"', 'git push -u origin them-banh'],
      answer: [write('banh.txt', 'Bánh flan 25k\n'), 'git commit -am "Sửa giá bánh flan"', 'git push'],
      wrong: [[write('banh.txt', 'Bánh flan 25k\n'), 'git commit -am "Sửa giá bánh flan"'], ['git switch -c them-banh-2', write('banh.txt', 'Bánh flan 25k\n'), 'git commit -am "Sửa giá bánh flan"', 'git push -u origin them-banh-2']],
      goals: [
        { t: 'Nhánh them-banh trên server ghi 25k', ok: s => onServer(s, 'them-banh').files['banh.txt'].includes('25k') },
        { t: 'Commit "Sửa giá bánh flan" nằm trên nhánh đó', ok: s => onServer(s, 'them-banh').msg === 'Sửa giá bánh flan' },
        { t: 'Không đẻ thêm nhánh nào trên server', ok: s => Object.keys(s.server).length === 2 },
      ],
    },
    {
      title: 'Dọn dẹp sau khi được gộp', level: 'Nâng cao',
      ask: 'Pull request đã được gộp trên server và Lan đã xóa nhánh <code>them-banh</code> ở đó. Bạn đang đứng ở <code>them-banh</code>. Đưa <code>main</code> của bạn lên ngang server, xóa nhánh <code>them-banh</code> trên máy và xóa cả dấu vết <code>origin/them-banh</code>.',
      hint: 'Không xóa được nhánh đang đứng. git fetch --prune (hoặc git pull --prune) bỏ những nhánh origin/... đã biến mất trên server.',
      setup: [...shared, 'git switch -c them-banh', write('banh.txt', 'Bánh flan 20k\n'), 'git add .', 'git commit -m "Thêm bánh flan"', 'git push -u origin them-banh',
        lan('git fetch', 'git merge --no-ff -m "Gộp nhánh them-banh" origin/them-banh', 'git push', 'git push origin --delete them-banh')],
      answer: ['git switch main', 'git pull --prune', 'git branch -d them-banh'],
      other: [['git switch main', 'git pull', 'git fetch --prune', 'git branch -d them-banh']],
      wrong: [['git branch -d them-banh'], ['git switch main', 'git branch -D them-banh'], ['git switch main', 'git pull', 'git branch -d them-banh']],
      goals: [
        { t: 'main của bạn ngang server, có bánh flan', ok: s => s.branches.main === s.server.main && 'banh.txt' in at(s, 'main').files },
        { t: 'Nhánh them-banh trên máy đã xóa', ok: s => !s.branches['them-banh'] },
        { t: 'Không còn origin/them-banh', ok: s => !s.remotes['origin/them-banh'] },
      ],
    },
  ],

  /* ===== Chặng 4. Dọn lịch sử và cứu dữ liệu ===== */
  'rebase-stash': [
    {
      title: 'Dời nhánh lên main mới', level: 'Trung bình',
      ask: '<code>main</code> đã đi tiếp từ lúc bạn tách nhánh <code>menu-tet</code>. Nhánh này chưa đẩy đi đâu. Đặt lại hai commit của nó lên đầu <code>main</code>, để lịch sử là một đường thẳng.',
      hint: 'Đứng ở menu-tet rồi git rebase main. Hai commit được viết lại nên mã của chúng đổi.',
      setup: [...start, 'git switch -c menu-tet', write('tet.txt', 'Trà gừng 30k\n'), 'git add .', 'git commit -m "Thêm menu Tết"', write('tet.txt', 'Trà gừng 30k\nMứt dừa 25k\n'), 'git commit -am "Thêm mứt dừa"', 'git switch main', write('gio.txt', GIO.replace('22h', '23h')), 'git commit -am "Đóng cửa muộn hơn"'],
      answer: ['git switch menu-tet', 'git rebase main'],
      other: [['git rebase main menu-tet']],
      wrong: [['git switch menu-tet', 'git merge --no-edit main'], ['git rebase menu-tet']],
      goals: [
        { t: 'menu-tet nằm ngay trên main', ok: s => up(s, s.branches['menu-tet']).has(s.branches.main) && count(s, 'menu-tet') === 4 },
        { t: 'main không đổi', ok: s => at(s, 'main').msg === 'Đóng cửa muộn hơn' && count(s, 'main') === 2 },
        { t: 'Hai commit của nhánh còn đủ, không có commit gộp', ok: s => has(s, s.branches['menu-tet'], 'Thêm menu Tết', 'Thêm mứt dừa') && ![...up(s, s.branches['menu-tet'])].some(x => s.commits[x].parents.length > 1) },
      ],
    },
    {
      title: 'Gom ba commit vụn', level: 'Trung bình',
      ask: 'Ba commit cuối là <code>sửa</code>, <code>sửa tiếp</code>, <code>xong</code>, đều cho một việc và chưa đẩy lên. Gom thành một commit <code>Thêm menu Tết</code>, nội dung cuối cùng giữ nguyên.',
      hint: 'git reset --soft HEAD~3 lùi nhãn nhánh ba bước nhưng để nguyên mọi thay đổi trong vùng chờ.',
      setup: [...start, write('tet.txt', 'Trà gừng\n'), 'git add .', 'git commit -m "sửa"', write('tet.txt', 'Trà gừng 30k\n'), 'git commit -am "sửa tiếp"', write('tet.txt', 'Trà gừng 30k\nMứt dừa 25k\n'), 'git commit -am "xong"'],
      answer: ['git reset --soft HEAD~3', 'git commit -m "Thêm menu Tết"'],
      other: [['git reset HEAD~3', 'git add .', 'git commit -m "Thêm menu Tết"']],
      wrong: [['git reset --hard HEAD~3', 'git commit --allow-empty -m "Thêm menu Tết"'], ['git commit --amend -m "Thêm menu Tết"']],
      goals: [
        { t: 'Chỉ còn hai commit', ok: s => count(s, 'main') === 2 },
        { t: 'Commit cuối tên "Thêm menu Tết"', ok: s => at(s, 'main').msg === 'Thêm menu Tết' },
        { t: 'tet.txt giữ bản cuối cùng', ok: s => at(s, 'main').files['tet.txt'] === 'Trà gừng 30k\nMứt dừa 25k\n' },
      ],
    },
    {
      title: 'Đang dở thì có việc gấp', level: 'Nâng cao',
      ask: 'Bạn đang sửa dở <code>menu.txt</code> trên nhánh <code>menu-tet</code> thì phải sửa gấp <code>gio.txt</code> trên <code>main</code> thành <code>Đóng cửa 20h</code>. Cất phần dở đi, sang <code>main</code> commit <code>Đóng cửa sớm</code>, rồi quay lại <code>menu-tet</code> lấy phần dở ra.',
      hint: 'git stash cất phần sửa dở và trả thư mục về sạch. git stash pop lấy ra lại. Không cất thì git switch từ chối vì sợ đè mất menu.txt.',
      setup: [...start, 'git switch -c menu-tet', write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"', write('menu.txt', `${MENU_TET}Mứt dừa\n`)],
      answer: ['git stash', 'git switch main', write('gio.txt', GIO.replace('22h', '20h')), 'git commit -am "Đóng cửa sớm"', 'git switch menu-tet', 'git stash pop'],
      other: [['git commit -am "Dở"', 'git switch main', write('gio.txt', GIO.replace('22h', '20h')), 'git commit -am "Đóng cửa sớm"', 'git switch menu-tet', 'git reset HEAD~1']],
      wrong: [['git switch main'], ['git stash', 'git switch main', write('gio.txt', GIO.replace('22h', '20h')), 'git commit -am "Đóng cửa sớm"', 'git switch menu-tet'], ['git restore menu.txt', 'git switch main', write('gio.txt', GIO.replace('22h', '20h')), 'git commit -am "Đóng cửa sớm"', 'git switch menu-tet']],
      goals: [
        { t: 'main có commit "Đóng cửa sớm", ghi 20h', ok: s => at(s, 'main').msg === 'Đóng cửa sớm' && at(s, 'main').files['gio.txt'].includes('20h') },
        { t: 'Đang đứng ở menu-tet, phần sửa dở đã trở lại', ok: s => s.head === 'menu-tet' && s.work['menu.txt'] === `${MENU_TET}Mứt dừa\n` },
        { t: 'Phần dở chưa bị commit', ok: s => at(s, 'menu-tet').msg === 'Thêm trà gừng' },
        { t: 'Ngăn cất tạm đã trống', ok: s => s.stash === 0 },
      ],
    },
    {
      title: 'Lấy đúng một commit', level: 'Trung bình',
      ask: 'Nhánh <code>thu-nghiem</code> có hai commit. Quán chỉ cần commit <code>Sửa lỗi giờ</code> (commit đầu trong hai cái), chưa cần cái sau. Đưa riêng nó sang <code>main</code>.',
      hint: 'git cherry-pick chép một commit sang nhánh đang đứng. thu-nghiem~1 là commit ngay trước đầu nhánh thu-nghiem.',
      setup: [...start, 'git switch -c thu-nghiem', write('gio.txt', GIO.replace('7h', '7h30')), 'git commit -am "Sửa lỗi giờ"', write('banh.txt', 'Bánh flan 20k\n'), 'git add .', 'git commit -m "Thử bán bánh"', 'git switch main'],
      answer: ['git cherry-pick thu-nghiem~1'],
      wrong: [['git merge thu-nghiem'], ['git cherry-pick thu-nghiem']],
      goals: [
        { t: 'main có commit "Sửa lỗi giờ"', ok: s => at(s, 'main').msg === 'Sửa lỗi giờ' && at(s, 'main').files['gio.txt'].includes('7h30') },
        { t: 'main chưa có bánh', ok: s => !('banh.txt' in at(s, 'main').files) },
        { t: 'thu-nghiem còn nguyên hai commit', ok: s => count(s, 'thu-nghiem') === 3 },
      ],
    },
  ],

  'cuu-ho': [
    {
      title: 'Lỡ tay reset --hard', level: 'Trung bình',
      ask: 'Bạn vừa gõ <code>git reset --hard HEAD~2</code> và hai commit biến mất khỏi <code>git log</code>. Lấy lại cả hai.',
      hint: 'git reflog ghi lại mọi chỗ HEAD từng đứng. HEAD@{1} là chỗ đứng ngay trước lệnh vừa rồi.',
      setup: [...start, write('menu.txt', MENU_TET), 'git commit -am "Thêm trà gừng"', write('gio.txt', GIO.replace('22h', '23h')), 'git commit -am "Đóng cửa muộn hơn"', 'git reset --hard HEAD~2'],
      answer: ['git reflog', 'git reset --hard HEAD@{1}'],
      other: [['git reset --hard ORIG_HEAD'], ['git merge HEAD@{1}']],
      wrong: [['git reset --hard HEAD'], ['git reset --hard HEAD@{2}']],
      goals: [
        { t: 'main có lại đủ ba commit', ok: s => count(s, 'main') === 3 && at(s, 'main').msg === 'Đóng cửa muộn hơn' },
        { t: 'Tệp trên máy khớp commit cuối', ok: clean },
      ],
    },
    {
      title: 'Xóa nhầm nhánh chưa gộp', level: 'Nâng cao',
      ask: 'Bạn vừa <code>git branch -D menu-tet</code> khi nhánh đó chưa gộp. Dựng lại nhánh <code>menu-tet</code> đúng chỗ cũ.',
      hint: 'Commit chưa mất ngay, chỉ mất cái nhãn. Trong git reflog tìm dòng có commit cuối của nhánh, rồi git branch <tên> HEAD@{số}.',
      setup: [...start, 'git switch -c menu-tet', write('tet.txt', 'Trà gừng 30k\n'), 'git add .', 'git commit -m "Thêm menu Tết"', 'git switch main', 'git branch -D menu-tet'],
      answer: ['git reflog', 'git branch menu-tet HEAD@{1}'],
      other: [['git switch -c menu-tet HEAD@{1}']],
      wrong: [['git branch menu-tet'], ['git branch menu-tet HEAD@{2}']],
      goals: [
        { t: 'Nhánh menu-tet trỏ vào "Thêm menu Tết"', ok: s => at(s, 'menu-tet')?.msg === 'Thêm menu Tết' },
        { t: 'main không đổi', ok: s => count(s, 'main') === 1 },
      ],
    },
    {
      title: 'Commit sai đã lên server', level: 'Nâng cao',
      ask: 'Commit <code>Giảm giá nửa tiền</code> là sai, nhưng đã đẩy lên và Lan đã lấy về. Sửa lại trên server mà <b>không viết lại lịch sử</b> mọi người đang dùng.',
      hint: 'Đã đẩy lên chỗ chung thì không reset rồi đẩy đè. Tạo commit làm ngược lại rồi đẩy bình thường.',
      setup: [...shared, write('menu.txt', 'Trà đào 17k\nCà phê sữa 12k\nBạc xỉu 14k\n'), 'git commit -am "Giảm giá nửa tiền"', 'git push', lan('git pull')],
      answer: ['git revert --no-edit HEAD', 'git push'],
      wrong: [['git reset --hard HEAD~1', 'git push --force'], ['git revert --no-edit HEAD'], ['git reset --hard HEAD~1', 'git push']],
      goals: [
        { t: 'Giá trên server đã về như cũ', ok: s => onServer(s, 'main').files['menu.txt'] === MENU },
        { t: 'Commit cũ vẫn còn trong lịch sử server', ok: s => has(s, s.server.main, 'Giảm giá nửa tiền') },
        { t: 'main của bạn ngang server', ok: s => s.branches.main === s.server.main },
      ],
    },
  ],
};

// Người học có thể xóa tệp hay nhánh mà điều kiện đang hỏi tới: coi là chưa đạt, đừng làm hỏng trang.
for (const g of Object.values(GIT_LABS).flat().flatMap(c => c.goals)) {
  const { ok } = g;
  g.ok = s => { try { return !!ok(s); } catch { return false; } };
}

/* ---------- Câu luyện đọc: context là kết quả Git 2.49 in ra thật ---------- */
const chon = (label, answer, sai, why) => ({ label, options: [answer, ...sai].sort((a, b) => a.localeCompare(b, 'vi')), answer, why });
const go = (label, answer, why, accept) => ({ label, answer, why, ...(accept && { accept }) });

export const GIT_DRILLS = {
  'ba-noi': [{
    ask: 'Đọc kết quả <code>git status</code> này. Vì sao <code>menu.txt</code> hiện ở cả hai mục?',
    context: 'On branch main\nChanges to be committed:\n  (use "git restore --staged <file>..." to unstage)\n\tmodified:   menu.txt\n\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)\n\tmodified:   menu.txt',
    fields: [
      chon('Gõ git commit ngay bây giờ thì commit chứa bản nào?', 'Bản lúc gõ git add', ['Bản đang mở trong trình soạn thảo', 'Cả hai bản'], 'Commit lấy từ vùng chờ. Phần sửa sau lúc add chưa nằm ở đó.'),
      chon('Lệnh nào chép tệp từ thư mục làm việc sang vùng chờ?', 'git add', ['git commit', 'git push'], 'git commit chụp vùng chờ thành một mốc trong lịch sử, còn git push gửi lịch sử đi nơi khác.'),
      chon('Mỗi commit lưu gì?', 'Ảnh chụp mọi tệp đang được theo dõi', ['Chỉ những dòng vừa đổi', 'Cả thư mục, kể cả tệp chưa add'], 'Tệp không đổi thì commit mới trỏ lại bản cũ, nên không tốn thêm chỗ.'),
    ],
    hint: 'Có ba nơi: thư mục làm việc, vùng chờ, kho. git status so từng cặp cạnh nhau.',
  }],
  'xem-lai': [{
    ask: 'Đọc đoạn <code>git diff</code> này rồi trả lời.',
    context: '--- a/menu.txt\n+++ b/menu.txt\n@@ -1,3 +1,3 @@\n-Trà đào 35k\n+Trà đào 39k\n Cà phê sữa 25k\n Bạc xỉu 28k',
    fields: [
      go('Giá cũ của trà đào', '35k', 'Dòng có dấu trừ là dòng ở bản cũ.', ['35']),
      go('Giá mới của trà đào', '39k', 'Dòng có dấu cộng là dòng ở bản mới.', ['39']),
      chon('Bạn gõ git add rồi gõ lại git diff thì thấy gì?', 'Không thấy gì', ['Vẫn đoạn trên', 'Toàn bộ tệp'], 'git diff trần so thư mục làm việc với vùng chờ, lúc này hai bên giống nhau.'),
      chon('Muốn xem phần đã add mà chưa commit thì gõ gì?', 'git diff --staged', ['git diff HEAD~1', 'git log'], 'git diff --staged so vùng chờ với commit cuối.'),
    ],
    hint: 'Dấu trừ là cũ, dấu cộng là mới, dòng không dấu là phần xung quanh để dễ nhận ra chỗ.',
  }],
  'commit-gon': [{
    ask: 'Tệp <code>.gitignore</code> của dự án có bốn dòng dưới đây. Tệp nào bị Git bỏ qua?',
    context: '*.log\nnode_modules/\n.env\n!quan-trong.log',
    fields: [
      chon('loi.log', 'Bỏ qua', ['Vẫn thấy'], '*.log khớp mọi tệp có đuôi .log.'),
      chon('quan-trong.log', 'Vẫn thấy', ['Bỏ qua'], 'Dòng bắt đầu bằng dấu chấm than lấy lại tệp mà dòng trên đã bỏ.'),
      chon('src/node_modules/a.js', 'Bỏ qua', ['Vẫn thấy'], 'node_modules/ không có gạch chéo ở đầu nên khớp thư mục tên đó ở mọi cấp.'),
      chon('.env.example', 'Vẫn thấy', ['Bỏ qua'], '.env chỉ khớp đúng tên .env.'),
    ],
    hint: 'Mẫu phải khớp trọn tên. Dòng dưới được quyền sửa kết quả của dòng trên.',
  }],
  'hoan-tac': [{
    ask: 'Chọn lệnh cho từng tình huống.',
    fields: [
      chon('Bỏ commit cuối, phần sửa vẫn nằm trong vùng chờ', 'git reset --soft HEAD~1', ['git reset HEAD~1', 'git reset --hard HEAD~1', 'git revert HEAD'], '--soft chỉ dời nhãn nhánh.'),
      chon('Bỏ commit cuối, phần sửa vẫn trong tệp nhưng ra khỏi vùng chờ', 'git reset HEAD~1', ['git reset --soft HEAD~1', 'git reset --hard HEAD~1', 'git revert HEAD'], 'Không ghi gì thì là --mixed: dời nhãn và đặt lại vùng chờ.'),
      chon('Bỏ commit cuối và bỏ luôn phần sửa', 'git reset --hard HEAD~1', ['git reset --soft HEAD~1', 'git reset HEAD~1', 'git revert HEAD'], '--hard đặt lại cả thư mục làm việc.'),
      chon('Commit đã đẩy lên chỗ chung, cần hủy tác dụng của nó', 'git revert HEAD', ['git reset --soft HEAD~1', 'git reset HEAD~1', 'git reset --hard HEAD~1'], 'revert thêm commit mới nên không ai phải sửa lịch sử của mình.'),
    ],
    hint: 'soft động một nơi, mixed động hai nơi, hard động cả ba nơi.',
  }],
  nhanh: [{
    ask: 'Kiểm lại cách bạn hình dung về nhánh.',
    fields: [
      chon('Tạo nhánh mới thì Git chép thêm gì?', 'Không chép tệp nào, chỉ thêm một nhãn', ['Chép cả thư mục', 'Chép toàn bộ lịch sử'], 'Nhánh là một cái tên trỏ vào một commit, nên tạo xong ngay lập tức.'),
      chon('HEAD là gì?', 'Dấu chỉ chỗ bạn đang đứng', ['Commit đầu tiên của kho', 'Tên khác của nhánh main'], 'Thường HEAD trỏ vào một nhánh, và nhánh đó trỏ vào commit.'),
      chon('Đang ở main, gõ git branch thu rồi commit. Commit mới nằm ở đâu?', 'main', ['thu', 'Cả hai nhánh'], 'git branch chỉ tạo nhãn, không chuyển sang.'),
    ],
    hint: 'Mỗi lần commit, nhãn của nhánh đang đứng tự bước lên một bước. Các nhãn khác đứng yên.',
  }],
  'gop-nhanh': [{
    ask: 'Đọc đồ thị từ <code>git log --oneline --graph --all</code>.',
    context: '*   2d1d6a1 Merge branch \'menu-tet\'\n|\\  \n| * 98cad3c Thêm menu Tết\n* | 6df93b6 Đóng cửa muộn hơn\n|/  \n* 09267d3 Thêm menu và giờ mở cửa',
    fields: [
      go('Mã commit nơi hai nhánh tách nhau', '09267d3', 'Đó là chỗ hai đường nhập lại khi đọc từ trên xuống.'),
      go('Commit 2d1d6a1 có mấy cha?', '2', 'Commit gộp nối hai đường nên có hai cha.', ['hai']),
      chon('Nếu main không có commit 6df93b6 thì git merge sẽ làm gì?', 'Dời main lên 98cad3c, không tạo commit', ['Vẫn tạo commit gộp', 'Báo xung đột'], 'Gọi là tua nhanh (fast-forward): main chỉ cần đi thẳng lên.'),
    ],
    hint: 'Đọc từ dưới lên là theo thời gian. Mỗi dấu sao là một commit.',
  }],
  'xung-dot': [{
    ask: 'Bạn đứng ở <code>main</code>, gõ <code>git merge gia-moi</code>, và <code>menu.txt</code> thành thế này.',
    context: '<<<<<<< HEAD\nTrà đào 39k\n=======\nTrà đào 42k\n>>>>>>> gia-moi\nCà phê sữa 25k\nBạc xỉu 28k',
    fields: [
      go('Giá trên nhánh main', '39k', 'Từ <<<<<<< HEAD tới ======= là bản của nhánh đang đứng.', ['39']),
      go('Giá trên nhánh gia-moi', '42k', 'Từ ======= tới >>>>>>> là bản của nhánh đang gộp vào.', ['42']),
      chon('Dòng Cà phê sữa có cần xử lý không?', 'Không, Git đã tự gộp', ['Có, phải chọn lại', 'Có, phải xóa đi'], 'Chỉ phần nằm giữa các dấu mới đang chờ bạn quyết.'),
      chon('Sửa tệp xong, lệnh nào báo với Git là đã xử lý?', 'git add menu.txt', ['git merge gia-moi', 'git restore menu.txt'], 'Add xong thì git commit để đóng lần gộp.'),
    ],
    hint: 'Ba dòng dấu là chữ thường nằm trong tệp. Quên xóa thì chúng bị commit theo.',
  }],
  'kho-chung': [{
    ask: 'Phân biệt các tên gọi khi làm chung.',
    fields: [
      chon('origin là gì?', 'Tên đặt cho địa chỉ kho trên server', ['Nhánh chính của dự án', 'Commit đầu tiên'], 'git clone tự đặt tên này. Đổi tên khác cũng được.'),
      chon('origin/main là gì?', 'Bản ghi trên máy bạn về main của server lần gần nhất bạn hỏi', ['Chính nhánh main trên server, luôn mới nhất', 'Tên khác của main trên máy bạn'], 'Không fetch thì nó đứng yên, dù server đã có thêm commit.'),
      chon('git fetch có đổi tệp bạn đang sửa không?', 'Không', ['Có'], 'fetch chỉ tải commit về và cập nhật origin/main.'),
      chon('git pull tương đương với gì?', 'git fetch rồi gộp vào nhánh đang đứng', ['git push rồi git fetch', 'git clone lại từ đầu'], 'Gộp bằng merge hay rebase là tùy bạn chọn.'),
    ],
    hint: 'Có ba nhãn khác nhau: main trên máy bạn, origin/main trên máy bạn, và main trên server.',
  }],
  'push-bi-tu-choi': [{
    ask: 'Bạn gõ <code>git push</code> và nhận được:',
    context: ' ! [rejected]        main -> main (fetch first)\nerror: failed to push some refs to \'https://git.example/quan-nuoc.git\'',
    fields: [
      chon('Vì sao bị từ chối?', 'Server có commit mà máy bạn chưa có', ['Bạn quên commit', 'Sai mật khẩu'], 'Nhận commit của bạn lúc này thì commit kia sẽ rơi khỏi main.'),
      chon('Gõ git push --force lúc này thì sao?', 'main trên server mất commit của người khác', ['Git tự gộp hai bên', 'Vẫn bị từ chối'], '--force bắt server trỏ main vào commit của bạn, bất kể đang có gì.'),
      chon('Muốn commit của mình nằm nối sau commit của Lan, không có commit gộp', 'git pull --rebase', ['git pull --no-rebase', 'git fetch'], 'Rebase đặt lại commit của bạn lên trên commit vừa tải về.'),
      chon('Đã git fetch rồi mới git push --force-with-lease thì commit của Lan có an toàn không?', 'Không, vẫn bị đè', ['Có, Git sẽ chặn'], '--force-with-lease chỉ chặn khi server khác với origin/main trên máy bạn. Vừa fetch xong thì hai bên khớp nhau nên nó cho qua.'),
    ],
    hint: 'fetch first nghĩa là: tải về trước đã.',
  }],
  'pull-request': [{
    ask: 'GitHub có ba nút gộp pull request. Chọn nút cho từng ý muốn.',
    fields: [
      chon('Năm commit vụn thành một commit trên main', 'Squash and merge', ['Create a merge commit', 'Rebase and merge'], 'Squash dồn mọi thay đổi của nhánh vào một commit.'),
      chon('Giữ từng commit và có một commit gộp ghi lại lần gộp', 'Create a merge commit', ['Squash and merge', 'Rebase and merge'], 'Nút này làm giống git merge --no-ff.'),
      chon('Giữ từng commit, lịch sử thẳng, không có commit gộp', 'Rebase and merge', ['Squash and merge', 'Create a merge commit'], 'Các commit được đặt lại lên đầu main nên mã của chúng đổi.'),
      chon('Pull request là tính năng của ai?', 'Trang chứa kho như GitHub, GitLab', ['Bản thân Git'], 'Git chỉ biết nhánh và commit. GitLab gọi nó là merge request.'),
    ],
    hint: 'Squash là ép lại, rebase là đặt lại.',
  }],
  'rebase-stash': [{
    ask: 'Khi nào viết lại lịch sử thì không hại ai?',
    fields: [
      chon('Rebase nhánh riêng chưa đẩy đi đâu', 'An toàn', ['Không nên'], 'Chưa ai có các commit cũ nên không ai bị lệch.'),
      chon('Rebase nhánh main mà cả nhóm đang dùng', 'Không nên', ['An toàn'], 'Người khác vẫn giữ commit cũ, lần kéo về sau hai bản sẽ trộn vào nhau.'),
      chon('Sau khi rebase, mã của các commit được đặt lại', 'Đổi hết', ['Giữ nguyên'], 'Mã tính từ nội dung và commit cha. Cha đổi thì mã đổi.'),
      chon('git stash có cất tệp mới tạo, chưa add lần nào không?', 'Không, phải thêm -u', ['Có'], 'Mặc định stash chỉ cất tệp Git đang theo dõi.'),
    ],
    hint: 'Quy tắc: commit đã cho người khác lấy thì đừng viết lại.',
  }],
  'cuu-ho': [{
    ask: 'Đọc <code>git reflog</code> sau một lần lỡ tay, rồi trả lời các câu bên dưới.',
    context: '09267d3 HEAD@{0}: reset: moving to HEAD~2\n0881603 HEAD@{1}: commit: Đóng cửa muộn hơn\n5e12c99 HEAD@{2}: commit: Thêm trà gừng\n09267d3 HEAD@{3}: commit (initial): Thêm menu và giờ mở cửa',
    fields: [
      go('Mã commit cần quay về để lấy lại mọi thứ', '0881603', 'Đó là chỗ HEAD đứng ngay trước lệnh reset.', ['HEAD@{1}']),
      chon('Tệp sửa dở, chưa add lần nào, bị git restore đè lên. Reflog cứu được không?', 'Không', ['Có'], 'Reflog chỉ nhớ những chỗ HEAD từng đứng. Thứ chưa từng vào Git thì Git không có gì để trả.'),
      chon('Lan clone kho của bạn thì có reflog của bạn không?', 'Không, reflog chỉ nằm trên máy bạn', ['Có, đi theo kho'], 'Vì vậy commit bị mất phải cứu trên đúng máy đã tạo ra nó.'),
      chon('Lỡ đẩy mật khẩu lên kho công khai. Việc đầu tiên?', 'Đổi mật khẩu đó', ['Xóa tệp rồi commit lại', 'Viết lại lịch sử'], 'Có thể đã có người chép. Dọn lịch sử là việc làm sau.'),
    ],
    hint: 'HEAD@{0} là hiện tại, số càng lớn càng cũ.',
  }],
};
