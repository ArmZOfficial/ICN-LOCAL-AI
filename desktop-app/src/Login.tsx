import { useEffect, useState, type FormEvent } from 'react';
import { isTauri, ping, serverLabel, signIn, toEmail, TEMP_PASSWORD, type User } from './api';
import { saveSettings, type Settings } from './store';
import { Orb, Brand, Wordmark } from './Orb';
import { Eye, Lock, Book, Image, Gear } from './icons';
import { ThemeSwitch, type ThemePref } from './theme';

export function Login({ settings, onSettings, onLogin, theme, onTheme }: {
  theme: ThemePref;
  onTheme: (t: ThemePref) => void;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onLogin: (u: User, remember: boolean, tempPw?: string) => void;
}) {
  const [login, setLogin] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [online, setOnline] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [server, setServer] = useState(settings.server);

  useEffect(() => {
    let live = true;
    setOnline(null);
    ping(settings.server).then((ok) => live && setOnline(ok));
    return () => { live = false; };
  }, [settings.server]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!login.trim() || !pw) { setErr('กรอกชื่อผู้ใช้และรหัสผ่าน'); return; }
    setBusy(true); setErr('');
    try {
      const u = await signIn(settings.server, toEmail(login, settings.domain), pw);
      onLogin(u, remember, TEMP_PASSWORD.test(pw) ? pw : undefined);
    } catch (e) {
      setErr((e as Error).message);
    } finally { setBusy(false); }
  }

  function saveServer() {
    const s = { ...settings, server: server.trim().replace(/\/+$/, '') };
    saveSettings(s); onSettings(s); setEditing(false);
  }

  const host = serverLabel(settings.server);

  return (
    <div className="frame">
      <div className="window login">
        <header className="login-top">
          <Brand sub="ICONNEX WORLD" />
          <div className="right">
          <ThemeSwitch pref={theme} onChange={onTheme} />
          <button className="pill" onClick={() => isTauri && setEditing((v) => !v)} aria-expanded={isTauri ? editing : undefined} disabled={!isTauri} title={isTauri ? 'ตั้งที่อยู่เซิร์ฟเวอร์' : undefined}>
            <span className={'dot ' + (online ? 'ok' : online === false ? 'bad' : '')} />
            {online === null ? 'กำลังเช็คเซิร์ฟเวอร์…' : online ? `เชื่อมต่อ ${host} แล้ว` : `ติดต่อ ${host} ไม่ได้`}
            {isTauri && <Gear size={13} />}
          </button>
          </div>
        </header>

        {editing && (
          <div className="server-box">
            <label htmlFor="srv">ที่อยู่เซิร์ฟเวอร์</label>
            <div className="row-gap">
              <input id="srv" value={server} onChange={(e) => setServer(e.target.value)} placeholder="http://icn-ai.local:8080" />
              <button className="btn-dark" onClick={saveServer}>บันทึก</button>
            </div>
          </div>
        )}

        <div className="login-body">
          <Orb size={116} />
          <h1>ยินดีต้อนรับสู่ ICONNEX AI</h1>
          <p className="muted">ผู้ช่วยที่รู้จักบริษัทเรา ใช้ได้เฉพาะพนักงาน</p>

          <form onSubmit={submit} className="login-form">
            <div className="field">
              <label htmlFor="u">ชื่อผู้ใช้</label>
              <input id="u" autoComplete="username" placeholder="เช่น somchai" value={login} onChange={(e) => setLogin(e.target.value)} autoFocus />
            </div>
            <div className="field">
              <label htmlFor="p">รหัสผ่าน</label>
              <div className="pw">
                <input id="p" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="รหัสผ่าน" value={pw} onChange={(e) => setPw(e.target.value)} />
                <button type="button" className="icon-btn" aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setShow((v) => !v)}><Eye size={18} /></button>
              </div>
            </div>
            <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />จดจำฉันไว้ในเครื่องนี้</label>
            {err && <div className="error" role="alert">{err}</div>}
            <button className="btn-primary" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</button>
          </form>

          <div className="features">
            <div><span className="ft green"><Lock size={17} /></span>ข้อมูลไม่ออก<br />นอกบริษัท</div>
            <div><span className="ft blue"><Book size={17} /></span>ตอบจากเอกสาร<br />ของบริษัท</div>
            <div><span className="ft orange"><Image size={17} /></span>อ่านรูป PDF<br />และไฟล์ได้</div>
          </div>
        </div>
        <p className="muted small center">ยังไม่มีบัญชี? ติดต่อผู้ดูแลระบบเพื่อขอสิทธิ์ใช้งาน · เวอร์ชัน 0.1</p>
        <div className="login-foot"><span>ใช้ภายใน</span><Wordmark /></div>
      </div>
    </div>
  );
}
