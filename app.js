(() => {
'use strict';

/* =========================================================
 * 상수 / 유틸
 * ======================================================= */
const STORAGE_KEY = 'jpop-vocab:v1';
const UI_KEY = 'jpop-vocab:ui';

const TYPES = {
  word:    { label: '단어',   aliases: ['단어', 'w', 'word'] },
  idiom:   { label: '관용구', aliases: ['관용구', 'i', 'idiom'] },
  phrase:  { label: '표현',   aliases: ['표현', 'p', 'phrase'] },
  grammar: { label: '문법',   aliases: ['문법', 'g', 'grammar'] },
};
const TYPE_KEYS = Object.keys(TYPES);
const TYPE_ALIAS = {};
for (const k of TYPE_KEYS) for (const a of TYPES[k].aliases) TYPE_ALIAS[a.toLowerCase()] = k;

const FORMAT_HEADER = '# 종류 | 표기 | 읽기 | 뜻 | 가사 속 형태 | 메모';

const ICON = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m14 6 4 4"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 5v14l12-7z"/></svg>',
  text: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 4v12m0 0-5-5m5 5 5-5M5 20h14"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 16V4m0 0L7 9m5-5 5 5M5 20h14"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
  inbox: '<svg viewBox="0 0 24 24"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z"/></svg>',
  cards: '<svg viewBox="0 0 24 24"><rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  next: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  google: '<svg viewBox="0 0 24 24" class="g-icon"><path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.6l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>',
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const fmtDate = (t) => { const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
const pipeSafe = (s) => String(s ?? '').replace(/\|/g, '｜').replace(/[\r\n]+/g, ' ').trim();

/**
 * 번역·발음이 섞인 가사에서 일본어 줄만 남긴다.
 * - 가나/한자가 있고 한글이 없는 줄만 유지
 * - [Chorus], -, ♬ 같은 구역 표시는 절 구분(빈 줄)으로 바꿈
 * - 원문의 빈 줄은 줄마다 들어간 간격일 수 있어서 무시
 */
function cleanLyrics(text) {
  return splitLyrics(text).lyrics;
}

/**
 * 붙여넣은 가사를 일본어 줄과 한글 해석 줄로 나눈다.
 * - 일본어 줄 뒤에 오는 한글 줄 중 마지막 줄을 그 줄의 해석으로 본다
 *   (원문 / 발음 / 해석 순서든 원문 / 해석 순서든 해석이 마지막)
 * - 결과의 lyrics와 translation은 줄 수가 같다 (빈 줄 위치도 같음)
 */
function splitLyrics(text) {
  const JP = /[぀-ヿ㐀-鿿ｦ-ﾟ]/;
  const HANGUL = /[가-힣ㄱ-ㆎ]/;
  const SECTION = /^(\[[^\]]*\]|[-–—~♪♬♩\s]+)$/;
  const out = [];
  const tr = [];
  let gap = false;
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (SECTION.test(line)) { gap = true; continue; }
    const hasJp = JP.test(line);
    const hasKo = HANGUL.test(line);
    if (hasKo && !hasJp) {
      if (out.length && out[out.length - 1]) tr[tr.length - 1] = line; // 마지막 한글 줄이 남는다
      continue;
    }
    if (!hasJp || hasKo) continue;
    if (gap && out.length) { out.push(''); tr.push(''); }
    gap = false;
    out.push(line);
    tr.push('');
  }
  return { lyrics: out.join('\n'), translation: tr.some(Boolean) ? tr.join('\n') : '' };
}

/** 해석 줄 수가 가사와 맞는지 (끝의 빈 줄은 무시) */
function lineCount(text) {
  return String(text || '').replace(/\s+$/, '').split(/\r?\n/).length;
}

function coverStyle(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const a = h % 360, b = (a + 40 + (h >> 9) % 60) % 360;
  return `background:linear-gradient(135deg,hsl(${a} 78% 66%),hsl(${b} 72% 54%))`;
}
function coverHtml(song, cls = '') {
  const ch = [...(song.title || '?').trim()][0] || '?';
  return `<div class="cover ${cls}" style="${coverStyle(song.title + song.artist)}">${esc(ch)}</div>`;
}

/* =========================================================
 * 저장소 (localStorage)
 * ======================================================= */
function loadDB() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { version: 1, songs: [] };
  try {
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.songs)) throw new Error('bad shape');
    // 저장된 값도 화면에 그리기 전에 같은 규칙으로 정리 (id, type 검사)
    return { version: 1, songs: d.songs.filter((s) => s && typeof s === 'object').map(normalizeSong) };
  } catch (e) {
    // 깨진 데이터는 덮어쓰기 전에 따로 보관
    localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw);
    console.error('저장 데이터 파싱 실패, 별도 키에 보관함', e);
    return { version: 1, songs: [] };
  }
}
let db = loadDB();

/* =========================================================
 * Supabase (로그인하면 DB에 저장, 아니면 이 브라우저에 저장)
 *  - publishable key는 공개용 값. 실제 보호는 DB의 RLS 정책이 한다.
 * ======================================================= */
const SUPABASE_URL = 'https://vksmnhrvzygcdqfzxxnm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_5QUwckY24z747rD_7Vkybw_BZApfKvo';
// file:// 에서는 OAuth 리디렉션이 불가능하므로 로그인 기능을 끈다
const sb = (location.protocol !== 'file:' && window.supabase)
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
  })
  : null;

let mode = 'local';      // 'local' | 'cloud'
let session = null;
let saveTimer = null;
let saveChain = Promise.resolve();
let syncState = 'idle';   // idle | saving | error
// 저장된 로그인이 있으면 DB를 불러올 때까지 화면을 "불러오는 중"으로 두고 고치지 못하게 한다
let restoring = !!sb && Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));

/*
 * 동기화 상태
 *  - loadedFor: 지금 db에 들어 있는 데이터의 계정 id. 이 값과 로그인 계정이 같을 때만 저장한다
 *    (계정이 바뀌는 순간 이전 계정의 화면 데이터가 새 계정으로 저장되는 것을 막음)
 *  - synced: 곡 id -> DB에 있는 것으로 알고 있는 updatedAt (다르면 저장할 곡)
 *  - base: 내 곡의 마지막으로 불러오거나 저장한 내용. 다른 기기가 먼저 고쳤을 때 합치는 기준
 *  - progressBase: 전체 곡에서 마지막으로 불러오거나 저장한 내 외움 단어 id 목록
 */
let loadedFor = null;
let loadingFor = null;
let cloudGen = 0;
const synced = new Map();
const base = new Map();
const progressBase = new Map();

const snap = (s) => JSON.parse(JSON.stringify(s));
const knownSet = (s) => new Set(s.vocab.filter((v) => v.known).map((v) => v.id));
const RECOVERY_KEY = (id) => `${STORAGE_KEY}:unsaved:${id}`;

function persist() {
  // 계정 데이터를 불러오는 중에는 아무것도 쓰지 않는다 (이전 화면 데이터가 섞이지 않게)
  if (loadingFor || restoring) { toast('계정 데이터를 불러오는 중이에요. 잠시 뒤에 다시 해 주세요', 'error'); return false; }
  if (mode === 'cloud') {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveChain = saveChain.then(cloudSave); }, 300);
    setSync('saving');
    return true;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    return true;
  } catch (e) {
    toast('저장 실패: ' + e.message, 'error');
    return false;
  }
}

const toRow = (s, uid) => ({
  user_id: uid,
  id: s.id,
  title: s.title,
  artist: s.artist,
  lyrics: s.lyrics,
  translation: s.translation || '',
  youtube: s.youtube || '',
  vocab: s.vocab,
  created_at: s.createdAt,
  updated_at: s.updatedAt,
  deleted_at: s.deletedAt || null,
  is_public: !!s.isPublic,
});

// owner: 그 곡을 올린 계정 id. 다른 계정의 곡(= 운영자가 올린 전체 곡)은 읽기 전용으로 다룬다
const fromRow = (r) => ({
  ...normalizeSong({
    id: r.id, title: r.title, artist: r.artist, lyrics: r.lyrics, translation: r.translation, youtube: r.youtube, vocab: r.vocab,
    createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at,
  }),
  isPublic: !!r.is_public,
  owner: r.user_id,
});

/** 내가 고칠 수 있는 곡인지. 로그인 전(이 브라우저 저장)이나 이번에 새로 만든 곡(owner 없음)은 내 곡 */
const isMine = (s) => mode !== 'cloud' || !loadedFor || !s.owner || s.owner === loadedFor;

function dbErrorMessage(error) {
  if (error.code === 'P0001') return error.message; // DB 제한 규칙(곡 수, 전달 횟수)이 보낸 안내문
  if (error.code === '23514') return '길이나 형식 제한을 넘었어요 (제목·가수 300자, 가사·해석 50000자)';
  if (error.code === '42501') return '권한이 없어요.';
  if (error.code === '42P01' || error.code === 'PGRST205') return '테이블이 없어요. SQL을 먼저 실행해 주세요.';
  return error.message || String(error);
}
// 다시 시도해도 안 되는 오류 (제한 초과, 형식 위반 등)
const isPermanent = (error) => ['P0001', '23514', '22001', '23502', '22P02'].includes(error.code);

/* ---------- 합치기: 다른 기기에서 먼저 고친 내용과 내 변경을 합친다 ---------- */
const FIELDS = {
  title: (s) => s.title, artist: (s) => s.artist, lyrics: (s) => s.lyrics || '',
  translation: (s) => s.translation || '', youtube: (s) => s.youtube || '',
  isPublic: (s) => !!s.isPublic, deletedAt: (s) => s.deletedAt || null,
};
const vocabKey = (v) => JSON.stringify([v.type, v.term, v.reading || '', v.meaning, v.forms || [], v.note || '', !!v.known, v.deletedAt || null]);

/**
 * b: 마지막으로 알던 DB 내용, l: 지금 내 화면, s: 지금 DB 내용
 * 항목마다 내가 b에서 바꾼 것만 내 것으로, 나머지는 DB 것으로. 단어는 id별로 같은 규칙
 */
function mergeSong(b, l, s) {
  b = b || s;
  const out = { ...s, id: l.id, owner: l.owner, vocab: [] };
  for (const [k, get] of Object.entries(FIELDS)) if (get(l) !== get(b)) out[k] = l[k];
  const bm = new Map(b.vocab.map((v) => [v.id, vocabKey(v)]));
  const lm = new Map(l.vocab.map((v) => [v.id, v]));
  for (const sv of s.vocab) {
    const lv = lm.get(sv.id);
    out.vocab.push(lv && vocabKey(lv) !== bm.get(sv.id) ? lv : sv);
  }
  const have = new Set(s.vocab.map((v) => v.id));
  for (const lv of l.vocab) if (!have.has(lv.id) && !bm.has(lv.id)) out.vocab.push(lv); // 내가 새로 넣은 단어
  return out;
}

/** 한 곡 저장. 'ok' | 'dropped'(저장 불가라 정리함) | 'retry'(네트워크 등, 나중에 다시) | 'stale'(그 사이 계정이 바뀜) */
async function saveSong(s, uid, gen, depth = 0) {
  const stamp = s.updatedAt;
  const sent = snap(s);
  const row = toRow(s, uid);
  const res = synced.has(s.id)
    // DB가 내가 알던 그대로일 때만 덮어쓴다
    ? await sb.from('songs').update(row).eq('user_id', uid).eq('id', s.id).eq('updated_at', synced.get(s.id)).select('id')
    : await sb.from('songs').insert(row).select('id');
  if (gen !== cloudGen) return 'stale';
  if (!res.error && res.data.length) {
    synced.set(s.id, stamp);
    base.set(s.id, sent);
    return 'ok';
  }
  if (res.error && res.error.code !== '23505') {
    return isPermanent(res.error) ? dropSong(s, uid, gen, res.error) : 'retry';
  }
  // 다른 기기(탭)에서 먼저 바뀜: DB 것을 받아 합친 뒤 다시 저장
  if (depth > 3) return 'retry';
  const { data: cur, error } = await sb.from('songs').select('*').eq('user_id', uid).eq('id', s.id).maybeSingle();
  if (gen !== cloudGen) return 'stale';
  if (error) return 'retry';
  if (!cur) { synced.delete(s.id); base.delete(s.id); return saveSong(s, uid, gen, depth + 1); }
  const server = fromRow(cur);
  // 기준이 없으면(처음 보는 곡) 곡 정보와 삭제 여부는 계정 쪽을, 단어는 양쪽을 합친다
  const b = base.get(s.id) || { ...s, vocab: [] };
  Object.assign(s, mergeSong(b, s, server), { updatedAt: Math.max(s.updatedAt, Date.now(), server.updatedAt + 1) });
  synced.set(s.id, server.updatedAt);
  base.set(s.id, snap(server));
  render();
  return saveSong(s, uid, gen, depth + 1);
}

/** 저장할 수 없는 곡 정리: 새 곡이면 화면에서 빼고, 있던 곡이면 DB 내용으로 되돌린다 */
async function dropSong(s, uid, gen, error) {
  const msg = dbErrorMessage(error);
  if (!synced.has(s.id)) {
    db.songs = db.songs.filter((x) => x !== s);
    toast(`"${s.title}" 저장 실패: ${msg} · 이 곡은 추가하지 않았어요`, 'error');
  } else {
    const { data: cur, error: e2 } = await sb.from('songs').select('*').eq('user_id', uid).eq('id', s.id).maybeSingle();
    if (gen !== cloudGen) return 'stale';
    if (e2) return 'retry';
    if (cur) {
      const server = fromRow(cur);
      Object.assign(s, server);
      synced.set(s.id, server.updatedAt);
      base.set(s.id, snap(server));
    } else {
      synced.set(s.id, s.updatedAt);
    }
    toast(`"${s.title}" 저장 실패: ${msg} · 마지막으로 저장된 내용으로 되돌렸어요`, 'error');
  }
  render();
  return 'dropped';
}

/** 전체 곡의 내 외움 표시 저장: DB의 지금 기록에 내 변경(추가/해제)만 반영 */
async function saveProgress(s, uid, gen) {
  const stamp = s.updatedAt;
  const local = knownSet(s);
  const was = progressBase.get(s.id) || new Set();
  const { data: cur, error } = await sb.from('song_progress').select('known')
    .eq('user_id', uid).eq('song_owner', s.owner).eq('song_id', s.id).maybeSingle();
  if (gen !== cloudGen) return 'stale';
  if (error) return 'retry';
  const next = new Set(cur ? cur.known : []);
  for (const id of local) if (!was.has(id)) next.add(id);
  for (const id of was) if (!local.has(id)) next.delete(id);
  const { error: e2 } = await sb.from('song_progress')
    .upsert({ user_id: uid, song_owner: s.owner, song_id: s.id, known: [...next] }, { onConflict: 'user_id,song_owner,song_id' });
  if (gen !== cloudGen) return 'stale';
  if (e2) {
    if (!isPermanent(e2)) return 'retry';
    synced.set(s.id, stamp);
    toast(`"${s.title}" 외움 표시를 저장하지 못했어요: ${dbErrorMessage(e2)}`, 'error');
    return 'dropped';
  }
  progressBase.set(s.id, next);
  // 다른 기기에서 바꾼 표시를 화면에 반영. 저장 중에 내가 또 바꾼 단어는 그대로 둔다
  let diff = false;
  for (const v of s.vocab) {
    if (v.known === local.has(v.id) && v.known !== next.has(v.id)) { v.known = next.has(v.id); diff = true; }
  }
  synced.set(s.id, stamp);
  if (diff) render();
  return 'ok';
}

/** 바뀐 곡을 한 곡씩 저장. 한 곡이 실패해도 나머지는 저장된다 */
async function cloudSave() {
  const uid = session?.user.id;
  const gen = cloudGen;
  if (mode !== 'cloud' || !uid || uid !== loadedFor) return;
  const dirty = db.songs.filter((s) => synced.get(s.id) !== s.updatedAt);
  if (!dirty.length) {
    localStorage.removeItem(RECOVERY_KEY(uid)); // 모두 저장됐으니 보관본은 필요 없음
    setSync('idle');
    return;
  }
  let changed = false;
  let failed = false;
  for (const s of dirty) {
    if (gen !== cloudGen) return; // 저장 중에 계정이 바뀜
    if (!db.songs.includes(s)) continue;
    if (!s.owner) s.owner = uid; // 이 계정으로 로그인한 동안 만든 곡
    const r = s.owner === uid ? await saveSong(s, uid, gen) : await saveProgress(s, uid, gen);
    if (r === 'stale') return;
    if (r === 'retry') failed = true; // 다음 곡은 계속 저장
    changed = changed || r === 'dropped';
  }
  if (changed) render();
  if (failed) {
    setSync('error');
    toast('DB에 저장하지 못한 곡이 있어요. 인터넷 연결을 확인한 뒤 [저장 실패]를 눌러 다시 시도해 주세요', 'error');
    return;
  }
  // 저장하는 동안 또 바뀐 게 있으면 한 번 더
  if (db.songs.some((s) => synced.get(s.id) !== s.updatedAt)) return cloudSave();
  localStorage.removeItem(RECOVERY_KEY(uid));
  setSync('idle');
}

const dirtySongs = () => (mode === 'cloud' && loadedFor ? db.songs.filter((s) => synced.get(s.id) !== s.updatedAt) : []);
const hasUnsaved = () => mode === 'cloud' && (syncState === 'saving' || dirtySongs().length > 0);

function setSync(state) {
  syncState = state;
  renderAccount();
}

/* ---------- 저장 못 한 변경 보관 (로그아웃·계정 전환·창 닫기 때) ---------- */
function stashUnsaved() {
  const dirty = dirtySongs();
  if (!dirty.length) return 0;
  const items = dirty.map((s) => ({
    song: s,
    base: base.get(s.id) || null,
    progressBase: progressBase.has(s.id) ? [...progressBase.get(s.id)] : null,
  }));
  try { localStorage.setItem(RECOVERY_KEY(loadedFor), JSON.stringify(items)); } catch {
    toast('저장하지 못한 변경을 보관할 공간이 없어요. [백업]으로 내보내 두세요', 'error');
    return 0;
  }
  return dirty.length;
}

/** 지난번에 저장하지 못한 변경을 지금 DB 내용과 합쳐서 다시 저장 대기로 둔다 */
function restoreUnsaved(uid) {
  const raw = localStorage.getItem(RECOVERY_KEY(uid));
  if (!raw) return 0;
  localStorage.removeItem(RECOVERY_KEY(uid));
  let items;
  try { items = JSON.parse(raw); } catch { return 0; }
  if (!Array.isArray(items)) return 0;
  const t = Date.now();
  let n = 0;
  for (const it of items) {
    let local;
    try { local = { ...normalizeSong(it.song), owner: it.song.owner || uid, isPublic: !!it.song.isPublic }; } catch { continue; }
    const cur = db.songs.find((x) => x.id === local.id && x.owner === local.owner);
    if (local.owner === uid) {
      if (cur && cur.updatedAt === local.updatedAt) continue; // 이미 DB에 들어간 버전
      if (cur) {
        const was = it.base ? { ...normalizeSong(it.base), isPublic: !!it.base.isPublic } : cur;
        Object.assign(cur, mergeSong(was, local, cur), { updatedAt: t });
      } else {
        db.songs.push({ ...local, updatedAt: t });
        if (it.base) base.set(local.id, { ...normalizeSong(it.base), isPublic: !!it.base.isPublic });
      }
      n++;
    } else if (cur) {
      // 전체 곡 외움: 그때의 기준과 그때의 표시를 되살리면 저장할 때 DB 기록과 합쳐진다
      const lk = knownSet(local);
      for (const v of cur.vocab) v.known = lk.has(v.id);
      progressBase.set(cur.id, new Set(it.progressBase || []));
      cur.updatedAt = t;
      n++;
    }
  }
  return n;
}

/** 페이지 단위로 모두 불러오기 (한 번에 최대 1000줄 제한 대비) */
async function fetchAll(make) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make().range(from, from + 999);
    if (error) return { error };
    out.push(...data);
    if (data.length < 1000) return { data: out };
  }
}

async function enterCloud(s) {
  const uid = s.user.id;
  if (loadingFor === uid) return; // 같은 계정을 이미 불러오는 중
  // 다른 계정 데이터가 떠 있으면 그 계정의 저장 못 한 변경은 보관하고 정리
  if (loadedFor && loadedFor !== uid) stashUnsaved();
  const gen = ++cloudGen;
  loadingFor = uid;
  clearTimeout(saveTimer);
  mode = 'local';
  loadedFor = null;
  session = null;
  inbox = [];
  restoring = true;
  renderAccount();
  render();
  if (location.search.includes('code=')) history.replaceState(null, '', location.pathname + location.hash);

  const { data, error } = await fetchAll(() => sb.from('songs').select('*').is('deleted_at', null).order('created_at').order('user_id').order('id'));
  if (gen !== cloudGen) return; // 그 사이 다른 계정으로 바뀜
  if (error) {
    loadingFor = null;
    restoring = false;
    db = loadDB();
    toast('DB를 불러오지 못했어요: ' + dbErrorMessage(error), 'error');
    renderAccount();
    render();
    return;
  }
  const songs = data.map(fromRow);
  // 전체 곡에 들어 있는 외움 표시는 올린 사람의 것이므로 지우고, 내 기록으로 다시 채운다
  const others = songs.filter((song) => song.owner !== uid);
  const prog = new Map();
  if (others.length) {
    for (const song of others) for (const v of song.vocab) v.known = false;
    const { data: rows, error: pe } = await fetchAll(() => sb.from('song_progress').select('song_owner, song_id, known').order('song_owner').order('song_id'));
    if (gen !== cloudGen) return;
    // 못 불러와도 저장할 때 DB 기록과 합치므로 기록이 지워지지는 않는다
    if (pe) toast('전체 곡의 외움 표시를 불러오지 못했어요. 새로고침하면 다시 불러옵니다', 'error');
    for (const p of rows || []) prog.set(p.song_owner + '/' + p.song_id, new Set(p.known));
    for (const song of others) {
      const set = prog.get(song.owner + '/' + song.id);
      if (set) for (const v of song.vocab) v.known = set.has(v.id);
    }
  }
  session = s;
  mode = 'cloud';
  loadedFor = uid;
  loadingFor = null;
  restoring = false;
  db = { version: 1, songs };
  synced.clear();
  base.clear();
  progressBase.clear();
  for (const song of songs) {
    synced.set(song.id, song.updatedAt);
    if (song.owner === uid) base.set(song.id, snap(song));
    else progressBase.set(song.id, knownSet(song));
  }
  const restored = restoreUnsaved(uid);
  setSync('idle');
  render();
  if (restored) {
    toast(`지난번에 저장하지 못한 변경 ${restored}곡을 다시 저장해요`);
    persist();
  }
  offerMigration();
  loadInbox();
}

function leaveCloud() {
  const kept = stashUnsaved();
  clearTimeout(saveTimer);
  cloudGen++;
  mode = 'local';
  session = null;
  loadedFor = null;
  loadingFor = null;
  restoring = false;
  inbox = [];
  synced.clear();
  base.clear();
  progressBase.clear();
  db = loadDB();
  setSync('idle');
  render();
  if (kept) toast(`저장하지 못한 변경 ${kept}곡은 이 브라우저에 보관했다가 다음 로그인 때 다시 저장해요`);
}

/** 로그인 전 이 브라우저에 넣어 둔 노래를 계정으로 옮길지 한 번 묻는다 (닫아도 다시 묻지 않음) */
function offerMigration() {
  const me = loadedFor;
  const flag = `${STORAGE_KEY}:migrated:${me}`;
  if (localStorage.getItem(flag)) return;
  const local = loadDB().songs.filter((s) => !s.deletedAt);
  if (!local.length) return;
  localStorage.setItem(flag, 'asked');
  const m = openModal({
    title: '이 브라우저의 노래 옮기기',
    body: `<p style="margin:4px 0 8px;color:var(--text-2);line-height:1.7">
      로그인 전에 이 브라우저에 저장한 노래 <b>${local.length}곡</b>이 있어요.<br>
      계정(DB)으로 옮길까요? 계정에 같은 노래가 이미 있으면, 이 브라우저 쪽이 더 최근에 고친 경우에만 그 내용을 반영합니다.<br>
      <span class="muted">브라우저에 있던 데이터는 지우지 않고 그대로 둡니다. 나중에는 [백업]의 가져오기로 옮길 수 있어요.</span></p>`,
    footer: `<button class="btn ghost" data-action="close-modal">옮기지 않기</button><button class="btn primary" data-mig-yes>옮기기</button>`,
  });
  $('[data-mig-yes]', m).addEventListener('click', async () => {
    if (loadedFor !== me) { closeModal(); return; }
    const t = Date.now();
    let added = 0;
    let updated = 0;
    let skipped = 0;
    for (const s of local) {
      const cur = db.songs.find((x) => x.id === s.id);
      if (cur && isMine(cur)) {
        if (cur.updatedAt >= s.updatedAt) { skipped++; continue; }
        // 내용만 반영하고 공개 여부 등은 계정 쪽 값을 유지
        Object.assign(cur, mergeSong(base.get(cur.id), { ...s, owner: cur.owner, isPublic: cur.isPublic }, cur), { updatedAt: t });
        updated++;
      } else {
        db.songs.push({ ...s, id: cur ? uid() : s.id, updatedAt: t });
        added++;
      }
    }
    closeModal();
    persist();
    render();
    toast(`새로 ${added}곡, 갱신 ${updated}곡${skipped ? `, 계정 쪽이 최신이라 건너뜀 ${skipped}곡` : ''}`);
  });
}

/* ---------- 상단 계정 영역 ---------- */
function renderAccount() {
  const el = $('#account');
  if (!el) return;
  if (!sb) {
    el.innerHTML = location.protocol === 'file:'
      ? '<span class="acct-note" title="로그인은 https://ychanyoung.github.io/JPOP/ 에서 할 수 있어요">이 브라우저에 저장</span>'
      : '';
    return;
  }
  if (mode !== 'cloud' || !session) {
    el.innerHTML = `<button class="btn outline login-btn" data-action="login">${ICON.google}<span class="btn-label">Google 로그인</span></button>`;
    return;
  }
  const email = session.user.email || '';
  const status = syncState === 'saving' ? '저장 중' : syncState === 'error' ? '저장 실패' : '저장됨';
  el.innerHTML = `
    ${inbox.length ? `<button class="btn outline inbox-btn" data-action="inbox" title="받은 단어장">${ICON.inbox}<span class="btn-label">받은 단어장</span><span class="badge">${inbox.length}</span></button>` : ''}
    <button class="btn ghost share-btn" data-action="share" title="다른 계정에 단어장 전달">${ICON.send}<span class="btn-label">전달</span></button>
    <span class="sync ${syncState}" title="${syncState === 'error' ? '눌러서 다시 저장' : 'DB에 자동 저장'}" ${syncState === 'error' ? 'data-action="retry-save"' : ''}>${status}</span>
    <button class="avatar" data-action="account-menu" title="${esc(email)}">${esc((email[0] || '?').toUpperCase())}</button>`;
}

function openAccountMenu() {
  const email = session?.user.email || '';
  const m = openModal({
    title: '계정',
    body: `<p style="margin:4px 0 6px"><b>${esc(email)}</b></p>
      <p class="hint">노래와 단어장이 DB에 자동 저장됩니다. 같은 계정으로 로그인하면 휴대폰에서도 같은 데이터가 보여요.</p>`,
    footer: `<button class="btn danger" data-logout>로그아웃</button><button class="btn primary" data-action="close-modal">닫기</button>`,
  });
  $('[data-logout]', m).addEventListener('click', async () => {
    if (hasUnsaved()) { toast('저장이 끝난 뒤에 로그아웃해 주세요', 'error'); return; }
    closeModal();
    await sb.auth.signOut();
  });
}

/* =========================================================
 * 단어장 전달 (다른 Google 계정으로 보내기 / 받기)
 *  - 보낼 때의 곡 묶음을 shares 테이블에 담아 두고, 받는 사람이 받기를 누르면 자기 단어장으로 복사
 *  - 제한(계정당 200곡, 하루 10번)은 DB 규칙이 지킨다. 운영자 계정은 제한 없음
 * ======================================================= */
const SONG_LIMIT = 200;
// 운영자 판별은 계정 id로 (DB의 is_owner()와 같은 값). 이메일은 받는 사람 주소 확인용
const OWNER_ID = 'ebf06e85-4d1f-4137-a2ac-710cdc1d6168';
const isOwner = () => mode === 'cloud' && session?.user.id === OWNER_ID;
let inbox = [];

async function loadInbox() {
  if (mode !== 'cloud' || !session) return;
  const me = (session.user.email || '').toLowerCase();
  const { data, error } = await sb.from('shares')
    .select('id, from_email, songs, created_at')
    .eq('to_email', me).eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) { console.warn('받은 단어장 불러오기 실패', error); return; }
  inbox = data || [];
  renderAccount();
}

/** 전달에 가사가 들어 있는지 한눈에: 전부 / 없음 / 일부 */
function lyricsLabel(list) {
  const has = (s, k) => typeof s[k] === 'string' && s[k].trim();
  const n = list.filter((s) => has(s, 'lyrics') || has(s, 'translation')).length;
  if (!n) return '가사 없음';
  const what = list.some((s) => has(s, 'translation')) ? '가사·해석' : '가사';
  return n === list.length ? `${what} 포함` : `${what} ${n}곡 포함`;
}

/** 보낸 전달 중 아직 상대가 확인하지 않은 것 (취소할 수 있는 것) */
async function loadSent(box) {
  const { data, error } = await sb.from('shares')
    .select('id, to_email, songs, created_at')
    .eq('from_user', session.user.id).eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(20);
  if (error || !data?.length) { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = `
    <div class="sent-head">확인 대기 중인 보낸 전달 ${data.length}건</div>
    <ul class="sent-list">${data.map((sh) => {
      const list = Array.isArray(sh.songs) ? sh.songs : [];
      const names = list.slice(0, 2).map((s) => esc(String(s.title || ''))).join(', ');
      return `
      <li class="sent-item" data-sent="${esc(sh.id)}">
        <div class="ib-main">
          <div class="ib-from"><b>${esc(sh.to_email)}</b> 님에게 · ${new Date(sh.created_at).toLocaleString('ko-KR')}</div>
          <div class="ib-meta"><span class="jp">${names}</span>${list.length > 2 ? ` 외 ${list.length - 2}곡` : ''} · ${lyricsLabel(list)}</div>
        </div>
        <button class="btn ghost" data-cancel-share>전달 취소</button>
      </li>`;
    }).join('')}</ul>`;
}

async function cancelShare(id) {
  const { data, error } = await sb.rpc('cancel_share', { share_id: id });
  if (error) { toast('취소하지 못했어요: ' + dbErrorMessage(error), 'error'); return false; }
  if (!data) { toast('이미 상대가 받았거나 거절해서 취소할 수 없어요', 'error'); return true; }
  toast('전달을 취소했어요');
  return true;
}

/** 보낼 곡 한 개를 전달용으로 정리: 삭제된 단어는 빼고, 외움 표시는 받는 사람이 새로 시작하게 끈다 */
function shareSnapshot(s, withLyrics) {
  return {
    title: s.title,
    artist: s.artist,
    lyrics: withLyrics ? s.lyrics : '',
    translation: withLyrics ? (s.translation || '') : '',
    youtube: s.youtube || '',
    vocab: liveVocab(s).map(({ deletedAt, known, ...v }) => ({ ...v, known: false })),
  };
}

function openShare() {
  const songs = liveSongs().sort((a, b) => b.createdAt - a.createdAt);
  if (!songs.length) { toast('전달할 노래가 없어요', 'error'); return; }
  const m = openModal({
    title: '단어장 전달',
    size: 'wide',
    body: `
      <label class="field"><span>받는 사람 Google 이메일</span>
        <input id="share-to" type="email" placeholder="예) friend@gmail.com" autocomplete="off" autofocus></label>
      <div class="share-opts">
        <label class="check"><input type="checkbox" id="share-lyrics" checked> 가사와 해석 포함</label>
        <span class="hint">끄면 곡 정보와 단어장만 보냅니다.</span>
      </div>
      <div class="share-list">
        <label class="share-row all"><input type="checkbox" id="share-all" checked>
          <span class="sr-title">전체 선택</span><span class="sr-meta">${songs.length}곡</span></label>
        ${songs.map((s) => `
        <label class="share-row"><input type="checkbox" data-sid="${s.id}" checked>
          <span class="sr-title jp">${esc(s.title)}</span>
          <span class="sr-meta">${esc(s.artist)} · 단어장 ${liveVocab(s).length}개</span></label>`).join('')}
      </div>
      <div class="form-error" id="share-err" hidden></div>
      <p class="hint">받는 사람이 이 사이트에 그 계정으로 로그인하면 [받은 단어장]에서 받기/거절을 고를 수 있어요.
        보낸 뒤에 고친 내용은 전달되지 않습니다.</p>
      <div class="sent-box" id="share-sent" hidden></div>`,
    footer: `<button class="btn ghost" data-action="close-modal">취소</button><button class="btn primary" data-share-send>${ICON.send}<span></span></button>`,
  });
  const all = $('#share-all', m);
  const boxes = $$('[data-sid]', m);
  const sendBtn = $('[data-share-send]', m);
  const sync = () => {
    const n = boxes.filter((b) => b.checked).length;
    all.checked = n === boxes.length;
    all.indeterminate = n > 0 && n < boxes.length;
    $('span', sendBtn).textContent = `${n}곡 전달`;
    sendBtn.disabled = n === 0;
  };
  all.addEventListener('change', () => { boxes.forEach((b) => { b.checked = all.checked; }); sync(); });
  boxes.forEach((b) => b.addEventListener('change', sync));
  sync();

  const sentBox = $('#share-sent', m);
  loadSent(sentBox);
  sentBox.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-cancel-share]');
    if (!btn) return;
    btn.disabled = true;
    if (await cancelShare(btn.closest('[data-sent]').dataset.sent)) loadSent(sentBox);
    else btn.disabled = false;
  });

  sendBtn.addEventListener('click', async () => {
    const errBox = $('#share-err', m);
    const to = $('#share-to', m).value.trim().toLowerCase();
    const me = (session.user.email || '').toLowerCase();
    const errors = [];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) errors.push({ msg: '받는 사람 이메일을 확인해 주세요.' });
    else if (to === me) errors.push({ msg: '내 계정에는 보낼 수 없어요.' });
    if (errors.length) { showErrors(errBox, errors, '전달할 수 없어요'); return; }
    const picked = new Set(boxes.filter((b) => b.checked).map((b) => b.dataset.sid));
    const withLyrics = $('#share-lyrics', m).checked;
    const payload = songs.filter((s) => picked.has(s.id)).map((s) => shareSnapshot(s, withLyrics));
    sendBtn.disabled = true;
    const { error } = await sb.from('shares').insert({ from_email: me, to_email: to, songs: payload });
    if (error) {
      sendBtn.disabled = false;
      showErrors(errBox, [{ msg: dbErrorMessage(error) }], '전달하지 못했어요');
      return;
    }
    closeModal();
    toast(`${to}에게 ${payload.length}곡을 전달했어요`);
  });
}

function openInbox() {
  if (!inbox.length) { toast('받은 단어장이 없어요'); return; }
  const m = openModal({
    title: '받은 단어장',
    size: 'wide',
    body: `<ul class="inbox-list">${inbox.map((sh) => {
      const list = Array.isArray(sh.songs) ? sh.songs : [];
      const names = list.slice(0, 3).map((s) => esc(String(s.title || ''))).join(', ');
      const words = list.reduce((n, s) => n + (Array.isArray(s.vocab) ? s.vocab.length : 0), 0);
      return `
      <li class="inbox-item" data-share="${esc(sh.id)}">
        <div class="ib-main">
          <div class="ib-from"><b>${esc(sh.from_email)}</b> 님이 보냄 · ${new Date(sh.created_at).toLocaleString('ko-KR')}</div>
          <div class="ib-songs jp">${names}${list.length > 3 ? ` 외 ${list.length - 3}곡` : ''}</div>
          <div class="ib-meta">노래 ${list.length}곡 · 단어장 ${words}개 · ${lyricsLabel(list)}</div>
        </div>
        <div class="ib-acts">
          <button class="btn ghost" data-ib="decline">거절</button>
          <button class="btn primary" data-ib="accept">받기</button>
        </div>
      </li>`;
    }).join('')}</ul>
    <p class="hint">받기를 누르면 내 단어장에 새 노래로 추가됩니다. 모르는 사람이 보냈다면 거절하세요.</p>`,
    footer: '<button class="btn primary" data-action="close-modal">닫기</button>',
  });
  $('.inbox-list', m).addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ib]');
    if (!btn) return;
    const li = btn.closest('[data-share]');
    const sh = inbox.find((x) => x.id === li.dataset.share);
    if (!sh) return;
    $$('button', li).forEach((b) => { b.disabled = true; });
    const ok = btn.dataset.ib === 'accept' ? await acceptShare(sh) : await respondShare(sh, 'declined');
    if (!ok) { $$('button', li).forEach((b) => { b.disabled = false; }); return; }
    inbox = inbox.filter((x) => x.id !== sh.id);
    renderAccount();
    li.remove();
    if (!inbox.length) closeModal();
  });
}

const CANCELED_MSG = '보낸 사람이 전달을 취소했어요';

async function respondShare(sh, status) {
  const { data, error } = await sb.from('shares')
    .update({ status, responded_at: new Date().toISOString() }).eq('id', sh.id).select('id');
  if (error) { toast('처리하지 못했어요: ' + dbErrorMessage(error), 'error'); return false; }
  // 대기 중일 때만 바뀌므로, 바뀐 줄이 없으면 그 사이에 보낸 사람이 취소한 것
  if (!data?.length) { toast(CANCELED_MSG, 'error'); return true; }
  if (status === 'declined') toast('거절했어요');
  return true;
}

async function acceptShare(sh) {
  // 창을 연 뒤에 보낸 사람이 취소했을 수 있으니 받기 직전에 다시 확인
  const { data: cur } = await sb.from('shares').select('status').eq('id', sh.id).maybeSingle();
  if (cur && cur.status !== 'pending') { toast(CANCELED_MSG, 'error'); return true; }
  const t = Date.now();
  // 다른 사람이 보낸 데이터이므로 normalizeSong으로 id, 종류 등을 다시 검사한다
  const incoming = (Array.isArray(sh.songs) ? sh.songs : [])
    .filter((s) => s && typeof s === 'object')
    .map((s, i) => normalizeSong({ ...s, id: uid(), createdAt: t + i, updatedAt: t, deletedAt: null }));
  if (!incoming.length) return respondShare(sh, 'declined');
  const myCount = liveSongs().filter(isMine).length;
  if (!isOwner() && myCount + incoming.length > SONG_LIMIT) {
    toast(`곡은 계정당 ${SONG_LIMIT}곡까지예요. 지금 ${myCount}곡이라 ${incoming.length}곡을 더 받을 수 없어요`, 'error');
    return false;
  }
  db.songs.push(...incoming);
  clearTimeout(saveTimer);
  saveChain = saveChain.then(cloudSave);
  await saveChain;
  const failed = incoming.filter((s) => synced.get(s.id) !== s.updatedAt);
  if (failed.length) {
    // 저장이 안 된 곡은 화면에서도 빼서 계속 재시도하지 않게 하고, 전달은 대기로 둔다
    db.songs = db.songs.filter((s) => !failed.includes(s));
    if (!dirtySongs().length) setSync('idle');
    render();
    if (failed.length === incoming.length) return false;
    // 일부만 들어갔으면 전달은 받은 것으로 처리해서 다시 받을 때 중복되지 않게 한다
    await respondShare(sh, 'accepted');
    toast(`${incoming.length - failed.length}곡만 추가됐어요. ${failed.length}곡은 저장하지 못했어요`, 'error');
    return true;
  }
  render();
  if (!(await respondShare(sh, 'accepted'))) return false;
  toast(`${incoming.length}곡을 내 단어장에 추가했어요`);
  return true;
}

async function login() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    // 계정이 여러 개일 때 바꿀 수 있도록 매번 Google 계정 선택 화면을 띄운다
    options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
  });
  if (error) toast('로그인 실패: ' + error.message, 'error');
}

const ui = Object.assign(
  { filter: 'all', hideMeaning: false, hideKnown: false, highlight: true, showTr: true, hideTr: false, query: '' },
  (() => { try { return JSON.parse(localStorage.getItem(UI_KEY)) || {}; } catch { return {}; } })(),
  { query: '' }
);
const saveUI = () => {
  const { filter, hideMeaning, hideKnown, highlight, showTr, hideTr } = ui;
  localStorage.setItem(UI_KEY, JSON.stringify({ filter, hideMeaning, hideKnown, highlight, showTr, hideTr }));
};

// 삭제는 deletedAt(ms)만 기록하고 데이터는 남긴다. 화면에는 삭제 안 된 것만 보여 준다.
const liveSongs = () => db.songs.filter((s) => !s.deletedAt);
const liveVocab = (song) => song.vocab.filter((v) => !v.deletedAt);
const getSong = (id) => liveSongs().find((s) => s.id === id);

/* =========================================================
 * 단어장 텍스트 규격 파싱 / 직렬화
 *   종류 | 표기 | 읽기 | 뜻 | 가사 속 형태 | 메모
 * ======================================================= */
function splitForms(s) {
  return String(s || '').split(/[,，]/).map((x) => x.trim()).filter(Boolean);
}

function parseVocab(text, prev = []) {
  const entries = [];
  const errors = [];
  const prevMap = new Map(prev.map((v) => [v.type + '\u0000' + v.term, v]));

  String(text || '').split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const n = i + 1;
    const cells = t.split('|').map((c) => c.trim());
    if (cells.length > 6) {
      errors.push({ line: n, msg: '칸이 6개를 넘습니다. 내용 안에 | 를 쓰려면 전각 ｜ 를 쓰세요.' });
      return;
    }
    const [typeRaw = '', term = '', reading = '', meaning = '', formsRaw = '', note = ''] = cells;
    const type = TYPE_ALIAS[typeRaw.toLowerCase()];
    if (!type) {
      errors.push({ line: n, msg: `종류 "${typeRaw}" 를 알 수 없습니다. 단어 / 관용구 / 표현 / 문법 (또는 w / i / p / g)` });
      return;
    }
    if (!term) { errors.push({ line: n, msg: '표기(2번째 칸)가 비어 있습니다.' }); return; }
    if (!meaning) { errors.push({ line: n, msg: '뜻(4번째 칸)이 비어 있습니다.' }); return; }

    const old = prevMap.get(type + '\u0000' + term);
    entries.push({
      id: old ? old.id : uid(),
      type, term, reading, meaning,
      forms: splitForms(formsRaw),
      note,
      known: old ? !!old.known : false,
    });
  });
  return { entries, errors };
}

function serializeVocab(list) {
  const lines = [FORMAT_HEADER];
  for (const v of list) {
    const cells = [TYPES[v.type].label, v.term, v.reading || '', v.meaning, (v.forms || []).join(', '), v.note || ''];
    while (cells.length > 4 && !cells[cells.length - 1]) cells.pop();
    lines.push(cells.join(' | '));
  }
  return lines.join('\n');
}

/* =========================================================
 * 가사 하이라이트
 * ======================================================= */
const stripTilde = (s) => s.replace(/^[〜～~]+|[〜～~]+$/g, '').trim();

function buildMatcher(vocab) {
  const map = new Map();
  for (const v of vocab) {
    const forms = (v.forms && v.forms.length ? v.forms : [v.term]).map(stripTilde).filter(Boolean);
    for (const f of forms) if (!map.has(f)) map.set(f, v);
  }
  if (!map.size) return null;
  const pattern = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  return { re: new RegExp(pattern, 'g'), map };
}

function renderLyrics(lyrics, vocab, translation = '') {
  const m = buildMatcher(vocab);
  const found = new Set();
  const trLines = String(translation || '').split(/\r?\n/);
  const trHtml = (i) => {
    const t = (trLines[i] || '').trim();
    return t ? `<p class="ly-tr" data-action="reveal-tr">${esc(t)}</p>` : '';
  };
  const html = String(lyrics || '').split(/\r?\n/).map((line, i) => {
    if (!line.trim()) return '<div class="ly-gap"></div>';
    if (!m) return `<p class="ly">${esc(line)}</p>${trHtml(i)}`;
    let out = '';
    let last = 0;
    m.re.lastIndex = 0;
    let mt;
    while ((mt = m.re.exec(line))) {
      const v = m.map.get(mt[0]);
      found.add(v.id);
      const tip = v.reading ? `${v.reading}\n${v.meaning}` : v.meaning;
      out += esc(line.slice(last, mt.index));
      out += `<mark class="hl t-${v.type}" data-vid="${v.id}" data-tip="${esc(tip)}">${esc(mt[0])}</mark>`;
      last = mt.index + mt[0].length;
    }
    out += esc(line.slice(last));
    return `<p class="ly">${out}</p>${trHtml(i)}`;
  }).join('');
  return { html, found };
}

/* =========================================================
 * 렌더링
 * ======================================================= */
const app = $('#app');

function route() {
  const m = location.hash.match(/^#\/song\/([\w-]+)/);
  return m ? { name: 'song', id: m[1] } : { name: 'home' };
}

let lastRendered = '';
function render() {
  const r = route();
  // 계정 데이터를 불러오는 동안은 이 브라우저의 옛 데이터를 보여 주거나 고치지 않게 한다
  if (restoring) { lastRendered = ''; app.innerHTML = '<div class="empty"><p>불러오는 중...</p></div>'; return; }
  if (r.name === 'song') {
    const song = getSong(r.id);
    if (!song) { location.hash = '#/'; return; }
    // 같은 노래를 다시 그릴 때는 단어장 스크롤 위치 유지
    const list = $('.vocab-list', app);
    const keep = lastRendered === song.id && list ? list.scrollTop : 0;
    renderSong(song);
    lastRendered = song.id;
    const nl = $('.vocab-list', app);
    if (nl && keep) nl.scrollTop = keep;
  } else {
    lastRendered = '';
    renderHome();
  }
}

function countTypes(vocab) {
  const c = { word: 0, idiom: 0, phrase: 0, grammar: 0 };
  for (const v of vocab) c[v.type]++;
  return c;
}

function typeChips(vocab) {
  if (!vocab.length) return '<span class="chip none">단어장 비어 있음</span>';
  const c = countTypes(vocab);
  return TYPE_KEYS.filter((k) => c[k]).map((k) => `<span class="chip t-${k}">${TYPES[k].label} ${c[k]}</span>`).join('');
}

// 좁은 화면에서는 상단바의 '입력 규격', '백업'이 숨겨지므로 홈 제목 옆에 표시
const MOBILE_MENU = '<div class="mobile-only"><button class="btn sm outline" data-action="guide">입력 규격</button><button class="btn sm outline" data-action="backup">백업</button></div>';

function songTable(list) {
  return `
    <div class="chart">
      <div class="chart-head"><span style="text-align:center">#</span><span>곡 정보</span><span>단어장</span><span>추가일</span><span></span></div>
      ${list.map((s, i) => `
        <a class="song-row" href="#/song/${s.id}">
          <span class="idx">${String(i + 1).padStart(2, '0')}</span>
          <div class="song-main">
            ${coverHtml(s)}
            <div class="song-text"><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div>
          </div>
          <div class="chips">${typeChips(liveVocab(s))}</div>
          <span class="date">${fmtDate(s.createdAt)}</span>
          <span class="chev">${ICON.chev}</span>
        </a>`).join('')}
    </div>`;
}

function renderHome() {
  document.title = 'JPOP 단어장';
  const q = ui.query.trim().toLowerCase();
  const songs = liveSongs().sort((a, b) => b.createdAt - a.createdAt);

  if (!songs.length) {
    app.innerHTML = `
      <div class="page-head"><div><h1>내 노래</h1></div>${MOBILE_MENU}</div>
      <div class="empty">
        <h2>아직 추가한 노래가 없어요</h2>
        <p>노래 제목, 가수, 가사를 넣고 단어장을 만들어 보세요.</p>
        <div class="btns">
          <button class="btn primary" data-action="add-song">${ICON.plus}노래 추가</button>
          ${isOwner() ? `<button class="btn outline" data-action="add-public-song">${ICON.plus}전체 곡 추가</button>` : ''}
          <button class="btn outline" data-action="sample-song">예시 곡으로 둘러보기</button>
        </div>
      </div>`;
    return;
  }

  const all = songs.flatMap(liveVocab);
  const c = countTypes(all);
  const known = all.filter((v) => v.known).length;

  const match = (s) => !q || s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q);
  const list = songs.filter(match);

  let vocabHits = [];
  if (q) {
    for (const s of songs) {
      for (const v of liveVocab(s)) {
        const hay = [v.term, v.reading, v.meaning, v.note, ...(v.forms || [])].join('\n').toLowerCase();
        if (hay.includes(q)) vocabHits.push({ s, v });
      }
    }
  }

  const publicList = list.filter((s) => s.isPublic);
  const myList = list.filter((s) => !s.isPublic && isMine(s));
  const showPublic = publicList.length || (isOwner() && !q);
  const songCount = songs.filter((s) => s.isPublic).length;

  app.innerHTML = `
    <div class="page-head">
      <div>
        <h1>${q ? '검색 결과' : '노래 목록'}</h1>
        <p class="muted">${q ? `"${esc(ui.query)}" · 노래 ${list.length}곡 · 단어장 ${vocabHits.length}개`
          : songCount ? `전체 곡 ${songCount}곡 · 내 노래 ${songs.length - songCount}곡` : `${songs.length}곡`}</p>
      </div>
      ${MOBILE_MENU}
    </div>
    ${q ? '' : `
    <div class="stat-row">
      <div class="stat"><b>${all.length}</b><span>전체<span class="stat-extra"> 항목 · 외움 ${known}</span></span></div>
      ${TYPE_KEYS.map((k) => `<div class="stat"><b>${c[k]}</b><span><i class="dot" style="background:var(--t-${k})"></i>${TYPES[k].label}</span></div>`).join('')}
    </div>`}
    ${showPublic ? `
    <div class="list-head">
      <h2 class="section-title">전체 곡 <span class="muted">${publicList.length}</span></h2>
      <span class="hint">${isOwner() ? '로그인한 모든 계정에 보이는 곡' : '운영자가 올린 곡 · 내 노래로 담으면 직접 고칠 수 있어요'}</span>
      ${isOwner() && !q ? `<button class="btn sm primary" data-action="add-public-song">${ICON.plus}전체 곡 추가</button>` : ''}
    </div>
    ${publicList.length ? songTable(publicList) : '<div class="list-empty">아직 전체 곡이 없어요.</div>'}` : ''}
    ${!q || myList.length ? `
    <div class="list-head">
      <h2 class="section-title">내 노래 <span class="muted">${myList.length}</span></h2>
      ${showPublic ? '<span class="hint">나만 보는 곡</span>' : ''}
    </div>
    ${myList.length ? songTable(myList) : `<div class="list-empty">아직 내 노래가 없어요. <button class="btn sm outline" data-action="add-song">${ICON.plus}노래 추가</button></div>`}` : ''}
    ${q && vocabHits.length ? `
      <h2 class="section-title">단어장에서 찾음</h2>
      <div class="result-list">
        ${vocabHits.map(({ s, v }) => `
          <a class="result" href="#/song/${s.id}" data-focus="${v.id}">
            <div><span class="r-term">${esc(v.term)}</span>${v.reading ? `<span class="r-reading">${esc(v.reading)}</span>` : ''}</div>
            <div class="r-meaning">${esc(v.meaning)}</div>
            <div class="r-song"><span class="chip t-${v.type}">${TYPES[v.type].label}</span>${esc(s.title)} · ${esc(s.artist)}</div>
          </a>`).join('')}
      </div>` : ''}
    ${q && !list.length && !vocabHits.length ? '<div class="empty"><h2>검색 결과가 없어요</h2><p>다른 검색어를 입력해 보세요.</p></div>' : ''}
  `;
}

function renderSong(song) {
  document.title = `${song.title} - JPOP 단어장`;
  const vocab = liveVocab(song);
  const { html: lyricsHtml, found } = renderLyrics(song.lyrics, vocab, song.translation);
  const hasTr = !!(song.translation || '').trim();
  const c = countTypes(vocab);
  const filtered = vocab.filter((v) =>
    (ui.filter === 'all' || v.type === ui.filter) && !(ui.hideKnown && v.known));
  const yt = parseYouTube(song.youtube);

  const mine = isMine(song);
  const metaHtml = `
        <span class="eyebrow">${song.isPublic ? '전체 곡' : 'SONG'}</span>
        <h1>${esc(song.title)}</h1>
        <p class="artist">${esc(song.artist)}</p>
        <div class="chips">${typeChips(vocab)}</div>
        <div class="hero-actions">
          <button class="btn primary stack-only" data-action="study" data-id="${song.id}" ${filtered.length ? '' : 'disabled'}>${ICON.cards}카드 단어장</button>
          ${mine ? `
          <button class="btn outline" data-action="edit-song" data-id="${song.id}">${ICON.edit}곡 정보 / 가사 수정</button>
          <button class="btn danger" data-action="delete-song" data-id="${song.id}">${ICON.trash}노래 삭제</button>` : `
          <button class="btn primary" data-action="copy-song" data-id="${song.id}">${ICON.plus}내 노래로 담기</button>
          <span class="hint">전체 곡은 운영자만 고칠 수 있어요. 외움 표시는 내 계정에 따로 저장돼요.</span>`}
        </div>`;

  const playerHtml = yt ? `
      <div class="hero-player" data-yt="${yt.id}">
        <div class="yt-frame">
          <button class="yt-facade" data-action="play-yt" data-yt="${yt.id}" data-start="${yt.start}"
            style="background-image:url('https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg')" aria-label="노래 재생">
            <span class="yt-play">${ICON.play}</span>
            ${EMBED_BLOCKED ? '<span class="yt-badge">새 창에서 재생</span>' : ''}
          </button>
        </div>
        ${EMBED_BLOCKED ? '' : `<a class="yt-out" href="${esc(song.youtube)}" target="_blank" rel="noopener noreferrer">재생이 안 되면 YouTube에서 열기</a>`}
      </div>` : '';

  const gridHtml = `
    <div class="song-grid">
      <article class="panel">
        <div class="panel-head">
          <h2>가사</h2>
          <div class="ly-switches">
            ${hasTr ? `<label class="switch"><input type="checkbox" data-toggle="showTr" ${ui.showTr ? 'checked' : ''}><i></i>해석 보기</label>
            ${ui.showTr ? `<label class="switch"><input type="checkbox" data-toggle="hideTr" ${ui.hideTr ? 'checked' : ''}><i></i>해석 가리기</label>` : ''}` : ''}
            <label class="switch"><input type="checkbox" data-toggle="highlight" ${ui.highlight ? 'checked' : ''}><i></i>단어 하이라이트</label>
          </div>
        </div>
        <div class="lyrics ${ui.highlight ? '' : 'plain'} ${hasTr && ui.showTr ? (ui.hideTr ? 'hide-tr' : '') : 'no-tr'}">${lyricsHtml}</div>
      </article>

      <aside class="panel vocab-panel ${ui.hideMeaning ? 'hide-meaning' : ''}">
        <div class="panel-head">
          <h2>단어장 <span class="muted" style="font-weight:500">${vocab.length}</span></h2>
          <div class="acts">
            <button class="btn sm ghost" data-action="study" data-id="${song.id}" title="지금 목록을 카드로 넘기며 보기" ${filtered.length ? '' : 'disabled'}>${ICON.cards}카드</button>
            ${mine ? `<button class="btn sm ghost" data-action="bulk-edit" data-id="${song.id}" title="텍스트 규격으로 한 번에 편집">${ICON.text}텍스트 편집</button>
            <button class="btn sm primary" data-action="add-vocab" data-id="${song.id}">${ICON.plus}추가</button>` : ''}
          </div>
        </div>
        <div class="tabs">
          <button class="tab ${ui.filter === 'all' ? 'on' : ''}" data-action="filter" data-type="all">전체 <span class="n">${vocab.length}</span></button>
          ${TYPE_KEYS.map((k) => `<button class="tab ${ui.filter === k ? 'on' : ''}" data-action="filter" data-type="${k}">${TYPES[k].label} <span class="n">${c[k]}</span></button>`).join('')}
        </div>
        <div class="vocab-tools">
          <label class="switch"><input type="checkbox" data-toggle="hideMeaning" ${ui.hideMeaning ? 'checked' : ''}><i></i>뜻 가리기</label>
          <label class="switch"><input type="checkbox" data-toggle="hideKnown" ${ui.hideKnown ? 'checked' : ''}><i></i>외운 것 숨기기</label>
        </div>
        ${filtered.length ? `<ul class="vocab-list">${filtered.map((v) => vocabCard(v, song, found.has(v.id), mine)).join('')}</ul>`
          : `<div class="vocab-empty">${vocab.length ? '조건에 맞는 항목이 없어요.' : '아직 단어장이 비어 있어요.<br>[추가] 또는 [텍스트 편집]으로 넣어 보세요.'}</div>`}
      </aside>
    </div>`;

  // 같은 노래를 다시 그릴 때(외움 체크, 탭 등)는 플레이어를 그대로 두어 재생이 끊기지 않게 함.
  // iframe은 DOM에서 옮기기만 해도 다시 로드되므로 플레이어 영역은 아예 건드리지 않는다.
  const hero = $('.hero', app);
  const curYt = $('.hero-player', app)?.dataset.yt || '';
  if (hero && hero.dataset.song === song.id && curYt === (yt ? yt.id : '')) {
    $('.hero > .cover', app).outerHTML = coverHtml(song, 'lg');
    $('.hero-meta', app).innerHTML = metaHtml;
    $('.song-grid', app).outerHTML = gridHtml;
    return;
  }

  app.innerHTML = `
    <a class="back" href="#/">${ICON.back}목록으로</a>
    <section class="hero" data-song="${song.id}">
      ${coverHtml(song, 'lg')}
      <div class="hero-meta">${metaHtml}</div>
      ${playerHtml}
    </section>
    ${gridHtml}`;
}

/** YouTube 주소에서 영상 ID와 시작 시간(초)을 뽑는다. 알아볼 수 없으면 null. */
function parseYouTube(url) {
  if (!url) return null;
  let u;
  try { u = new URL(String(url).trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = '';
  if (host === 'youtu.be') {
    id = u.pathname.slice(1).split('/')[0];
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/?#]+)/);
      if (m) id = m[2];
    }
  }
  if (!/^[\w-]{11}$/.test(id)) return null;
  const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
  const tm = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  const start = tm ? (+tm[1] || 0) * 3600 + (+tm[2] || 0) * 60 + (+tm[3] || 0) : 0;
  return { id, start };
}

// file:// 로 열면 YouTube가 사이트 주소를 확인할 수 없어 임베드를 막는다(오류 153).
// 이때는 작은 새 창에서 YouTube 페이지를 열어 재생한다.
const EMBED_BLOCKED = location.protocol === 'file:';

function playYouTube(btn) {
  const { yt, start } = btn.dataset;
  if (EMBED_BLOCKED) {
    const url = `https://www.youtube.com/watch?v=${yt}${+start ? `&t=${start}s` : ''}`;
    const win = window.open(url, 'jpop-youtube', 'width=720,height=460');
    if (!win) location.assign(url);
    return;
  }
  const params = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' });
  if (+start) params.set('start', start);
  const iframe = document.createElement('iframe');
  iframe.src = `https://www.youtube.com/embed/${yt}?${params}`;
  iframe.title = 'YouTube 플레이어';
  iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  iframe.allowFullscreen = true;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  btn.replaceWith(iframe);
}

/* =========================================================
 * 카드 보기 (슬라이드로 넘기며 외우기)
 *  - 지금 단어장 목록(종류 탭, 외운 것 숨기기 적용 결과)을 그대로 카드로 만든다
 *  - 뜻 가리기는 단어장 설정과 같은 값을 쓰고, 카드마다 탭/스페이스로 펼친다
 * ======================================================= */
function openStudy(song) {
  const base = liveVocab(song).filter((v) =>
    (ui.filter === 'all' || v.type === ui.filter) && !(ui.hideKnown && v.known));
  if (!base.length) return;
  const st = { order: base.map((v) => v.id), i: 0, revealed: false, shuffled: false };

  const m = openModal({
    title: `카드 보기 · ${song.title}`,
    size: 'study',
    body: '<div class="study-wrap"></div>',
  });
  const root = $('.study-wrap', m);
  const entry = () => liveVocab(song).find((v) => v.id === st.order[st.i]);

  function draw(dir = 0) {
    const v = entry();
    if (!v) { closeModal(); return; }
    const hidden = ui.hideMeaning && !st.revealed;
    const forms = (v.forms || []).join(', ');
    root.innerHTML = `
      <div class="study-bar">
        <span class="study-count"><b>${st.i + 1}</b> / ${st.order.length}</span>
        <div class="study-progress"><i style="width:${((st.i + 1) / st.order.length) * 100}%"></i></div>
        <label class="switch"><input type="checkbox" data-study="hide" ${ui.hideMeaning ? 'checked' : ''}><i></i>뜻 가리기</label>
        <button class="btn sm ghost ${st.shuffled ? 'on' : ''}" data-study="shuffle" title="순서 섞기">${ICON.shuffle}섞기</button>
      </div>
      <div class="study-stage">
        <button class="study-nav" data-study="prev" aria-label="이전" ${st.i === 0 ? 'disabled' : ''}>${ICON.prev}</button>
        <div class="study-card t-${v.type} ${v.known ? 'known' : ''} ${dir > 0 ? 'in-right' : dir < 0 ? 'in-left' : ''}" data-study="flip">
          <span class="chip t-${v.type}">${TYPES[v.type].label}</span>
          <div class="sc-term">${esc(v.term)}</div>
          ${v.reading ? `<div class="sc-reading">${esc(v.reading)}</div>` : ''}
          <div class="sc-back ${hidden ? 'hidden' : ''}">
            <div class="sc-meaning">${esc(v.meaning)}</div>
            ${forms ? `<div class="sc-sub"><b>가사 속</b><span class="jp">${esc(forms)}</span></div>` : ''}
            ${v.note ? `<div class="sc-sub"><b>메모</b>${esc(v.note)}</div>` : ''}
          </div>
          ${hidden ? '<div class="sc-tap">눌러서 뜻 보기</div>' : ''}
        </div>
        <button class="study-nav" data-study="next" aria-label="다음" ${st.i === st.order.length - 1 ? 'disabled' : ''}>${ICON.next}</button>
      </div>
      <div class="study-foot">
        <button class="btn outline ${v.known ? 'on' : ''}" data-study="known">${ICON.check}${v.known ? '외움 해제' : '외웠어요'}</button>
        <span class="study-keys">← → 이동 · Space 뜻 보기 · K 외움</span>
        <span class="study-swipe">좌우로 밀어서 넘기기</span>
      </div>`;
  }

  function go(d) {
    const n = st.i + d;
    if (n < 0 || n >= st.order.length) return;
    st.i = n;
    st.revealed = false;
    draw(d);
  }
  function flip() {
    if (!ui.hideMeaning) return;
    st.revealed = !st.revealed;
    draw();
  }
  function toggleKnown() {
    const v = entry();
    if (!v) return;
    v.known = !v.known;
    song.updatedAt = Date.now();
    persist();
    render(); // 뒤의 단어장 목록도 갱신 (카드 목록은 이번 세션 동안 그대로 유지)
    draw();
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-study]');
    if (!el) return;
    const a = el.dataset.study;
    if (a === 'prev') go(-1);
    else if (a === 'next') go(1);
    else if (a === 'flip') flip();
    else if (a === 'known') toggleKnown();
    else if (a === 'shuffle') {
      const cur = st.order[st.i];
      if (st.shuffled) st.order = base.map((v) => v.id);
      else {
        for (let k = st.order.length - 1; k > 0; k--) {
          const j = Math.floor(Math.random() * (k + 1));
          [st.order[k], st.order[j]] = [st.order[j], st.order[k]];
        }
      }
      st.shuffled = !st.shuffled;
      st.i = st.shuffled ? 0 : Math.max(0, st.order.indexOf(cur));
      st.revealed = false;
      draw();
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.dataset.study !== 'hide') return;
    ui.hideMeaning = e.target.checked;
    saveUI();
    st.revealed = false;
    render();
    draw();
  });

  // 스와이프 (터치)
  let sx = 0, sy = 0, swiping = false;
  root.addEventListener('touchstart', (e) => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; swiping = true;
  }, { passive: true });
  root.addEventListener('touchend', (e) => {
    if (!swiping) return;
    swiping = false;
    const t = e.changedTouches[0];
    const dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      e.preventDefault();
      go(dx < 0 ? 1 : -1);
    }
  });

  // 키보드: 이 창이 맨 위에 있을 때만
  const onKey = (e) => {
    if (!m.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (modalRoot.lastElementChild !== m) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); }
    else if (e.key === 'k' || e.key === 'K') { e.preventDefault(); toggleKnown(); }
  };
  document.addEventListener('keydown', onKey);

  draw();
}

function vocabCard(v, song, inLyrics, mine = true) {
  const forms = (v.forms || []).join(', ');
  return `
    <li class="vcard t-${v.type} ${v.known ? 'known' : ''}" id="v-${v.id}" data-vid="${v.id}">
      <div class="vc-top">
        <button class="check-btn" data-action="toggle-known" data-id="${song.id}" data-vid="${v.id}" title="외움 표시">${ICON.check}</button>
        <span class="chip t-${v.type}">${TYPES[v.type].label}</span>
        ${inLyrics || !mine ? '' : '<span class="vc-warn" title="가사 속 형태를 입력하면 가사에 표시됩니다">가사에서 못 찾음</span>'}
        ${mine ? `<div class="acts">
          <button class="icon-btn" data-action="edit-vocab" data-id="${song.id}" data-vid="${v.id}" title="수정">${ICON.edit}</button>
          <button class="icon-btn danger" data-action="delete-vocab" data-id="${song.id}" data-vid="${v.id}" title="삭제">${ICON.trash}</button>
        </div>` : ''}
      </div>
      <div class="vc-head"><span class="vc-term">${esc(v.term)}</span>${v.reading ? `<span class="vc-reading">${esc(v.reading)}</span>` : ''}</div>
      <div class="vc-meaning" data-action="reveal">${esc(v.meaning)}</div>
      ${forms || v.note ? `<div class="vc-sub">
        ${forms ? `<div><b>가사 속</b><span class="jp">${esc(forms)}</span></div>` : ''}
        ${v.note ? `<div><b>메모</b>${esc(v.note)}</div>` : ''}
      </div>` : ''}
    </li>`;
}

/* =========================================================
 * 모달 (스택형)
 * ======================================================= */
const modalRoot = $('#modal-root');

function openModal({ title, body, footer = '', size = '', sheet = false }) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop' + (sheet ? ' sheet' : '');
  wrap.innerHTML = `
    <div class="modal ${size}" role="dialog" aria-modal="true">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-action="close-modal" aria-label="닫기">${ICON.x}</button></div>
      <div class="modal-body">${body}</div>
      ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
    </div>`;
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) closeModal(); });
  modalRoot.appendChild(wrap);
  document.body.classList.add('modal-open');
  setTimeout(() => { const f = $('[autofocus]', wrap); if (f) f.focus(); });
  return wrap;
}

function closeModal() {
  const top = modalRoot.lastElementChild;
  if (top) top.remove();
  if (!modalRoot.children.length) document.body.classList.remove('modal-open');
}

function confirmDialog(message, onOk, okLabel = '삭제') {
  const m = openModal({
    title: '확인',
    body: `<p style="margin:4px 0 8px;color:var(--text-2)">${message}</p>`,
    footer: `<button class="btn ghost" data-action="close-modal">취소</button><button class="btn danger solid" data-confirm>${esc(okLabel)}</button>`,
  });
  $('[data-confirm]', m).addEventListener('click', () => { closeModal(); onOk(); });
  setTimeout(() => $('[data-confirm]', m).focus());
}

function showErrors(box, errors, title) {
  box.hidden = false;
  box.innerHTML = `<b>${esc(title)}</b><ul>${errors.map((e) =>
    `<li>${e.line ? `<code>${e.line}번째 줄</code> ` : ''}${esc(e.msg)}</li>`).join('')}</ul>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ---------- 노래 추가 / 수정 ---------- */
function openSongForm(song, opts = {}) {
  const isNew = !song;
  const s = song || { title: '', artist: '', lyrics: '', translation: '', youtube: '', isPublic: !!opts.isPublic };
  const m = openModal({
    title: isNew ? (s.isPublic ? '전체 곡 추가' : '노래 추가') : '곡 정보 / 가사 수정',
    size: 'wide',
    body: `
      <form id="song-form" class="form" novalidate>
        <div class="row2">
          <label class="field"><span>노래 제목 <em>*</em></span><input name="title" value="${esc(s.title)}" placeholder="예) 夜に駆ける" autofocus></label>
          <label class="field"><span>가수 <em>*</em></span><input name="artist" value="${esc(s.artist)}" placeholder="예) YOASOBI"></label>
        </div>
        <label class="field"><span>가사 전체 <em>*</em></span><textarea name="lyrics" rows="14" class="jp" placeholder="가사를 줄 단위로 붙여넣으세요. 빈 줄은 절 구분으로 표시됩니다.">${esc(s.lyrics)}</textarea>
          <div class="lyrics-tools">
            <button type="button" class="btn sm outline" data-clean-lyrics>가사와 해석 나누기</button>
            <span class="hint">번역이 섞인 가사를 붙여넣고 누르면 일본어 줄은 가사로, 그 아래 한글 줄은 해석 칸으로 옮깁니다. 발음 줄과 [Chorus] 같은 표시는 지웁니다.</span>
          </div></label>
        <label class="field"><span>한글 해석<small>선택</small></span><textarea name="translation" rows="8" placeholder="가사 한 줄에 해석 한 줄. 빈 줄 위치도 가사와 같게 맞춰 주세요.">${esc(s.translation || '')}</textarea>
          <span class="hint" data-tr-count></span></label>
        ${isOwner() ? `
        <label class="check public-check"><input type="checkbox" name="isPublic" ${s.isPublic ? 'checked' : ''}>
          전체 곡으로 올리기 <span class="hint">켜면 로그인한 모든 계정의 [전체 곡]에 보여요. 끄면 나만 봅니다.</span></label>` : ''}
        <label class="field"><span>YouTube 링크<small>선택</small></span><input name="youtube" value="${esc(s.youtube || '')}" placeholder="https://youtu.be/..."><span class="hint">넣으면 노래 화면에서 바로 재생할 수 있어요. 주소 끝에 ?t=30 처럼 시간을 붙이면 그 시점부터 재생합니다.</span></label>
        ${isNew ? `
        <details class="field">
          <summary>단어장도 같이 입력<small>선택 · 나중에 추가해도 됩니다</small></summary>
          <textarea name="vocab" rows="8" class="mono" spellcheck="false" placeholder="${esc(FORMAT_HEADER + '\n단어 | 夢 | ゆめ | 꿈\n관용구 | 胸を打つ | むねをうつ | 감동시키다 | 胸を打った')}"></textarea>
          <p class="hint">한 줄에 한 항목. 형식은 <a data-action="guide">입력 규격 보기</a></p>
        </details>` : ''}
        <div class="form-error" hidden></div>
      </form>`,
    footer: `<button class="btn ghost" data-action="close-modal">취소</button><button class="btn primary" type="submit" form="song-form">${isNew ? '추가하기' : '저장'}</button>`,
  });

  const form = $('#song-form', m);
  // 해석 줄 수가 가사와 다르면 알려 준다 (저장은 막지 않음)
  const trCount = $('[data-tr-count]', m);
  const checkTr = () => {
    const tr = form.translation.value;
    if (!tr.trim()) { trCount.textContent = ''; trCount.classList.remove('warn'); return; }
    const a = lineCount(form.lyrics.value);
    const b = lineCount(tr);
    trCount.textContent = a === b ? `가사 ${a}줄 · 해석 ${b}줄` : `가사 ${a}줄 · 해석 ${b}줄. 줄 수가 달라서 해석이 어긋나 보일 수 있어요`;
    trCount.classList.toggle('warn', a !== b);
  };
  form.lyrics.addEventListener('input', checkTr);
  form.translation.addEventListener('input', checkTr);
  checkTr();

  $('[data-clean-lyrics]', m).addEventListener('click', () => {
    const before = form.lyrics.value;
    const { lyrics: after, translation } = splitLyrics(before);
    if (!after.trim()) { toast('일본어 줄을 찾지 못했어요', 'error'); return; }
    if (after === before.trim() && !translation) { toast('정리할 부분이 없어요'); return; }
    form.lyrics.value = after;
    const count = (t) => t.split(/\r?\n/).filter((l) => l.trim()).length;
    if (translation) {
      form.translation.value = translation;
      toast(`가사 ${count(after)}줄, 해석 ${count(translation)}줄로 나눴어요`);
    } else {
      toast(`${count(before) - count(after)}줄을 지우고 ${count(after)}줄을 남겼어요`);
    }
    checkTr();
  });

  $('#song-form', m).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const title = f.title.value.trim();
    const artist = f.artist.value.trim();
    const lyrics = f.lyrics.value.replace(/\s+$/, '');
    const translation = f.translation.value.trim() ? f.translation.value.replace(/\s+$/, '') : '';
    const youtube = f.youtube.value.trim();
    const isPublic = isOwner() && !!(f.isPublic && f.isPublic.checked);
    const errBox = $('.form-error', f);
    const errs = [];
    if (!title) errs.push({ msg: '노래 제목을 입력하세요.' });
    if (!artist) errs.push({ msg: '가수를 입력하세요.' });
    if (!lyrics.trim()) errs.push({ msg: '가사를 입력하세요.' });
    if (lyrics.length > 50000) errs.push({ msg: '가사는 50000자까지 넣을 수 있어요.' });
    if (translation.length > 50000) errs.push({ msg: '해석은 50000자까지 넣을 수 있어요.' });
    if (youtube && !parseYouTube(youtube)) errs.push({ msg: 'YouTube 영상 링크를 알아볼 수 없어요. 영상 페이지 주소나 공유 링크(https://youtu.be/...)를 넣어 주세요.' });
    let vocab = [];
    if (isNew && f.vocab && f.vocab.value.trim()) {
      const r = parseVocab(f.vocab.value);
      if (r.errors.length) errs.push(...r.errors.map((x) => ({ ...x, msg: '[단어장] ' + x.msg })));
      vocab = r.entries;
    }
    if (errs.length) { showErrors(errBox, errs, '입력을 확인해 주세요'); return; }

    const t = Date.now();
    if (isNew) {
      const ns = { id: uid(), title, artist, lyrics, translation, youtube, vocab, isPublic, createdAt: t, updatedAt: t };
      db.songs.push(ns);
      if (!persist()) { db.songs.pop(); return; }
      closeModal();
      toast(isPublic ? '전체 곡에 올렸어요' : '노래를 추가했어요');
      location.hash = `#/song/${ns.id}`;
    } else {
      Object.assign(song, { title, artist, lyrics, translation, youtube, updatedAt: t });
      if (isOwner()) song.isPublic = isPublic;
      persist();
      closeModal();
      toast('저장했어요');
      render();
    }
  });
}

/* ---------- 단어 추가 / 수정 ---------- */
function openVocabForm(song, entry) {
  const isNew = !entry;
  const v = entry || { type: ui.filter !== 'all' ? ui.filter : 'word', term: '', reading: '', meaning: '', forms: [], note: '' };
  const m = openModal({
    title: isNew ? '단어장 항목 추가' : '단어장 항목 수정',
    body: `
      <form id="vocab-form" class="form" novalidate>
        <div class="field"><span>종류 <em>*</em></span>
          <div class="seg">${TYPE_KEYS.map((k) => `<label class="t-${k}"><input type="radio" name="type" value="${k}" ${v.type === k ? 'checked' : ''}><span>${TYPES[k].label}</span></label>`).join('')}</div>
        </div>
        <div class="row2">
          <label class="field"><span>표기 (기본형) <em>*</em></span><input name="term" class="jp" value="${esc(v.term)}" placeholder="예) 胸を打つ" autofocus></label>
          <label class="field"><span>읽기<small>히라가나</small></span><input name="reading" class="jp" value="${esc(v.reading)}" placeholder="예) むねをうつ"></label>
        </div>
        <label class="field"><span>뜻 <em>*</em></span><input name="meaning" value="${esc(v.meaning)}" placeholder="예) 감동시키다, 마음을 울리다"></label>
        <label class="field"><span>가사 속 형태<small>가사에 실제로 나온 모양 · 여러 개면 쉼표로</small></span><input name="forms" class="jp" value="${esc((v.forms || []).join(', '))}" placeholder="예) 胸を打った, 胸を打つ"></label>
        <label class="field"><span>메모<small>선택</small></span><input name="note" value="${esc(v.note)}" placeholder="예) 직역: 가슴을 치다 / 활용·뉘앙스 등"></label>
        <p class="hint">가사 속 형태를 비워 두면 표기 그대로 가사에서 찾아 표시합니다. 활용되어 나온 경우(て형, 과거형 등) 실제 모양을 적어 주세요.</p>
        <div class="form-error" hidden></div>
      </form>`,
    footer: `<button class="btn ghost" data-action="close-modal">취소</button><button class="btn primary" type="submit" form="vocab-form">${isNew ? '추가' : '저장'}</button>`,
  });

  $('#vocab-form', m).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const data = {
      type: f.type.value,
      term: pipeSafe(f.term.value),
      reading: pipeSafe(f.reading.value),
      meaning: pipeSafe(f.meaning.value),
      forms: splitForms(pipeSafe(f.forms.value)),
      note: pipeSafe(f.note.value),
    };
    const errs = [];
    if (!TYPES[data.type]) errs.push({ msg: '종류를 선택하세요.' });
    if (!data.term) errs.push({ msg: '표기를 입력하세요.' });
    if (!data.meaning) errs.push({ msg: '뜻을 입력하세요.' });
    if (errs.length) { showErrors($('.form-error', f), errs, '입력을 확인해 주세요'); return; }

    if (isNew) song.vocab.push({ id: uid(), known: false, ...data });
    else Object.assign(entry, data);
    song.updatedAt = Date.now();
    persist();
    closeModal();
    toast(isNew ? '추가했어요' : '저장했어요');
    render();
  });
}

/* ---------- 텍스트 일괄 편집 ---------- */
function openBulkEdit(song) {
  const m = openModal({
    title: '단어장 텍스트 편집',
    size: 'wide',
    body: `
      <div class="form">
        <p class="hint">한 줄에 한 항목, 칸은 <code>|</code> 로 구분합니다. <code>#</code> 으로 시작하는 줄은 무시됩니다.
          줄 순서가 곧 단어장 순서입니다. 형식이 헷갈리면 <a data-action="guide">입력 규격 보기</a></p>
        <label class="field"><textarea id="bulk-text" rows="18" class="mono" spellcheck="false">${esc(serializeVocab(liveVocab(song)))}</textarea></label>
        <div class="form-error" hidden></div>
      </div>`,
    footer: `<span class="left hint" id="bulk-count"></span><button class="btn ghost" data-action="close-modal">취소</button><button class="btn primary" data-bulk-save>저장</button>`,
  });
  const ta = $('#bulk-text', m);
  const count = $('#bulk-count', m);
  const update = () => {
    const r = parseVocab(ta.value);
    count.textContent = `항목 ${r.entries.length}개${r.errors.length ? ` · 오류 ${r.errors.length}개` : ''}`;
  };
  ta.addEventListener('input', update);
  update();
  setTimeout(() => ta.focus());

  $('[data-bulk-save]', m).addEventListener('click', () => {
    const before = liveVocab(song);
    const r = parseVocab(ta.value, before);
    if (r.errors.length) { showErrors($('.form-error', m), r.errors, `${r.errors.length}개 줄에 오류가 있어 저장하지 않았어요`); return; }
    // 텍스트에서 사라진 항목은 지우지 않고 삭제 시각만 기록해서 뒤에 보관
    const t = Date.now();
    const keptIds = new Set(r.entries.map((v) => v.id));
    const removed = before.filter((v) => !keptIds.has(v.id)).map((v) => ({ ...v, deletedAt: t }));
    const alreadyDeleted = song.vocab.filter((v) => v.deletedAt);
    song.vocab = [...r.entries, ...removed, ...alreadyDeleted];
    song.updatedAt = t;
    persist();
    closeModal();
    toast(`단어장 ${r.entries.length}개 항목을 저장했어요`);
    render();
  });
}

/* ---------- 입력 규격 안내 ---------- */
function openGuide() {
  openModal({
    title: '단어장 입력 규격',
    size: 'wide',
    body: `
      <div class="guide">
        <h4>기본 형식</h4>
        <p>한 줄에 한 항목, 칸은 세로 막대 <code>|</code> 로 구분합니다.</p>
        <pre>종류 | 표기 | 읽기 | 뜻 | 가사 속 형태 | 메모</pre>

        <h4>칸 설명</h4>
        <table>
          <tr><th>칸</th><th>설명</th><th>예시</th></tr>
          <tr><td>종류 <span class="req">필수</span></td><td><code>단어</code> <code>관용구</code> <code>표현</code> <code>문법</code><br>짧게 <code>w</code> <code>i</code> <code>p</code> <code>g</code> 도 됩니다.</td><td>관용구</td></tr>
          <tr><td>표기 <span class="req">필수</span></td><td>사전에 실린 기본형. 동사·형용사는 원형으로.<br>문법은 <code>〜ても</code> 처럼 물결표를 붙여도 됩니다.</td><td class="jp">胸を打つ</td></tr>
          <tr><td>읽기</td><td>히라가나 읽기. 없으면 비워 둡니다.</td><td class="jp">むねをうつ</td></tr>
          <tr><td>뜻 <span class="req">필수</span></td><td>한국어 뜻. 여러 뜻은 쉼표로 자유롭게.</td><td>감동시키다, 마음을 울리다</td></tr>
          <tr><td>가사 속 형태</td><td>가사에 <b>실제로 나온 모양</b>. 활용형(て형·과거형·부정형 등)이면 꼭 적어 주세요. 여러 개는 쉼표 <code>,</code> 로 구분.<br>비워 두면 표기 그대로 가사에서 찾습니다.</td><td class="jp">胸を打った, 胸を打つ</td></tr>
          <tr><td>메모</td><td>직역, 품사, 뉘앙스, 접속 규칙 등 자유 메모.</td><td>직역: 가슴을 치다</td></tr>
        </table>

        <h4>규칙</h4>
        <ul>
          <li>뒤쪽의 빈 칸은 생략해도 됩니다. 중간 칸을 비우려면 <code>| |</code> 처럼 자리만 남겨 둡니다.</li>
          <li><code>#</code> 으로 시작하는 줄과 빈 줄은 무시됩니다. 메모나 구역 나누기에 쓰세요.</li>
          <li>내용 안에 <code>|</code> 자체를 써야 하면 전각 <code>｜</code> 를 씁니다.</li>
          <li>가사 하이라이트는 긴 형태부터 우선 매칭합니다. 문법처럼 짧은 형태(<code>ても</code>)는 다른 단어 안에서도 잡힐 수 있으니 필요하면 <code>溢れても</code> 처럼 앞말까지 적어 주세요.</li>
          <li>텍스트 편집으로 저장해도 같은 종류 + 같은 표기의 항목은 "외움" 표시가 유지됩니다.</li>
        </ul>

        <h4>종류 고르는 기준</h4>
        <table>
          <tr><td>단어</td><td>명사·동사·형용사·부사 등 낱말 하나</td><td class="jp">夢 / 溢れる / 儚い</td></tr>
          <tr><td>관용구</td><td>단어의 뜻을 합쳐도 전체 뜻이 안 나오는 굳은 표현</td><td class="jp">胸を打つ / 目を奪われる</td></tr>
          <tr><td>표현</td><td>뜻은 그대로지만 덩어리로 외우면 좋은 말투·구절</td><td class="jp">どうしようもない / 歩き出す</td></tr>
          <tr><td>문법</td><td>문형·조사·어미 등 접속 규칙이 있는 것</td><td class="jp">〜ても / 〜ながら / 〜ように</td></tr>
        </table>

        <h4>예시</h4>
        <pre># 1절
단어 | 夜空 | よぞら | 밤하늘
단어 | 数える | かぞえる | 세다 | 数えて
표현 | どうしようもない | | 어찌할 도리가 없다
w | 抱く | いだく | (마음에) 품다 | 抱いて | だく로도 읽음

# 후렴
관용구 | 胸を打つ | むねをうつ | 감동시키다 | 胸を打つ | 직역: 가슴을 치다
g | 〜ても | | ~해도, ~하더라도 | ても | 동사 て형 + も</pre>
      </div>`,
    footer: '<button class="btn primary" data-action="close-modal">확인</button>',
  });
}

/* ---------- 백업 ---------- */
function openBackup() {
  const total = liveSongs().reduce((n, s) => n + liveVocab(s).length, 0);
  const m = openModal({
    title: '백업 / 복원',
    body: `
      <div class="backup-box">
        <p class="hint">데이터는 이 브라우저의 localStorage에 자동 저장됩니다. 브라우저 데이터를 지우거나 다른 브라우저·PC에서 열면 보이지 않으니, 가끔 파일로 내보내 두세요.</p>
        <div class="backup-card">
          <h4>내보내기</h4>
          <p>노래 ${liveSongs().length}곡 · 단어장 ${total}개 항목을 JSON 파일로 저장합니다.</p>
          <div class="row"><button class="btn primary" data-export>${ICON.down}JSON 내보내기</button></div>
        </div>
        <div class="backup-card">
          <h4>가져오기</h4>
          <p>내보낸 JSON 파일을 불러옵니다.</p>
          <div class="row" style="margin-bottom:12px">
            <label class="radio"><input type="radio" name="imode" value="merge" checked>합치기 (같은 노래는 파일 내용으로 갱신)</label>
            <label class="radio"><input type="radio" name="imode" value="replace">전부 덮어쓰기</label>
          </div>
          <div class="row">
            <input type="file" accept=".json,application/json" data-import-file hidden>
            <button class="btn outline" data-import>${ICON.up}파일 선택</button>
          </div>
        </div>
      </div>`,
    footer: '<button class="btn ghost" data-action="close-modal">닫기</button>',
  });

  $('[data-export]', m).addEventListener('click', () => {
    const songs = db.songs.filter(isMine).map(({ owner, isPublic, ...rest }) => rest);
    const blob = new Blob([JSON.stringify({ ...db, songs, exportedAt: new Date().toISOString() }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = `jpop-vocab-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('파일로 내보냈어요');
  });

  const fileInput = $('[data-import-file]', m);
  $('[data-import]', m).addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    let data;
    try {
      data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.songs)) throw new Error('songs 배열이 없습니다');
      data.songs = data.songs.map(normalizeSong);
    } catch (e) {
      toast('가져오기 실패: ' + e.message, 'error');
      fileInput.value = '';
      return;
    }
    const mode = $('input[name="imode"]:checked', m).value;
    const apply = () => {
      const t = Date.now();
      if (mode === 'replace') {
        // 파일에 없는 기존 노래는 지우지 않고 삭제 표시만 한다
        const incoming = new Set(data.songs.map((s) => s.id));
        for (const s of db.songs) {
          if (isMine(s) && !s.isPublic && !s.deletedAt && !incoming.has(s.id)) { s.deletedAt = t; s.updatedAt = t; }
        }
      }
      for (const s of data.songs) {
        s.updatedAt = Math.max(s.updatedAt, t); // 가져온 노래도 다시 저장되도록
        const i = db.songs.findIndex((x) => x.id === s.id);
        if (i >= 0 && !isMine(db.songs[i])) s.id = uid(); // 전체 곡과 id가 겹치면 새 곡으로
        const j = db.songs.findIndex((x) => x.id === s.id);
        if (j >= 0) { s.isPublic = db.songs[j].isPublic; db.songs[j] = s; } else db.songs.push(s);
      }
      persist();
      closeModal();
      toast(`${data.songs.length}곡을 가져왔어요`);
      render();
    };
    if (mode === 'replace') confirmDialog(`현재 노래 ${liveSongs().length}곡을 모두 지우고 파일 내용(${data.songs.length}곡)으로 바꿉니다.`, apply, '덮어쓰기');
    else apply();
    fileInput.value = '';
  });
}

// id는 HTML 속성과 주소(#/song/id)에 그대로 들어가므로 안전한 글자만 허용
function safeId(id) {
  return /^[\w-]{1,40}$/.test(String(id ?? '')) ? String(id) : uid();
}

function normalizeSong(s) {
  if (!s || typeof s !== 'object') throw new Error('잘못된 노래 데이터');
  const t = Date.now();
  return {
    id: safeId(s.id),
    title: String(s.title || '').trim() || '(제목 없음)',
    artist: String(s.artist || '').trim() || '(가수 없음)',
    lyrics: String(s.lyrics || ''),
    translation: String(s.translation || ''),
    youtube: String(s.youtube || ''),
    createdAt: Number(s.createdAt) || t,
    updatedAt: Number(s.updatedAt) || t,
    deletedAt: Number(s.deletedAt) || null,
    vocab: (Array.isArray(s.vocab) ? s.vocab : []).filter((v) => v && TYPE_KEYS.includes(v.type) && v.term && v.meaning).map((v) => ({
      id: safeId(v.id),
      type: v.type,
      term: String(v.term),
      reading: String(v.reading || ''),
      meaning: String(v.meaning),
      forms: Array.isArray(v.forms) ? v.forms.map(String) : splitForms(v.forms),
      note: String(v.note || ''),
      known: !!v.known,
      deletedAt: Number(v.deletedAt) || null,
    })),
  };
}

/* ---------- 전체 곡을 내 노래로 복사 (외움 표시는 그대로 가져감) ---------- */
function copySong(song) {
  const myCount = liveSongs().filter(isMine).length;
  if (!isOwner() && myCount >= SONG_LIMIT) { toast(`곡은 계정당 ${SONG_LIMIT}곡까지예요`, 'error'); return; }
  const t = Date.now();
  const ns = normalizeSong({ ...song, id: uid(), createdAt: t, updatedAt: t, deletedAt: null,
    vocab: liveVocab(song).map((v) => ({ ...v, id: uid() })) });
  db.songs.push(ns);
  if (!persist()) { db.songs.pop(); return; }
  toast('내 노래에 담았어요. 이제 직접 고칠 수 있어요');
  location.hash = `#/song/${ns.id}`;
}

/* ---------- 예시 곡 (직접 지은 가사) ---------- */
function addSampleSong() {
  const t = Date.now();
  const lyrics = [
    '夜空に浮かぶ星を数えて',
    '君の名前をそっと呼んだ',
    'どうしようもない想いを抱いて',
    '明日へ向かって歩き出す',
    '',
    '涙が溢れても 振り返らない',
    '胸を打つあの言葉を',
    '今も覚えているよ',
  ].join('\n');
  const vocabText = [
    '단어 | 夜空 | よぞら | 밤하늘',
    '단어 | 浮かぶ | うかぶ | (하늘·물 위에) 뜨다, 떠오르다',
    '단어 | 数える | かぞえる | 세다 | 数えて',
    '단어 | 想い | おもい | 마음, 그리움 | | 思い보다 감정적인 뉘앙스',
    '표현 | どうしようもない | | 어찌할 도리가 없다',
    '단어 | 抱く | いだく | (마음에) 품다 | 抱いて | だく로도 읽음',
    '표현 | 歩き出す | あるきだす | 걷기 시작하다 | | ます형 + 出す = ~하기 시작하다',
    '단어 | 溢れる | あふれる | 넘치다, 넘쳐흐르다 | 溢れ',
    '문법 | 〜ても | | ~해도, ~하더라도 | ても | 동사 て형 + も',
    '단어 | 振り返る | ふりかえる | 뒤돌아보다 | 振り返らない',
    '관용구 | 胸を打つ | むねをうつ | 감동시키다, 마음을 울리다 | | 직역: 가슴을 치다',
  ].join('\n');
  const song = { id: uid(), title: '星の約束', artist: '예시 곡', lyrics, youtube: '', vocab: parseVocab(vocabText).entries, createdAt: t, updatedAt: t };
  db.songs.push(song);
  persist();
  location.hash = `#/song/${song.id}`;
}

/* =========================================================
 * 토스트
 * ======================================================= */
function toast(msg, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  $('#toast-root').appendChild(el);
  setTimeout(() => el.remove(), kind === 'error' ? 4000 : 2200);
}

/* =========================================================
 * 이벤트
 * ======================================================= */
document.addEventListener('click', (e) => {
  const mark = e.target.closest('.lyrics:not(.plain) .hl');
  if (mark) {
    // 좁은 화면은 단어장이 가사 아래에 있어 이동하면 흐름이 끊기므로 시트로 보여줌
    if (matchMedia('(max-width: 1000px)').matches) openWordSheet(mark.dataset.vid);
    else focusCard(mark.dataset.vid);
    return;
  }

  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id, vid } = el.dataset;
  const song = id ? getSong(id) : null;
  const entry = song && vid ? liveVocab(song).find((v) => v.id === vid) : null;
  const editable = song && isMine(song);

  switch (action) {
    case 'close-modal': closeModal(); break;
    case 'login': login(); break;
    case 'account-menu': openAccountMenu(); break;
    case 'share': openShare(); break;
    case 'inbox': openInbox(); break;
    case 'retry-save': saveChain = saveChain.then(cloudSave); setSync('saving'); break;
    case 'play-yt': playYouTube(el); break;
    case 'guide': openGuide(); break;
    case 'backup': openBackup(); break;
    case 'add-song': openSongForm(); break;
    case 'add-public-song': if (isOwner()) openSongForm(null, { isPublic: true }); break;
    case 'copy-song': if (song) copySong(song); break;
    case 'sample-song': addSampleSong(); break;
    case 'edit-song': if (editable) openSongForm(song); break;
    case 'delete-song':
      if (editable) confirmDialog(`<b class="jp">${esc(song.title)}</b><br>노래와 단어장 ${liveVocab(song).length}개 항목을 삭제할까요?${song.isPublic ? '<br>전체 곡이라 모든 계정에서 사라져요.' : ''}`, () => {
        song.deletedAt = Date.now();
        song.updatedAt = song.deletedAt;
        persist();
        toast('노래를 삭제했어요');
        location.hash = '#/';
      });
      break;
    case 'add-vocab': if (editable) openVocabForm(song); break;
    case 'edit-vocab': if (editable && entry) openVocabForm(song, entry); break;
    case 'delete-vocab':
      if (editable && entry) confirmDialog(`<b class="jp">${esc(entry.term)}</b> 항목을 삭제할까요?`, () => {
        entry.deletedAt = Date.now();
        song.updatedAt = entry.deletedAt;
        persist();
        render();
      });
      break;
    case 'toggle-known':
      if (entry) { entry.known = !entry.known; song.updatedAt = Date.now(); persist(); render(); }
      break;
    case 'bulk-edit': if (editable) openBulkEdit(song); break;
    case 'study': if (song) openStudy(song); break;
    case 'filter': ui.filter = el.dataset.type; saveUI(); render(); break;
    case 'reveal':
      if (el.closest('.hide-meaning')) el.classList.toggle('revealed');
      break;
    case 'reveal-tr':
      if (el.closest('.hide-tr')) el.classList.toggle('revealed');
      break;
  }
});

document.addEventListener('change', (e) => {
  const key = e.target.dataset && e.target.dataset.toggle;
  if (!key) return;
  ui[key] = e.target.checked;
  saveUI();
  render();
});

// 단어 카드 hover → 가사 속 위치 강조
app.addEventListener('mouseover', (e) => {
  const card = e.target.closest('.vcard');
  const prev = app.dataset.linked;
  const next = card ? card.dataset.vid : '';
  if (prev === next) return;
  if (prev) $$(`.hl[data-vid="${prev}"]`, app).forEach((x) => x.classList.remove('linked'));
  if (next) $$(`.hl[data-vid="${next}"]`, app).forEach((x) => x.classList.add('linked'));
  app.dataset.linked = next;
});

function openWordSheet(vid) {
  const r = route();
  const song = r.name === 'song' ? getSong(r.id) : null;
  const v = song && liveVocab(song).find((x) => x.id === vid);
  if (!v) return;
  const forms = (v.forms || []).join(', ');
  const m = openModal({
    title: TYPES[v.type].label,
    sheet: true,
    body: `
      <div class="sheet-term">${esc(v.term)}</div>
      ${v.reading ? `<div class="sheet-reading">${esc(v.reading)}</div>` : ''}
      <div class="sheet-meaning">${esc(v.meaning)}</div>
      ${forms ? `<div class="sheet-sub"><b>가사 속</b><span class="jp">${esc(forms)}</span></div>` : ''}
      ${v.note ? `<div class="sheet-sub"><b>메모</b>${esc(v.note)}</div>` : ''}`,
    footer: `<button class="btn outline left" data-sheet-known>${v.known ? '외움 해제' : '외움 표시'}</button>
             <button class="btn ghost" data-sheet-card>카드로 이동</button>
             <button class="btn primary" data-action="close-modal">닫기</button>`,
  });
  $('[data-sheet-known]', m).addEventListener('click', () => {
    v.known = !v.known;
    song.updatedAt = Date.now();
    persist();
    closeModal();
    render();
    toast(v.known ? '외움으로 표시했어요' : '외움 표시를 해제했어요');
  });
  $('[data-sheet-card]', m).addEventListener('click', () => { closeModal(); focusCard(vid); });
}

function focusCard(vid, retried = false) {
  const card = document.getElementById('v-' + vid);
  if (!card) {
    if (retried) return;
    // 필터/숨김 때문에 안 보이면 해제 후 다시 시도
    ui.filter = 'all';
    ui.hideKnown = false;
    saveUI();
    render();
    return requestAnimationFrame(() => focusCard(vid, true));
  }
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  card.classList.remove('flash');
  void card.offsetWidth;
  card.classList.add('flash');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalRoot.children.length) { closeModal(); return; }
  if (e.key === '/' && !modalRoot.children.length && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
    e.preventDefault();
    $('#search').focus();
  }
});

// 검색 결과에서 단어 클릭 → 노래로 이동 후 해당 카드 강조
let pendingFocus = null;
app.addEventListener('click', (e) => {
  const r = e.target.closest('.result[data-focus]');
  if (r) pendingFocus = r.dataset.focus;
});

const search = $('#search');
search.addEventListener('input', () => {
  ui.query = search.value;
  if (route().name !== 'home') location.hash = '#/';
  else render();
});

window.addEventListener('hashchange', () => {
  if (route().name === 'song' && ui.query) { ui.query = ''; search.value = ''; }
  window.scrollTo(0, 0);
  render();
  if (pendingFocus) {
    const id = pendingFocus;
    pendingFocus = null;
    requestAnimationFrame(() => focusCard(id));
  }
});

// 다른 탭에서 수정했을 때 동기화 (브라우저 저장 모드일 때만)
window.addEventListener('storage', (e) => {
  if (mode === 'local' && e.key === STORAGE_KEY) { db = loadDB(); render(); }
});

// DB에 아직 저장 안 된 변경이 있으면 창 닫기 전에 경고
window.addEventListener('beforeunload', (e) => {
  if (hasUnsaved()) { e.preventDefault(); e.returnValue = ''; }
});
// 그래도 닫히면 저장 못 한 변경을 보관했다가 다음 로그인 때 다시 저장
window.addEventListener('pagehide', () => { if (hasUnsaved()) stashUnsaved(); });
// 뒤로 가기 캐시에서 돌아와 계속 실행되면 그 보관본은 쓰지 않는다 (이 창이 계속 저장함)
window.addEventListener('pageshow', (e) => { if (e.persisted && loadedFor) localStorage.removeItem(RECOVERY_KEY(loadedFor)); });

if (sb) {
  // 콜백 안에서 바로 await 하지 않도록 setTimeout으로 넘김 (supabase-js 권장 방식)
  sb.auth.onAuthStateChange((event, s) => {
    setTimeout(() => {
      if (s && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN')) {
        if (mode === 'cloud' && loadedFor === s.user.id) session = s;
        else enterCloud(s);
      } else if (s && event === 'TOKEN_REFRESHED') {
        if (mode === 'cloud' && loadedFor === s.user.id) session = s;
      } else if (!s && (mode === 'cloud' || loadingFor)) {
        leaveCloud();
      } else if (!s && restoring) {
        restoring = false; // 저장된 로그인이 만료됨
        render();
      }
    }, 0);
  });
}

render();
renderAccount();
})();
