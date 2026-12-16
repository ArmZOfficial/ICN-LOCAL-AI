import { useMemo, useState } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { ChatMsg } from './store';
import { isTauri } from './api';
import { Check, ChevronUp, Chevron, Copy, Doc, Retry, ThumbDown, ThumbUp } from './icons';

marked.setOptions({ gfm: true, breaks: true });

function Markdown({ text }: { text: string }) {
  const html = useMemo(() => DOMPurify.sanitize(marked.parse(text, { async: false }) as string), [text]);
  // ลิงก์ในคำตอบ: เปิดในเบราว์เซอร์ของเครื่อง ไม่ให้หน้าแอปเปลี่ยนไป
  const onClick = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a?.href || !/^https?:/.test(a.href)) return;
    e.preventDefault();
    if (isTauri) openUrl(a.href); else window.open(a.href, '_blank', 'noopener');
  };
  return <div className="md" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function UserMessage({ m }: { m: ChatMsg }) {
  return (
    <div className="msg-user">
      {(m.images?.length || m.files?.length) ? (
        <div className="attach-row right">
          {m.files?.map((f) => <span key={f.id} className="file-chip"><span className="file-ico"><Doc size={14} /></span>{f.name}</span>)}
          {m.images?.map((src, i) => src ? <img key={i} src={src} alt="รูปที่แนบ" className="thumb" /> : <span key={i} className="file-chip">รูปภาพ</span>)}
        </div>
      ) : null}
      {m.text && <div className="bubble">{m.text}</div>}
    </div>
  );
}

export function AssistantMessage({ m, streaming, onVote, onRetry, onReport }: {
  m: ChatMsg; streaming: boolean;
  onVote: (v: 'up' | 'down' | undefined) => void;
  onRetry: () => void;
  onReport: () => void;
}) {
  const [stepsOpen, setStepsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const thinking = streaming && !m.text;

  return (
    <div className="msg-ai">
      <div className="ai-avatar" aria-hidden />
      <div className="ai-body">
        {m.steps && m.steps.length > 0 && (
          <>
            <button className="steps-btn" onClick={() => setStepsOpen((v) => !v)} aria-expanded={stepsOpen}>
              {streaming ? <span className="spinner" /> : <Check size={14} className="ok" />}
              {streaming ? m.steps[m.steps.length - 1] : `ทำเสร็จ ${m.steps.length} ขั้นตอน`}
              {stepsOpen ? <ChevronUp size={12} /> : <Chevron size={12} />}
            </button>
            {stepsOpen && <ol className="steps">{m.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
          </>
        )}
        {thinking && <div className="typing"><span /><span /><span /></div>}
        {m.text && <div className={streaming ? 'streaming' : undefined}><Markdown text={m.text} /></div>}
        {m.error && <div className="error">{m.error}</div>}
        {m.sources && m.sources.length > 0 && (
          <div className="sources">
            {m.sources.map((s, i) => <span key={s} className="source"><b>{i + 1}</b>{s}</span>)}
          </div>
        )}
        {!streaming && m.text && (
          <div className="actions">
            <button className="icon-btn" aria-label="คัดลอก" onClick={() => { navigator.clipboard.writeText(m.text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            <button className={'icon-btn' + (m.vote === 'up' ? ' on-up' : '')} aria-label="คำตอบดี" aria-pressed={m.vote === 'up'} onClick={() => onVote(m.vote === 'up' ? undefined : 'up')}><ThumbUp size={15} /></button>
            <button className={'icon-btn' + (m.vote === 'down' ? ' on-down' : '')} aria-label="คำตอบไม่ถูก" aria-pressed={m.vote === 'down'} onClick={() => onVote(m.vote === 'down' ? undefined : 'down')}><ThumbDown size={15} /></button>
            <button className="icon-btn" aria-label="ตอบใหม่" onClick={onRetry}><Retry size={15} /></button>
            {m.modelName && <span className="model-tag">{m.modelName}</span>}
          </div>
        )}
        {m.vote === 'down' && (m.reported
          ? <div className="report done"><Check size={14} />ส่งให้ผู้ดูแลแล้ว — จะถูกนำไปสอน AI ในห้องสอน</div>
          : <div className="report">
              <span>ส่งคำถามนี้ให้ผู้ดูแลคลังความรู้ เพื่อแก้คำตอบให้ถูกในครั้งถัดไป</span>
              <button className="btn-dark sm" onClick={onReport}>ส่งให้ผู้ดูแล</button>
            </div>
        )}
      </div>
    </div>
  );
}
