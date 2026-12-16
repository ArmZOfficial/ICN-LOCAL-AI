import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import * as api from './api';
import type { AdminUser, Feedback, KFile, Knowledge, Model, Role, User } from './api';
import { Book, Check, Doc, Plus, Retry, Sparkle, ThumbDown, X } from './icons';
import { groupQuestions, type Asked, type Group } from './questions';

type Tab = 'overview' | 'users' | 'questions' | 'knowledge' | 'feedback';
const ROLE_LABEL: Record<Role, string> = { admin: 'ผู้ดูแล', user: 'พนักงาน', pending: 'รออนุมัติ' };

const fmtDate = (sec?: number) => (sec ? new Date(sec * (sec > 1e12 ? 1 : 1000)).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const fmtSize = (b?: number) => (b == null ? '' : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const isDown = (f: Feedback) => Number(f.data?.rating) < 0;

function openExternal(url: string) {
  if (api.isTauri) openUrl(url); else window.open(url, '_blank', 'noopener');
}

/** ปุ่มที่ต้องกดสองครั้ง (ใช้กับการลบ) */
function ConfirmButton({ label, confirm, onConfirm, className = 'btn-ghost danger', armedClass = 'btn-danger' }: { label: string; confirm: string; onConfirm: () => void; className?: string; armedClass?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return armed
    ? <button className={armedClass} onClick={() => { setArmed(false); onConfirm(); }}>{confirm}</button>
    : <button className={className} onClick={() => setArmed(true)}>{label}</button>;
}

export function Admin({ base, user, domain, models, online }: { base: string; user: User; domain: string; models: Model[]; online: boolean }) {
  const t = user.token;
  const [tab, setTab] = useState<Tab>('overview');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [kbs, setKbs] = useState<Knowledge[]>([]);
  const [fbs, setFbs] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(false);

  const flash = (ok: boolean, text: string) => { setMsg({ ok, text }); setTimeout(() => setMsg((m) => (m?.text === text ? null : m)), 5000); };
  const fail = (e: unknown) => flash(false, (e as Error).message);

  const reload = useCallback(async () => {
    setLoading(true);
    const [u, k, f] = await Promise.allSettled([api.adminListUsers(base, t), api.listKnowledge(base, t), api.listFeedback(base, t)]);
    if (u.status === 'fulfilled') setUsers(u.value.users); else fail(u.reason);
    if (k.status === 'fulfilled') setKbs(k.value);
    if (f.status === 'fulfilled') setFbs(f.value.items);
    setLoading(false);
  }, [base, t]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { reload(); }, [reload]);

  const pending = users.filter((u) => u.role === 'pending');
  const openFb = fbs.filter((f) => isDown(f) && !f.data?.resolved);

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'overview', label: 'ภาพรวม' },
    { id: 'users', label: 'ผู้ใช้งาน', badge: pending.length },
    { id: 'questions', label: 'คำถามยอดฮิต' },
    { id: 'knowledge', label: 'คลังความรู้' },
    { id: 'feedback', label: 'คำตอบที่ถูกแจ้งผิด', badge: openFb.length },
  ];

  return (
    <div className="admin">
      <header className="admin-head">
        <div className="col">
          <h1>หลังบ้าน</h1>
          <span className="muted small">จัดการผู้ใช้ คลังความรู้ และคำตอบที่พนักงานแจ้งว่าผิด · เห็นเฉพาะผู้ดูแล</span>
        </div>
        <div className="row-gap">
          <button className="btn-ghost" onClick={reload} disabled={loading}><Retry size={14} />{loading ? 'กำลังโหลด…' : 'โหลดใหม่'}</button>
          <button className="btn-dark" onClick={() => openExternal(`${base || 'http://localhost:8787'}/admin`)}>ตั้งค่าขั้นสูง (Open WebUI)</button>
        </div>
      </header>
      <div className="tabs" role="tablist">
        {tabs.map((x) => (
          <button key={x.id} role="tab" aria-selected={tab === x.id} className={'tab' + (tab === x.id ? ' on' : '')} onClick={() => setTab(x.id)}>
            {x.label}{!!x.badge && <span className="badge">{x.badge}</span>}
          </button>
        ))}
      </div>
      {msg && <div className={msg.ok ? 'toast ok' : 'toast bad'} role="status">{msg.text}</div>}

      <div className="admin-body" key={tab}>
        {tab === 'overview' && (
          <Overview online={online} users={users} pending={pending.length} kbs={kbs} openFb={openFb.length} models={models} go={setTab} />
        )}
        {tab === 'users' && <Users base={base} token={t} me={user} domain={domain} users={users} reload={reload} flash={flash} fail={fail} />}
        {tab === 'questions' && <QuestionsTab base={base} token={t} models={models} kbs={kbs} flash={flash} fail={fail} />}
        {tab === 'knowledge' && <KnowledgeTab base={base} token={t} kbs={kbs} reload={reload} flash={flash} fail={fail} />}
        {tab === 'feedback' && <FeedbackTab base={base} token={t} fbs={fbs} kbs={kbs} reload={reload} flash={flash} fail={fail} />}
      </div>
    </div>
  );
}

function Card({ title, value, note, onClick }: { title: string; value: ReactNode; note?: string; onClick?: () => void }) {
  return (
    <button className="stat" onClick={onClick} disabled={!onClick}>
      <span className="muted small">{title}</span>
      <b>{value}</b>
      {note && <span className="small muted">{note}</span>}
    </button>
  );
}

function Overview({ online, users, pending, kbs, openFb, models, go }: {
  online: boolean; users: AdminUser[]; pending: number; kbs: Knowledge[]; openFb: number; models: Model[]; go: (t: Tab) => void;
}) {
  return (
    <div className="stack">
      <div className="stats">
        <Card title="เซิร์ฟเวอร์" value={<span className="row-gap center-v"><span className={'dot ' + (online ? 'ok' : 'bad')} />{online ? 'ออนไลน์' : 'ติดต่อไม่ได้'}</span>} />
        <Card title="ผู้ใช้ทั้งหมด" value={users.length} note={pending ? `รออนุมัติ ${pending} คน` : 'ไม่มีคนรออนุมัติ'} onClick={() => go('users')} />
        <Card title="คลังความรู้" value={kbs.length} note={`ไฟล์รวม ${kbs.reduce((n, k) => n + (k.file_count ?? 0), 0)} ไฟล์`} onClick={() => go('knowledge')} />
        <Card title="คำตอบที่ถูกแจ้งผิด" value={openFb} note="ยังไม่ได้แก้" onClick={() => go('feedback')} />
      </div>
      <section className="panel">
        <h3>ผู้ช่วยที่เปิดให้พนักงานใช้</h3>
        <table className="tbl">
          <thead><tr><th>ชื่อ</th><th>รหัสโมเดล</th><th>อ่านรูปได้</th></tr></thead>
          <tbody>
            {models.map((m) => <tr key={m.id}><td>{m.name}</td><td className="mono">{m.id}</td><td>{m.vision ? 'ได้' : '—'}</td></tr>)}
          </tbody>
        </table>
        <p className="muted small">เพิ่ม/ซ่อนผู้ช่วย, แก้ system prompt และค่าความแม่นยำ ทำใน “ตั้งค่าขั้นสูง (Open WebUI)” → Workspace → Models</p>
      </section>
    </div>
  );
}

function Users({ base, token, me, domain, users, reload, flash, fail }: {
  base: string; token: string; me: User; domain: string; users: AdminUser[]; reload: () => void;
  flash: (ok: boolean, t: string) => void; fail: (e: unknown) => void;
}) {
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', login: '', role: 'user' as Role });
  const [issued, setIssued] = useState<Issued | null>(null); // รหัสชั่วคราวที่เพิ่งออกให้ (แสดงครั้งเดียว)

  async function add(e: FormEvent) {
    e.preventDefault();
    const login = form.login.trim().toLowerCase();
    if (!login.includes('@') && !/^[a-z0-9._-]+$/.test(login)) { flash(false, 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z ตัวเลข จุด ขีด (ภาษาอังกฤษ)'); return; }
    const password = api.tempPassword();
    try {
      await api.adminAddUser(base, token, { name: form.name.trim(), email: api.toEmail(login, domain), password, role: form.role });
      setIssued({ name: form.name.trim(), login: api.loginName(api.toEmail(login, domain), domain), password, isNew: true });
      setForm({ name: '', login: '', role: 'user' }); setAdding(false); reload();
    } catch (e) { fail(e); }
  }
  const setRole = async (u: AdminUser, role: Role) => {
    try { await api.adminUpdateUser(base, token, u.id, { role }); flash(true, `เปลี่ยน ${u.name} เป็น${ROLE_LABEL[role]}แล้ว`); reload(); } catch (e) { fail(e); }
  };
  const resetPassword = async (u: AdminUser) => {
    const password = api.tempPassword();
    try {
      await api.adminUpdateUser(base, token, u.id, { password });
      setIssued({ name: u.name, login: api.loginName(u.email, domain), password, isNew: false });
    } catch (e) { fail(e); }
  };
  const remove = async (u: AdminUser) => {
    try { await api.adminDeleteUser(base, token, u.id); flash(true, `ลบบัญชี ${u.name} แล้ว`); reload(); } catch (e) { fail(e); }
  };

  const shown = users.filter((u) => (u.name + u.email).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.role === 'pending') - Number(a.role === 'pending'));

  return (
    <div className="stack">
      <div className="toolbar">
        <input className="input" placeholder="ค้นหาชื่อหรือชื่อผู้ใช้..." aria-label="ค้นหาผู้ใช้" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary sm" onClick={() => setAdding((v) => !v)}><Plus size={15} />เพิ่มพนักงาน</button>
      </div>
      {issued && <IssuedCard issued={issued} onClose={() => setIssued(null)} flash={flash} />}
      {adding && (
        <form className="panel form-grid" onSubmit={add}>
          <label>ชื่อ<input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="สมชาย ใจดี" autoFocus /></label>
          <label>ชื่อผู้ใช้ (หรืออีเมล)<input className="input" required autoCapitalize="off" spellCheck={false} value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} placeholder="somchai" /></label>
          <label>สิทธิ์
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="user">พนักงาน</option><option value="admin">ผู้ดูแล</option>
            </select>
          </label>
          <p className="muted small span-2">ไม่ต้องใช้อีเมลจริง — พนักงานเข้าระบบด้วยชื่อผู้ใช้ ระบบสุ่มรหัสชั่วคราว (เช่น ICN-A23dKx) ให้ และพาไปตั้งรหัสใหม่เองตอนเข้าครั้งแรก</p>
          <div className="form-actions"><button type="button" className="btn-ghost" onClick={() => setAdding(false)}>ยกเลิก</button><button className="btn-dark">สร้างบัญชี + สุ่มรหัส</button></div>
        </form>
      )}
      <section className="panel flush">
        <table className="tbl">
          <thead><tr><th>ชื่อ</th><th>ชื่อผู้ใช้</th><th>สิทธิ์</th><th>ใช้งานล่าสุด</th><th aria-label="จัดการ" /></tr></thead>
          <tbody>
            {shown.map((u) => {
              const self = u.id === me.id;
              return (
                <tr key={u.id} className={u.role === 'pending' ? 'hl' : ''}>
                  <td><b>{u.name}</b>{self && <span className="tag">คุณ</span>}</td>
                  <td className="mono">{api.loginName(u.email, domain)}</td>
                  <td>
                    {u.role === 'pending'
                      ? <button className="btn-primary xs" onClick={() => setRole(u, 'user')}><Check size={13} />อนุมัติ</button>
                      : <select className="input sm" aria-label={`สิทธิ์ของ ${u.name}`} value={u.role} disabled={self} onChange={(e) => setRole(u, e.target.value as Role)}>
                          <option value="user">พนักงาน</option><option value="admin">ผู้ดูแล</option><option value="pending">ระงับ (รออนุมัติ)</option>
                        </select>}
                  </td>
                  <td className="muted small">{fmtDate(u.last_active_at)}</td>
                  <td className="actions-cell">
                    <ConfirmButton label="รีเซ็ตรหัส" confirm="ยืนยันสุ่มรหัสใหม่" className="btn-ghost" armedClass="btn-dark" onConfirm={() => resetPassword(u)} />
                    {!self && <ConfirmButton label="ลบ" confirm="ยืนยันลบบัญชี" onConfirm={() => remove(u)} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="muted pad">ไม่พบผู้ใช้</p>}
      </section>
      <p className="muted small">บัญชีผู้ดูแลคนแรก (สร้างตอนติดตั้งเซิร์ฟเวอร์) ลบหรือลดสิทธิ์ไม่ได้ · ปิดการสมัครเองไว้แล้ว มีแต่ผู้ดูแลที่เพิ่มบัญชีได้</p>
    </div>
  );
}

function KnowledgeTab({ base, token, kbs, reload, flash, fail }: {
  base: string; token: string; kbs: Knowledge[]; reload: () => void; flash: (ok: boolean, t: string) => void; fail: (e: unknown) => void;
}) {
  const [sel, setSel] = useState<string>(kbs[0]?.id ?? '');
  const [files, setFiles] = useState<KFile[]>([]);
  const [busy, setBusy] = useState('');
  const [creating, setCreating] = useState(false);
  const [nk, setNk] = useState({ name: '', description: '' });
  const inp = useRef<HTMLInputElement>(null);
  const kb = kbs.find((k) => k.id === sel);

  useEffect(() => { if (!sel && kbs[0]) setSel(kbs[0].id); }, [kbs, sel]);
  const loadFiles = useCallback(() => {
    if (!sel) return;
    api.listKnowledgeFiles(base, token, sel).then(setFiles).catch(fail);
  }, [base, token, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setFiles([]); loadFiles(); }, [loadFiles]);

  async function upload(list: FileList | null) {
    if (!list?.length || !sel) return;
    for (const f of Array.from(list)) {
      setBusy(`กำลังอัปโหลดและอ่าน ${f.name}…`);
      try {
        const up = await api.uploadFile(base, token, f);
        await api.addKnowledgeFile(base, token, sel, up.id);
      } catch (e) { fail(e); }
    }
    setBusy(''); flash(true, 'เพิ่มไฟล์เข้าคลังความรู้แล้ว — พนักงานถามได้ทันที'); loadFiles(); reload();
  }
  async function create(e: FormEvent) {
    e.preventDefault();
    try { const k = await api.createKnowledge(base, token, nk.name.trim(), nk.description.trim()); setSel(k.id); setCreating(false); setNk({ name: '', description: '' }); flash(true, `สร้างคลัง “${k.name}” แล้ว`); reload(); } catch (e) { fail(e); }
  }

  return (
    <div className="kb-layout">
      <aside className="kb-list">
        {kbs.map((k) => (
          <button key={k.id} className={'kb-item' + (k.id === sel ? ' on' : '')} onClick={() => setSel(k.id)}>
            <span className="m-ico blue"><Book size={14} /></span>
            <span className="col grow"><b>{k.name}</b><small className="muted">{k.file_count ?? '—'} ไฟล์</small></span>
          </button>
        ))}
        {creating ? (
          <form className="panel col gap8" onSubmit={create}>
            <input className="input" required placeholder="ชื่อคลัง เช่น ฝ่ายขาย" aria-label="ชื่อคลังความรู้" value={nk.name} onChange={(e) => setNk({ ...nk, name: e.target.value })} />
            <input className="input" placeholder="คำอธิบาย" aria-label="คำอธิบาย" value={nk.description} onChange={(e) => setNk({ ...nk, description: e.target.value })} />
            <div className="row-gap"><button type="button" className="btn-ghost" onClick={() => setCreating(false)}>ยกเลิก</button><button className="btn-dark sm">สร้าง</button></div>
          </form>
        ) : <button className="btn-ghost" onClick={() => setCreating(true)}><Plus size={14} />สร้างคลังใหม่</button>}
      </aside>
      <section className="panel grow">
        {kb ? (
          <>
            <div className="toolbar">
              <div className="col grow"><h3>{kb.name}</h3><span className="muted small">{kb.description || 'ไม่มีคำอธิบาย'}</span></div>
              <input ref={inp} type="file" multiple hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md,.csv" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
              <button className="btn-primary sm" onClick={() => inp.current?.click()} disabled={!!busy}><Plus size={15} />เพิ่มเอกสาร</button>
            </div>
            {busy && <div className="note"><span className="spinner" />{busy}</div>}
            <table className="tbl">
              <thead><tr><th>ไฟล์</th><th>ขนาด</th><th>เพิ่มเมื่อ</th><th aria-label="จัดการ" /></tr></thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <td><span className="row-gap center-v"><span className="file-ico"><Doc size={13} /></span>{f.meta?.name ?? f.filename}</span></td>
                    <td className="muted small">{fmtSize(f.meta?.size)}</td>
                    <td className="muted small">{fmtDate(f.created_at ?? f.updated_at)}</td>
                    <td className="actions-cell">
                      <ConfirmButton label="เอาออก" confirm="ยืนยันเอาออก" onConfirm={async () => {
                        try { await api.removeKnowledgeFile(base, token, kb.id, f.id); flash(true, `เอา ${f.meta?.name ?? f.filename} ออกแล้ว`); loadFiles(); reload(); } catch (e) { fail(e); }
                      }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {files.length === 0 && !busy && <p className="muted pad">ยังไม่มีเอกสารในคลังนี้ — กด “เพิ่มเอกสาร” (PDF, Word, Excel, PowerPoint, ข้อความ)</p>}
            <p className="muted small">PDF ที่เป็นภาพสแกน ให้แปลงด้วย <code>server/ocr.sh</code> ก่อน แล้วอัปโหลดไฟล์ .md ที่ได้</p>
          </>
        ) : <p className="muted">ยังไม่มีคลังความรู้ — สร้างคลังแรกทางซ้าย</p>}
      </section>
    </div>
  );
}

function splitComment(c = '') {
  const m = /คำถาม:\s*([\s\S]*?)\n\nคำตอบของ AI:\s*([\s\S]*)/.exec(c);
  return m ? { q: m[1].trim(), a: m[2].trim() } : { q: '', a: c };
}

function FeedbackTab({ base, token, fbs, kbs, reload, flash, fail }: {
  base: string; token: string; fbs: Feedback[]; kbs: Knowledge[]; reload: () => void; flash: (ok: boolean, t: string) => void; fail: (e: unknown) => void;
}) {
  const [showDone, setShowDone] = useState(false);
  const [teach, setTeach] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [kbId, setKbId] = useState(kbs[0]?.id ?? '');
  const list = fbs.filter(isDown).filter((f) => showDone || !f.data?.resolved);

  const resolve = async (f: Feedback, resolved = true) => {
    try { await api.updateFeedback(base, token, { ...f, data: { ...f.data, resolved } }); reload(); } catch (e) { fail(e); }
  };

  /** บันทึกคำตอบที่ถูกเป็นไฟล์ Markdown ลงคลังความรู้ แล้วปิดเรื่อง */
  async function saveAnswer(f: Feedback) {
    const { q } = splitComment(f.data?.comment);
    if (!answer.trim() || !kbId) { flash(false, 'พิมพ์คำตอบที่ถูก และเลือกคลังความรู้ก่อน'); return; }
    const md = `# ${q || 'คำถามจากพนักงาน'}\n\n${answer.trim()}\n\n---\nพนักงานอาจถามว่า: ${q}\nบันทึกโดยผู้ดูแล ${new Date().toLocaleDateString('th-TH')}\n`;
    const safe = (q || 'คำตอบ').replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60);
    try {
      const up = await api.uploadFile(base, token, new File([md], `คำตอบที่ถูก - ${safe}.md`, { type: 'text/markdown' }));
      await api.addKnowledgeFile(base, token, kbId, up.id);
      await api.updateFeedback(base, token, { ...f, data: { ...f.data, resolved: true } });
      flash(true, 'สอนแล้ว — AI จะใช้คำตอบนี้ตั้งแต่คำถามถัดไป');
      setTeach(null); setAnswer(''); reload();
    } catch (e) { fail(e); }
  }

  return (
    <div className="stack">
      <div className="toolbar">
        <p className="muted small grow">คำตอบที่พนักงานกด 👎 แล้วกด “ส่งให้ผู้ดูแล” · พิมพ์คำตอบที่ถูกแล้วบันทึก = สอน AI ทันที</p>
        <label className="check"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} />แสดงเรื่องที่แก้แล้ว</label>
      </div>
      {list.length === 0 && <div className="panel empty"><Check size={18} className="ok" />ไม่มีคำตอบที่รอแก้</div>}
      {list.map((f) => {
        const { q, a } = splitComment(f.data?.comment);
        const done = !!f.data?.resolved;
        return (
          <article key={f.id} className={'panel fb' + (done ? ' done' : '')}>
            <div className="fb-head">
              <span className="fb-ico"><ThumbDown size={14} /></span>
              <b className="grow">{q || '(ไม่มีข้อความคำถาม)'}</b>
              {done && <span className="tag ok">แก้แล้ว</span>}
            </div>
            <div className="muted small">{f.user?.name ?? f.user?.email ?? f.user_id} · {fmtDate(f.created_at)} · {f.data?.model_id}</div>
            <details><summary className="small">คำตอบเดิมของ AI</summary><pre className="fb-answer">{a}</pre></details>
            {teach === f.id ? (
              <div className="col gap8">
                <textarea className="input area" rows={4} aria-label="คำตอบที่ถูกต้อง" placeholder="พิมพ์คำตอบที่ถูกต้อง เหมือนอธิบายให้พนักงานใหม่ฟัง" value={answer} onChange={(e) => setAnswer(e.target.value)} autoFocus />
                <div className="row-gap center-v">
                  <span className="small muted">บันทึกลงคลัง</span>
                  <select className="input sm" aria-label="เลือกคลังความรู้" value={kbId} onChange={(e) => setKbId(e.target.value)}>
                    {kbs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select>
                  <span className="grow" />
                  <button className="btn-ghost" onClick={() => setTeach(null)}><X size={13} />ยกเลิก</button>
                  <button className="btn-primary sm" onClick={() => saveAnswer(f)}><Check size={14} />บันทึกและสอน AI</button>
                </div>
              </div>
            ) : (
              <div className="row-gap">
                {!done && <button className="btn-primary sm" onClick={() => { setTeach(f.id); setAnswer(''); }}>ตอบเพื่อสอน</button>}
                <button className="btn-ghost" onClick={() => resolve(f, !done)}>{done ? 'เปิดเรื่องใหม่' : 'ปิดเรื่อง (ไม่ต้องสอน)'}</button>
                <ConfirmButton label="ลบ" confirm="ยืนยันลบ" onConfirm={async () => { try { await api.deleteFeedback(base, token, f.id); reload(); } catch (e) { fail(e); } }} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

interface Issued { name: string; login: string; password: string; isNew: boolean }

/** แสดงชื่อผู้ใช้ + รหัสชั่วคราวให้ผู้ดูแลส่งต่อ (แสดงครั้งเดียว ไม่ได้เก็บไว้ที่ไหน) */
function IssuedCard({ issued, onClose, flash }: { issued: Issued; onClose: () => void; flash: (ok: boolean, t: string) => void }) {
  const text = `เข้าใช้ ICONNEX AI\nชื่อผู้ใช้: ${issued.login}\nรหัสผ่านชั่วคราว: ${issued.password}\nเข้าครั้งแรกระบบจะให้ตั้งรหัสผ่านใหม่`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); flash(true, 'คัดลอกแล้ว — ส่งให้พนักงานทางแชตบริษัทได้เลย'); }
    catch { flash(false, 'คัดลอกไม่ได้ — เลือกข้อความแล้วคัดลอกเอง'); }
  };
  return (
    <section className="panel issued" role="status">
      <div className="issued-head">
        <span className="issued-ok"><Check size={16} /></span>
        <div>
          <b>{issued.isNew ? `สร้างบัญชี ${issued.name} แล้ว` : `สุ่มรหัสใหม่ให้ ${issued.name} แล้ว`}</b>
          <p className="muted small">ส่งข้อมูลนี้ให้พนักงาน · รหัสแสดงครั้งเดียว ปิดแล้วดูอีกไม่ได้</p>
        </div>
      </div>
      <dl className="cred">
        <div><dt>ชื่อผู้ใช้</dt><dd className="mono">{issued.login}</dd></div>
        <div><dt>รหัสผ่านชั่วคราว</dt><dd className="mono big">{issued.password}</dd></div>
      </dl>
      <div className="form-actions">
        <button className="btn-ghost" onClick={onClose}>เสร็จแล้ว</button>
        <button className="btn-primary sm" onClick={copy}>คัดลอกไปส่งให้พนักงาน</button>
      </div>
    </section>
  );
}

const textOf = (c: unknown): string =>
  typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (p && typeof p === 'object' && 'text' in p ? String((p as { text: unknown }).text) : '')).join(' ') : '';

/** คำถามยอดฮิต: รวมคำถามจากแชตทุกคน จับกลุ่มที่ความหมายเดียวกัน → เลือกเป็นคำถามแนะนำ / เขียนคำตอบมาตรฐาน */
function QuestionsTab({ base, token, models, kbs, flash, fail }: {
  base: string; token: string; models: Model[]; kbs: Knowledge[]; flash: (ok: boolean, t: string) => void; fail: (e: unknown) => void;
}) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [stats, setStats] = useState({ questions: 0, chats: 0, people: 0 });
  const [wm, setWm] = useState<api.WorkspaceModel | null>(null);
  const [err, setErr] = useState('');
  const [teach, setTeach] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [kbId, setKbId] = useState(kbs[0]?.id ?? '');
  const [limit, setLimit] = useState(30);

  const load = useCallback(async () => {
    setErr('');
    try {
      const chats = await api.adminAllChats(base, token);
      const asked: Asked[] = chats.flatMap((c) => (c.chat?.messages ?? []).filter((m) => m.role === 'user')
        .map((m) => ({ text: textOf(m.content), user: c.user_id, at: m.timestamp ?? c.updated_at })));
      setGroups(groupQuestions(asked));
      setStats({ questions: asked.length, chats: chats.length, people: new Set(chats.map((c) => c.user_id)).size });
    } catch (e) {
      setGroups([]);
      setErr((e as Error).message + ' — ตรวจว่า Open WebUI เปิด ENABLE_ADMIN_EXPORT ไว้ (ค่าเริ่มต้นเปิด)');
    }
    // ผู้ช่วยที่สร้างใน Workspace (ICONNEX ก่อน) ไว้เก็บคำถามแนะนำ
    for (const m of models.filter((x) => x.kind !== 'ocr').slice(0, 4)) {
      const w = await api.getWorkspaceModel(base, token, m.id).catch(() => null);
      if (w) { setWm(w); break; }
    }
  }, [base, token, models]);
  useEffect(() => { load(); }, [load]);

  const pinned = (wm?.meta.suggestion_prompts ?? []).map((p) => p.content);
  const answered = new Set(wm?.meta.icn_answered ?? []);

  async function saveMeta(meta: Partial<api.WorkspaceModel['meta']>, ok: string) {
    if (!wm) { flash(false, 'ยังไม่มีผู้ช่วยใน Workspace — สร้าง "ผู้ช่วย ICONNEX" ใน Open WebUI ก่อน'); return; }
    const next = { ...wm, meta: { ...wm.meta, ...meta } };
    try { await api.updateWorkspaceModel(base, token, next); setWm(next); flash(true, ok); } catch (e) { fail(e); }
  }
  const setPinned = (list: string[], ok: string) =>
    saveMeta({ suggestion_prompts: list.slice(0, 12).map((content) => ({ content, title: [content, 'คนในบริษัทถามบ่อย'] })) }, ok);
  const togglePin = (q: string) => pinned.includes(q)
    ? setPinned(pinned.filter((x) => x !== q), 'เอาออกจากคำถามแนะนำแล้ว')
    : setPinned([...pinned, q], 'เพิ่มเป็นคำถามแนะนำแล้ว — พนักงานจะเห็นตอนเปิดแอปครั้งถัดไป');

  /** คำตอบมาตรฐาน: ใส่ทุกแบบที่คนถามไว้ในไฟล์ → AI จับคู่คำถามที่พิมพ์ต่างกันได้ */
  async function saveAnswer(g: Group) {
    if (!answer.trim() || !kbId) { flash(false, 'พิมพ์คำตอบ และเลือกคลังความรู้ก่อน'); return; }
    const asks = [g.question, ...g.variants].map((v) => `- ${v}`).join('\n');
    const md = `# ${g.question}\n\n${answer.trim()}\n\n## คนในบริษัทถามเรื่องนี้แบบนี้\n${asks}\n\n---\nคำตอบมาตรฐาน บันทึกโดยผู้ดูแล ${new Date().toLocaleDateString('th-TH')}\n`;
    const safe = g.question.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60);
    try {
      const up = await api.uploadFile(base, token, new File([md], `คำตอบมาตรฐาน - ${safe}.md`, { type: 'text/markdown' }));
      await api.addKnowledgeFile(base, token, kbId, up.id);
      setTeach(null); setAnswer('');
      if (wm) await saveMeta({ icn_answered: [...answered, g.key] }, 'บันทึกคำตอบมาตรฐานแล้ว — AI ใช้ได้ตั้งแต่คำถามถัดไป');
      else flash(true, 'บันทึกคำตอบมาตรฐานแล้ว — AI ใช้ได้ตั้งแต่คำถามถัดไป');
    } catch (e) { fail(e); }
  }

  if (!groups) return <p className="muted pad">กำลังรวมคำถามจากแชตทุกคน…</p>;
  const top = groups.filter((g) => g.count > 1 || groups.length < 15);

  return (
    <div className="stack">
      <section className="panel q-intro">
        <span className="q-ico"><Sparkle size={18} /></span>
        <div className="grow">
          <b>AI เรียนรู้วิธีถามของคนในบริษัท</b>
          <p className="muted small">รวม {stats.questions.toLocaleString()} คำถามจาก {stats.chats} แชต ({stats.people} คน) · จับกลุ่มคำถามที่ความหมายเดียวกันแต่พิมพ์ต่างกันได้ {groups.length} เรื่อง · ไม่แสดงชื่อคนถาม</p>
        </div>
        <button className="btn-ghost" onClick={load}><Retry size={14} />วิเคราะห์ใหม่</button>
      </section>
      {err && <div className="error">{err}</div>}

      <section className="panel">
        <div className="row-between">
          <b>คำถามแนะนำที่พนักงานเห็น ({pinned.length}/12)</b>
          <button className="btn-primary sm" disabled={!top.length} onClick={() => setPinned(top.slice(0, 8).map((g) => g.question), 'ใช้ 8 เรื่องที่ถามบ่อยสุดเป็นคำถามแนะนำแล้ว')}>
            <Sparkle size={14} />ใช้ 8 เรื่องที่ถามบ่อยสุด
          </button>
        </div>
        <p className="muted small">ขึ้นเป็นปุ่มในหน้าแรก และใช้เดาคำถามตอนพนักงานพิมพ์{wm ? ` · เก็บไว้ในผู้ช่วย "${wm.name}"` : ' · ต้องมีผู้ช่วยที่สร้างใน Workspace ของ Open WebUI ก่อน'}</p>
        <div className="chips">
          {pinned.length === 0 && <span className="muted small">ยังไม่ได้เลือก — หน้าแรกใช้คำถามตัวอย่างไปก่อน</span>}
          {pinned.map((p) => <span key={p} className="chip">{p}<button className="x inline" aria-label={`เอา ${p} ออก`} onClick={() => togglePin(p)}><X size={11} /></button></span>)}
        </div>
      </section>

      {top.length === 0 && <p className="muted pad">ยังไม่มีคำถามที่ถามซ้ำ — ให้พนักงานใช้งานสักพัก ระบบจะค่อยๆ เห็นรูปแบบเอง</p>}
      {top.slice(0, limit).map((g, i) => (
        <section key={g.key} className="panel q-item">
          <div className="q-rank">{i + 1}</div>
          <div className="grow">
            <div className="q-head">
              <b>{g.question}</b>
              {answered.has(g.key) && <span className="tag ok">มีคำตอบมาตรฐาน</span>}
            </div>
            <p className="muted small">ถาม {g.count} ครั้ง · {g.people} คน · ล่าสุด {fmtDate(g.last)}</p>
            {g.variants.length > 0 && (
              <div className="variants"><span className="muted small">ถามแบบอื่น:</span>{g.variants.map((v) => <span key={v} className="variant">{v}</span>)}</div>
            )}
            {teach === g.key && (
              <div className="teach">
                <textarea className="input" rows={4} autoFocus value={answer} onChange={(e) => setAnswer(e.target.value)}
                  placeholder="คำตอบที่ถูกต้องของบริษัท — AI จะใช้ตอบทุกครั้งที่มีคนถามเรื่องนี้ ไม่ว่าจะพิมพ์แบบไหน" />
                <div className="row-gap">
                  <select className="input sm" aria-label="คลังความรู้" value={kbId} onChange={(e) => setKbId(e.target.value)}>
                    {kbs.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select>
                  <button className="btn-ghost" onClick={() => setTeach(null)}>ยกเลิก</button>
                  <button className="btn-dark" onClick={() => saveAnswer(g)}>บันทึกคำตอบมาตรฐาน</button>
                </div>
              </div>
            )}
          </div>
          <div className="q-actions">
            <button className={pinned.includes(g.question) ? 'btn-primary xs' : 'btn-ghost'} onClick={() => togglePin(g.question)}>
              {pinned.includes(g.question) ? <><Check size={13} />แนะนำอยู่</> : 'แนะนำให้ทุกคน'}
            </button>
            <button className="btn-ghost" onClick={() => { setTeach(teach === g.key ? null : g.key); setAnswer(''); }}><Book size={14} />เขียนคำตอบ</button>
          </div>
        </section>
      ))}
      {top.length > limit && <button className="btn-ghost center" onClick={() => setLimit((n) => n + 30)}>ดูเพิ่ม ({top.length - limit})</button>}
    </div>
  );
}
