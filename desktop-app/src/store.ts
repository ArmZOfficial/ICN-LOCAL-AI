// ค่าที่เก็บในเครื่อง: ที่อยู่เซิร์ฟเวอร์, session, ประวัติแชต
import type { User } from './api';

export interface Settings { server: string; domain: string }
export interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  images?: string[];          // data URL ของรูปที่แนบ
  files?: { id: string; name: string }[];
  model?: string;
  modelName?: string;
  steps?: string[];
  sources?: string[];
  vote?: 'up' | 'down';
  reported?: boolean;
  error?: string;
}
export interface Chat { id: string; title: string; updated: number; temp?: boolean; serverId?: string; messages: ChatMsg[] }

const K = { settings: 'icn.settings', session: 'icn.session', chats: 'icn.chats' };

// แอปบนคอม: ต่อไปที่เซิร์ฟเวอร์ (พอร์ต 80 ผ่าน Caddy เร็วกว่าต่อ :8080 ตรง) · เวอร์ชันเว็บ: '' = เซิร์ฟเวอร์เดียวกับหน้าเว็บ
const IS_APP = '__TAURI_INTERNALS__' in window;
const DEFAULT_SERVER = IS_APP ? 'http://icn-ai.local' : '';

export function loadSettings(): Settings {
  let s: Settings;
  try { s = { server: DEFAULT_SERVER, domain: 'icn.local', ...JSON.parse(localStorage.getItem(K.settings) || '{}') }; }
  catch { s = { server: DEFAULT_SERVER, domain: 'icn.local' }; }
  // อัปเกรดค่าเริ่มต้นเก่า (:8080 ช้ากว่าบน LAN เพราะไม่มี IPv6) → พอร์ต 80 อัตโนมัติ
  if (IS_APP && s.server === 'http://icn-ai.local:8080') s.server = DEFAULT_SERVER;
  return IS_APP ? s : { ...s, server: '' };
}
export function saveSettings(s: Settings) { localStorage.setItem(K.settings, JSON.stringify(s)); }

// "จดจำฉัน" = เก็บ token ไว้ใน localStorage, ไม่จดจำ = sessionStorage (ปิดแอปแล้วต้อง login ใหม่)
export function loadSession(): User | null {
  const raw = localStorage.getItem(K.session) ?? sessionStorage.getItem(K.session);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function saveSession(u: User, remember: boolean) {
  (remember ? localStorage : sessionStorage).setItem(K.session, JSON.stringify(u));
}
export function clearSession() { localStorage.removeItem(K.session); sessionStorage.removeItem(K.session); }

export function loadChats(userId: string): Chat[] {
  try { return JSON.parse(localStorage.getItem(`${K.chats}.${userId}`) || '[]'); } catch { return []; }
}
export function saveChats(userId: string, chats: Chat[]) {
  // ไม่เก็บรูปใหญ่ลง localStorage — เก็บเฉพาะข้อความ
  const slim = chats.slice(0, 50).map((c) => ({ ...c, messages: c.messages.map(({ images, ...m }) => ({ ...m, images: images?.length ? [] : undefined })) }));
  localStorage.setItem(`${K.chats}.${userId}`, JSON.stringify(slim));
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
