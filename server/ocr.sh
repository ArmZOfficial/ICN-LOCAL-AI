#!/usr/bin/env bash
# แปลง PDF สแกน / รูปเอกสาร (ไทย-อังกฤษ) เป็นไฟล์ Markdown ด้วย Typhoon OCR
# แล้วนำไฟล์ .md ไปอัปโหลดเข้า "คลังความรู้" ใน Open WebUI — AI จะค้นเจอและตอบได้
#
# วิธีใช้:
#   ./ocr.sh สัญญาเช่า.pdf                 # ได้ สัญญาเช่า.md ไว้ข้างไฟล์เดิม
#   ./ocr.sh ใบเสนอราคา.jpg ~/OCR-output    # เลือกโฟลเดอร์ผลลัพธ์
#
# PDF ที่มีข้อความอยู่แล้ว (พิมพ์จาก Word) ไม่ต้อง OCR — อัปโหลดเข้า Open WebUI ได้เลย
# ใช้สคริปต์นี้กับ PDF ที่เป็นภาพสแกน / รูปถ่ายเอกสาร
set -euo pipefail

IN="${1:?ใส่ไฟล์ PDF หรือรูป}"
OUTDIR="${2:-$(dirname "$IN")}"
MODEL="${OCR_MODEL:-scb10x/typhoon-ocr1.5-3b}"
[ -f "$IN" ] || { echo "ไม่พบไฟล์: $IN"; exit 1; }
mkdir -p "$OUTDIR"
OUT="$OUTDIR/$(basename "${IN%.*}").md"

[ -x /opt/homebrew/bin/brew ] && eval "$(/opt/homebrew/bin/brew shellenv)"
command -v pdfinfo >/dev/null || { echo "➜ ติดตั้ง poppler (อ่าน PDF)..."; brew install poppler; }
command -v uv >/dev/null      || { echo "➜ ติดตั้ง uv..."; brew install uv; }
# ไม่ใช้ grep -q: มันปิด pipe ก่อน ollama เขียนจบ แล้ว pipefail ทำให้ดูเหมือนไม่มีโมเดล
ollama list | grep "^$MODEL" >/dev/null || { echo "➜ โหลดโมเดล OCR..."; ollama pull "$MODEL"; }

# ใช้แพ็กเกจทางการ typhoon-ocr (มี prompt ที่โมเดลต้องการอยู่ในตัว)
uv run --quiet --python 3.11 --with typhoon-ocr python - "$IN" "$OUT" "$MODEL" <<'PY'
import subprocess, sys
from typhoon_ocr import ocr_document

src, out, model = sys.argv[1], sys.argv[2], sys.argv[3]
pages = 1
if src.lower().endswith(".pdf"):
    info = subprocess.run(["pdfinfo", src], capture_output=True, text=True).stdout
    pages = int(next(l.split()[-1] for l in info.splitlines() if l.startswith("Pages:")))

parts = []
for p in range(1, pages + 1):
    print(f"  หน้า {p}/{pages} ...", flush=True)
    md = ocr_document(src, page_num=p, base_url="http://127.0.0.1:11434/v1",
                      api_key="ollama", model=model)
    parts.append(f"<!-- หน้า {p} -->\n{md.strip()}")

with open(out, "w", encoding="utf-8") as f:
    f.write("\n\n".join(parts) + "\n")
print(f"✔ บันทึกแล้ว: {out}")
PY
