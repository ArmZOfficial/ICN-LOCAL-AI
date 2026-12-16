#!/usr/bin/env bash
# เปิด Open WebUI (หน้าเว็บแชตแบบ ChatGPT) ต่อกับ Ollama บนเครื่อง
# ไม่ต้องใช้ Docker — ใช้ uv รันให้ (โหลดครั้งแรกนานหน่อย)
# วิธีใช้: ./webui.sh   แล้วเปิด http://localhost:8080
#          PORT=3000 ./webui.sh   เปลี่ยนพอร์ต
set -euo pipefail

PORT="${PORT:-8080}"
export OLLAMA_BASE_URL="${OLLAMA_BASE_URL:-http://127.0.0.1:11434}"
export DATA_DIR="${DATA_DIR:-$HOME/.open-webui}"   # เก็บแชต/ผู้ใช้/การตั้งค่า
mkdir -p "$DATA_DIR"

if ! curl -fsS "$OLLAMA_BASE_URL/api/version" >/dev/null 2>&1; then
  echo "⚠ Ollama ยังไม่ทำงานที่ $OLLAMA_BASE_URL — รัน ./setup-mac.sh หรือ 'brew services start ollama' ก่อน"
  exit 1
fi

if ! command -v uv >/dev/null 2>&1; then
  echo "➜ ติดตั้ง uv (ตัวจัดการ Python) ผ่าน Homebrew..."
  brew install uv
fi

echo "➜ เปิด Open WebUI ที่ http://localhost:$PORT  (กด Ctrl+C เพื่อปิด)"
echo "   ครั้งแรกให้สมัครบัญชี — บัญชีแรกจะเป็น admin และข้อมูลอยู่ในเครื่องนี้เท่านั้น"
( sleep 8; open "http://localhost:$PORT" ) >/dev/null 2>&1 &
exec uvx --python 3.11 open-webui@latest serve --port "$PORT"
