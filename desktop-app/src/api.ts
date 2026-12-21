// เรียก Open WebUI API
// ในแอป Tauri ใช้ fetch ของ plugin-http (ผ่านฝั่ง Rust) เพื่อเลี่ยงปัญหา CORS / mixed content
// ในเบราว์เซอร์ (ตอนพัฒนา) ใช้ fetch ปกติผ่าน Vite proxy
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** ชื่อเซิร์ฟเวอร์ที่โชว์ในแอป ('' = เซิร์ฟเวอร์เดียวกับหน้าเว็บ) */
export function serverLabel(base: string) {
  if (base) return base.replace(/^https?:\/\//, '').replace(/:\d+$/, '');
  return import.meta.env.DEV ? 'ทดสอบ (mock)' : location.hostname;
}

/** หน้า Open WebUI เต็ม (ตั้งค่าขั้นสูง): ในวง LAN พอร์ต 8080 · ผ่าน Tailscale HTTPS พอร์ต 8443 */
export function advancedUrl(base: string) {
  const u = new URL(base || (import.meta.env.DEV ? 'http://localhost:8787' : location.origin));
  if (!u.port || u.port === '80' || u.port === '443') u.port = u.protocol === 'https:' ? '8443' : '8080';
  return `${u.origin}/admin`;
}
// แอปติดตั้งมี Origin เป็น tauri://localhost ซึ่ง Open WebUI ปฏิเสธ (403) — บอกว่าเป็นคำขอของแอปเอง ไม่ใช่เว็บอื่นแอบส่ง
// (ต้องเปิด feature unsafe-headers ใน Cargo.toml) จากนั้นใช้ cookie login แบบเดียวกับเบราว์เซอร์
const http: typeof fetch = isTauri
  ? (url, init) => tauriFetch(url as string, { ...init, headers: { ...(init?.headers as Record<string, string>), 'Sec-Fetch-Site': 'same-origin' } })
  : window.fetch.bind(window);

/** token ว่าง = เปิดผ่านเบราว์เซอร์: Open WebUI เก็บ login ไว้ใน cookie (httpOnly) ไม่ส่ง token มาให้หน้าเว็บ */
export interface User { id: string; name: string; email: string; role: string; token: string }
export interface Model { id: string; name: string; desc: string; vision: boolean; kind: 'chat' | 'vision' | 'ocr'; suggestions?: string[] }
export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export interface ApiMessage { role: 'system' | 'user' | 'assistant'; content: string | Part[] }

export class ApiError extends Error {
  constructor(message: string, public status = 0) { super(message); }
}

/** เติม @โดเมน ถ้าผู้ใช้พิมพ์แค่ชื่อ (Open WebUI ใช้อีเมลเป็นชื่อบัญชี) */
export function toEmail(login: string, domain: string): string {
  const v = login.trim().toLowerCase();
  return v.includes('@') ? v : `${v}@${domain}`;
}

/** แสดงเป็นชื่อผู้ใช้สั้นๆ ถ้าเป็นอีเมลในโดเมนบริษัท (somchai@icn.local → somchai) */
export function loginName(email: string, domain: string): string {
  return email.toLowerCase().endsWith('@' + domain.toLowerCase()) ? email.slice(0, -(domain.length + 1)) : email;
}

/** รหัสชั่วคราวที่ผู้ดูแลออกให้ — เข้าด้วยรหัสแบบนี้ แอปจะพาไปตั้งรหัสใหม่ก่อนใช้งาน */
export const TEMP_PASSWORD = /^ICN-[A-Za-z0-9]{6}$/;

/** สุ่มรหัสชั่วคราว เช่น ICN-A23dKx (ไม่มีตัวที่สับสนง่าย 0 O 1 l I) */
export function tempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const pick = () => {
    const buf = new Uint8Array(1);
    do crypto.getRandomValues(buf); while (buf[0] >= 256 - (256 % chars.length)); // ไม่ให้บางตัวออกบ่อยกว่า
    return chars[buf[0] % chars.length];
  };
  for (;;) {
    const s = Array.from({ length: 6 }, pick).join('');
    if (/[A-Z]/.test(s) && /[a-z]/.test(s) && /[2-9]/.test(s)) return 'ICN-' + s;
  }
}

let renewing: Promise<boolean> | null = null;

/** cookie login อายุแค่ 15 นาที — ขอใบใหม่จากเซิร์ฟเวอร์ */
function renewSession(base: string): Promise<boolean> {
  // ทุกแท็บต้องใช้ request_id เดียวกัน ไม่งั้นต่ออายุพร้อมกันแล้วเซิร์ฟเวอร์ถือว่า cookie ถูกขโมยและตัด session
  let id = localStorage.getItem('icn.renewId');
  if (!id) {
    // ไม่ใช้ crypto.randomUUID เพราะเบราว์เซอร์ไม่มีให้บน http://
    const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    id = hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
    localStorage.setItem('icn.renewId', id);
  }
  renewing ??= http(base + '/api/v1/auths/sessions/refresh/browser', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ request_id: id }),
  }).then((r) => r.ok, () => false).finally(() => { renewing = null; });
  return renewing;
}

/** เรียก API ในนามผู้ใช้: มี token ส่งเป็น Bearer · ไม่มีใช้ cookie และต่ออายุให้เองเมื่อหมด */
async function authed(base: string, path: string, init: RequestInit, token: string | undefined): Promise<Response> {
  const headers = { ...(init.headers as Record<string, string>) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const go = () => http(base + path, { ...init, headers });
  const res = await go();
  return res.status === 401 && !token && await renewSession(base) ? go() : res;
}

async function call<T>(base: string, path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (init.body && !(init.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    const { token, ...rest } = init;
    res = await ('token' in init ? authed(base, path, { ...rest, headers }, token) : http(base + path, { ...rest, headers }));
  } catch {
    throw new ApiError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ — เช็คว่าอยู่ในวง LAN ออฟฟิศ และที่อยู่เซิร์ฟเวอร์ถูกต้อง');
  }
  if (!res.ok) {
    let detail = '';
    try { detail = (await res.json()).detail ?? ''; } catch { /* ignore */ }
    if (res.status === 400 || res.status === 401) throw new ApiError(detail || 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', res.status);
    if (res.status === 403) throw new ApiError('บัญชีนี้ยังไม่ได้รับอนุมัติ ติดต่อผู้ดูแลระบบ', res.status);
    throw new ApiError(detail || `เซิร์ฟเวอร์ตอบกลับผิดพลาด (${res.status})`, res.status);
  }
  return res.json() as Promise<T>;
}

export async function ping(base: string): Promise<boolean> {
  try { const r = await http(base + '/health'); return r.ok; } catch { return false; }
}

export async function signIn(base: string, email: string, password: string): Promise<User> {
  const r = await call<{ id: string; name: string; email: string; role: string; token: string }>(
    base, '/api/v1/auths/signin', { method: 'POST', body: JSON.stringify({ email, password }) });
  if (r.role === 'pending') throw new ApiError('บัญชีนี้ยังไม่ได้รับอนุมัติ ติดต่อผู้ดูแลระบบ', 403);
  return { id: r.id, name: r.name, email: r.email, role: r.role, token: r.token ?? '' };
}

/** ยกเลิก login ที่เซิร์ฟเวอร์ด้วย ไม่งั้น cookie ยังใช้ต่อได้หลังกดออกจากระบบ */
export async function signOut(base: string, token: string): Promise<void> {
  await call(base, '/api/v1/auths/signout', { method: 'POST', token });
}

/** พนักงานเปลี่ยนรหัสของตัวเอง */
export async function changePassword(base: string, token: string, password: string, newPassword: string): Promise<void> {
  await call(base, '/api/v1/auths/update/password', { method: 'POST', token, body: JSON.stringify({ password, new_password: newPassword }) });
}

export async function me(base: string, token: string): Promise<Omit<User, 'token'>> {
  return call(base, '/api/v1/auths/', { token });
}

const HIDDEN = /(embed|bge|rerank)/i;
const OCR = /ocr/i; // Typhoon OCR: ไม่ขึ้นในเมนู แอปเรียกใช้เองตอนแนบเอกสารสแกน
const VISION = /(gemma3|gemma4|qwen3\.5|qwen2\.5vl|llava|vision|-vl)/i;

interface RawModel { id: string; name?: string; info?: { meta?: { description?: string; capabilities?: { vision?: boolean }; suggestion_prompts?: { content?: string }[] | null } } }

export async function listModels(base: string, token: string): Promise<Model[]> {
  const r = await call<{ data?: RawModel[] }>(base, '/api/models', { token });
  return (r.data ?? [])
    .filter((m) => m?.id && !HIDDEN.test(m.id))
    .map((m) => {
      if (OCR.test(m.id)) return { id: m.id, name: 'Typhoon OCR', desc: 'อ่านเอกสารสแกน', vision: true, kind: 'ocr' } as Model;
      const thai = /typhoon/i.test(m.id); // Typhoon 2.1 สร้างจาก gemma3 แต่อ่านรูปไม่ได้
      const vision = m.info?.meta?.capabilities?.vision ?? (!thai && VISION.test(m.id));
      const desc = m.info?.meta?.description
        || (thai ? 'ถามตอบภาษาไทย' : vision ? 'อ่านรูปภาพ สกรีนช็อต เอกสาร' : 'ถามตอบทั่วไป');
      const suggestions = (m.info?.meta?.suggestion_prompts ?? []).map((p) => p.content?.trim() ?? '').filter(Boolean);
      return { id: m.id, name: m.name || m.id, desc, vision, kind: thai || !vision ? 'chat' : 'vision', suggestions } as Model;
    })
    // ผู้ช่วยที่ผู้ดูแลสร้างเอง (มีคำอธิบาย) ขึ้นก่อน
    .sort((a, b) => Number(/ICONNEX/i.test(b.name)) - Number(/ICONNEX/i.test(a.name)));
}

export async function uploadFile(base: string, token: string, file: File): Promise<{ id: string; filename: string }> {
  const fd = new FormData();
  fd.append('file', file);
  return call(base, '/api/v1/files/', { method: 'POST', body: fd, token });
}

export interface StreamHandlers {
  onDelta: (text: string) => void;
  onSources?: (names: string[]) => void;
}

/** ส่งคำถามแบบ streaming (รูปแบบเดียวกับ OpenAI) */
export async function streamChat(
  base: string, token: string,
  body: { model: string; messages: ApiMessage[]; files?: { type: 'file'; id: string }[]; params?: Record<string, number | string> },
  h: StreamHandlers, signal?: AbortSignal,
): Promise<void> {
  // เซิร์ฟเวอร์ค้าง (RAM เต็ม) = ไม่มีข้อมูลมาเลย: ตัดทิ้งหลัง 2 นาทีเงียบ แทนการหมุนรอไม่จบ
  const own = new AbortController();
  let stalled = false;
  const onAbort = () => own.abort();
  signal?.addEventListener('abort', onAbort);
  let timer = 0;
  const kick = () => { clearTimeout(timer); timer = window.setTimeout(() => { stalled = true; own.abort(); }, STALL_MS); };
  kick();
  if (signal?.aborted) own.abort();
  const stallErr = () => new ApiError('เซิร์ฟเวอร์ไม่ตอบนานเกินไป (อาจมีคนใช้งานหนักอยู่) ลองส่งใหม่อีกครั้ง');
  try {
    await readStream(base, token, body, h, own.signal, kick);
    if (stalled) throw stallErr(); // ตัดตอนกำลังเชื่อมต่อ: readStream คืนค่าเงียบๆ
  } catch (e) {
    if (stalled) throw stallErr();
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

const STALL_MS = 120_000;

async function readStream(
  base: string, token: string,
  body: Parameters<typeof streamChat>[2],
  h: StreamHandlers, signal: AbortSignal, kick: () => void,
): Promise<void> {
  let res: Response;
  try {
    res = await authed(base, '/api/chat/completions', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, stream: true }),
    }, token);
  } catch (e) {
    if (signal?.aborted) return;
    throw new ApiError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
  }
  if (!res.ok || !res.body) throw new ApiError(`ส่งคำถามไม่สำเร็จ (${res.status})`, res.status);

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    kick();
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const j = JSON.parse(data);
        if (Array.isArray(j.sources) && h.onSources) h.onSources(sourceNames(j.sources));
        const t = j.choices?.[0]?.delta?.content;
        if (t) h.onDelta(t);
      } catch { /* บรรทัดไม่สมบูรณ์ ข้าม */ }
    }
  }
}

interface RawSource { source?: { name?: string }; metadata?: { name?: string; source?: string; page?: number }[] }

function sourceNames(src: RawSource[]): string[] {
  const out = new Set<string>();
  for (const s of src) {
    const metas = s.metadata ?? [];
    if (metas.length === 0 && s.source?.name) out.add(s.source.name);
    for (const m of metas) {
      const n = m.name || m.source || s.source?.name;
      if (n) out.add(m.page != null ? `${n} · หน้า ${m.page + 1}` : n);
    }
  }
  return [...out].slice(0, 6);
}

/** ส่งคำตอบที่ถูกกด 👎 ให้ผู้ดูแล (ไปโผล่ใน Admin Panel → Evaluations ของ Open WebUI) */
export async function sendFeedback(base: string, token: string, f: {
  modelId: string; chatId: string; messageId: string; question: string; answer: string;
}): Promise<void> {
  await call(base, '/api/v1/evaluations/feedback', {
    method: 'POST', token,
    body: JSON.stringify({
      type: 'rating',
      data: { rating: -1, model_id: f.modelId, reason: 'ส่งจากแอป ICONNEX AI', comment: `คำถาม: ${f.question}\n\nคำตอบของ AI: ${f.answer}` },
      meta: { chat_id: f.chatId, message_id: f.messageId, source: 'iconnex-desktop' },
    }),
  });
}


// ---------------- หลังบ้าน (เฉพาะ admin) ----------------
// อ้างอิง routers ของ Open WebUI: users.py, auths.py, knowledge.py, evaluations.py

export type Role = 'admin' | 'user' | 'pending';
export interface AdminUser { id: string; name: string; email: string; role: Role; last_active_at?: number; created_at?: number }

export async function adminListUsers(base: string, token: string, page = 1): Promise<{ users: AdminUser[]; total: number }> {
  const r = await call<{ users: AdminUser[]; total: number } | AdminUser[]>(base, `/api/v1/users/?page=${page}`, { token });
  return Array.isArray(r) ? { users: r, total: r.length } : r; // รุ่นเก่าคืนเป็น list
}
export async function adminAddUser(base: string, token: string, u: { name: string; email: string; password: string; role: Role }) {
  return call<AdminUser>(base, '/api/v1/auths/add', { method: 'POST', token, body: JSON.stringify(u) });
}
export async function adminUpdateUser(base: string, token: string, id: string, f: { role?: Role; name?: string; email?: string; password?: string }) {
  return call<AdminUser>(base, `/api/v1/users/${encodeURIComponent(id)}/update`, { method: 'POST', token, body: JSON.stringify(f) });
}
export async function adminDeleteUser(base: string, token: string, id: string) {
  return call<boolean>(base, `/api/v1/users/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

export interface Knowledge { id: string; name: string; description: string; file_count?: number; updated_at?: number }
export interface KFile { id: string; filename: string; meta?: { name?: string; size?: number }; updated_at?: number; created_at?: number }

export async function listKnowledge(base: string, token: string): Promise<Knowledge[]> {
  const r = await call<{ items: Knowledge[] } | Knowledge[]>(base, '/api/v1/knowledge/', { token });
  return Array.isArray(r) ? r : r.items;
}
export async function createKnowledge(base: string, token: string, name: string, description: string) {
  return call<Knowledge>(base, '/api/v1/knowledge/create', { method: 'POST', token, body: JSON.stringify({ name, description }) });
}
export async function listKnowledgeFiles(base: string, token: string, id: string): Promise<KFile[]> {
  const r = await call<{ items: KFile[] }>(base, `/api/v1/knowledge/${encodeURIComponent(id)}/files?limit=200`, { token });
  return r.items;
}
export async function addKnowledgeFile(base: string, token: string, id: string, fileId: string) {
  return call(base, `/api/v1/knowledge/${encodeURIComponent(id)}/file/add`, { method: 'POST', token, body: JSON.stringify({ file_id: fileId }) });
}
export async function removeKnowledgeFile(base: string, token: string, id: string, fileId: string) {
  return call(base, `/api/v1/knowledge/${encodeURIComponent(id)}/file/remove`, { method: 'POST', token, body: JSON.stringify({ file_id: fileId }) });
}

export interface Feedback {
  id: string; user_id: string; created_at: number;
  data?: { rating?: number | string; model_id?: string; reason?: string; comment?: string; resolved?: boolean };
  meta?: Record<string, unknown>;
  user?: { name?: string; email?: string };
}
export async function listFeedback(base: string, token: string, page = 1): Promise<{ items: Feedback[]; total: number }> {
  return call(base, `/api/v1/evaluations/feedbacks/list?page=${page}&order_by=created_at&direction=desc`, { token });
}
export async function updateFeedback(base: string, token: string, f: Feedback) {
  return call<Feedback>(base, `/api/v1/evaluations/feedback/${encodeURIComponent(f.id)}`, {
    method: 'POST', token, body: JSON.stringify({ type: 'rating', data: f.data, meta: f.meta }),
  });
}
export async function deleteFeedback(base: string, token: string, id: string) {
  return call(base, `/api/v1/evaluations/feedback/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}

// ---------- แชตบนเซิร์ฟเวอร์ (ใช้เรียนรู้คำถามของคนในบริษัท) ----------

export interface ServerChatMessage { id: string; role: 'user' | 'assistant'; content: string; timestamp: number; model?: string }

/** บันทึก/อัปเดตแชตไว้ที่ Open WebUI (รูปแบบเดียวกับหน้าเว็บ Open WebUI — เปิดดูในนั้นได้ด้วย) คืน id บนเซิร์ฟเวอร์ */
export async function saveServerChat(base: string, token: string, serverId: string | undefined,
  c: { title: string; model?: string; messages: ServerChatMessage[] }): Promise<string> {
  const map: Record<string, unknown> = {};
  c.messages.forEach((m, i) => {
    map[m.id] = { ...m, parentId: i ? c.messages[i - 1].id : null, childrenIds: c.messages[i + 1] ? [c.messages[i + 1].id] : [], models: c.model ? [c.model] : [] };
  });
  const chat = {
    title: c.title, models: c.model ? [c.model] : [], messages: c.messages,
    history: { messages: map, currentId: c.messages[c.messages.length - 1]?.id ?? null },
    timestamp: Date.now(),
  };
  const r = await call<{ id: string }>(base, serverId ? `/api/v1/chats/${serverId}` : '/api/v1/chats/new', { method: 'POST', token, body: JSON.stringify({ chat }) });
  return r.id;
}

/** ลบแชตที่เซิร์ฟเวอร์ (ไม่มีอยู่แล้ว = สำเร็จ) */
export async function deleteServerChat(base: string, token: string, serverId: string): Promise<void> {
  try { await call(base, `/api/v1/chats/${encodeURIComponent(serverId)}`, { method: 'DELETE', token }); }
  catch (e) { if (!(e instanceof ApiError && e.status === 404)) throw e; }
}

export interface AdminChat { id: string; user_id: string; updated_at: number; chat: { messages?: { role: string; content: unknown; timestamp?: number }[] } }
/** แชตของทุกคน (เฉพาะผู้ดูแล) */
export const adminAllChats = (base: string, token: string) => call<AdminChat[]>(base, '/api/v1/chats/all/db', { token });

// ---------- คำถามแนะนำ (เก็บใน suggestion_prompts ของผู้ช่วย — พนักงานทุกคนเห็น) ----------

export interface WorkspaceModel { id: string; name: string; base_model_id?: string | null; meta: Record<string, unknown> & { suggestion_prompts?: { content: string; title?: string[] }[] | null; icn_answered?: string[] }; params: Record<string, unknown>; access_grants?: unknown[]; is_active?: boolean }

/** ผู้ช่วยที่สร้างใน Workspace (เช่น ผู้ช่วย ICONNEX) — โมเดลพื้นฐานจาก Ollama คืน null */
export async function getWorkspaceModel(base: string, token: string, id: string): Promise<WorkspaceModel | null> {
  try { return await call<WorkspaceModel | null>(base, `/api/v1/models/model?id=${encodeURIComponent(id)}`, { token }); }
  catch (e) { if (e instanceof ApiError && (e.status === 401 || e.status === 404)) return null; throw e; }
}
export async function updateWorkspaceModel(base: string, token: string, m: WorkspaceModel): Promise<void> {
  const { id, name, base_model_id, meta, params, access_grants, is_active } = m;
  await call(base, '/api/v1/models/model/update', { method: 'POST', token, body: JSON.stringify({ id, name, base_model_id, meta, params, access_grants, is_active }) });
}
