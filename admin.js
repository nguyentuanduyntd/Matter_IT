// Trang Quản trị (Admin Console) quản lý Khóa học, Bài học và Người dùng qua Supabase RLS & RPC.
import { esc } from './code.js';
import { t, tLesson, tSubject } from './i18n.js';
import { LANGS } from './langs.js';
import { SUBJECTS, itemsOf } from './mon/index.js';
import {
  adminDeleteLessonSetting, adminFetchOverview, adminGrantProgress, adminListUsers,
  adminResetCourseSetting, adminResetUserProgress, adminSaveCourseSetting, adminSaveLessonSetting,
  adminUpdateUser, fetchCatalogOverrides, getCloudState, getRealtimeState,
} from './supabase.js';
import { ICONS, askConfirm } from './ui.js';

const slugify = s => String(s ?? '')
  .toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 48);

function fmtDate(iso) {
  if (!iso) return '--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--';
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function sanitizeAdminHtml(raw) {
  const txt = String(raw ?? '').trim();
  if (!txt) return '';
  if (typeof DOMParser === 'undefined') return `<p>${esc(txt)}</p>`;
  const doc = new DOMParser().parseFromString(`<div>${txt}</div>`, 'text/html');
  const ALLOWED = new Set(['H2', 'H3', 'P', 'UL', 'OL', 'LI', 'B', 'STRONG', 'I', 'EM', 'CODE', 'PRE', 'BR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DIV']);
  const walk = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 1) {
        if (!ALLOWED.has(child.tagName)) {
          child.replaceWith(doc.createTextNode(child.textContent ?? ''));
          continue;
        }
        for (const attr of [...child.attributes]) {
          if (!(child.tagName === 'DIV' && attr.name === 'class' && attr.value === 'prose-table')) {
            child.removeAttribute(attr.name);
          }
        }
        walk(child);
      }
    }
  };
  const root = doc.body.firstElementChild;
  if (!root) return '';
  walk(root);
  return root.innerHTML;
}

export function mountAdminView(app, { tab = 'tong-quan', catalog, onCatalogChanged } = {}) {
  const cloud = getCloudState();
  if (!cloud.user || !cloud.isAdmin) {
    const signedIn = !!cloud.user;
    app.innerHTML = `<section class="adm wrap">
      <a class="back" href="#/">${esc(t('homeCrumb'))}</a>
      <div class="lock-gate adm-gate">
        <div class="lock-gate-ico" aria-hidden="true">${ICONS.shield}</div>
        <span class="mod-code">ADMIN CONSOLE // RBAC PROTECTED</span>
        <h1 tabindex="-1">${esc(t('adminTitle'))}</h1>
        <p class="lead">${esc(signedIn ? t('adminForbiddenDesc', { email: cloud.user.email ?? '' }) : t('adminNeedSignInDesc'))}</p>
        <div class="lock-gate-actions">
          ${signedIn
            ? `<a class="btn" href="#/">${esc(t('backHome'))}${ICONS.arrow}</a>`
            : `<button type="button" class="btn" data-auth>${ICONS.user}<span>${esc(t('adminSignInBtn'))}</span></button><a class="btn ghost" href="#/">${esc(t('backHome'))}</a>`}
        </div>
      </div>
    </section>`;
    return () => {};
  }

  let activeTab = ['tong-quan', 'khoa-hoc', 'nguoi-dung'].includes(tab) ? tab : 'tong-quan';
  let selectedSubject = SUBJECTS[0]?.id ?? 'co-so';
  let overview = null;
  let users = [];
  let userQuery = '';
  let userFilter = 'all';
  let editingUserId = '';
  let grantUserId = '';
  let lessonQuery = '';
  let editingLessonKey = '';
  let addingLesson = false;
  let loading = true;
  let banner = { kind: '', text: '' };
  let alive = true;

  const setBanner = (kind, text) => { banner = { kind, text }; };

  const courseConf = s => {
    const ov = catalog.courses[s.id];
    const idx = SUBJECTS.findIndex(x => x.id === s.id);
    return {
      subject_id: s.id,
      title: ov?.title ?? s.title,
      description: ov?.description ?? s.text,
      need_note: ov?.need_note ?? s.need,
      published: ov ? ov.published !== false : true,
      lock_sequential: ov ? ov.lock_sequential !== false : true,
      lock_lab_until_theory: ov ? ov.lock_lab_until_theory !== false : true,
      sort_order: ov?.sort_order ?? idx,
      hasOverride: !!ov,
    };
  };

  const lessonsFor = s => {
    const base = s.lessons.map((l, idx) => {
      const key = `${s.id}/${l.id}`;
      const ov = catalog.lessons[key];
      return {
        key,
        subject_id: s.id,
        lesson_id: l.id,
        title: ov?.title ?? l.title,
        lead: ov?.lead ?? (l.design ? l.design.brief : l.lead),
        body_html: ov?.body_html ?? '',
        published: ov ? ov.published !== false : true,
        free_unlock: !!ov?.free_unlock,
        is_custom: false,
        hasOverride: !!ov,
        sort_order: ov?.sort_order ?? idx,
        itemsCount: itemsOf(l).length,
        isDesign: !!l.design,
      };
    });
    const baseKeys = new Set(base.map(x => x.key));
    const custom = Object.values(catalog.lessons)
      .filter(r => r.subject_id === s.id && r.is_custom && !baseKeys.has(r.lesson_key))
      .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999))
      .map(r => ({
        key: r.lesson_key,
        subject_id: r.subject_id,
        lesson_id: r.lesson_id,
        title: r.title,
        lead: r.lead || '',
        body_html: r.body_html || '',
        published: r.published !== false,
        free_unlock: !!r.free_unlock,
        is_custom: true,
        hasOverride: true,
        sort_order: r.sort_order ?? 999,
        itemsCount: 1,
        isDesign: false,
      }));
    return [...base, ...custom];
  };

  async function refreshAll({ silent = false } = {}) {
    if (!silent) { loading = true; render(); }
    const [ovRes, uRes, catRes] = await Promise.all([
      adminFetchOverview(),
      adminListUsers(),
      fetchCatalogOverrides(),
    ]);
    if (!alive) return;
    loading = false;
    if (ovRes.ok) overview = ovRes.data;
    else setBanner('err', ovRes.error || t('errGeneric'));
    if (uRes.ok) users = uRes.rows;
    else if (!banner.text) setBanner('err', uRes.error || t('errGeneric'));
    if (catRes.ok) {
      catalog.courses = catRes.courses;
      catalog.lessons = catRes.lessons;
      onCatalogChanged?.();
    }
    render();
  }

  function renderOverview() {
    const rt = getRealtimeState();
    const openCourses = SUBJECTS.filter(s => courseConf(s).published).length;
    const customLessons = Object.values(catalog.lessons).filter(x => x.is_custom).length;
    const totalLessons = SUBJECTS.reduce((a, s) => a + s.lessons.length, 0) + customLessons;
    const ov = overview ?? {};
    return `
      <div class="adm-kpis">
        <div class="adm-kpi"><span>${esc(t('adminKpiUsers'))}</span><b>${ov.total_users ?? users.length}</b><small>${esc(t('adminKpiAdmins', { n: ov.admin_count ?? 0 }))}</small></div>
        <div class="adm-kpi"><span>${esc(t('adminKpiActive7d'))}</span><b>${ov.active_users_7d ?? 0}</b><small>${esc(t('adminKpiBanned', { n: ov.banned_users ?? 0 }))}</small></div>
        <div class="adm-kpi"><span>${esc(t('adminKpiProgress'))}</span><b>${ov.total_progress_rows ?? 0}</b><small>${esc(t('adminKpiLb', { n: ov.leaderboard_count ?? 0 }))}</small></div>
        <div class="adm-kpi"><span>${esc(t('adminKpiSubs'))}</span><b>${(ov.total_submissions ?? 0) + (ov.total_graphs ?? 0)}</b><small>${esc(t('adminKpiCodeGraph', { c: ov.total_submissions ?? 0, g: ov.total_graphs ?? 0 }))}</small></div>
        <div class="adm-kpi"><span>${esc(t('adminKpiCourses'))}</span><b>${openCourses}/${SUBJECTS.length}</b><small>${esc(t('adminKpiLessons', { n: totalLessons, c: customLessons }))}</small></div>
        <div class="adm-kpi"><span>${esc(t('adminKpiOnline'))}</span><b>${rt.onlineCount}</b><small>${esc(rt.status === 'connected' ? t('wsConnected') : t('wsOffline'))}</small></div>
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2>${esc(t('adminOverviewCourses'))}</h2>
            <p class="small">${esc(t('adminOverviewCoursesSub'))}</p>
          </div>
          <a class="btn ghost" href="#/admin/khoa-hoc">${esc(t('adminManageCoursesBtn'))}${ICONS.arrow}</a>
        </div>
        <div class="adm-tbl-wrap"><table class="adm-tbl">
          <thead><tr>
            <th>${esc(t('adminColCourse'))}</th>
            <th>${esc(t('adminColLessons'))}</th>
            <th>${esc(t('adminColStatus'))}</th>
            <th>${esc(t('adminColLockRules'))}</th>
            <th>${esc(t('adminColActions'))}</th>
          </tr></thead>
          <tbody>
            ${SUBJECTS.map(s => {
              const cf = courseConf(s);
              const list = lessonsFor(s);
              const vis = list.filter(x => x.published).length;
              return `<tr>
                <td><b>${esc(cf.title)}</b><br><small class="adm-sub">${esc(s.id)}</small></td>
                <td><code>${vis}/${list.length}</code></td>
                <td><span class="adm-pill ${cf.published ? 'is-ok' : 'is-err'}">${esc(cf.published ? t('adminPub') : t('adminHidden'))}</span></td>
                <td>
                  <span class="adm-pill ${cf.lock_sequential ? 'is-warn' : ''}">${esc(cf.lock_sequential ? t('adminSeqOn') : t('adminSeqOff'))}</span>
                  <span class="adm-pill ${cf.lock_lab_until_theory ? 'is-warn' : ''}">${esc(cf.lock_lab_until_theory ? t('adminLabLockOn') : t('adminLabLockOff'))}</span>
                </td>
                <td><button type="button" class="lab-chip" data-adm-pick-course="${esc(s.id)}">${esc(t('adminEditBtn'))}</button></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table></div>
      </div>`;
  }

  function renderCourses() {
    const s = SUBJECTS.find(x => x.id === selectedSubject) ?? SUBJECTS[0];
    const cf = courseConf(s);
    const list = lessonsFor(s);
    const q = lessonQuery.trim().toLowerCase();
    const shown = q ? list.filter(x => x.title.toLowerCase().includes(q) || x.lesson_id.toLowerCase().includes(q)) : list;

    return `
      <div class="adm-course-pills" role="tablist" aria-label="${esc(t('adminTabCourses'))}">
        ${SUBJECTS.map(sub => {
          const c = courseConf(sub);
          return `<button type="button" role="tab" aria-selected="${sub.id === s.id}" class="lab-chip${sub.id === s.id ? ' is-on' : ''}" data-adm-sub="${esc(sub.id)}">
            ${!c.published ? '⊘ ' : ''}${esc(c.title)}
          </button>`;
        }).join('')}
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <span class="mod-code">COURSE // ${esc(s.id.toUpperCase())}${cf.hasOverride ? ' · CUSTOMIZED' : ''}</span>
            <h2>${esc(cf.title)}</h2>
          </div>
          <div class="adm-head-acts">
            <a class="lab-chip" href="#/mon/${esc(s.id)}">${esc(t('adminPreviewCourse'))}</a>
            ${cf.hasOverride ? `<button type="button" class="lab-chip" data-adm-reset-course="${esc(s.id)}">${esc(t('adminResetDefault'))}</button>` : ''}
          </div>
        </div>
        <form class="adm-form" data-adm-course-form>
          <input type="hidden" name="subject_id" value="${esc(s.id)}">
          <div class="adm-form-grid">
            <label class="adm-field"><span>${esc(t('adminCourseTitle'))}</span><input type="text" name="title" maxlength="120" value="${esc(cf.title)}" required></label>
            <label class="adm-field"><span>${esc(t('adminSortOrder'))}</span><input type="number" name="sort_order" min="0" max="999" value="${cf.sort_order}" required></label>
          </div>
          <label class="adm-field"><span>${esc(t('adminCourseDesc'))}</span><textarea name="description" rows="2" maxlength="500">${esc(cf.description)}</textarea></label>
          <label class="adm-field"><span>${esc(t('adminCourseNeed'))}</span><input type="text" name="need_note" maxlength="240" value="${esc(cf.need_note)}"></label>
          <div class="adm-toggles">
            <label class="adm-toggle"><input type="checkbox" name="published" ${cf.published ? 'checked' : ''}><span><b>${esc(t('adminTogglePub'))}</b><small>${esc(t('adminTogglePubSub'))}</small></span></label>
            <label class="adm-toggle"><input type="checkbox" name="lock_sequential" ${cf.lock_sequential ? 'checked' : ''}><span><b>${esc(t('adminToggleSeq'))}</b><small>${esc(t('adminToggleSeqSub'))}</small></span></label>
            <label class="adm-toggle"><input type="checkbox" name="lock_lab_until_theory" ${cf.lock_lab_until_theory ? 'checked' : ''}><span><b>${esc(t('adminToggleLabLock'))}</b><small>${esc(t('adminToggleLabLockSub'))}</small></span></label>
          </div>
          <div class="adm-form-foot">
            <button type="submit" class="btn">${esc(t('adminSaveCourse'))}</button>
          </div>
        </form>
      </div>

      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2>${esc(t('adminLessonsTitle', { title: cf.title, n: list.length }))}</h2>
            <p class="small">${esc(t('adminLessonsSub'))}</p>
          </div>
          <div class="adm-head-acts">
            <input type="search" class="adm-search" data-adm-lsearch value="${esc(lessonQuery)}" placeholder="${esc(t('adminSearchLesson'))}">
            <button type="button" class="btn" data-adm-add-lesson-toggle>${esc(addingLesson ? t('sdCancel') : t('adminAddLessonBtn'))}</button>
          </div>
        </div>

        ${addingLesson ? `<form class="adm-inline-box" data-adm-new-lesson>
          <h3>${esc(t('adminNewLessonHeading', { course: cf.title }))}</h3>
          <input type="hidden" name="subject_id" value="${esc(s.id)}">
          <div class="adm-form-grid">
            <label class="adm-field"><span>${esc(t('adminLessonTitle'))}</span><input type="text" name="title" maxlength="160" required placeholder="Ví dụ: Thực hành tổng hợp nâng cao"></label>
            <label class="adm-field"><span>${esc(t('adminLessonSlug'))}</span><input type="text" name="lesson_id" maxlength="64" placeholder="tu-dong-tao-neu-de-trong"></label>
          </div>
          <label class="adm-field"><span>${esc(t('adminLessonLead'))}</span><input type="text" name="lead" maxlength="500" placeholder="Mô tả ngắn hiển thị ngay dưới tiêu đề bài học"></label>
          <label class="adm-field"><span>${esc(t('adminLessonBody'))}</span><textarea name="body_html" rows="5" placeholder="<h2>Mục tiêu bài học</h2><p>Nội dung lý thuyết hỗ trợ các thẻ h2, h3, p, ul, li, code, pre...</p>"></textarea></label>
          <div class="adm-toggles">
            <label class="adm-toggle"><input type="checkbox" name="published" checked><span><b>${esc(t('adminPub'))}</b></span></label>
            <label class="adm-toggle"><input type="checkbox" name="free_unlock"><span><b>${esc(t('adminFreeUnlock'))}</b><small>${esc(t('adminFreeUnlockSub'))}</small></span></label>
          </div>
          <div class="adm-form-foot">
            <button type="submit" class="btn">${esc(t('adminCreateLesson'))}</button>
          </div>
        </form>` : ''}

        <div class="adm-tbl-wrap"><table class="adm-tbl">
          <thead><tr>
            <th>#</th>
            <th>${esc(t('adminColLesson'))}</th>
            <th>${esc(t('adminColStatus'))}</th>
            <th>${esc(t('adminColUnlock'))}</th>
            <th>${esc(t('adminColActions'))}</th>
          </tr></thead>
          <tbody>
            ${shown.map((ls, idx) => {
              const isEdit = editingLessonKey === ls.key;
              return `<tr>
                <td><code>${String(idx + 1).padStart(2, '0')}</code></td>
                <td>
                  <b>${esc(ls.title)}</b>
                  ${ls.is_custom ? `<span class="adm-pill is-accent">${esc(t('adminCustomTag'))}</span>` : ''}
                  ${ls.isDesign ? `<span class="adm-pill">${esc(t('trackCapstoneTag'))}</span>` : ''}
                  <br><small class="adm-sub">${esc(ls.key)}</small>
                </td>
                <td>
                  <button type="button" class="adm-pill ${ls.published ? 'is-ok' : 'is-err'}" data-adm-ltog-pub="${esc(ls.key)}">
                    ${esc(ls.published ? t('adminPub') : t('adminHidden'))}
                  </button>
                </td>
                <td>
                  <button type="button" class="adm-pill ${ls.free_unlock ? 'is-accent' : ''}" data-adm-ltog-free="${esc(ls.key)}">
                    ${esc(ls.free_unlock ? t('adminFreeUnlock') : t('adminSeqMode'))}
                  </button>
                </td>
                <td class="adm-row-acts">
                  <button type="button" class="lab-chip" data-adm-ledit="${esc(ls.key)}">${esc(isEdit ? t('sdCancel') : t('adminEditBtn'))}</button>
                  ${ls.hasOverride ? `<button type="button" class="lab-chip is-danger" data-adm-ldel="${esc(ls.key)}">${esc(ls.is_custom ? t('adminDeleteBtn') : t('adminResetShort'))}</button>` : ''}
                </td>
              </tr>
              ${isEdit ? `<tr class="adm-edit-tr"><td colspan="5">
                <form class="adm-inline-box" data-adm-edit-lesson>
                  <input type="hidden" name="subject_id" value="${esc(ls.subject_id)}">
                  <input type="hidden" name="lesson_id" value="${esc(ls.lesson_id)}">
                  <input type="hidden" name="is_custom" value="${ls.is_custom ? '1' : '0'}">
                  <input type="hidden" name="sort_order" value="${ls.sort_order}">
                  <div class="adm-form-grid">
                    <label class="adm-field"><span>${esc(t('adminLessonTitle'))}</span><input type="text" name="title" maxlength="160" value="${esc(ls.title)}" required></label>
                    <label class="adm-field"><span>${esc(t('adminLessonLead'))}</span><input type="text" name="lead" maxlength="500" value="${esc(ls.lead)}"></label>
                  </div>
                  ${ls.is_custom ? `<label class="adm-field"><span>${esc(t('adminLessonBody'))}</span><textarea name="body_html" rows="5">${esc(ls.body_html)}</textarea></label>` : ''}
                  <div class="adm-toggles">
                    <label class="adm-toggle"><input type="checkbox" name="published" ${ls.published ? 'checked' : ''}><span><b>${esc(t('adminPub'))}</b></span></label>
                    <label class="adm-toggle"><input type="checkbox" name="free_unlock" ${ls.free_unlock ? 'checked' : ''}><span><b>${esc(t('adminFreeUnlock'))}</b></span></label>
                  </div>
                  <div class="adm-form-foot">
                    <button type="submit" class="btn">${esc(t('adminSaveLesson'))}</button>
                  </div>
                </form>
              </td></tr>` : ''}`;
            }).join('')}
          </tbody>
        </table></div>
      </div>`;
  }

  function renderUsers() {
    const q = userQuery.trim().toLowerCase();
    const list = users.filter(u => {
      if (userFilter === 'admin' && u.role === 'user') return false;
      if (userFilter === 'active' && u.status !== 'active') return false;
      if (userFilter === 'banned' && u.status !== 'banned') return false;
      if (!q) return true;
      return `${u.display_name} ${u.email} ${u.user_id}`.toLowerCase().includes(q);
    });
    const meId = cloud.user?.id;

    return `
      <div class="adm-card">
        <div class="adm-card-head">
          <div>
            <h2>${esc(t('adminUsersTitle', { n: users.length }))}</h2>
            <p class="small">${esc(t('adminUsersSub'))}</p>
          </div>
          <div class="adm-head-acts">
            <input type="search" class="adm-search" data-adm-usearch value="${esc(userQuery)}" placeholder="${esc(t('adminSearchUser'))}">
          </div>
        </div>
        <div class="lab-presets" style="margin-top:0;margin-bottom:.85rem">
          ${[
            ['all', t('adminFilterAll', { n: users.length })],
            ['admin', t('adminFilterAdmin', { n: users.filter(u => u.role !== 'user').length })],
            ['active', t('adminFilterActive', { n: users.filter(u => u.status === 'active').length })],
            ['banned', t('adminFilterBanned', { n: users.filter(u => u.status === 'banned').length })],
          ].map(([k, lbl]) => `<button type="button" class="lab-chip${userFilter === k ? ' is-on' : ''}" data-adm-ufilter="${k}">${esc(lbl)}</button>`).join('')}
        </div>

        <div class="adm-tbl-wrap"><table class="adm-tbl">
          <thead><tr>
            <th>${esc(t('adminColUser'))}</th>
            <th>${esc(t('adminColRole'))}</th>
            <th>${esc(t('adminColStatus'))}</th>
            <th>${esc(t('adminColActivity'))}</th>
            <th>${esc(t('adminColLastSeen'))}</th>
            <th>${esc(t('adminColActions'))}</th>
          </tr></thead>
          <tbody>
            ${list.length ? list.map(u => {
              const isEdit = editingUserId === u.user_id;
              const isGrant = grantUserId === u.user_id;
              const isMe = u.user_id === meId;
              const roleCls = u.role === 'superadmin' ? 'is-accent' : u.role === 'admin' ? 'is-warn' : '';
              return `<tr>
                <td>
                  <b>${esc(u.display_name)}</b> ${isMe ? `<span class="lb-me">${esc(t('lbYou'))}</span>` : ''}
                  <span class="adm-pill">${u.provider === 'google' ? 'Google' : 'Email'}</span>
                  <br><small class="adm-sub">${esc(u.email)}</small>
                </td>
                <td><span class="adm-pill ${roleCls}">${esc(u.role.toUpperCase())}</span></td>
                <td><span class="adm-pill ${u.status === 'active' ? 'is-ok' : 'is-err'}">${esc(u.status === 'active' ? t('adminStatusActive') : t('adminStatusBanned'))}</span></td>
                <td>
                  <code>${u.completed_items}</code> ${esc(t('adminMetricItems'))} · <code>${u.submission_count}</code> code · <code>${u.graph_count}</code> SD
                  ${u.last_lesson ? `<br><small class="adm-sub">${esc(u.last_lesson)}</small>` : ''}
                </td>
                <td><small class="adm-sub">${esc(fmtDate(u.last_sign_in_at || u.created_at))}</small></td>
                <td class="adm-row-acts">
                  <button type="button" class="lab-chip" data-adm-uedit="${esc(u.user_id)}">${esc(isEdit ? t('sdCancel') : t('adminEditBtn'))}</button>
                  <button type="button" class="lab-chip" data-adm-ugrant="${esc(u.user_id)}">${esc(isGrant ? t('sdCancel') : t('adminUnlockBtn'))}</button>
                  <button type="button" class="lab-chip is-danger" data-adm-ureset="${esc(u.user_id)}" data-uname="${esc(u.display_name)}">${esc(t('adminResetProgBtn'))}</button>
                </td>
              </tr>
              ${isEdit ? `<tr class="adm-edit-tr"><td colspan="6">
                <form class="adm-inline-box" data-adm-edit-user>
                  <input type="hidden" name="user_id" value="${esc(u.user_id)}">
                  <div class="adm-form-grid">
                    <label class="adm-field"><span>${esc(t('authDisplayName'))}</span><input type="text" name="display_name" maxlength="40" value="${esc(u.display_name)}" required></label>
                    <label class="adm-field"><span>${esc(t('adminColRole'))}</span>
                      <select name="role">
                        <option value="user" ${u.role === 'user' ? 'selected' : ''}>User (${esc(t('adminRoleUser'))})</option>
                        <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
                        <option value="superadmin" ${u.role === 'superadmin' ? 'selected' : ''}>Superadmin</option>
                      </select>
                    </label>
                    <label class="adm-field"><span>${esc(t('adminColStatus'))}</span>
                      <select name="status" ${isMe ? 'disabled' : ''}>
                        <option value="active" ${u.status === 'active' ? 'selected' : ''}>${esc(t('adminStatusActive'))}</option>
                        <option value="banned" ${u.status === 'banned' ? 'selected' : ''}>${esc(t('adminStatusBanned'))}</option>
                      </select>
                      ${isMe ? `<input type="hidden" name="status" value="${esc(u.status)}">` : ''}
                    </label>
                  </div>
                  <div class="adm-toggles">
                    <label class="adm-toggle"><input type="checkbox" name="show_on_leaderboard" ${u.show_on_leaderboard ? 'checked' : ''}><span><b>${esc(t('authShowLb'))}</b></span></label>
                  </div>
                  <div class="adm-form-foot">
                    <button type="submit" class="btn">${esc(t('adminSaveUser'))}</button>
                  </div>
                </form>
              </td></tr>` : ''}
              ${isGrant ? `<tr class="adm-edit-tr"><td colspan="6">
                <form class="adm-inline-box" data-adm-grant-form>
                  <input type="hidden" name="user_id" value="${esc(u.user_id)}">
                  <h3>${esc(t('adminUnlockCourseHeading', { name: u.display_name }))}</h3>
                  <div class="adm-form-grid">
                    <label class="adm-field"><span>${esc(t('adminColCourse'))}</span>
                      <select name="subject_id">
                        ${SUBJECTS.map(sub => `<option value="${esc(sub.id)}">${esc(tSubject(sub).title)} (${sub.lessons.length} bài)</option>`).join('')}
                      </select>
                    </label>
                  </div>
                  <div class="adm-form-foot">
                    <button type="submit" class="btn">${esc(t('adminGrantSubmit'))}</button>
                  </div>
                </form>
              </td></tr>` : ''}`;
            }).join('') : `<tr><td colspan="6" class="adm-empty">${esc(t('adminNoUsers'))}</td></tr>`}
          </tbody>
        </table></div>
      </div>`;
  }

  function render() {
    if (!alive) return;
    app.innerHTML = `<section class="adm wrap">
      <a class="back" href="#/">${esc(t('homeCrumb'))}</a>
      <div class="adm-head">
        <div>
          <span class="mod-code">ADMIN CONSOLE // ROLE: ${esc(cloud.adminRole.toUpperCase())}</span>
          <h1 tabindex="-1">${esc(t('adminTitle'))}</h1>
          <p class="lead">${esc(t('adminLead'))}</p>
        </div>
        <div class="adm-head-acts">
          <button type="button" class="btn ghost" data-adm-refresh ${loading ? 'disabled' : ''}>${ICONS.reset}<span>${esc(loading ? t('syncing') : t('adminRefresh'))}</span></button>
        </div>
      </div>

      <nav class="adm-tabs" aria-label="${esc(t('adminTitle'))}">
        <a class="adm-tab${activeTab === 'tong-quan' ? ' is-on' : ''}" href="#/admin">${esc(t('adminTabOverview'))}</a>
        <a class="adm-tab${activeTab === 'khoa-hoc' ? ' is-on' : ''}" href="#/admin/khoa-hoc">${esc(t('adminTabCourses'))}</a>
        <a class="adm-tab${activeTab === 'nguoi-dung' ? ' is-on' : ''}" href="#/admin/nguoi-dung">${esc(t('adminTabUsers'))} <span class="adm-tab-cnt">${users.length}</span></a>
      </nav>

      ${banner.text ? `<div class="adm-banner is-${banner.kind || 'ok'}" role="status"><span>${esc(banner.text)}</span><button type="button" class="adm-banner-x" data-adm-dismiss aria-label="${esc(t('authClose'))}">×</button></div>` : ''}

      <div class="adm-body">
        ${loading && !overview ? `<div class="adm-card"><p class="small">${esc(t('adminLoading'))}</p></div>` : activeTab === 'khoa-hoc' ? renderCourses() : activeTab === 'nguoi-dung' ? renderUsers() : renderOverview()}
      </div>
    </section>`;
  }

  const onClick = async e => {
    const root = app.querySelector('.adm');
    if (!root || !root.contains(e.target)) return;
    if (e.target.closest('[data-adm-dismiss]')) { setBanner('', ''); render(); return; }
    if (e.target.closest('[data-adm-refresh]')) { setBanner('', ''); await refreshAll(); return; }

    const pickCourse = e.target.closest('[data-adm-pick-course]');
    if (pickCourse) {
      selectedSubject = pickCourse.dataset.admPickCourse;
      activeTab = 'khoa-hoc';
      location.hash = '#/admin/khoa-hoc';
      render();
      return;
    }
    const subBtn = e.target.closest('[data-adm-sub]');
    if (subBtn) {
      selectedSubject = subBtn.dataset.admSub;
      editingLessonKey = '';
      addingLesson = false;
      lessonQuery = '';
      render();
      return;
    }
    if (e.target.closest('[data-adm-add-lesson-toggle]')) {
      addingLesson = !addingLesson;
      editingLessonKey = '';
      render();
      return;
    }
    const resetCourseBtn = e.target.closest('[data-adm-reset-course]');
    if (resetCourseBtn) {
      const sid = resetCourseBtn.dataset.admResetCourse;
      const ok = await askConfirm({
        title: t('adminResetCourseConfirm'),
        message: t('adminResetCourseConfirmDesc'),
        confirmText: t('adminResetDefault'),
        cancelText: t('sdCancel'),
        danger: true,
      });
      if (!ok) return;
      const res = await adminResetCourseSetting(sid);
      if (res.ok) {
        delete catalog.courses[sid];
        onCatalogChanged?.();
        setBanner('ok', t('adminSavedMsg'));
      } else setBanner('err', res.error);
      render();
      return;
    }

    const ltogPub = e.target.closest('[data-adm-ltog-pub]');
    if (ltogPub) {
      const s = SUBJECTS.find(x => x.id === selectedSubject);
      const ls = lessonsFor(s).find(x => x.key === ltogPub.dataset.admLtogPub);
      if (!ls) return;
      const res = await adminSaveLessonSetting({ ...ls, published: !ls.published });
      if (res.ok) {
        catalog.lessons[res.row.lesson_key] = res.row;
        onCatalogChanged?.();
        setBanner('ok', t('adminSavedMsg'));
      } else setBanner('err', res.error);
      render();
      return;
    }
    const ltogFree = e.target.closest('[data-adm-ltog-free]');
    if (ltogFree) {
      const s = SUBJECTS.find(x => x.id === selectedSubject);
      const ls = lessonsFor(s).find(x => x.key === ltogFree.dataset.admLtogFree);
      if (!ls) return;
      const res = await adminSaveLessonSetting({ ...ls, free_unlock: !ls.free_unlock });
      if (res.ok) {
        catalog.lessons[res.row.lesson_key] = res.row;
        onCatalogChanged?.();
        setBanner('ok', t('adminSavedMsg'));
      } else setBanner('err', res.error);
      render();
      return;
    }
    const ledit = e.target.closest('[data-adm-ledit]');
    if (ledit) {
      const k = ledit.dataset.admLedit;
      editingLessonKey = editingLessonKey === k ? '' : k;
      addingLesson = false;
      render();
      return;
    }
    const ldel = e.target.closest('[data-adm-ldel]');
    if (ldel) {
      const k = ldel.dataset.admLdel;
      const isCustom = !!catalog.lessons[k]?.is_custom;
      const ok = await askConfirm({
        title: isCustom ? t('adminDelLessonConfirm') : t('adminResetLessonConfirm'),
        message: isCustom ? t('adminDelLessonConfirmDesc') : t('adminResetLessonConfirmDesc'),
        confirmText: isCustom ? t('adminDeleteBtn') : t('adminResetShort'),
        cancelText: t('sdCancel'),
        danger: true,
      });
      if (!ok) return;
      const res = await adminDeleteLessonSetting(k);
      if (res.ok) {
        delete catalog.lessons[k];
        editingLessonKey = '';
        onCatalogChanged?.();
        setBanner('ok', t('adminSavedMsg'));
      } else setBanner('err', res.error);
      render();
      return;
    }

    const uFilterBtn = e.target.closest('[data-adm-ufilter]');
    if (uFilterBtn) { userFilter = uFilterBtn.dataset.admUfilter; render(); return; }
    const uedit = e.target.closest('[data-adm-uedit]');
    if (uedit) {
      const id = uedit.dataset.admUedit;
      editingUserId = editingUserId === id ? '' : id;
      grantUserId = '';
      render();
      return;
    }
    const ugrant = e.target.closest('[data-adm-ugrant]');
    if (ugrant) {
      const id = ugrant.dataset.admUgrant;
      grantUserId = grantUserId === id ? '' : id;
      editingUserId = '';
      render();
      return;
    }
    const ureset = e.target.closest('[data-adm-ureset]');
    if (ureset) {
      const uid = ureset.dataset.admUreset;
      const uname = ureset.dataset.uname || '';
      const ok = await askConfirm({
        title: t('adminResetUserConfirm', { name: uname }),
        message: t('adminResetUserConfirmDesc'),
        confirmText: t('adminResetProgBtn'),
        cancelText: t('sdCancel'),
        danger: true,
      });
      if (!ok) return;
      const res = await adminResetUserProgress(uid);
      if (res.ok) {
        setBanner('ok', t('adminUserResetDone', { name: uname }));
        await refreshAll({ silent: true });
      } else { setBanner('err', res.error); render(); }
    }
  };

  const onInput = e => {
    if (e.target.matches('[data-adm-lsearch]')) { lessonQuery = e.target.value; render(); }
    if (e.target.matches('[data-adm-usearch]')) { userQuery = e.target.value; render(); }
  };

  const onSubmit = async e => {
    const form = e.target;
    if (!form?.closest?.('.adm')) return;
    e.preventDefault();
    const fd = new FormData(form);

    if (form.matches('[data-adm-course-form]')) {
      const res = await adminSaveCourseSetting({
        subject_id: fd.get('subject_id'),
        title: fd.get('title'),
        description: fd.get('description'),
        need_note: fd.get('need_note'),
        sort_order: Number(fd.get('sort_order')),
        published: form.querySelector('[name="published"]').checked,
        lock_sequential: form.querySelector('[name="lock_sequential"]').checked,
        lock_lab_until_theory: form.querySelector('[name="lock_lab_until_theory"]').checked,
      });
      if (res.ok) {
        catalog.courses[res.row.subject_id] = res.row;
        onCatalogChanged?.();
        setBanner('ok', t('adminSavedMsg'));
      } else setBanner('err', res.error);
      render();
      return;
    }

    if (form.matches('[data-adm-new-lesson]')) {
      const sid = String(fd.get('subject_id') ?? '');
      const title = String(fd.get('title') ?? '').trim();
      const rawSlug = String(fd.get('lesson_id') ?? '').trim();
      const lid = slugify(rawSlug || title) || `bai-${Date.now().toString(36)}`;
      const res = await adminSaveLessonSetting({
        subject_id: sid,
        lesson_id: lid,
        title,
        lead: String(fd.get('lead') ?? ''),
        body_html: sanitizeAdminHtml(fd.get('body_html')),
        published: form.querySelector('[name="published"]').checked,
        free_unlock: form.querySelector('[name="free_unlock"]').checked,
        is_custom: true,
        sort_order: 200 + Object.keys(catalog.lessons).length,
      });
      if (res.ok) {
        catalog.lessons[res.row.lesson_key] = res.row;
        addingLesson = false;
        onCatalogChanged?.();
        setBanner('ok', t('adminLessonCreated', { title }));
      } else setBanner('err', res.error);
      render();
      return;
    }

    if (form.matches('[data-adm-edit-lesson]')) {
      const isCustom = fd.get('is_custom') === '1';
      const res = await adminSaveLessonSetting({
        subject_id: fd.get('subject_id'),
        lesson_id: fd.get('lesson_id'),
        title: fd.get('title'),
        lead: fd.get('lead'),
        body_html: isCustom ? sanitizeAdminHtml(fd.get('body_html')) : '',
        published: form.querySelector('[name="published"]').checked,
        free_unlock: form.querySelector('[name="free_unlock"]').checked,
        is_custom: isCustom,
        sort_order: Number(fd.get('sort_order')) || 100,
      });
      if (res.ok) {
        catalog.lessons[res.row.lesson_key] = res.row;
        editingLessonKey = '';
        onCatalogChanged?.();
        setBanner('ok', t('adminSavedMsg'));
      } else setBanner('err', res.error);
      render();
      return;
    }

    if (form.matches('[data-adm-edit-user]')) {
      const res = await adminUpdateUser({
        userId: String(fd.get('user_id') ?? ''),
        displayName: String(fd.get('display_name') ?? ''),
        role: String(fd.get('role') ?? 'user'),
        status: String(fd.get('status') ?? 'active'),
        showOnLeaderboard: form.querySelector('[name="show_on_leaderboard"]').checked,
      });
      if (res.ok) {
        editingUserId = '';
        setBanner('ok', t('adminUserSavedMsg'));
        await refreshAll({ silent: true });
      } else { setBanner('err', res.error); render(); }
      return;
    }

    if (form.matches('[data-adm-grant-form]')) {
      const uid = String(fd.get('user_id') ?? '');
      const sid = String(fd.get('subject_id') ?? '');
      const sub = SUBJECTS.find(x => x.id === sid);
      if (!sub) return;
      const keys = [];
      for (const l of sub.lessons) {
        const k = `${sub.id}/${l.id}`;
        if (!l.design) keys.push(`${k}#theory`);
        for (const item of itemsOf(l)) keys.push(`${k}#${item}`);
      }
      const res = await adminGrantProgress(uid, keys);
      if (res.ok) {
        grantUserId = '';
        setBanner('ok', t('adminGrantDone', { course: tSubject(sub).title, n: res.data?.added ?? 0 }));
        await refreshAll({ silent: true });
      } else { setBanner('err', res.error); render(); }
    }
  };

  app.addEventListener('click', onClick);
  app.addEventListener('input', onInput);
  app.addEventListener('submit', onSubmit);
  render();
  refreshAll();

  return () => {
    alive = false;
    app.removeEventListener('click', onClick);
    app.removeEventListener('input', onInput);
    app.removeEventListener('submit', onSubmit);
  };
}
