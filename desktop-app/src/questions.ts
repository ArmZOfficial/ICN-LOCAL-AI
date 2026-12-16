// เรียนรู้ "วิธีถาม" ของคนในบริษัท — จับกลุ่มคำถามที่ความหมายเดียวกันแต่พิมพ์ต่างกัน
// ทำในแอปล้วนๆ ไม่ใช้โมเดล AI (เบา เร็ว ไม่แย่ง RAM เซิร์ฟเวอร์)

// คำลงท้าย / คำเกริ่น ที่ไม่เปลี่ยนความหมายของคำถาม
const FILLER = /(ครับผม|ครับ|คับ|ค่ะ|คะ|ค่า|จ้ะ|จ้า|จ๊ะ|นะคะ|นะครับ|นะ|หน่อย|ด้วย|ได้ไหม|ได้มั้ย|ได้มั๊ย|ไหม|มั้ย|มั๊ย|เหรอ|หรอ|หรือเปล่า|รึเปล่า|ป่ะ|ปะ|อ่ะ|อะ|เนี่ย|รบกวน|ขอสอบถาม|สอบถาม|อยากทราบว่า|อยากทราบ|อยากรู้ว่า|อยากรู้|ช่วยบอก|ช่วย|ขอถาม|ขอ|พี่|น้อง|แอดมิน|please|pls)/gi;
const GREETING = /^(สวัสดี|หวัดดี|ขอบคุณ|ขอบใจ|โอเค|ok|okay|hi|hello|test|ทดสอบ)$/i;

/** ตัดส่วนที่ไม่ใช่คำถาม (ข้อความจากรูป / OCR ที่แอปต่อท้าย) */
export function questionText(content: string): string {
  return content.split(/\n\s*\n\[/)[0].split('\n')[0].trim();
}

export function normalize(q: string): string {
  return questionText(q).toLowerCase().replace(FILLER, '').replace(/[\s\p{P}\p{S}]+/gu, '');
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>();
  const chars = [...s];
  for (let i = 0; i < chars.length - 1; i++) {
    const g = chars[i] + chars[i + 1];
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

/** ความคล้าย 0–1 (Dice ของคู่ตัวอักษร — ใช้กับภาษาไทยที่ไม่มีเว้นวรรคได้ดี) */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const A = bigrams(a), B = bigrams(b);
  let inter = 0, total = 0;
  for (const [g, n] of A) { inter += Math.min(n, B.get(g) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return (2 * inter) / total;
}

export interface Asked { text: string; user: string; at: number }
export interface Group {
  key: string;        // normalize() ของคำถามตัวแทน
  question: string;   // แบบที่ถามบ่อยที่สุด
  variants: string[]; // วิธีถามแบบอื่นๆ ที่เจอ
  count: number;
  people: number;
  last: number;
}

const SAME = 0.55;

/** จับกลุ่มคำถาม เรียงจากถามบ่อยสุด (ใช้คำถามล่าสุดไม่เกิน 3,000 ข้อ) */
export function groupQuestions(items: Asked[]): Group[] {
  const recent = [...items].sort((a, b) => b.at - a.at).slice(0, 3000);
  const groups: { key: string; norm: string[]; texts: Map<string, number>; users: Set<string>; count: number; last: number }[] = [];
  for (const it of recent) {
    const text = questionText(it.text);
    const n = normalize(text);
    if (n.length < 4 || GREETING.test(n) || text.length > 200) continue;
    let best: (typeof groups)[number] | null = null, bestScore = 0;
    for (const g of groups) {
      // เทียบกับทุกแบบที่เคยถามในกลุ่ม (ลำดับคำต่างกันก็ยังจับได้)
      let s = similarity(n, g.key);
      for (const v of g.norm.slice(0, 12)) if (s < SAME) s = Math.max(s, similarity(n, v));
      if (s > bestScore) { bestScore = s; best = g; }
    }
    const g = best && bestScore >= SAME ? best : (groups[groups.push({ key: n, norm: [], texts: new Map(), users: new Set(), count: 0, last: 0 }) - 1]);
    g.norm.push(n);
    g.texts.set(text, (g.texts.get(text) ?? 0) + 1);
    g.users.add(it.user);
    g.count++;
    g.last = Math.max(g.last, it.at);
  }
  return groups.map((g) => {
    const ranked = [...g.texts.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).map(([t]) => t);
    return { key: g.key, question: ranked[0], variants: ranked.slice(1, 6), count: g.count, people: g.users.size, last: g.last };
  }).sort((a, b) => b.count - a.count || b.last - a.last);
}

/** เดาคำถามจากที่กำลังพิมพ์ — คืนคำถามที่คล้ายที่สุด (ไม่เกิน limit ข้อ) */
export function guess(typed: string, pool: string[], limit = 3): string[] {
  const t = normalize(typed);
  if (t.length < 2) return [];
  const raw = typed.trim().toLowerCase();
  const seen = new Set<string>();
  return pool
    .filter((q) => { const n = normalize(q); if (!n || seen.has(n) || n === t) return false; seen.add(n); return true; })
    .map((q) => {
      const n = normalize(q);
      const score = q.toLowerCase().startsWith(raw) ? 2 : n.includes(t) ? 1.5 : similarity(t, n.slice(0, Math.max(t.length + 4, 6))) + similarity(t, n) * 0.5;
      return { q, score };
    })
    .filter((x) => x.score >= 0.55)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.q);
}
