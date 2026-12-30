// Kết nối Supabase (zero-build ESM): Auth Email/Mật khẩu + Google OAuth (PKCE), đồng bộ local-first, Bảng xếp hạng và Realtime WebSocket (Presence, Broadcast, Postgres Changes).
// Chỉ dùng Publishable Key phía trình duyệt; toàn bộ phân quyền được ép bằng RLS trong PostgreSQL.
import { t } from './i18n.js';

export const SUPABASE_URL = 'https://lfgkaszxjdwhbhsgxdyb.supabase.co';
export const SUPABASE_WS_URL = 'wss://lfgkaszxjdwhbhsgxdyb.supabase.co/realtime/v1/websocket';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_lja3TGRsBdjQSKFATbTmqA_tkUtH9Af';
export const SUPABASE_CALLBACK_URL = `${SUPABASE_URL}/auth/v1/callback`;
export const SUPABASE_PROVIDERS_DASHBOARD = 'https://supabase.com/dashboard/project/lfgkaszxjdwhbhsgxdyb/auth/providers';
const SDK_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.102.0/+esm';
const RETURN_HASH_KEY = 'ql-auth-return';
const WS_TAB_KEY = 'ql-ws-tab-id';
const WS_CHANNEL_NAME = 'quoc-lo-it:live';
const MAX_FEED = 40;

let client = null;
let loadPromise = null;
let sessionUser = null;
let profileCache = null;
let adminRole = '';
let hooks = null;

const timers = { code: new Map(), graph: new Map(), profile: 0 };

/* ---------- Trạng thái Realtime WebSocket (Presence + Broadcast + Postgres Changes) ---------- */
function resolveTabId() {
  try {
    const saved = sessionStorage.getItem(WS_TAB_KEY);
    if (saved) return saved;
    const fresh = (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).slice(0, 24);
    sessionStorage.setItem(WS_TAB_KEY, fresh);
    return fresh;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
}
const TAB_ID = resolveTabId();
const GUEST_TAG = TAB_ID.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase().padStart(4, '0');
const nowMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

let rtChannel = null;
let rtStatus = 'connecting'; // 'connecting' | 'connected' | 'offline'
let rtPeers = [];
let rtRttMs = null;
let rtLastDbEventAt = 0;
let rtFeed = [];
let rtLastChatAt = 0;
let rtMeta = { route: '#/', routeLabel: '', locale: 'vi' };
let pagehideWired = false;
const pendingPings = new Map();
const rtListeners = new Set();
const lbListeners = new Set();

function currentDisplayIdentity() {
  if (sessionUser) {
    return {
      name: (profileCache?.display_name || defaultName(sessionUser)).slice(0, 40),
      guestTag: GUEST_TAG,
      isAuthed: true,
    };
  }
  return { name: '', guestTag: GUEST_TAG, isAuthed: false };
}

function realtimeSnapshot() {
  return {
    status: rtStatus,
    wsUrl: SUPABASE_WS_URL,
    tabId: TAB_ID,
    guestTag: GUEST_TAG,
    onlineCount: rtPeers.length || (rtStatus === 'connected' ? 1 : 0),
    peers: rtPeers,
    rttMs: rtRttMs,
    feed: rtFeed,
    lastDbEventAt: rtLastDbEventAt,
  };
}

function emitRealtime() {
  const snap = realtimeSnapshot();
  for (const fn of rtListeners) {
    try { fn(snap); } catch { /* cô lập lỗi từng subscriber */ }
  }
}

function pushFeedItem(item) {
  if (item.id && rtFeed.some(x => x.id === item.id)) return;
  rtFeed = [...rtFeed.slice(-(MAX_FEED - 1)), item];
  emitRealtime();
}

function buildPresencePayload() {
  const id = currentDisplayIdentity();
  return {
    tabId: TAB_ID,
    name: id.name,
    guestTag: id.guestTag,
    isAuthed: id.isAuthed,
    route: String(rtMeta.route || '#/').slice(0, 120),
    routeLabel: String(rtMeta.routeLabel || '').slice(0, 80),
    locale: String(rtMeta.locale || 'vi').slice(0, 8),
    onlineAt: Date.now(),
  };
}

function trackCurrentPresence() {
  if (!rtChannel || rtStatus !== 'connected') return;
  try {
    rtChannel.track(buildPresencePayload())?.catch?.(() => {});
  } catch { /* bỏ qua khi socket đang đóng */ }
}

function syncPresencePeers() {
  if (!rtChannel || typeof rtChannel.presenceState !== 'function') return;
  const raw = rtChannel.presenceState() || {};
  const list = [];
  for (const [key, metas] of Object.entries(raw)) {
    const arr = Array.isArray(metas) ? metas : [];
    const latest = arr[arr.length - 1];
    if (!latest) continue;
    list.push({
      key,
      name: String(latest.name || '').slice(0, 40),
      guestTag: String(latest.guestTag || key.slice(-4).toUpperCase()).slice(0, 8),
      isAuthed: !!latest.isAuthed,
      route: String(latest.route || '#/').slice(0, 120),
      routeLabel: String(latest.routeLabel || '').slice(0, 80),
      locale: String(latest.locale || 'vi').slice(0, 8),
      onlineAt: Number(latest.onlineAt) || Date.now(),
      isSelf: key === TAB_ID,
    });
  }
  list.sort((a, b) => (a.isSelf === b.isSelf ? b.onlineAt - a.onlineAt : a.isSelf ? -1 : 1));
  rtPeers = list;
  emitRealtime();
}

function startRealtime(sb) {
  if (!sb || typeof sb.channel !== 'function') return;
  if (rtChannel) {
    try { sb.removeChannel?.(rtChannel); } catch { /* bỏ qua */ }
    rtChannel = null;
  }
  rtStatus = 'connecting';
  emitRealtime();

  const ch = sb.channel(WS_CHANNEL_NAME, {
    config: {
      broadcast: { self: true, ack: true },
      presence: { key: TAB_ID },
    },
  });

  ch.on('presence', { event: 'sync' }, () => {
    syncPresencePeers();
  });

  ch.on('postgres_changes', { event: '*', schema: 'public', table: 'leaderboard_entries' }, payload => {
    rtLastDbEventAt = Date.now();
    const ev = String(payload?.eventType || 'UPDATE').toUpperCase();
    pushFeedItem({
      id: `db-${rtLastDbEventAt}-${Math.random().toString(36).slice(2, 6)}`,
      kind: 'db',
      event: ev,
      name: String(payload?.new?.display_name || payload?.old?.display_name || '').slice(0, 40),
      ts: rtLastDbEventAt,
    });
    for (const fn of lbListeners) {
      try { fn(payload); } catch { /* bỏ qua */ }
    }
  });

  ch.on('broadcast', { event: 'chat' }, ({ payload }) => {
    if (!payload || typeof payload.text !== 'string') return;
    const text = payload.text.trim().slice(0, 200);
    if (!text) return;
    pushFeedItem({
      id: String(payload.id || `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      kind: 'chat',
      name: String(payload.name || '').slice(0, 40),
      guestTag: String(payload.guestTag || '0000').slice(0, 8),
      text,
      route: String(payload.route || '#/').slice(0, 120),
      ts: Number(payload.ts) || Date.now(),
      isSelf: payload.tabId === TAB_ID,
    });
  });

  ch.on('broadcast', { event: 'activity' }, ({ payload }) => {
    if (!payload || typeof payload.lessonTitle !== 'string') return;
    pushFeedItem({
      id: String(payload.id || `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
      kind: 'activity',
      name: String(payload.name || '').slice(0, 40),
      guestTag: String(payload.guestTag || '0000').slice(0, 8),
      lessonTitle: String(payload.lessonTitle || '').slice(0, 90),
      subjectTitle: String(payload.subjectTitle || '').slice(0, 60),
      route: String(payload.route || '#/').slice(0, 120),
      ts: Number(payload.ts) || Date.now(),
      isSelf: payload.tabId === TAB_ID,
    });
  });

  ch.on('broadcast', { event: 'ping' }, ({ payload }) => {
    if (!payload || payload.tabId !== TAB_ID || !payload.id) return;
    const entry = pendingPings.get(payload.id);
    if (!entry) return;
    pendingPings.delete(payload.id);
    clearTimeout(entry.timer);
    const ms = Math.max(1, Math.round(nowMs() - entry.sentAt));
    rtRttMs = ms;
    if (!entry.silent) {
      pushFeedItem({
        id: `ping-${payload.id}`,
        kind: 'ping',
        ms,
        ts: Date.now(),
      });
    } else {
      emitRealtime();
    }
    entry.resolve({ ok: true, rttMs: ms });
  });

  rtChannel = ch;
  ch.subscribe(status => {
    if (rtChannel !== ch) return;
    if (status === 'SUBSCRIBED') {
      rtStatus = 'connected';
      emitRealtime();
      trackCurrentPresence();
      // Đo độ trễ WebSocket lần đầu chạy ngầm để hiện ngay trên telemetry HUD
      setTimeout(() => { sendRealtimePing({ silent: true }); }, 150);
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      rtStatus = 'offline';
      emitRealtime();
    }
  });

  if (!pagehideWired && typeof addEventListener === 'function') {
    pagehideWired = true;
    addEventListener('pagehide', () => {
      try { rtChannel?.untrack?.(); } catch { /* bỏ qua */ }
    });
  }
}

export function subscribeRealtime(fn) {
  rtListeners.add(fn);
  try { fn(realtimeSnapshot()); } catch { /* bỏ qua */ }
  return () => { rtListeners.delete(fn); };
}

export function subscribeLeaderboardChanges(fn) {
  lbListeners.add(fn);
  return () => { lbListeners.delete(fn); };
}

export function getRealtimeState() {
  return realtimeSnapshot();
}

export function updateRealtimePresence(patch = {}) {
  rtMeta = { ...rtMeta, ...patch };
  trackCurrentPresence();
}

export async function reconnectRealtime() {
  try {
    const sb = await ensureClient();
    startRealtime(sb);
    return { ok: true };
  } catch (err) {
    rtStatus = 'offline';
    emitRealtime();
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function sendRealtimePing({ silent = false } = {}) {
  if (!rtChannel || rtStatus !== 'connected') {
    return { ok: false, error: t('wsSendErr') };
  }
  const id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const sentAt = nowMs();
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      pendingPings.delete(id);
      resolve({ ok: false, error: t('wsSendErr') });
    }, 5000);
    pendingPings.set(id, { sentAt, silent, timer, resolve });
    rtChannel.send({
      type: 'broadcast',
      event: 'ping',
      payload: { id, tabId: TAB_ID, ts: Date.now() },
    }).then(res => {
      if (res !== 'ok' && pendingPings.has(id)) {
        clearTimeout(timer);
        pendingPings.delete(id);
        resolve({ ok: false, error: t('wsSendErr') });
      }
    }).catch(() => {
      if (pendingPings.has(id)) {
        clearTimeout(timer);
        pendingPings.delete(id);
        resolve({ ok: false, error: t('wsSendErr') });
      }
    });
  });
}

export async function sendRealtimeChat(rawText) {
  const text = String(rawText ?? '').trim().slice(0, 200);
  if (!text) return { ok: false, error: '' };
  if (!rtChannel || rtStatus !== 'connected') return { ok: false, error: t('wsSendErr') };
  const now = Date.now();
  if (now - rtLastChatAt < 650) return { ok: false, error: t('wsRateErr') };
  rtLastChatAt = now;
  const id = currentDisplayIdentity();
  try {
    const res = await rtChannel.send({
      type: 'broadcast',
      event: 'chat',
      payload: {
        id: `m-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        tabId: TAB_ID,
        name: id.name,
        guestTag: id.guestTag,
        text,
        route: rtMeta.route || '#/',
        ts: now,
      },
    });
    return res === 'ok' ? { ok: true } : { ok: false, error: t('wsSendErr') };
  } catch {
    return { ok: false, error: t('wsSendErr') };
  }
}

export function broadcastActivity({ lessonTitle = '', subjectTitle = '', route = '#/' } = {}) {
  if (!rtChannel || rtStatus !== 'connected' || !lessonTitle) return;
  const id = currentDisplayIdentity();
  const now = Date.now();
  rtChannel.send({
    type: 'broadcast',
    event: 'activity',
    payload: {
      id: `a-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      tabId: TAB_ID,
      name: id.name,
      guestTag: id.guestTag,
      lessonTitle: String(lessonTitle).slice(0, 90),
      subjectTitle: String(subjectTitle).slice(0, 60),
      route: String(route || '#/').slice(0, 120),
      ts: now,
    },
  }).catch(() => {});
}

function emit(patch) {
  hooks?.onStatus?.({
    ready: !!client,
    user: sessionUser,
    profile: profileCache,
    adminRole,
    isAdmin: adminRole === 'admin' || adminRole === 'superadmin',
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
      client.from('profiles').select('user_id, display_name, preferred_lang, theme, view_mode, last_lesson, show_on_leaderboard, status').eq('user_id', uid).maybeSingle(),
      client.from('user_progress').select('item_key').eq('user_id', uid),
      client.from('user_submissions').select('slot_key, code').eq('user_id', uid),
      client.from('user_graphs').select('lesson_key, graph').eq('user_id', uid),
    ]);
    for (const r of [profRes, progRes, subRes, graphRes]) if (r.error) throw r.error;

    // Kiểm tra quyền quản trị từ bảng admin_users (không bao giờ tin user_metadata)
    adminRole = '';
    try {
      const admRes = await client.from('admin_users').select('role').eq('user_id', uid).maybeSingle();
      if (!admRes?.error && admRes?.data?.role) adminRole = admRes.data.role;
    } catch { adminRole = ''; }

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
    trackCurrentPresence();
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

    startRealtime(sb);

    sb.auth.onAuthStateChange((event, nextSession) => {
      const prevId = sessionUser?.id ?? null;
      sessionUser = nextSession?.user ?? null;
      if (!sessionUser) {
        profileCache = null;
        adminRole = '';
        trackCurrentPresence();
        emit({ syncing: false, error: '' });
        return;
      }
      if (event === 'SIGNED_IN' && sessionUser.id !== prevId) {
        // Không gọi async Supabase trực tiếp bên trong callback onAuthStateChange để tránh deadlock lock
        setTimeout(() => { syncAll(); }, 0);
      } else {
        trackCurrentPresence();
        emit({});
      }
    });
  } catch {
    // Mất mạng hoặc trình duyệt chặn CDN: vẫn chạy mượt hoàn toàn bằng localStorage
    rtStatus = 'offline';
    emitRealtime();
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
  adminRole = '';
  hooks.reset();
  trackCurrentPresence();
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
  trackCurrentPresence();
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

export const getCloudState = () => ({ user: sessionUser, profile: profileCache, adminRole, isAdmin: adminRole === 'admin' || adminRole === 'superadmin', ready: !!client });

/* ---------- Cấu hình Khóa học/Bài học công khai & API Quản trị (RBAC qua Postgres RLS/RPC) ---------- */
export async function fetchCatalogOverrides() {
  try {
    const sb = await ensureClient();
    const [cRes, lRes] = await Promise.all([
      sb.from('course_settings').select('subject_id, title, description, need_note, published, lock_sequential, lock_lab_until_theory, sort_order, updated_at'),
      sb.from('lesson_settings').select('lesson_key, subject_id, lesson_id, title, lead, body_html, published, free_unlock, is_custom, sort_order, updated_at').order('sort_order', { ascending: true }),
    ]);
    if (cRes?.error || lRes?.error) return { ok: false, courses: {}, lessons: {} };
    const courses = Object.fromEntries((cRes?.data ?? []).map(r => [r.subject_id, r]));
    const lessons = Object.fromEntries((lRes?.data ?? []).map(r => [r.lesson_key, r]));
    return { ok: true, courses, lessons };
  } catch {
    return { ok: false, courses: {}, lessons: {} };
  }
}

export async function adminFetchOverview() {
  try {
    const sb = await ensureClient();
    const { data, error } = await sb.rpc('admin_get_overview');
    if (error) return { ok: false, error: translateAuthError(error), data: null };
    return { ok: true, data: data ?? {} };
  } catch (err) {
    return { ok: false, error: translateAuthError(err), data: null };
  }
}

export async function adminListUsers() {
  try {
    const sb = await ensureClient();
    const { data, error } = await sb.rpc('admin_list_users');
    if (error) return { ok: false, error: translateAuthError(error), rows: [] };
    return { ok: true, rows: data ?? [] };
  } catch (err) {
    return { ok: false, error: translateAuthError(err), rows: [] };
  }
}

export async function adminUpdateUser({ userId, displayName, showOnLeaderboard, status, role }) {
  try {
    const sb = await ensureClient();
    const { data, error } = await sb.rpc('admin_update_user', {
      p_user_id: userId,
      p_display_name: displayName,
      p_show_on_leaderboard: !!showOnLeaderboard,
      p_status: status,
      p_role: role,
    });
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function adminResetUserProgress(userId) {
  try {
    const sb = await ensureClient();
    const { data, error } = await sb.rpc('admin_reset_user_progress', { p_user_id: userId });
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function adminGrantProgress(userId, itemKeys) {
  try {
    const sb = await ensureClient();
    const { data, error } = await sb.rpc('admin_grant_progress', {
      p_user_id: userId,
      p_item_keys: itemKeys,
    });
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function adminSaveCourseSetting(row) {
  try {
    const sb = await ensureClient();
    const payload = {
      subject_id: String(row.subject_id || '').trim(),
      title: String(row.title || '').trim().slice(0, 120),
      description: String(row.description ?? '').trim().slice(0, 500),
      need_note: String(row.need_note ?? '').trim().slice(0, 240),
      published: !!row.published,
      lock_sequential: !!row.lock_sequential,
      lock_lab_until_theory: !!row.lock_lab_until_theory,
      sort_order: Math.max(0, Math.min(999, Number(row.sort_order) || 0)),
      updated_at: new Date().toISOString(),
      updated_by: sessionUser?.id ?? null,
    };
    const { data, error } = await sb.from('course_settings').upsert(payload, { onConflict: 'subject_id' }).select().single();
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true, row: data };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function adminResetCourseSetting(subjectId) {
  try {
    const sb = await ensureClient();
    const { error } = await sb.from('course_settings').delete().eq('subject_id', subjectId);
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function adminSaveLessonSetting(row) {
  try {
    const sb = await ensureClient();
    const sid = String(row.subject_id || '').trim();
    const lid = String(row.lesson_id || '').trim();
    const payload = {
      lesson_key: `${sid}/${lid}`,
      subject_id: sid,
      lesson_id: lid,
      title: String(row.title || '').trim().slice(0, 160),
      lead: String(row.lead ?? '').trim().slice(0, 500),
      body_html: String(row.body_html ?? '').slice(0, 32768),
      published: row.published !== false,
      free_unlock: !!row.free_unlock,
      is_custom: !!row.is_custom,
      sort_order: Math.max(0, Math.min(9999, Number(row.sort_order) || 100)),
      updated_at: new Date().toISOString(),
      updated_by: sessionUser?.id ?? null,
    };
    const { data, error } = await sb.from('lesson_settings').upsert(payload, { onConflict: 'lesson_key' }).select().single();
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true, row: data };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}

export async function adminDeleteLessonSetting(lessonKey) {
  try {
    const sb = await ensureClient();
    const { error } = await sb.from('lesson_settings').delete().eq('lesson_key', lessonKey);
    if (error) return { ok: false, error: translateAuthError(error) };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: translateAuthError(err) };
  }
}
