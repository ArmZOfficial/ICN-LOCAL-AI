#!/usr/bin/env bash
# ทดสอบ Ollama API และวัดความเร็ว (tokens/sec)
# วิธีใช้: ./test-api.sh [ชื่อโมเดล]   เช่น ./test-api.sh scb10x/typhoon2.1-gemma3-4b
#         ไม่ใส่ชื่อ = ใช้โมเดลแชตตัวแรกที่ติดตั้งไว้
set -euo pipefail

URL="${OLLAMA_URL:-http://127.0.0.1:11434}"
MODEL="${1:-$(ollama list | awk 'NR>1 && !f && $1 !~ /bge-m3|embed|ocr/ {print $1; f=1}')}"
if [ -z "$MODEL" ]; then
  echo "ยังไม่มีโมเดลแชต — โหลดก่อน เช่น: ollama pull scb10x/typhoon2.1-gemma3-4b"; exit 1
fi

echo "== 1) Server version"
curl -fsS "$URL/api/version"; echo

echo
echo "== 2) โมเดลที่ติดตั้งแล้ว"
ollama list

echo
echo "== 3) Native API (/api/chat) — โมเดล: $MODEL"
RESP="$(curl -fsS "$URL/api/chat" -d @- <<EOF
{
  "model": "$MODEL",
  "stream": false,
  "think": false,
  "messages": [
    {"role": "user", "content": "สรุปข้อดีของการรัน AI บนเครื่องตัวเอง 3 ข้อ สั้นๆ"}
  ]
}
EOF
)"

python3 - "$RESP" <<'PY'
import json, sys
r = json.loads(sys.argv[1])
print(r["message"]["content"].strip())
n, d = r.get("eval_count", 0), r.get("eval_duration", 0)
pn, pd = r.get("prompt_eval_count", 0), r.get("prompt_eval_duration", 0)
load = r.get("load_duration", 0) / 1e9
print("\n--- ความเร็ว ---")
if d:  print(f"สร้างคำตอบ : {n/(d/1e9):.1f} tokens/sec ({n} tokens)")
if pd: print(f"อ่าน prompt : {pn/(pd/1e9):.1f} tokens/sec ({pn} tokens)")
print(f"โหลดโมเดล  : {load:.1f} s")
PY

echo
echo "== 4) OpenAI-compatible API (/v1/chat/completions)"
curl -fsS "$URL/v1/chat/completions" \
  -H "Content-Type: application/json" \
  -d "{\"model\":\"$MODEL\",\"messages\":[{\"role\":\"user\",\"content\":\"ตอบคำเดียว: 2+2 เท่ากับเท่าไหร่\"}]}" \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["choices"][0]["message"]["content"].strip())'

echo
echo "== 5) โมเดลที่อยู่ใน RAM ตอนนี้"
ollama ps
