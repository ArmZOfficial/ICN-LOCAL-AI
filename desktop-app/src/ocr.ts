// อ่านเอกสารสแกนด้วย Typhoon OCR (scb10x/typhoon-ocr1.5-3b)
// ตัวอ่าน PDF (pdf.js) โหลดเฉพาะตอนแนบ PDF ที่ไม่มีข้อความเท่านั้น — เครื่องสเปคต่ำไม่ต้องแบกไว้ตลอด

/** prompt ทางการของ Typhoon OCR 1.5 (จากแพ็กเกจ typhoon-ocr) — โมเดลถูกเทรนมากับ prompt นี้ */
export const OCR_PROMPT = `Extract all text from the image.

Instructions:
- Only return the clean Markdown.
- Do not include any explanation or extra text.
- You must include all information on the page.

Formatting Rules:
- Tables: Render tables using <table>...</table> in clean HTML format.
- Equations: Render equations using LaTeX syntax with inline ($...$) and block ($$...$$).
- Images/Charts/Diagrams: Wrap any clearly defined visual areas (e.g. charts, diagrams, pictures) in:

<figure>
Describe the image's main elements (people, objects, text), note any contextual clues (place, event, culture), mention visible text and its meaning, provide deeper analysis when relevant (especially for financial charts, graphs, or documents), comment on style or architecture if relevant, then give a concise overall summary. Describe in Thai.
</figure>

- Page Numbers: Wrap page numbers in <page_number>...</page_number> (e.g., <page_number>14</page_number>).
- Checkboxes: Use ☐ for unchecked and ☑ for checked boxes.`;

/** ค่าที่ Typhoon แนะนำ + keep_alive สั้นๆ ให้คืน RAM ให้ผู้ช่วยหลักเร็ว (เครื่อง 8 GB) */
export const OCR_PARAMS = { temperature: 0.1, top_p: 0.6, repeat_penalty: 1.1, num_ctx: 8192, keep_alive: '2m' };

export const MAX_PAGES = 10;
const MAX_DIM = 1800; // ด้านยาวสุดของภาพที่ส่งให้ OCR (ตามที่ Typhoon ใช้)

/** คำถามแบบนี้ = อยากได้ "ตัวหนังสือ" ในรูป → ใช้ OCR แทนตัวอ่านรูป */
export const WANTS_TEXT = /(ocr|สแกน|ถอดข้อความ|ถอดความ|ดึงข้อความ|พิมพ์ออกมา|พิมพ์ให้|อ่านข้อความ|อ่านตัวหนังสือ|ข้อความในรูป|ใบเสร็จ|ใบแจ้งหนี้|ใบกำกับ|ใบเสนอราคา|ใบสั่งซื้อ|สัญญา|เอกสาร|แบบฟอร์ม|ตาราง)/i;

export const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

type PdfJs = typeof import('pdfjs-dist');
let lib: Promise<PdfJs> | null = null;
function pdfjs(): Promise<PdfJs> {
  lib ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([m, w]) => {
    m.GlobalWorkerOptions.workerSrc = w.default;
    return m;
  });
  return lib;
}

async function openPdf(file: File) {
  const { getDocument } = await pdfjs();
  return getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: new URL('pdfjs-wasm/', document.baseURI).href, // ตัวถอดรหัสภาพสแกน (JBIG2 / JPEG 2000)
  }).promise;
}

/** PDF ที่เป็นภาพสแกน (คัดลอกข้อความไม่ได้) — PDF จาก Word/Excel ตอบ false */
export async function isScannedPdf(file: File): Promise<boolean> {
  // เช็คแบบเร็วก่อน: เจอฟอนต์ = มีข้อความ ไม่ต้องโหลดตัวอ่าน PDF เลย
  const head = await file.slice(0, 4_000_000).text();
  if (head.includes('/Font')) return false;
  const doc = await openPdf(file);
  try {
    const n = Math.min(doc.numPages, 3);
    let chars = 0;
    for (let i = 1; i <= n; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      chars += tc.items.reduce((s, it) => s + ('str' in it ? it.str.trim().length : 0), 0);
      page.cleanup();
    }
    return chars < 20 * n;
  } finally {
    void doc.destroy();
  }
}

/** แปลงหน้า PDF เป็นรูป (ทีละหน้า คืนหน่วยความจำทันที) */
export async function pdfToImages(file: File, onPage?: (i: number, n: number) => void): Promise<{ images: string[]; total: number }> {
  const doc = await openPdf(file);
  try {
    const n = Math.min(doc.numPages, MAX_PAGES);
    const images: string[] = [];
    for (let i = 1; i <= n; i++) {
      onPage?.(i, n);
      const page = await doc.getPage(i);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: MAX_DIM / Math.max(base.width, base.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      await page.render({ canvas, viewport: vp }).promise;
      images.push(canvas.toDataURL('image/jpeg', 0.9));
      page.cleanup();
      canvas.width = canvas.height = 0;
    }
    return { images, total: doc.numPages };
  } finally {
    void doc.destroy();
  }
}

/** ย่อรูปที่ใหญ่เกินให้ด้านยาวไม่เกิน 1800 px (รูปจากมือถือ 4000 px จะช้าและกิน RAM) */
export async function shrinkImage(dataUrl: string): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const s = MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight);
  if (s >= 1) return dataUrl;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * s);
  canvas.height = Math.round(img.naturalHeight * s);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const out = canvas.toDataURL('image/jpeg', 0.9);
  canvas.width = canvas.height = 0;
  return out;
}

/** เก็บผล OCR หลายหน้าเป็น Markdown ไฟล์เดียว */
export function joinPages(name: string, pages: string[], total: number): string {
  const body = pages.map((t, i) => `<!-- หน้า ${i + 1} -->\n${t.trim()}`).join('\n\n---\n\n');
  const more = total > pages.length ? `\n\n> อ่านแค่ ${pages.length} หน้าแรกจากทั้งหมด ${total} หน้า` : '';
  return `# ${name} (ข้อความจาก OCR)\n\n${body}${more}\n`;
}
