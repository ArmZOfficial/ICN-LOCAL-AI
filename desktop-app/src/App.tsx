import { useEffect, useMemo, useRef, useState } from 'react';
import * as api from './api';
import type { ApiMessage, Model, Part, User } from './api';
import {
  clearSession, loadChats, loadSession, loadSettings, saveChats, saveSession, uid,
  type Chat, type ChatMsg, type Settings,
} from './store';
import { Login } from './Login';
import { Composer, type Attachments } from './Composer';
import { AssistantMessage, UserMessage } from './Message';
import { Brand, Orb } from './Orb';
import { Admin, ConfirmButton } from './Admin';
import { FirstPassword } from './FirstPassword';
import { ThemeSwitch, useTheme, type ThemePref } from './theme';
import * as ocr from './ocr';
import { Dots, Gear, Logout, Plus, Search, Menu } from './icons';

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [user, setUser] = useState<User | null>(loadSession);
  const [theme, setTheme] = useTheme();
  // เข้าด้วยรหัสชั่วคราว ICN-xxxxxx → ต้องตั้งรหัสใหม่ก่อน (ยังไม่จำการเข้าระบบไว้จนกว่าจะตั้งเสร็จ)
  const [firstLogin, setFirstLogin] = useState<{ user: User; remember: boolean; tempPw: string } | null>(null);
  if (firstLogin) {
    return <FirstPassword base={settings.server} user={firstLogin.user} tempPw={firstLogin.tempPw}
      onDone={(u) => { saveSession(u, firstLogin.remember); setUser(u); setFirstLogin(null); }}
      onCancel={() => setFirstLogin(null)} />;
  }
  if (!user) {
    return <Login theme={theme} onTheme={setTheme} settings={settings} onSettings={setSettings}
      onLogin={(u, remember, tempPw) => { if (tempPw) setFirstLogin({ user: u, remember, tempPw }); else { saveSession(u, remember); setUser(u); } }} />;
  }
  return <Workspace key={user.id} theme={theme} onTheme={setTheme} settings={settings} user={user} onLogout={() => { api.signOut(settings.server, user.token).catch(() => { /* ออฟไลน์ก็ยังออกจากหน้านี้ได้ */ }); clearSession(); setUser(null); }} />;
}

const SUGGESTIONS = [
  'เย็นนี้กินอะไรดี แนะนำ 5 เมนูง่ายๆ',
  'ช่วยร่างข้อความหรือแปลภาษาให้หน่อย',
  'สรุปแพ็กเกจของบริษัทให้หน่อย',
  'อ่านเอกสารที่แนบแล้วสรุปให้',
];
const HISTORY_LIMIT = 10; // ส่งประวัติย้อนหลังไม่เกิน 10 ข้อความ (เครื่อง RAM 8 GB)
const IMAGE_PROMPT = 'อธิบายทุกอย่างที่เห็นในรูปนี้อย่างละเอียด รวมถึงข้อความ ตัวเลข ตาราง และโลโก้ ให้ครบถ้วนและตรงตามรูป';
// โมเดล 4B เห็นคำสั่งไทยรอบคำถาม (system prompt + RAG template) แล้วตอบไทย แม้ผู้ใช้พิมพ์แค่ "hello"
// จึงกำกับภาษาไว้ท้ายคำถามที่ส่ง (ไม่โชว์ในแชต) ยกเว้นสั่งแปล ให้ตอบเป็นภาษาปลายทางเอง
const isEnglish = (t = '') => /[A-Za-z]/.test(t) && !/[\u0E00-\u0E7F]/.test(t) && !/translat|\bthai\b/i.test(t);
const EN_HINT = '\n\n(The user wrote in English. Reply in English, unless they ask you to translate into another language.)';

/** ตัวอักษรแรกของชื่อ (ไม่ตัดสระ/วรรณยุกต์ไทยครึ่งตัว) */
function initial(name: string) {
  const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
  return [...seg.segment(name.trim())][0]?.segment ?? '?';
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'สวัสดีตอนเช้า' : h < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น';
}

function Workspace({ settings, user, onLogout, theme, onTheme }: {
  settings: Settings; user: User; onLogout: () => void; theme: ThemePref; onTheme: (t: ThemePref) => void;
}) {
  const base = settings.server;
  const [models, setModels] = useState<Model[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelId, setModelId] = useState(() => localStorage.getItem('icn.model') || '');
  const [auto, setAuto] = useState(() => localStorage.getItem('icn.auto') !== '0');
  const [temp, setTemp] = useState(false);
  const [chats, setChats] = useState<Chat[]>(() => loadChats(user.id));
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const [q, setQ] = useState('');
  const [view, setView] = useState<'chat' | 'admin'>('chat');
  const isAdmin = user.role === 'admin';
  const [err, setErr] = useState('');
  const [prefill, setPrefill] = useState<{ text: string; n: number }>();
  const abort = useRef<AbortController | null>(null);
  const [ocrModel, setOcrModel] = useState<Model | null>(null);
  const modelsReq = useRef<Promise<{ chat: Model[]; ocr: Model | null } | null> | null>(null);
  const modelsRef = useRef<Model[]>([]);
  const scans = useRef(new Map<string, File[]>()); // PDF สแกนที่รอ OCR (ต่อข้อความ)
  const dirty = useRef(new Set<string>()); // แชตที่ต้องบันทึกขึ้นเซิร์ฟเวอร์

  // บันทึกแชตไว้ที่เซิร์ฟเวอร์บริษัทหลังตอบเสร็จ (แชตชั่วคราวไม่บันทึก) — ผู้ดูแลใช้ดูว่าคนในบริษัทถามอะไรบ่อย
  useEffect(() => {
    if (busy || !dirty.current.size) return;
    const ids = [...dirty.current]; dirty.current.clear();
    for (const id of ids) {
      const c = chats.find((x) => x.id === id);
      if (!c || c.temp) continue;
      const messages = c.messages.filter((m) => m.text && !m.error).map((m) => ({
        id: m.id, role: m.role, content: m.text, timestamp: Math.floor(c.updated / 1000), ...(m.model ? { model: m.model } : {}),
      }));
      if (!messages.length) continue;
      api.saveServerChat(base, user.token, c.serverId, { title: c.title, model: messages.find((m) => m.model)?.model, messages })
        .then((sid) => { if (sid !== c.serverId) setChats((cs) => cs.map((x) => (x.id === id ? { ...x, serverId: sid } : x))); })
        .catch(() => { /* ไม่มีเน็ตถึงเซิร์ฟเวอร์ก็ไม่เป็นไร แชตยังอยู่ในเครื่อง */ });
    }
  }, [busy, chats, base, user.token]);
  const scroller = useRef<HTMLDivElement>(null);

  const current = chats.find((c) => c.id === currentId) ?? null;

  // โหลดรายชื่อผู้ช่วย (แชร์คำขอเดียวกันถ้าเรียกซ้อน) — เลือกผู้ช่วยหลัก (ICONNEX) ให้อัตโนมัติ, token หมดอายุ (401) กลับไปหน้า login
  function loadModels(silent = false): Promise<{ chat: Model[]; ocr: Model | null } | null> {
    if (modelsReq.current) return modelsReq.current;
    setModelsLoading(true);
    const req = api.listModels(base, user.token).then((ms) => {
      const chat = ms.filter((m) => m.kind !== 'ocr');
      const ocrFound = ms.find((m) => m.kind === 'ocr') ?? null;
      const preferred = chat.find((m) => /ICONNEX/i.test(m.name) || m.id === 'icn-assistant') ?? chat[0];
      modelsRef.current = chat;
      setModels(chat);
      setOcrModel(ocrFound);
      setModelId((id) => (chat.some((m) => m.id === id) ? id : preferred?.id ?? ''));
      setOnline(true);
      setErr('');
      return { chat, ocr: ocrFound };
    }).catch((e: api.ApiError) => {
      if (e.status === 401) onLogout();
      else if (!silent) setErr(e.message);
      return null;
    }).finally(() => {
      modelsReq.current = null;
      setModelsLoading(false);
    });
    modelsReq.current = req;
    return req;
  }

  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    loadModels().then((res) => {
      if (!res?.chat.length) retryTimer = setTimeout(() => { if (!modelsRef.current.length) loadModels(true); }, 3000);
    });
    return () => { if (retryTimer) clearTimeout(retryTimer); };
  }, [base, user.token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const check = () => api.ping(base).then((ok) => {
      setOnline(ok);
      if (ok && !modelsRef.current.length) loadModels(true);
    });
    const t = setInterval(check, 30_000);
    const onWake = () => { if (!modelsRef.current.length) check(); };
    window.addEventListener('focus', onWake);
    window.addEventListener('online', onWake);
    return () => { clearInterval(t); window.removeEventListener('focus', onWake); window.removeEventListener('online', onWake); };
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (modelId) localStorage.setItem('icn.model', modelId); }, [modelId]);
  useEffect(() => { localStorage.setItem('icn.auto', auto ? '1' : '0'); }, [auto]);
  useEffect(() => { if (!busy) saveChats(user.id, chats.filter((c) => !c.temp)); }, [chats, busy, user.id]);

  // เลื่อนลงล่างสุดเมื่อมีข้อความใหม่ (ถ้าผู้ใช้ไม่ได้เลื่อนขึ้นไปอ่านข้างบน)
  useEffect(() => {
    const el = scroller.current; if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight;
  }, [current?.messages]);

  const patchMsg = (chatId: string, msgId: string, f: (m: ChatMsg) => ChatMsg) =>
    setChats((cs) => cs.map((c) => (c.id !== chatId ? c : { ...c, messages: c.messages.map((m) => (m.id === msgId ? f(m) : m)) })));

  function newChat() { abort.current?.abort(); setCurrentId(null); setTemp(false); setView('chat'); setNavOpen(false); }

  async function send(text: string, att: Attachments): Promise<boolean> {
    let availModels = modelsRef.current.length ? modelsRef.current : models;
    let availOcr = ocrModel;
    if (!availModels.length) {
      setBusy(true);
      const loaded = await loadModels(true);
      setBusy(false);
      if (!loaded?.chat.length) {
        setErr('ยังไม่มีผู้ช่วยให้เลือก — เช็คการเชื่อมต่อเซิร์ฟเวอร์');
        return false;
      }
      availModels = loaded.chat;
      availOcr = loaded.ocr;
    }
    setErr('');
    let chat = current;
    if (!chat) {
      const title = (text || att.files[0]?.name || 'รูปภาพ').slice(0, 48);
      chat = { id: uid(), title, updated: Date.now(), temp, messages: [] };
      const c = chat;
      setChats((cs) => [c, ...cs]);
      setCurrentId(c.id);
    }
    const userMsg: ChatMsg = { id: uid(), role: 'user', text, images: att.images, files: att.files.map((f) => ({ id: '', name: f.name })) };
    const convo = [...chat.messages, userMsg];
    const chatId = chat.id;
    setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, updated: Date.now(), messages: convo } : c)));

    // PDF ที่เป็นภาพสแกน → เก็บไว้ให้ Typhoon OCR อ่านก่อน (ไฟล์อื่น Open WebUI ดึงข้อความให้เอง)
    const normal: File[] = [];
    const scanned: File[] = [];
    for (const f of att.files) {
      const isScan = !!availOcr && ocr.isPdf(f) && await ocr.isScannedPdf(f).catch(() => false);
      (isScan ? scanned : normal).push(f);
    }
    if (scanned.length) scans.current.set(userMsg.id, scanned);
    if (normal.length) {
      try {
        const up = await Promise.all(normal.map((f) => api.uploadFile(base, user.token, f)));
        userMsg.files = [...up.map((u, i) => ({ id: u.id, name: normal[i].name })), ...scanned.map((f) => ({ id: '', name: f.name }))];
        patchMsg(chatId, userMsg.id, (m) => ({ ...m, files: userMsg.files }));
      } catch (e) {
        setErr('อัปโหลดไฟล์ไม่สำเร็จ: ' + (e as Error).message);
        return true;
      }
    }
    await answer(chatId, convo, availModels, availOcr);
    return true;
  }

  /** เลือกผู้ช่วยตามงาน แล้วส่งคำถาม
   *  - PDF สแกน → Typhoon OCR อ่านทีละหน้า → เก็บเป็นไฟล์ข้อความ → ผู้ช่วยหลักตอบ
   *  - รูป + ถามหาข้อความ (ใบเสร็จ/เอกสาร/ตาราง) → Typhoon OCR อ่าน → ผู้ช่วยหลักตอบ
   *  - รูปทั่วไป (โหมดอัตโนมัติ) → ตัวอ่านรูปอธิบายก่อน แล้วให้ตัวภาษาไทยตอบ
   *  Ollama สลับโมเดลเข้าออก RAM ให้เอง — ไม่มีสองตัวใหญ่อยู่พร้อมกัน */
  async function answer(chatId: string, convo: ChatMsg[], availModels = models, availOcr = ocrModel) {
    if (!availModels.length) { setErr('ยังไม่มีผู้ช่วยให้เลือก — เช็คการเชื่อมต่อเซิร์ฟเวอร์'); return; }
    const last = convo[convo.length - 1];
    const preferred = availModels.find((m) => /ICONNEX/i.test(m.name) || m.id === 'icn-assistant') ?? availModels[0];
    const picked = auto ? preferred : (availModels.find((m) => m.id === modelId) ?? preferred);
    const visionModel = picked.vision ? picked : availModels.find((m) => m.vision);
    const isPrimary = /ICONNEX/i.test(picked.name) || picked.id === 'icn-assistant';
    const textModel = !isPrimary && picked.vision ? (availModels.find((m) => !m.vision) ?? picked) : picked;
    const hasImg = !!last.images?.length;
    const pendingScans = scans.current.get(last.id) ?? [];
    const ocrImg = auto && hasImg && !!availOcr && ocr.WANTS_TEXT.test(last.text);
    const twoStep = auto && hasImg && !ocrImg && !!visionModel && visionModel.id !== textModel.id;
    const target = hasImg && !twoStep && !ocrImg ? (visionModel ?? picked) : auto ? textModel : picked;

    const steps: string[] = [];
    const readable = last.files?.filter((f) => f.id) ?? [];
    if (readable.length) steps.push(`อ่านไฟล์ ${readable.map((f) => f.name).join(', ')}`);
    const finalStep = `เรียบเรียงคำตอบด้วย ${target.name}`;
    const willPre = pendingScans.length > 0 || ocrImg || twoStep;

    const ai: ChatMsg = { id: uid(), role: 'assistant', text: '', model: target.id, modelName: target.name, steps: willPre ? [...steps] : steps.length ? [...steps, finalStep] : [] };
    setChats((cs) => cs.map((c) => (c.id === chatId ? { ...c, messages: [...convo, ai] } : c)));
    setBusy(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const step = (s: string, replaceLast = false) => {
      if (replaceLast) steps[steps.length - 1] = s; else steps.push(s);
      patchMsg(chatId, ai.id, (m) => ({ ...m, steps: [...steps] }));
    };
    const runOcr = async (image: string) => {
      let out = '';
      await api.streamChat(base, user.token, {
        model: availOcr!.id,
        messages: [{ role: 'user', content: [{ type: 'text', text: ocr.OCR_PROMPT }, { type: 'image_url', image_url: { url: image } }] }],
        params: ocr.OCR_PARAMS,
      }, { onDelta: (t) => { out += t; } }, ctrl.signal);
      return out;
    };

    try {
      let question = last.text || 'ช่วยอธิบายสิ่งที่แนบมา';
      let images = hasImg ? last.images! : [];

      // 1) PDF สแกน: แปลงเป็นรูปทีละหน้า → OCR → อัปโหลดเป็นไฟล์ .md (คำถามต่อไปในแชตนี้ใช้ได้ด้วย)
      for (const f of pendingScans) {
        step(`แปลงหน้าเอกสาร ${f.name}`);
        const { images: pages, total } = await ocr.pdfToImages(f);
        const texts: string[] = [];
        for (let i = 0; i < pages.length; i++) {
          step(`${availOcr!.name} อ่าน ${f.name} หน้า ${i + 1}/${pages.length}`, true);
          texts.push(await runOcr(pages[i]));
          if (ctrl.signal.aborted) return;
        }
        const md = new File([ocr.joinPages(f.name, texts, total)], f.name.replace(/\.pdf$/i, '') + ' (OCR).md', { type: 'text/markdown' });
        const up = await api.uploadFile(base, user.token, md);
        step(`${availOcr!.name} อ่าน ${f.name} แล้ว ${pages.length} หน้า`, true);
        const files = (last.files ?? []).map((x) => (x.name === f.name && !x.id ? { id: up.id, name: f.name } : x));
        last.files = files;
        patchMsg(chatId, last.id, (m) => ({ ...m, files }));
      }
      scans.current.delete(last.id);

      // 2) รูปเอกสาร: OCR แทนตัวอ่านรูป ได้ตัวหนังสือครบกว่า
      if (ocrImg) {
        const texts: string[] = [];
        for (let i = 0; i < images.length; i++) {
          step(`${availOcr!.name} อ่านข้อความในรูป ${images.length > 1 ? `${i + 1}/${images.length}` : ''}`.trim(), i > 0);
          texts.push(await runOcr(await ocr.shrinkImage(images[i])));
          if (ctrl.signal.aborted) return;
        }
        question = `${question}\n\n[ข้อความจากรูปที่แนบ (OCR)]\n${texts.join('\n\n---\n\n')}`;
        images = [];
      }

      if (twoStep) {
        step(`ให้ ${visionModel!.name} อ่านรูปที่แนบ`);
        let desc = '';
        await api.streamChat(base, user.token, {
          model: visionModel!.id,
          messages: [{ role: 'user', content: [{ type: 'text', text: IMAGE_PROMPT }, ...images.map((url) => ({ type: 'image_url' as const, image_url: { url } }))] }],
        }, { onDelta: (t) => { desc += t; } }, ctrl.signal);
        if (ctrl.signal.aborted) return;
        question = `${question}\n\n[รายละเอียดจากรูปที่แนบ]\n${desc}`;
        images = [];
      }
      if (willPre) step(finalStep);
      if (isEnglish(last.text)) question += EN_HINT;

      const history: ApiMessage[] = convo.slice(-HISTORY_LIMIT, -1).filter((m) => m.text && !m.error)
        .map((m) => ({ role: m.role, content: m.text }));
      const content: string | Part[] = images.length
        ? [{ type: 'text', text: question }, ...images.map((url) => ({ type: 'image_url' as const, image_url: { url } }))]
        : question;
      const fileIds = [...new Set(convo.flatMap((m) => m.files?.map((f) => f.id) ?? []).filter(Boolean))];

      await api.streamChat(base, user.token, {
        model: target.id,
        messages: [...history, { role: 'user', content }],
        ...(fileIds.length ? { files: fileIds.map((id) => ({ type: 'file' as const, id })) } : {}),
      }, {
        onDelta: (t) => patchMsg(chatId, ai.id, (m) => ({ ...m, text: m.text + t })),
        onSources: (s) => patchMsg(chatId, ai.id, (m) => ({ ...m, sources: s })),
      }, ctrl.signal);
    } catch (e) {
      if (!ctrl.signal.aborted) patchMsg(chatId, ai.id, (m) => ({ ...m, error: (e as Error).message }));
    } finally {
      if (abort.current === ctrl) abort.current = null;
      dirty.current.add(chatId);
      setBusy(false);
    }
  }

  function retry(chatId: string, msgId: string) {
    const c = chats.find((x) => x.id === chatId); if (!c || busy) return;
    const i = c.messages.findIndex((m) => m.id === msgId);
    if (i < 1) return;
    answer(chatId, c.messages.slice(0, i));
  }

  async function report(chatId: string, msg: ChatMsg) {
    const c = chats.find((x) => x.id === chatId); if (!c) return;
    const i = c.messages.findIndex((m) => m.id === msg.id);
    const question = c.messages[i - 1]?.text ?? '';
    try {
      await api.sendFeedback(base, user.token, { modelId: msg.model ?? '', chatId, messageId: msg.id, question, answer: msg.text });
      patchMsg(chatId, msg.id, (m) => ({ ...m, reported: true }));
    } catch (e) {
      setErr('ส่งให้ผู้ดูแลไม่สำเร็จ: ' + (e as Error).message);
    }
  }

  // เมนู ⋯ ของแต่ละแชต
  const histMenu = useRef<HTMLDivElement>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);

  function rename(c: Chat, value: string) {
    setRenaming(null);
    const title = value.trim();
    if (!title || title === c.title) return;
    dirty.current.add(c.id);
    setChats((cs) => cs.map((x) => (x.id === c.id ? { ...x, title } : x)));
  }

  async function removeChat(id: string) {
    histMenu.current?.hidePopover();
    const c = chats.find((x) => x.id === id); if (!c) return;
    if (id === currentId) abort.current?.abort();
    try {
      if (c.serverId) await api.deleteServerChat(base, user.token, c.serverId);
    } catch (e) { setErr('ลบแชตไม่สำเร็จ: ' + (e as Error).message); return; }
    setChats((cs) => cs.filter((x) => x.id !== id));
    setCurrentId((cur) => (cur === id ? null : cur));
  }

  const list = useMemo(() => {
    const f = chats.filter((c) => c.title.toLowerCase().includes(q.toLowerCase()));
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return { today: f.filter((c) => c.updated >= today.getTime()), older: f.filter((c) => c.updated < today.getTime()) };
  }, [chats, q]);

  // คำถามที่ผู้ดูแลเลือกจากที่คนในบริษัทถามบ่อย (เก็บในผู้ช่วยบนเซิร์ฟเวอร์ ทุกคนเห็นเหมือนกัน)
  const popular = useMemo(() => [...new Set(models.flatMap((m) => m.suggestions ?? []))], [models]);
  // ไว้เดาคำถามตอนพิมพ์: ที่คนในบริษัทถามบ่อย + ที่ตัวเองเคยถาม
  const hints = useMemo(() => {
    const mine = chats.flatMap((c) => c.messages.filter((m) => m.role === 'user' && m.text).map((m) => m.text.split('\n')[0]));
    return [...new Set([...popular, ...mine.slice(-300).reverse()])];
  }, [popular, chats]);

  // มือถือ: เมนูซ้ายเป็นลิ้นชัก — ปิดเองเมื่อเลือกแชต/หลังบ้าน หรือกด Esc
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);
  const mobileTitle = view === 'admin' && isAdmin ? 'หลังบ้าน' : current && current.messages.length ? current.title : 'ICONNEX AI';

  const firstName = user.name.split(' ')[0];
  const roleLabel = user.role === 'admin' ? 'ผู้ดูแลระบบ' : 'พนักงาน';
  const host = api.serverLabel(base);

  const composer = (compact: boolean) => (
    <Composer models={models} modelId={modelId} onModel={setModelId} auto={auto} onAuto={setAuto} hints={hints}
      temp={current ? !!current.temp : temp} onTemp={(v) => { if (!current) setTemp(v); }}
      busy={busy} loadingModels={modelsLoading} onSend={send} onStop={() => abort.current?.abort()} compact={compact} prefill={compact ? undefined : prefill} />
  );

  return (
    <div className="frame">
      <div className={'window app' + (navOpen ? ' nav-open' : '')}>
        {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} aria-hidden />}
        <nav className="sidebar" aria-label="ประวัติแชต"
          onClick={(e) => { if ((e.target as HTMLElement).closest('.hist, .admin-link')) setNavOpen(false); }}>
          <Brand />
          <button className="new-chat" onClick={newChat}><Plus size={16} />แชตใหม่</button>
          {isAdmin && (
            <button className={'admin-link' + (view === 'admin' ? ' on' : '')} onClick={() => setView('admin')} aria-current={view === 'admin' ? 'page' : undefined}>
              <Gear size={16} /><span className="grow">หลังบ้าน</span><span className="tag">ผู้ดูแล</span>
            </button>
          )}
          <div className="search">
            <Search size={14} />
            <input aria-label="ค้นหาแชต" placeholder="ค้นหาแชต..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="history">
            {(['today', 'older'] as const).map((k) => list[k].length > 0 && (
              <div key={k}>
                <div className="hist-label">{k === 'today' ? 'วันนี้' : 'ก่อนหน้า'}</div>
                {list[k].map((c) => renaming === c.id ? (
                  <input key={c.id} className="hist-edit" aria-label="ชื่อแชต" defaultValue={c.title} maxLength={100} autoFocus
                    onFocus={(e) => e.target.select()} onBlur={(e) => rename(c, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
                      if (e.key === 'Escape') { e.stopPropagation(); setRenaming(null); }
                    }} />
                ) : (
                  <div key={c.id} className="hist-row">
                    <button className={'hist' + (view === 'chat' && c.id === currentId ? ' active' : '')} onClick={() => { setCurrentId(c.id); setView('chat'); }} title={c.title}>
                      <span className="hist-title">{c.title}</span>{c.temp && <span className="temp-tag">ชั่วคราว</span>}
                    </button>
                    <button className={'icon-btn hist-more' + (menuFor === c.id ? ' open' : '')} aria-label={`ตัวเลือกของแชต ${c.title}`} popoverTarget="hist-menu"
                      onClick={(e) => {
                        const r = e.currentTarget.getBoundingClientRect(), s = histMenu.current!.style;
                        s.left = `${Math.max(8, r.right - 180)}px`;
                        s.top = `${Math.min(r.bottom + 4, window.innerHeight - 116)}px`;
                        setMenuFor(c.id);
                      }}><Dots size={16} /></button>
                  </div>
                ))}
              </div>
            ))}
            {chats.length === 0 && <p className="muted small pad">ยังไม่มีประวัติแชต</p>}
          </div>
          <div id="hist-menu" ref={histMenu} popover="auto" className="menu hist-menu" onToggle={(e) => { if (e.newState === 'closed') setMenuFor(null); }}>
            {menuFor && <>
              <button className="menu-item" onClick={() => { histMenu.current?.hidePopover(); setRenaming(menuFor); }}>เปลี่ยนชื่อ</button>
              <ConfirmButton label="ลบแชต" confirm="กดอีกครั้งเพื่อลบถาวร" className="menu-item danger" armedClass="menu-item danger armed" onConfirm={() => removeChat(menuFor)} />
            </>}
          </div>
          <div className="server-status">
            <span className={'dot ' + (online ? 'ok' : 'bad')} />
            <span>{online ? `เซิร์ฟเวอร์ ${host} ออนไลน์` : `ติดต่อ ${host} ไม่ได้`}</span>
          </div>
          <div className="theme-row"><span>ธีม</span><ThemeSwitch pref={theme} onChange={onTheme} /></div>
          <div className="profile">
            <div className="avatar">{initial(user.name)}</div>
            <div className="col grow"><b>{user.name}</b><small>{roleLabel}</small></div>
            <button className="icon-btn" aria-label="ออกจากระบบ" title="ออกจากระบบ" onClick={onLogout}><Logout size={17} /></button>
          </div>
        </nav>

        <main className="main">
          <header className="mobile-bar">
            <button className="icon-btn" aria-label="เปิดเมนู" aria-expanded={navOpen} onClick={() => setNavOpen(true)}><Menu size={20} /></button>
            <span className="mobile-title">{mobileTitle}</span>
            <button className="icon-btn" aria-label="แชตใหม่" onClick={newChat}><Plus size={20} /></button>
          </header>
          {err && <div className="banner" role="alert">{err}<button className="link" onClick={() => setErr('')}>ปิด</button></div>}
          {view === 'admin' && isAdmin ? (
            <Admin base={base} user={user} domain={settings.domain} models={ocrModel ? [...models, ocrModel] : models} online={online} />
          ) : !current || current.messages.length === 0 ? (
            <div className="home" key={'home-' + (currentId ?? 'new')}>
              <Orb size={112} />
              <h1>{greeting()} คุณ{firstName}</h1>
              <p className="muted">คุยได้ทุกเรื่อง ทั้งชีวิตประจำวัน เรื่องงาน ข้อมูลบริษัท หรือแนบรูป/เอกสารให้ช่วยอ่าน</p>
              {composer(false)}
              {popular.length > 0 && <p className="sugg-label">คนในบริษัทถามบ่อย</p>}
              <div className="suggestions">
                {(popular.length ? popular.slice(0, 4) : SUGGESTIONS).map((s) => <button key={s} className="sugg" onClick={() => setPrefill({ text: s, n: Date.now() })}>{s}</button>)}
              </div>
              {temp && <p className="muted small">แชตนี้เป็นแชตชั่วคราว จะไม่ถูกบันทึกในประวัติ</p>}
            </div>
          ) : (
            <>
              <header className="chat-head"><h2>{current.title}</h2>{current.temp && <span className="temp-tag">ชั่วคราว</span>}</header>
              <div className="messages" ref={scroller}>
                <div className="thread">
                  {current.messages.map((m, i) => m.role === 'user'
                    ? <UserMessage key={m.id} m={m} />
                    : <AssistantMessage key={m.id} m={m}
                        streaming={busy && i === current.messages.length - 1}
                        onVote={(v) => patchMsg(current.id, m.id, (x) => ({ ...x, vote: v }))}
                        onRetry={() => retry(current.id, m.id)}
                        onReport={() => report(current.id, m)} />)}
                </div>
              </div>
              <div className="bottom">{composer(true)}</div>
            </>
          )}
          {view === 'chat' && <p className="disclaimer">AI อาจตอบผิดได้ ตรวจสอบข้อมูลสำคัญก่อนใช้งาน · ข้อมูลทั้งหมดอยู่ในเซิร์ฟเวอร์ของบริษัท</p>}
        </main>
      </div>
    </div>
  );
}
