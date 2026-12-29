// Kết nối Supabase (zero-build ESM): Auth Email/Mật khẩu + Google OAuth (PKCE), đồng bộ local-first và Bảng xếp hạng.
// Chỉ dùng Publishable Key phía trình duyệt; toàn bộ phân quyền được ép bằng RLS trong PostgreSQL.
import { t } from './i18n.js';

export const SUPABASE_URL = 'https://lfgkaszxjdwhbhsgxdyb.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_lja3TGRsBdjQSKFATbTmqA_tkUtH9Af';
export const SUPABASE_CALLBACK_URL = `${SUPABASE_URL}/auth/v1/callback`;
export const SUPABASE_PROVIDERS_DASHBOARD = 'https://supabase.com/dashboard/project/lfgkaszxjdwhbhsgxdyb/auth/providers';
const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.102.0/+esm';
const RETURN_HASH_KEY = 'ql-auth-return';

let client = null;
let loadPromise = null;
let sessionUser = null;
let profileCache = null;
let hooks = null;

const timers = { code: new Map(), graph: new Map(), profile: 0 };

function emit(patch) {
  hooks?.onStatus?.({
    ready: !!client,
    user: sessionUser,
    profile: profileCache,
    ...patch,
  });
}

async function ensureClient() {
  if (client) return client;
  if (!loadPromise) {
    loadPromise = import(SDK_URL)
      .then(({ createClient }) => {
        client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
          auth: {
            flowType: 'pkce',
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        });
        return client;
      })
      .catch(err => {
        loadPromise = null;
        throw err;
      });
  }
  return loadPromise;
}

export function translateAuthError(err) {
  const msg = String(err?.message ?? err ?? '');
  if (/Invalid login credentials/i.test(msg)) return t('errBadCreds');
  if (/Email not confirmed/i.test(msg)) return t('errNotConfirmed');
  if (/User already registered/i.test(msg)) return t('errExists');
  if (/Password should be at least/i.test(msg)) return t('errShortPass');
  if (/Unable to validate email|invalid format/i.test(msg)) return t('errBadEmail');
  if (/Unsupported provider|provider is not enabled/i.test(msg)) return t('errProviderOff');
  if (/access_denied|denied access|user cancelled|canceled/i.test(msg)) return t('errCanceled');
  if (/redirect_uri_mismatch/i.test(msg)) return t('errRedirect');
  if (/rate limit|too many requests/i.test(msg)) return t('errRate');
  if (/Failed to fetch|NetworkError/i.test(msg)) return t('errNet');
  return msg || t('errGeneric');
}

function defaultName(user) {
  const meta = user?.user_metadata?.display_name
    || user?.user_metadata?.full_name
    || user?.user_metadata?.name;
  if (typeof meta === 'string' && meta.trim()) return meta.trim().slice(0, 40);
  const emailPart = String(user?.email ?? '').split('@')[0].trim();
  return (emailPart || 'Người học').slice(0, 40);
}

export function getUserAvatar(user) {
  const raw = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  return typeof raw === 'string' && /^https:\/\//i.test(raw) ? raw : '';
}

export function getAuthProvider(user) {
  if (user?.app_metadata?.provider === 'google') return 'google';
  if (Array.isArray(user?.identities) && user.identities.some(i => i?.provider === 'google')) return 'google';
  return 'email';
}

async function syncLeaderboardRow() {
  if (!client || !sessionUser || !profileCache || !hooks) return;
  if (!profileCache.show_on_leaderboard) {
    await client.from('leaderboard_entries').delete().eq('user_id', sessionUser.id);
    return;
  }
  const { lessons, items } = hooks.countStats();
  const state = hooks.getState();
  await client.from('leaderboard_entries').upsert({
    user_id: sessionUser.id,
    display_name: profileCache.display_name,
    preferred_lang: state.lang,
    completed_lessons: lessons,
    completed_items: items,
  }, { onConflict: 'user_id' });
}

export async function syncAll() {
  if (!client || !sessionUser || !hooks) return { ok: false };
  emit({ syncing: true, error: '' });
  const uid = sessionUser.id;
  const local = hooks.getState();
  // shortcut: phần chưa kịp gửi của người trước (hết phiên, chưa bấm Đăng xuất) bị bỏ; cần giữ thì lưu riêng theo từng tài khoản
  if (local.owner && local.owner !== uid) hooks.reset();
  try {
    const [profRes, progRes, subRes, graphRes] = await Promise.all([
      client.from('profiles').select('user_id, display_name, preferred_lang, theme, view_mode, last_lesson, show_on_leaderboard').eq('user_id', uid).maybeSingle(),
      client.from('user_progress').select('item_key').eq('user_id', uid),
      client.from('user_submissions').select('slot_key, code').eq('user_id', uid),
      client.from('user_graphs').select('lesson_key, graph').eq('user_id', uid),
    ]);
    for (const r of [profRes, progRes, subRes, graphRes]) if (r.error) throw r.error;

    // 1. Gộp tiến độ (union: không bao giờ mất bài đã hoàn thành)
    const remoteOk = new Set((progRes.data ?? []).map(r => r.item_key));
    const missingRemoteOk = Object.keys(local.ok).filter(k => local.ok[k] && !remoteOk.has(k));
    const mergedOk = { ...local.ok };
    for (const k of remoteOk) mergedOk[k] = 1;

    // 2. Code và sơ đồ: phần sửa trên máy này mà chưa gửi (dirty) thì giữ và gửi lên, còn lại lấy bản trên cloud
    const remoteCode = Object.fromEntries((subRes.data ?? []).map(r => [r.slot_key, r.code]));
    const remoteGraphs = Object.fromEntries((graphRes.data ?? []).map(r => [r.lesson_key, r.graph]));
    const sent = { ...local.dirty };
    const unsent = (mine, remote) => Object.entries(mine).filter(([k, v]) => v != null && (local.dirty[k] || !(k in remote)));
    const missingRemoteCode = unsent(local.code, remoteCode);
    const missingRemoteGraphs = unsent(local.graphs, remoteGraphs);

    // 3. Hồ sơ người dùng
    let profile = profRes.data;
    if (!profile) {
      const fresh = {
        user_id: uid,
        display_name: defaultName(sessionUser),
        preferred_lang: local.lang,
        theme: local.theme,
        view_mode: local.view,
        last_lesson: local.last || '',
        show_on_leaderboard: false,
      };
      const ins = await client.from('profiles').upsert(fresh, { onConflict: 'user_id' }).select().single();
      if (ins.error) throw ins.error;
      profile = ins.data;
    }
    profileCache = profile;

    // Đẩy phần chỉ có ở local lên cloud
    const writes = [];
    if (missingRemoteOk.length) {
      writes.push(client.from('user_progress').upsert(missingRemoteOk.map(item_key => ({ user_id: uid, item_key })), { onConflict: 'user_id,item_key' }));
    }
    if (missingRemoteCode.length) {
      writes.push(client.from('user_submissions').upsert(missingRemoteCode.map(([slot_key, code]) => ({ user_id: uid, slot_key, code })), { onConflict: 'user_id,slot_key' }));
    }
    if (missingRemoteGraphs.length) {
      writes.push(client.from('user_graphs').upsert(missingRemoteGraphs.map(([lesson_key, graph]) => ({ user_id: uid, lesson_key, graph })), { onConflict: 'user_id,lesson_key' }));
    }
    if (writes.length) {
      const results = await Promise.all(writes);
      for (const r of results) if (r.error) throw r.error;
    }

    // Gộp ở bước cuối để không đè lên phần người học gõ thêm trong lúc chờ mạng
    const merge = (mine, remote) => ({ ...remote, ...Object.fromEntries(unsent(mine, remote)) });
    const code = merge(local.code, remoteCode), graphs = merge(local.graphs, remoteGraphs);
    hooks.saved(sent);
    hooks.applyRemote({
      owner: uid,
      ok: { ...mergedOk, ...local.ok },
      code,
      graphs,
      last: local.last || profile.last_lesson || '',
      lang: profile.preferred_lang || local.lang,
      theme: profile.theme || local.theme,
      view: profile.view_mode || local.view,
    });

    await syncLeaderboardRow();
    emit({ syncing: false, syncedAt: Date.now(), error: '' });
    return { ok: true };
  } catch (err) {
    emit({ syncing: false, error: translateAuthError(err) });
    return { ok: false, error: translateAuthError(err) };
  }
}

// Từ Google quay về: dọn địa chỉ rồi mở lại bài đang đọc trước khi bấm đăng nhập.
function backToLesson() {
  let hash = '';
  try {
    hash = sessionStorage.getItem(RETURN_HASH_KEY) || '';
    sessionStorage.removeItem(RETURN_HASH_KEY);
  } catch { /* bỏ qua nếu trình duyệt chặn */ }
  if (!hash.startsWith('#/')) hash = location.hash.startsWith('#/') ? location.hash : '#/';
  history.replaceState(null, '', location.pathname);
  location.replace(hash); // khác replaceState: có báo hashchange nên trang vẽ lại đúng bài
}

export async function initCloud(config) {
  hooks = config;
  emit({ syncing: false });

  // Đọc kết quả trả về từ OAuth redirect (PKCE ?code=... hoặc ?error=...)
  const params = new URLSearchParams(location.search);
  const hadCode = params.has('code');
  const rawErr = params.get('error_description') || params.get('error') || '';
  if (rawErr) {
    backToLesson();
    emit({ syncing: false, oauthError: translateAuthError(rawErr) });
  }

  try {
    const sb = await ensureClient();
    const { data: { session } } = await sb.auth.getSession();
    sessionUser = session?.user ?? null;

    if (hadCode) backToLesson();

    if (sessionUser) await syncAll();
    else emit({ syncing: false, ...(hadCode && { oauthError: t('errSignInIncomplete') }) });

    sb.auth.onAuthStateChange((event, nextSession) => {
      const prevId = sessionUser?.id ?? null;
      sessionUser = nextSession?.user ?? null;
      if (!sessionUser) {
        profileCache = null;
        emit({ syncing: false, error: '' });
        return;
      }
      if (event === 'SIGNED_IN' && sessionUser.id !== prevId) {
        // Không gọi async Supabase trực tiếp bên trong callback onAuthStateChange để tránh deadlock lock
        setTimeout(() => { syncAll(); }, 0);
      } else {
        emit({});
      }
    });
  } catch {
    // Mất mạng hoặc trình duyệt chặn CDN: vẫn chạy mượt hoàn toàn bằng localStorage
    emit({ offline: true, syncing: false });
  }
}

export function pushProgress(itemKey) {
  if (!client || !sessionUser) return;
  const uid = sessionUser.id;
  client.from('user_progress')
    .upsert({ user_id: uid, item_key: itemKey }, { onConflict: 'user_id,item_key' })
    .then(({ error }) => {
      if (!error) return syncLeaderboardRow();
    })
    .catch(() => {});
}

export function pushCode(slotKey, code) {
  if (!client || !sessionUser) return;
  clearTimeout(timers.code.get(slotKey));
  timers.code.set(slotKey, setTimeout(() => {
    timers.code.delete(slotKey);
    if (!client || !sessionUser) return;
    const sent = { [slotKey]: hooks.getState().dirty[slotKey] };
    client.from('user_submissions')
      .upsert({ user_id: sessionUser.id, slot_key: slotKey, code }, { onConflict: 'user_id,slot_key' })
      .then(({ error }) => { if (!error) hooks.saved(sent); }, () => {}); // hỏng thì vẫn còn dấu dirty, lần đồng bộ sau gửi lại
  }, 1200));
}

export function pushGraph(lessonKey, graph) {
  if (!client || !sessionUser) return;
  clearTimeout(timers.graph.get(lessonKey));
  timers.graph.set(lessonKey, setTimeout(() => {
    timers.graph.delete(lessonKey);
    if (!client || !sessionUser) return;
    const sent = { [lessonKey]: hooks.getState().dirty[lessonKey] };
    client.from('user_graphs')
      .upsert({ user_id: sessionUser.id, lesson_key: lessonKey, graph }, { onConflict: 'user_id,lesson_key' })
      .then(({ error }) => { if (!error) hooks.saved(sent); }, () => {});
  }, 1200));
}

export function pushProfile(patch) {
  if (!client || !sessionUser) return;
  clearTimeout(timers.profile);
  timers.profile = setTimeout(() => {
    if (!client || !sessionUser) return;
    const state = hooks?.getState();
    const payload = {
      user_id: sessionUser.id,
      preferred_lang: state?.lang ?? 'py',
      theme: state?.theme ?? 'system',
      view_mode: state?.view ?? 'road',
      last_lesson: state?.last ?? '',
      ...patch,
    };
    client.from('profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .then(({ error }) => {
        if (!error && profileCache) {
          Object.assign(profileCache, payload);
          if ('preferred_lang' in patch || 'display_name' in patch) return syncLeaderboardRow();
        }
      })
      .catch(() => {});
  }, 600);
}

export async function signInWithGoogle() {
  try {
    // Kiểm tra trước trạng thái Google OAuth trên Supabase để tránh chuyển sang trang JSON lỗi 400 nếu chưa bật
    const probe = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      cache: 'no-store',
    });
    if (probe.ok) {
      const settings = await probe.json();
      if (!settings?.external?.google) {
        return {
          ok: false,
          needsSetup: true,
          error: t('errProviderOff'),
        };
      }
    }
    const sb = await ensureClient();
    try { sessionStorage.setItem(RETURN_HASH_KEY, location.hash || '#/'); } catch { /* bỏ qua */ }
    const redirectTo = `${location.origin}${location.pathname}`;
    const { data, error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' },
      },
    });
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true, url: data?.url || '' };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function signIn(email, password) {
  const sb = await ensureClient();
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: translateAuthError(error) };
  sessionUser = data.user;
  await syncAll();
  return { ok: true, user: data.user };
}

export async function signUp(email, password, displayName) {
  const sb = await ensureClient();
  const cleanName = displayName.trim().slice(0, 40) || email.split('@')[0].slice(0, 40) || 'Người học';
  const redirectTo = `${location.origin}${location.pathname}`;
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: { display_name: cleanName },
    },
  });
  if (error) return { ok: false, error: translateAuthError(error) };
  if (data.session) {
    sessionUser = data.user;
    await syncAll();
    return { ok: true, needsConfirm: false, user: data.user };
  }
  return { ok: true, needsConfirm: true, user: data.user };
}

// Gửi nốt bài lên tài khoản rồi mới thoát và xóa khỏi máy. force: thoát dù chưa gửi được.
export async function signOut(force = false) {
  if (!client || !sessionUser) return { ok: true };
  if (!(await syncAll()).ok && !force) return { ok: false, unsaved: true, error: t('authSignOutUnsaved') };
  const { error } = await client.auth.signOut();
  if (error) return { ok: false, error: translateAuthError(error) };
  for (const timer of [...timers.code.values(), ...timers.graph.values(), timers.profile]) clearTimeout(timer);
  sessionUser = null;
  profileCache = null;
  hooks.reset();
  emit({ syncing: false, error: '' });
  return { ok: true };
}

export async function updateAccountSettings({ displayName, showOnLeaderboard }) {
  if (!client || !sessionUser) return { ok: false, error: t('errNotSignedIn') };
  const clean = displayName.trim().slice(0, 40);
  if (!clean) return { ok: false, error: t('errEmptyName') };
  const { data, error } = await client.from('profiles')
    .update({ display_name: clean, show_on_leaderboard: !!showOnLeaderboard })
    .eq('user_id', sessionUser.id)
    .select()
    .single();
  if (error) return { ok: false, error: translateAuthError(error) };
  profileCache = data;
  await syncLeaderboardRow();
  emit({ syncedAt: Date.now() });
  return { ok: true, profile: data };
}

export async function fetchLeaderboard(limit = 50) {
  try {
    const sb = await ensureClient();
    const { data, error } = await sb.from('leaderboard_entries')
      .select('user_id, display_name, preferred_lang, completed_lessons, completed_items, updated_at')
      .order('completed_lessons', { ascending: false })
      .order('completed_items', { ascending: false })
      .order('updated_at', { ascending: true })
      .limit(limit);
    if (error) return { ok: false, error: translateAuthError(error), rows: [] };
    return { ok: true, rows: data ?? [], currentUserId: sessionUser?.id ?? null };
  } catch (err) {
    return { ok: false, error: translateAuthError(err), rows: [] };
  }
}

export const getCloudState = () => ({ user: sessionUser, profile: profileCache, ready: !!client });
