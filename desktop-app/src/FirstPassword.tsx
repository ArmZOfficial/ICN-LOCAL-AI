import { useState, type FormEvent } from 'react';
import { changePassword, signIn, TEMP_PASSWORD, type User } from './api';
import { Brand } from './Orb';
import { Check, Eye, Lock } from './icons';

/** เข้าครั้งแรกด้วยรหัสชั่วคราว ICN-xxxxxx → ให้พนักงานตั้งรหัสของตัวเองก่อนใช้งาน */
export function FirstPassword({ base, user, tempPw, onDone, onCancel }: {
  base: string; user: User; tempPw: string; onDone: (u: User) => void; onCancel: () => void;
}) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const rules = [
    { ok: pw.length >= 8, text: 'อย่างน้อย 8 ตัวอักษร' },
    { ok: pw.length > 0 && pw !== tempPw && !TEMP_PASSWORD.test(pw), text: 'ไม่ใช่รหัสชั่วคราวที่ได้รับ' },
    { ok: pw.length > 0 && pw === pw2, text: 'พิมพ์ซ้ำตรงกัน' },
  ];
  const ready = rules.every((r) => r.ok);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready) { setErr('ตั้งรหัสให้ครบตามเงื่อนไขด้านล่างก่อน'); return; }
    setBusy(true); setErr('');
    try {
      await changePassword(base, user.token, tempPw, pw);
      onDone(await signIn(base, user.email, pw)); // เปลี่ยนรหัสแล้วเซิร์ฟเวอร์ยกเลิก login เดิมทันที
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="frame">
      <div className="window login">
        <header className="login-top"><Brand sub="ICONNEX WORLD" /></header>
        <div className="login-body">
          <span className="first-icon" aria-hidden><Lock size={30} /></span>
          <h1>ตั้งรหัสผ่านของคุณ</h1>
          <p className="muted">สวัสดีคุณ{user.name} — รหัสที่ได้รับเป็นรหัสชั่วคราว<br />ตั้งรหัสใหม่ที่จำได้ก่อนเริ่มใช้งาน</p>

          <form onSubmit={submit} className="login-form">
            <div className="field">
              <label htmlFor="np">รหัสผ่านใหม่</label>
              <div className="pw">
                <input id="np" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
                <button type="button" className="icon-btn" aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShow((v) => !v)}><Eye size={18} /></button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="np2">พิมพ์รหัสผ่านใหม่อีกครั้ง</label>
              <input id="np2" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
            <ul className="pw-rules" aria-label="เงื่อนไขรหัสผ่าน">
              {rules.map((r) => <li key={r.text} className={r.ok ? 'ok' : ''}><Check size={13} />{r.text}</li>)}
            </ul>
            {err && <div className="error" role="alert">{err}</div>}
            <button className="btn-primary" disabled={busy || !ready}>{busy ? 'กำลังบันทึก…' : 'บันทึกและเริ่มใช้งาน'}</button>
            <button type="button" className="btn-ghost center" onClick={onCancel}>กลับไปหน้าเข้าสู่ระบบ</button>
          </form>
        </div>
      </div>
    </div>
  );
}
