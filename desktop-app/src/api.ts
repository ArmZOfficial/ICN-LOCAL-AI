// เรียก Open WebUI API
// ในแอป Tauri ใช้ fetch ของ plugin-http (ผ่านฝั่ง Rust) เพื่อเลี่ยงปัญหา CORS / mixed content
// ในเบราว์เซอร์ (ตอนพัฒนา) ใช้ fetch ปกติผ่าน Vite proxy
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
const http: typeof fetch = isTauri ? (tauriFetch as typeof fetch) : window.fetch.bind(window);

export interface User { id: string; name: string; email: string; role: string; token: string }
export interface Model { id: string; name: string; desc: string; vision: boolean; kind: 'chat' | 'vision' | 'ocr' }
export type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
export interface ApiMessage { role: 'system' | 'user' | 'assistant'; content: string | Part[] }

export class ApiError extends Error {
  constructor(message: string, public status = 0) { super(message); }
}

/** เติม @โดเมน ถ้าผู้ใช้พิมพ์แค่ชื่อ (Open WebUI ใช้อีเมลเป็นชื่อบัญชี) */
export function toEmail(login: string, domain: string): string {
  const v = login.trim();
  return v.includes('@') ? v : `${v}@${domain}`;
}

async function call<T>(base: string, path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string>) };
  if (init.token) headers.Authorization = `Bearer ${init.token}`;
  if (init.body && !(init.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await http(base + path, { ...init, headers });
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
  return { id: r.id, name: r.name, email: r.email, role: r.role, token: r.token };
}

export async function me(base: string, token: string): Promise<Omit<User, 'token'>> {
  return call(base, '/api/v1/auths/', { token });
}

const HIDDEN = /(embed|bge|rerank)/i;
const OCR = /ocr/i; // Typhoon OCR: ไม่ขึ้นในเมนู แอปเรียกใช้เองตอนแนบเอกสารสแกน
const VISION = /(gemma3|gemma4|qwen3\.5|qwen2\.5vl|llava|vision|-vl)/i;

interface RawModel { id: string; name?: string; info?: { meta?: { description?: string; capabilities?: { vision?: boolean } } } }

export async function listModels(base: string, token: string): Promise<Model[]> {
  const r = await call<{ data: RawModel[] }>(base, '/api/models', { token });
  return r.data
    .filter((m) => !HIDDEN.test(m.id))
    .map((m) => {
      if (OCR.test(m.id)) return { id: m.id, name: 'Typhoon OCR', desc: 'อ่านเอกสารสแกน', vision: true, kind: 'ocr' } as Model;
      const thai = /typhoon/i.test(m.id); // Typhoon 2.1 สร้างจาก gemma3 แต่อ่านรูปไม่ได้
      const vision = m.info?.meta?.capabilities?.vision ?? (!thai && VISION.test(m.id));
      const desc = m.info?.meta?.description
        || (thai ? 'ถามตอบภาษาไทย' : vision ? 'อ่านรูปภาพ สกรีนช็อต เอกสาร' : 'ถามตอบทั่วไป');
      return { id: m.id, name: m.name || m.id, desc, vision, kind: thai || !vision ? 'chat' : 'vision' } as Model;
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
  let res: Response;
  try {
    res = await http(base + '/api/chat/completions', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...body, stream: true }),
    });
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
