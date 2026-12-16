import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import * as api from './api';
import type { AdminUser, Feedback, KFile, Knowledge, Model, Role, User } from './api';
import { Book, Check, Doc, Plus, Retry, ThumbDown, X } from './icons';

type Tab = 'overview' | 'users' | 'knowledge' | 'feedback';
const ROLE_LABEL: Record<Role, string> = { admin: 'ผู้ดูแล', user: 'พนักงาน', pending: 'รออนุมัติ' };

const fmtDate = (sec?: number) => (sec ? new Date(sec * (sec > 1e12 ? 1 : 1000)).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const fmtSize = (b?: number) => (b == null ? '' : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const isDown = (f: Feedback) => Number(f.data?.rating) < 0;

function openExternal(url: string) {
  if (api.isTauri) openUrl(url); else window.open(url, '_blank', 'noopener');
}

/** ปุ่มที่ต้องกดสองครั้ง (ใช้กับการลบ) */
function ConfirmButton({ label, confirm, onConfirm, className = 'btn-ghost danger' }: { label: string; confirm: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return armed
    ? <button className="btn-danger" onClick={() => { setArmed(false); onConfirm(); }}>{confirm}</button>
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
  const [form, setForm] = useState({ name: '', login: '', password: '', role: 'user' as Role });
  const [pwFor, setPwFor] = useState<string | null>(null);
  const [newPw, setNewPw] = useState('');

  async function add(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) { flash(false, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'); return; }
    try {
      await api.adminAddUser(base, token, { name: form.name.trim(), email: api.toEmail(form.login, domain), password: form.password, role: form.role });
      flash(true, `เพิ่มบัญชี ${form.name} แล้ว`);
      setForm({ name: '', login: '', password: '', role: 'user' }); setAdding(false); reload();
    } catch (e) { fail(e); }
  }
  const setRole = async (u: AdminUser, role: Role) => {
    try { await api.adminUpdateUser(base, token, u.id, { role }); flash(true, `เปลี่ยน ${u.name} เป็น${ROLE_LABEL[role]}แล้ว`); reload(); } catch (e) { fail(e); }
  };
  const setPassword = async (u: AdminUser) => {
    if (newPw.length < 8) { flash(false, 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'); return; }
    try { await api.adminUpdateUser(base, token, u.id, { password: newPw }); flash(true, `ตั้งรหัสผ่านใหม่ให้ ${u.name} แล้ว`); setPwFor(null); setNewPw(''); } catch (e) { fail(e); }
  };
  const remove = async (u: AdminUser) => {
    try { await api.adminDeleteUser(base, token, u.id); flash(true, `ลบบัญชี ${u.name} แล้ว`); reload(); } catch (e) { fail(e); }
  };

  const shown = users.filter((u) => (u.name + u.email).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.role === 'pending') - Number(a.role === 'pending'));

  return (
    <div className="stack">
      <div className="toolbar">
        <input className="input" placeholder="ค้นหาชื่อหรืออีเมล..." aria-label="ค้นหาผู้ใช้" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn-primary sm" onClick={() => setAdding((v) => !v)}><Plus size={15} />เพิ่มพนักงาน</button>
      </div>
      {adding && (
        <form className="panel form-grid" onSubmit={add}>
          <label>ชื่อที่แสดง<input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="สมชาย ใจดี" /></label>
          <label>ชื่อผู้ใช้<input className="input" required value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} placeholder={`somchai (จะเป็น somchai@${domain})`} /></label>
          <label>รหัสผ่านเริ่มต้น<input className="input" required type="text" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="อย่างน้อย 8 ตัว" /></label>
          <label>สิทธิ์
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <option value="user">พนักงาน</option><option value="admin">ผู้ดูแล</option>
            </select>
          </label>
          <div className="form-actions"><button type="button" className="btn-ghost" onClick={() => setAdding(false)}>ยกเลิก</button><button className="btn-dark">บันทึกบัญชี</button></div>
        </form>
      )}
      <section className="panel flush">
        <table className="tbl">
          <thead><tr><th>ชื่อ</th><th>อีเมล / ชื่อผู้ใช้</th><th>สิทธิ์</th><th>ใช้งานล่าสุด</th><th aria-label="จัดการ" /></tr></thead>
          <tbody>
            {shown.map((u) => {
              const self = u.id === me.id;
              return [
                <tr key={u.id} className={u.role === 'pending' ? 'hl' : ''}>
                  <td><b>{u.name}</b>{self && <span className="tag">คุณ</span>}</td>
                  <td className="mono">{u.email}</td>
                  <td>
                    {u.role === 'pending'
                      ? <button className="btn-primary xs" onClick={() => setRole(u, 'user')}><Check size={13} />อนุมัติ</button>
                      : <select className="input sm" aria-label={`สิทธิ์ของ ${u.name}`} value={u.role} disabled={self} onChange={(e) => setRole(u, e.target.value as Role)}>
                          <option value="user">พนักงาน</option><option value="admin">ผู้ดูแล</option><option value="pending">ระงับ (รออนุมัติ)</option>
                        </select>}
                  </td>
                  <td className="muted small">{fmtDate(u.last_active_at)}</td>
                  <td className="actions-cell">
                    <button className="btn-ghost" onClick={() => { setPwFor(pwFor === u.id ? null : u.id); setNewPw(''); }}>ตั้งรหัสใหม่</button>
                    {!self && <ConfirmButton label="ลบ" confirm="ยืนยันลบบัญชี" onConfirm={() => remove(u)} />}
                  </td>
                </tr>,
                pwFor === u.id && (
                  <tr key={u.id + '-pw'} className="sub"><td colSpan={5}>
                    <div className="row-gap">
                      <input className="input" type="text" autoComplete="new-password" aria-label="รหัสผ่านใหม่" placeholder={`รหัสผ่านใหม่ของ ${u.name} (อย่างน้อย 8 ตัว)`} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
                      <button className="btn-dark" onClick={() => setPassword(u)}>บันทึกรหัสใหม่</button>
                    </div>
                  </td></tr>
                ),
              ];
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
