// Mock ของ Open WebUI — ไว้ลองแอปบนเครื่อง Windows โดยไม่ต้องมี Mac
// รัน: npm run mock   แล้วอีกหน้าต่าง: npm run dev
// บัญชีทดสอบ: demo / demo1234  (ผู้ดูแล: ceo / ceo1234)
import http from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.PORT ?? 8787);
const now = () => Math.floor(Date.now() / 1000);
// ผู้ใช้คนแรก = ผู้ดูแลหลัก (ลบ/ลดสิทธิ์ไม่ได้ เหมือน Open WebUI)
const USERS = [
  { email: 'ceo@icn.local', password: 'ceo1234', id: 'u-ceo', name: 'ผู้บริหาร', role: 'admin', last_active_at: now() },
  { email: 'demo@icn.local', password: 'demo1234', id: 'u-demo', name: 'สมชาย ใจดี', role: 'user', last_active_at: now() - 3600 },
  { email: 'nida@icn.local', password: 'nida1234', id: 'u-nida', name: 'นิดา ฝ่ายบัญชี', role: 'pending', last_active_at: now() - 86400 },
];
const pub = ({ password, ...u }) => u;
const tokens = new Map();
const feedback = [];
const files = new Map();
const KB = [
  { id: 'kb-company', name: 'ข้อมูลบริษัท', description: 'แพ็กเกจ ราคา ขั้นตอนการทำงาน', files: [] },
  { id: 'kb-hr', name: 'ฝ่ายบุคคล', description: 'วันลา สวัสดิการ ระเบียบ', files: [] },
];
for (const [kb, name, size] of [['kb-company', 'แพ็กเกจและราคา 2026.pdf', 482113], ['kb-company', 'ขั้นตอนเปิดงานลูกค้าใหม่.docx', 51200], ['kb-hr', 'คู่มือพนักงาน.docx', 208400]]) {
  const id = randomUUID(); files.set(id, { id, filename: name, meta: { name, size }, created_at: now() - 7 * 86400 });
  KB.find((k) => k.id === kb).files.push(id);
}
feedback.push({ id: randomUUID(), user_id: 'u-demo', version: 0, type: 'rating', created_at: now() - 7200, updated_at: now() - 7200,
  data: { rating: -1, model_id: 'iconnex-assistant', reason: 'ส่งจากแอป ICONNEX AI', comment: 'คำถาม: ค่าคอมมิชชันจ่ายรอบวันที่เท่าไหร่\n\nคำตอบของ AI: ขออภัย ไม่พบข้อมูลเรื่องค่าคอมมิชชันในคลังความรู้' }, meta: {} });
const kbOut = (k) => ({ id: k.id, name: k.name, description: k.description, file_count: k.files.length, updated_at: now() });

const MODELS = [
  { id: 'iconnex-assistant', name: 'ผู้ช่วย ICONNEX', info: { meta: { description: 'ตอบจากคลังความรู้บริษัท (Typhoon)', capabilities: { vision: false } } } },
  { id: 'scb10x/typhoon2.1-gemma3-4b', name: 'Typhoon 2.1 (4B)' },
  { id: 'gemma3:4b', name: 'อ่านรูปภาพ (Gemma 3)', info: { meta: { description: 'อ่านรูปภาพ สกรีนช็อต เอกสาร', capabilities: { vision: true } } } },
  { id: 'bge-m3:latest', name: 'bge-m3' },
  { id: 'scb10x/typhoon-ocr1.5-3b', name: 'typhoon-ocr' },
];

// แชตที่บันทึกบนเซิร์ฟเวอร์ (ตัวอย่างคำถามจากหลายคน — พิมพ์ต่างกันแต่ความหมายเดียวกัน)
const CHATS = [];
const seed = [
  ['u-demo', 'ลาพักร้อนได้กี่วัน'], ['u-nida', 'ลาพักร้อนได้กี่วันคะ'], ['u-ceo', 'พักร้อนปีนึงได้กี่วัน'], ['u-demo', 'วันลาพักร้อนมีกี่วันครับ'],
  ['u-nida', 'เบิกค่าน้ำมันยังไง'], ['u-demo', 'เบิกค่าน้ำมันทำยังไงครับ'], ['u-ceo', 'ขอวิธีเบิกค่าน้ำมันหน่อย'],
  ['u-demo', 'แพ็กเกจ Starter ราคาเท่าไหร่'], ['u-nida', 'ราคาแพ็กเกจ starter'], ['u-demo', 'แพ็กเกจstarterราคาเท่าไร'],
  ['u-demo', 'ค่าคอมจ่ายวันไหน'], ['u-nida', 'ค่าคอมออกวันไหนคะ'],
  ['u-demo', 'รหัส wifi บริษัท'], ['u-demo', 'สวัสดี'], ['u-nida', 'ช่วยร่างอีเมลขอเลื่อนประชุม'],
];
seed.forEach(([user_id, q], i) => {
  const at = now() - (seed.length - i) * 5400;
  CHATS.push({ id: randomUUID(), user_id, title: q, updated_at: at, created_at: at, archived: false, meta: {},
    chat: { title: q, messages: [{ id: randomUUID(), role: 'user', content: q, timestamp: at }, { id: randomUUID(), role: 'assistant', content: '(คำตอบ)', timestamp: at }] } });
});
// ผู้ช่วยที่สร้างใน Workspace (ตัวอื่นเป็นโมเดลพื้นฐาน)
const WORKSPACE = { 'iconnex-assistant': { id: 'iconnex-assistant', name: 'ผู้ช่วย ICONNEX', base_model_id: 'qwen3.5:4b', params: {}, access_grants: [], is_active: true,
  meta: { description: 'ตอบจากคลังความรู้บริษัท', capabilities: { vision: false }, suggestion_prompts: [] } } };

const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((ok) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const auth = (req) => tokens.get((req.headers.authorization ?? '').replace(/^Bearer /, ''));

function answerFor(model, msgs, attached) {
  const last = msgs[msgs.length - 1];
  const text = typeof last.content === 'string' ? last.content : last.content.map((p) => p.text ?? '').join(' ');
  const hasImg = typeof last.content !== 'string' && last.content.some((p) => p.type === 'image_url');
  if (/ocr/i.test(model)) return '# ใบเสนอราคา\n\nบริษัท ตัวอย่าง จำกัด  เลขที่ QT-2026-118\n\n<table><tr><th>รายการ</th><th>จำนวน</th><th>ราคา</th></tr><tr><td>แพ็กเกจโฆษณา Starter</td><td>1</td><td>12,000</td></tr><tr><td>ออกแบบภาพ 10 ชิ้น</td><td>1</td><td>4,500</td></tr></table>\n\nรวมทั้งสิ้น 16,500 บาท';
  if (text.includes('[ข้อความจากรูปที่แนบ (OCR)]') || attached?.some((f) => files.get(f.id)?.filename?.endsWith('(OCR).md'))) return 'จากเอกสารที่สแกนมา เป็น **ใบเสนอราคาเลขที่ QT-2026-118**\n\n| รายการ | ราคา |\n|---|---|\n| แพ็กเกจโฆษณา Starter | 12,000 |\n| ออกแบบภาพ 10 ชิ้น | 4,500 |\n\n**ยอดรวม 16,500 บาท**';
  if (text.startsWith('อธิบายทุกอย่างที่เห็นในรูปนี้')) return 'รูปเป็นใบเสนอราคา มีโลโก้บริษัทด้านบน ตารางรายการ 3 บรรทัด และยอดรวมด้านล่าง';
  if (hasImg) return `(${model}) จากรูปที่แนบ เห็นเป็นเอกสาร มีตารางและตัวเลขยอดรวม — นี่คือคำตอบจำลองจาก mock server`;
  const lines = [
    `คำตอบจำลองสำหรับ **“${text.split('\n')[0].slice(0, 60)}”**`,
    '',
    'ตามข้อมูลในคลังความรู้ของบริษัท:',
    '- แพ็กเกจ Starter ราคา **[ราคา]** บาท/เดือน',
    '- ติดต่อฝ่ายขายได้ที่ **[ชื่อ · เบอร์โทร]**',
  ];
  if (text.includes('[รายละเอียดจากรูปที่แนบ]')) lines.push('', 'และจากรูปที่แนบ เอกสารนี้เป็นใบเสนอราคา ยอดรวมอยู่ด้านล่างของตาราง');
  if (attached?.length) lines.push('', `อ่านไฟล์แนบแล้ว ${attached.length} ไฟล์`);
  lines.push('', '| รายการ | รายละเอียด |', '|---|---|', '| ระยะเวลา | 30 วัน |', '| รวมโฆษณา | 2 แคมเปญ |');
  return lines.join('\n');
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (p === '/health') return json(res, 200, { status: true });

    if (p === '/api/v1/auths/signin' && req.method === 'POST') {
      const { email, password } = JSON.parse((await readBody(req)).toString() || '{}');
      const u = USERS.find((x) => x.email === String(email).toLowerCase());
      await sleep(300);
      if (!u || u.password !== password) return json(res, 400, { detail: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      const token = randomUUID();
      tokens.set(token, u.id);
      u.last_active_at = now();
      return json(res, 200, { id: u.id, name: u.name, email, role: u.role, token, token_type: 'Bearer' });
    }

    const user = USERS.find((u) => u.id === auth(req));
    if (p.startsWith('/api/') && !user) return json(res, 401, { detail: 'Not authenticated' });

    if (p === '/api/v1/auths/') return json(res, 200, pub(user));
    if (p === '/api/models') return json(res, 200, { data: MODELS.map((m) => (WORKSPACE[m.id] ? { ...m, info: { ...m.info, meta: WORKSPACE[m.id].meta } } : m)) });

    if (p === '/api/v1/chats/new' && req.method === 'POST') {
      const uid = auth(req); if (!uid) return json(res, 401, { detail: 'Unauthorized' });
      const { chat } = JSON.parse((await readBody(req)).toString());
      const c = { id: randomUUID(), user_id: uid, title: chat.title, chat, updated_at: now(), created_at: now(), archived: false, meta: {} };
      CHATS.push(c); console.log('[chat saved]', uid, chat.title);
      return json(res, 200, c);
    }
    if (p === '/api/v1/chats/all/db') {
      const u = USERS.find((x) => x.id === auth(req));
      if (u?.role !== 'admin') return json(res, 401, { detail: 'Unauthorized' });
      return json(res, 200, CHATS);
    }
    if (p === '/api/v1/models/model' && req.method === 'GET') {
      if (!auth(req)) return json(res, 401, { detail: 'Unauthorized' });
      return json(res, 200, WORKSPACE[url.searchParams.get('id')] ?? null);
    }
    if (p === '/api/v1/models/model/update' && req.method === 'POST') {
      const u = USERS.find((x) => x.id === auth(req));
      if (u?.role !== 'admin') return json(res, 401, { detail: 'Unauthorized' });
      const f = JSON.parse((await readBody(req)).toString());
      if (!WORKSPACE[f.id]) return json(res, 401, { detail: 'Not found' });
      WORKSPACE[f.id] = { ...WORKSPACE[f.id], ...f };
      console.log('[model updated]', f.id, (f.meta.suggestion_prompts ?? []).length, 'suggestions');
      return json(res, 200, WORKSPACE[f.id]);
    }

    if (p === '/api/v1/files/' && req.method === 'POST') {
      const body = (await readBody(req)).toString('latin1');
      const name = Buffer.from(/filename="([^"]+)"/.exec(body)?.[1] ?? 'file', 'latin1').toString('utf8');
      await sleep(400);
      const f = { id: randomUUID(), filename: name, meta: { name, size: body.length }, created_at: now() };
      files.set(f.id, f);
      return json(res, 200, f);
    }

    if (p === '/api/v1/evaluations/feedback' && req.method === 'POST') {
      const f = JSON.parse((await readBody(req)).toString());
      feedback.unshift({ ...f, id: randomUUID(), user_id: user.id, version: 0, created_at: now(), updated_at: now() });
      console.log('[feedback]', user.email, f.data?.comment?.slice(0, 80));
      return json(res, 200, { id: randomUUID() });
    }

    // ---------- admin ----------
    const admin = /^\/api\/v1\/(users|knowledge|evaluations\/feedbacks|auths\/add)/.test(p) || /^\/api\/v1\/evaluations\/feedback\//.test(p);
    if (admin && user.role !== 'admin') return json(res, 401, { detail: 'You do not have permission to access this resource.' });

    if (p === '/api/v1/users/') return json(res, 200, { users: USERS.map(pub), total: USERS.length });
    if (p === '/api/v1/auths/update/password' && req.method === 'POST') {
      const u = USERS.find((x) => x.id === auth(req));
      if (!u) return json(res, 401, { detail: 'Unauthorized' });
      const f = JSON.parse((await readBody(req)).toString());
      if (f.password !== u.password) return json(res, 400, { detail: 'รหัสผ่านเดิมไม่ถูกต้อง' });
      u.password = f.new_password;
      console.log('[password changed]', u.email);
      return json(res, 200, true);
    }
    if (p === '/api/v1/auths/add' && req.method === 'POST') {
      const f = JSON.parse((await readBody(req)).toString());
      if (USERS.some((u) => u.email === f.email.toLowerCase())) return json(res, 400, { detail: 'อีเมลนี้มีบัญชีอยู่แล้ว' });
      const u = { id: 'u-' + randomUUID().slice(0, 8), email: f.email.toLowerCase(), name: f.name, password: f.password, role: f.role ?? 'pending', last_active_at: 0 };
      USERS.push(u);
      return json(res, 200, pub(u));
    }
    let m;
    if ((m = /^\/api\/v1\/chats\/([^/]+)$/.exec(p)) && req.method === 'POST') {
      const c = CHATS.find((x) => x.id === m[1] && x.user_id === auth(req));
      if (!c) return json(res, 401, { detail: 'Unauthorized' });
      const { chat } = JSON.parse((await readBody(req)).toString());
      Object.assign(c, { chat, title: chat.title, updated_at: now() });
      return json(res, 200, c);
    }
    if ((m = /^\/api\/v1\/chats\/([^/]+)$/.exec(p)) && req.method === 'DELETE') {
      const i = CHATS.findIndex((x) => x.id === m[1] && (user.role === 'admin' || x.user_id === user.id));
      if (i < 0) return json(res, 404, { detail: 'Not found' });
      CHATS.splice(i, 1);
      return json(res, 200, true);
    }
    if ((m = /^\/api\/v1\/users\/([^/]+)\/update$/.exec(p)) && req.method === 'POST') {
      const f = JSON.parse((await readBody(req)).toString());
      const u = USERS.find((x) => x.id === m[1]);
      if (!u) return json(res, 404, { detail: 'ไม่พบผู้ใช้' });
      if (u === USERS[0] && f.role && f.role !== 'admin') return json(res, 403, { detail: 'ลดสิทธิ์ผู้ดูแลหลักไม่ได้' });
      for (const k of ['role', 'name', 'email', 'password']) if (f[k]) u[k] = f[k];
      return json(res, 200, pub(u));
    }
    if ((m = /^\/api\/v1\/users\/([^/]+)$/.exec(p)) && req.method === 'DELETE') {
      const i = USERS.findIndex((x) => x.id === m[1]);
      if (i <= 0) return json(res, 403, { detail: 'ลบบัญชีนี้ไม่ได้' });
      USERS.splice(i, 1);
      return json(res, 200, true);
    }

    if (p === '/api/v1/knowledge/') return json(res, 200, { items: KB.map(kbOut), total: KB.length });
    if (p === '/api/v1/knowledge/create' && req.method === 'POST') {
      const f = JSON.parse((await readBody(req)).toString());
      const k = { id: 'kb-' + randomUUID().slice(0, 8), name: f.name, description: f.description ?? '', files: [] };
      KB.push(k);
      return json(res, 200, kbOut(k));
    }
    if ((m = /^\/api\/v1\/knowledge\/([^/]+)\/(files|file\/add|file\/remove)$/.exec(p))) {
      const k = KB.find((x) => x.id === m[1]);
      if (!k) return json(res, 400, { detail: 'ไม่พบคลังความรู้' });
      if (m[2] === 'files') { const items = k.files.map((id) => files.get(id)).filter(Boolean); return json(res, 200, { items, total: items.length }); }
      const { file_id } = JSON.parse((await readBody(req)).toString());
      if (m[2] === 'file/add') { await sleep(600); if (!k.files.includes(file_id)) k.files.push(file_id); }
      else k.files = k.files.filter((id) => id !== file_id);
      return json(res, 200, kbOut(k));
    }

    if (p === '/api/v1/evaluations/feedbacks/list') {
      const items = feedback.map((f) => ({ ...f, user: pub(USERS.find((u) => u.id === f.user_id) ?? { name: '?' }) }));
      return json(res, 200, { items, total: items.length });
    }
    if ((m = /^\/api\/v1\/evaluations\/feedback\/([^/]+)$/.exec(p))) {
      const i = feedback.findIndex((f) => f.id === m[1]);
      if (i < 0) return json(res, 404, { detail: 'ไม่พบ' });
      if (req.method === 'DELETE') { feedback.splice(i, 1); return json(res, 200, true); }
      const f = JSON.parse((await readBody(req)).toString());
      feedback[i] = { ...feedback[i], data: f.data, meta: f.meta, updated_at: now() };
      return json(res, 200, feedback[i]);
    }

    if (p === '/api/chat/completions' && req.method === 'POST') {
      const body = JSON.parse((await readBody(req)).toString());
      const answer = answerFor(body.model, body.messages, body.files);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
      let closed = false;
      res.on('close', () => { closed = true; });
      await sleep(500);
      if (body.model === 'iconnex-assistant') {
        res.write(`data: ${JSON.stringify({ sources: [{ source: { name: 'แพ็กเกจและราคา 2026.pdf' }, metadata: [{ name: 'แพ็กเกจและราคา 2026.pdf', page: 3 }, { name: 'คู่มือพนักงาน.docx' }] }] })}\n\n`);
      }
      for (const piece of answer.match(/[\s\S]{1,6}/g)) {
        if (closed) return;
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
        await sleep(25);
      }
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    json(res, 404, { detail: 'Not found' });
  } catch (e) {
    console.error(e);
    json(res, 500, { detail: String(e) });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`mock Open WebUI on http://127.0.0.1:${PORT}  (demo / demo1234, ceo / ceo1234 = ผู้ดูแล)`));
