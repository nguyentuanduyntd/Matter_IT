import coSo from './co-so.js';
import kyThuat from './ky-thuat.js';
import git from './git.js';
import huongDoiTuong from './huong-doi-tuong.js';
import giaiThuat from './giai-thuat.js';
import database from './database.js';
import mang from './mang.js';
import heDieuHanh from './he-dieu-hanh.js';
import designPatterns from './design-patterns.js';
import { LESSONS } from './system-design-bai.js';
import { CHALLENGES, STAGES } from './system-design-de.js';

const systemDesign = {
  id: 'system-design', title: 'System design', lang: 'Mô phỏng',
  text: 'Dựng kiến trúc chịu được hàng nghìn request mỗi giây, cho tải vào và xem khối nào sập trước.',
  need: 'Nên học trước: Cơ sở dữ liệu và Mạng máy tính.',
  groups: STAGES.map(s => ({ title: s.title, text: s.text, lessons: [...s.lessons.map(id => ({ id, ...LESSONS[id] })), { id: s.challenge, title: CHALLENGES[s.challenge].title, design: CHALLENGES[s.challenge] }] })),
};
systemDesign.lessons = systemDesign.groups.flatMap(g => g.lessons);

// Thứ tự này là thứ tự nên học. km: số bài đã đi qua trước khi tới môn.
export const SUBJECTS = [coSo, kyThuat, git, huongDoiTuong, giaiThuat, database, mang, heDieuHanh, designPatterns, systemDesign];
let km = 0;
for (const s of SUBJECTS) { s.km = km; km += s.lessons.length; }
export const TOTAL = km;

// Những phần phải làm đúng thì bài mới tính là xong.
export const itemsOf = l => (l.design
  ? ['de']
  : [...(l.tasks ?? []).map((_, i) => `t${i}`), ...(l.drills ?? []).map((_, i) => `d${i}`), ...(l.builds ?? []).map((_, i) => `b${i}`), ...(l.lab?.challenges ?? []).map((_, i) => `l${i}`)]);
