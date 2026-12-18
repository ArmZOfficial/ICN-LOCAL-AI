import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Model } from './api';
import { guess } from './questions';
import { ArrowUp, Book, Check, Chevron, Clip, Doc, Search, Sparkle, Stop, X } from './icons';

export interface Attachments { images: string[]; files: File[] }

const readAsDataURL = (f: File) => new Promise<string>((ok, bad) => {
  const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = bad; r.readAsDataURL(f);
});

export function Composer({ models, modelId, onModel, auto, onAuto, temp, onTemp, busy, loadingModels, onSend, onStop, compact, prefill, hints = [] }: {
  models: Model[]; modelId: string; onModel: (id: string) => void;
  auto: boolean; onAuto: (v: boolean) => void;
  temp: boolean; onTemp: (v: boolean) => void;
  busy: boolean; loadingModels?: boolean; compact?: boolean; prefill?: { text: string; n: number };
  onSend: (text: string, a: Attachments) => Promise<boolean | void> | boolean | void; onStop: () => void;
  hints?: string[]; // คำถามที่คนในบริษัทถามบ่อย + ที่ตัวเองเคยถาม — ไว้เดาตอนพิมพ์
}) {
  const [text, setText] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState('');
  const ta = useRef<HTMLTextAreaElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const cur = models.find((m) => m.id === modelId);
  const autoCur = models.find((m) => /ICONNEX/i.test(m.name) || m.id === 'icn-assistant') ?? models[0];
  const [hi, setHi] = useState(-1);          // ตัวเลือกที่เลือกด้วยลูกศร
  const [hideGuess, setHideGuess] = useState(false);
  const guesses = useMemo(() => (hideGuess || text.includes('\n') ? [] : guess(text, hints)), [text, hints, hideGuess]);
  useEffect(() => { setHi(-1); }, [guesses]);
  const pickGuess = (g: string) => { setText(g); setHideGuess(true); ta.current?.focus(); };

  useEffect(() => { if (prefill) { setText(prefill.text); ta.current?.focus(); } }, [prefill]);
  useEffect(() => {
    const el = ta.current; if (!el) return;
    el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }, [text]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setMenu(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [menu]);

  async function addFiles(list: FileList | null) {
    if (!list) return;
    for (const f of Array.from(list)) {
      if (f.type.startsWith('image/')) {
        const url = await readAsDataURL(f);
        setImages((a) => [...a, url]);
      } else setFiles((a) => [...a, f]);
    }
  }

  async function send() {
    if (busy || (!text.trim() && !images.length && !files.length)) return;
    const msg = text.trim();
    const att: Attachments = { images, files };
    setText(''); setImages([]); setFiles([]);
    const ok = await onSend(msg, att);
    if (ok === false) {
      setText((curText) => curText || msg);
      setImages((curImg) => (curImg.length ? curImg : att.images));
      setFiles((curFiles) => (curFiles.length ? curFiles : att.files));
    }
  }

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (guesses.length && !e.nativeEvent.isComposing) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setHi((i) => (i + 1) % guesses.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setHi((i) => (i <= 0 ? guesses.length - 1 : i - 1)); return; }
      if (e.key === 'Tab' || (e.key === 'Enter' && hi >= 0)) { e.preventDefault(); pickGuess(guesses[Math.max(hi, 0)]); return; }
      if (e.key === 'Escape') { setHideGuess(true); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
  }

  const shown = models.filter((m) => (m.name + m.desc).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className={'composer-wrap' + (compact ? ' compact' : '')} ref={wrap}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files); }}>
      <div className="composer-glow" aria-hidden />
      <div className="composer">
        {!compact && (
          <div className="ctx-row">
            <span className="ctx-chip"><span className="ctx-ico"><Book size={12} /></span>คุยได้ทุกเรื่อง · คลังความรู้: ข้อมูลบริษัท</span>
          </div>
        )}
        {(images.length > 0 || files.length > 0) && (
          <div className="attach-row">
            {images.map((src, i) => (
              <span key={i} className="thumb-wrap"><img src={src} alt="รูปที่แนบ" className="thumb" />
                <button className="x" aria-label="เอารูปออก" onClick={() => setImages((a) => a.filter((_, j) => j !== i))}><X size={11} /></button></span>
            ))}
            {files.map((f, i) => (
              <span key={i} className="file-chip"><span className="file-ico"><Doc size={14} /></span>{f.name}
                <button className="x inline" aria-label="เอาไฟล์ออก" onClick={() => setFiles((a) => a.filter((_, j) => j !== i))}><X size={11} /></button></span>
            ))}
          </div>
        )}
        <label htmlFor="ask" className="sr-only">ข้อความถึงผู้ช่วย</label>
        {guesses.length > 0 && (
          <div className="guess" role="listbox" aria-label="คำถามที่คล้ายกัน">
            <span className="guess-label">คนในบริษัทถามแบบนี้ · Tab เลือก</span>
            {guesses.map((g, i) => (
              <button key={g} role="option" aria-selected={i === hi} className={'guess-item' + (i === hi ? ' on' : '')}
                onMouseDown={(e) => e.preventDefault()} onClick={() => pickGuess(g)}><Search size={13} />{g}</button>
            ))}
          </div>
        )}
        <textarea id="ask" ref={ta} rows={1} value={text} onChange={(e) => { setText(e.target.value); setHideGuess(false); }} onKeyDown={onKey}
          onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
          placeholder={compact ? 'ถามต่อ...' : 'คุยเรื่องชีวิตประจำวัน เรื่องงาน ข้อมูลบริษัท หรือแนบรูป/ไฟล์...'} />
        <div className="tool-row">
          <input ref={fileIn} type="file" multiple hidden accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md"
            onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
          <button className="icon-btn" aria-label="แนบไฟล์หรือรูป" onClick={() => fileIn.current?.click()}><Clip size={17} /></button>
          <button className={'model-chip' + (menu ? ' open' : '')} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <span className="model-ico"><Sparkle size={12} /></span>{loadingModels && !models.length ? 'กำลังเชื่อมต่อ...' : auto ? (autoCur ? `อัตโนมัติ · ${autoCur.name}` : 'อัตโนมัติ') : (cur?.name ?? 'เลือกผู้ช่วย')}<Chevron size={13} />
          </button>
          <div className="grow" />
          {busy
            ? <button className="send" aria-label="หยุดตอบ" onClick={onStop}><Stop /></button>
            : <button className="send" aria-label="ส่งข้อความ" onClick={send} disabled={!text.trim() && !images.length && !files.length}><ArrowUp size={17} /></button>}
        </div>
      </div>

      {menu && (
        <div className="menu up" role="menu" aria-label="เลือกผู้ช่วย">
          <div className="menu-search"><Search size={14} /><input aria-label="ค้นหาผู้ช่วย" placeholder="ค้นหาผู้ช่วย..." value={q} onChange={(e) => setQ(e.target.value)} autoFocus /></div>
          <div className="menu-label">ตัวเลือก</div>
          <button role="switch" aria-checked={auto} className="menu-item" onClick={() => onAuto(!auto)}>
            <span className="grow col"><span>เลือกให้อัตโนมัติ</span><small>แนบรูปแล้วสลับไปผู้ช่วยที่อ่านรูปได้ให้เอง</small></span>
            <span className={'switch' + (auto ? ' on' : '')}><span /></span>
          </button>
          <div className="menu-label">ผู้ช่วย</div>
          {shown.length === 0 && <div className="menu-empty">ไม่พบผู้ช่วย</div>}
          {shown.map((m) => (
            <button key={m.id} role="menuitemradio" aria-checked={m.id === modelId}
              className={'menu-item' + (m.id === modelId ? ' sel' : '')}
              onClick={() => { onModel(m.id); onAuto(false); setMenu(false); }}>
              <span className={'m-ico ' + (m.vision ? 'orange' : 'blue')}>{m.vision ? <Search size={13} /> : <Sparkle size={13} />}</span>
              <span className="grow col"><span>{m.name}</span><small>{m.desc}</small></span>
              {m.id === modelId && !auto && <Check size={16} className="accent" />}
            </button>
          ))}
          <div className="menu-sep" />
          <button role="switch" aria-checked={temp} className="menu-item" onClick={() => onTemp(!temp)}>
            <span className="dash-circle" aria-hidden />
            <span className="grow">แชตชั่วคราว (ไม่บันทึกประวัติ)</span>
            <span className={'switch' + (temp ? ' on' : '')}><span /></span>
          </button>
        </div>
      )}
    </div>
  );
}
