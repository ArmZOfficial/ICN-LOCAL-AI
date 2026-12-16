#!/usr/bin/env bash
# =============================================================================
#  Local AI setup for macOS on Apple Silicon (M1/M2/M3/M4)
#  ติดตั้ง Ollama + โหลดโมเดลที่เหมาะกับ RAM ของเครื่องให้อัตโนมัติ
#
#  วิธีใช้:
#    chmod +x setup-mac.sh
#    ./setup-mac.sh                 # ถามก่อนทำแต่ละขั้น
#    ./setup-mac.sh --yes           # ไม่ถาม ทำให้ทั้งหมด
#    ./setup-mac.sh --no-pull       # ติดตั้งอย่างเดียว ยังไม่โหลดโมเดล
#    MODELS="scb10x/typhoon2.1-gemma3-4b qwen3.5:4b" ./setup-mac.sh   # เลือกโมเดลเอง
#    MODEL_SET=typhoon ./setup-mac.sh   # เครื่อง 8 GB: ใช้ชุด Typhoon + Gemma แทนโมเดลเดียว (RAM ตึงกว่า)
# =============================================================================
set -euo pipefail

ASSUME_YES=0
NO_PULL=0
for arg in "$@"; do
  case "$arg" in
    -y|--yes) ASSUME_YES=1 ;;
    --no-pull) NO_PULL=1 ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "ไม่รู้จัก option: $arg"; exit 1 ;;
  esac
done

OLLAMA_URL="http://127.0.0.1:11434"

c_ok()   { printf "\033[32m✔ %s\033[0m\n" "$*"; }
c_info() { printf "\033[36m➜ %s\033[0m\n" "$*"; }
c_warn() { printf "\033[33m⚠ %s\033[0m\n" "$*"; }
c_err()  { printf "\033[31m✘ %s\033[0m\n" "$*" >&2; }

confirm() {
  [ "$ASSUME_YES" -eq 1 ] && return 0
  read -r -p "$1 [y/N] " ans
  [[ "$ans" =~ ^[Yy]$ ]]
}

# ---------------------------------------------------------------------------
# 1) ตรวจเครื่อง
# ---------------------------------------------------------------------------
c_info "ตรวจสอบเครื่อง..."

if [ "$(uname -s)" != "Darwin" ]; then
  c_err "สคริปต์นี้ใช้กับ macOS เท่านั้น"; exit 1
fi
if [ "$(uname -m)" != "arm64" ]; then
  c_err "ต้องเป็น Apple Silicon (arm64) — ถ้าเปิด Terminal ผ่าน Rosetta ให้ปิด Rosetta ก่อน"; exit 1
fi

CHIP="$(sysctl -n machdep.cpu.brand_string 2>/dev/null || echo 'Apple Silicon')"
MACOS_VER="$(sw_vers -productVersion)"
RAM_GB=$(( $(sysctl -n hw.memsize) / 1024 / 1024 / 1024 ))
DISK_FREE_GB="$(df -g "$HOME" | awk 'NR==2 {print $4}')"

echo "   ชิป       : $CHIP"
echo "   macOS     : $MACOS_VER"
echo "   RAM       : ${RAM_GB} GB (Unified Memory)"
echo "   พื้นที่ว่าง : ${DISK_FREE_GB} GB"

MACOS_MAJOR="${MACOS_VER%%.*}"
if [ "$MACOS_MAJOR" -lt 14 ]; then
  c_warn "แนะนำ macOS 14 (Sonoma) ขึ้นไป — Ollama รุ่นใหม่อาจไม่รองรับ macOS ที่เก่ากว่า"
fi
if [ "$DISK_FREE_GB" -lt 30 ]; then
  c_warn "พื้นที่ว่างน้อยกว่า 30 GB — โมเดลแต่ละตัวใช้ 3–15 GB"
fi

# ---------------------------------------------------------------------------
# 2) Homebrew
# ---------------------------------------------------------------------------
if ! command -v brew >/dev/null 2>&1; then
  if [ -x /opt/homebrew/bin/brew ]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
  else
    c_warn "ยังไม่มี Homebrew (ตัวจัดการแพ็กเกจของ macOS)"
    if confirm "ติดตั้ง Homebrew ตอนนี้เลยไหม?"; then
      /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
      eval "$(/opt/homebrew/bin/brew shellenv)"
      # ให้ terminal ใหม่ๆ เห็น brew ด้วย
      if ! grep -q 'brew shellenv' "$HOME/.zprofile" 2>/dev/null; then
        echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> "$HOME/.zprofile"
      fi
    else
      c_err "ต้องมี Homebrew ก่อน หรือติดตั้ง Ollama เองจาก https://ollama.com/download แล้วรันสคริปต์นี้ใหม่"
      exit 1
    fi
  fi
fi
c_ok "Homebrew พร้อม ($(brew --version | head -1))"

# ---------------------------------------------------------------------------
# 3) Ollama
# ---------------------------------------------------------------------------
server_up() { curl -fsS "$OLLAMA_URL/api/version" >/dev/null 2>&1; }

if server_up; then
  c_ok "Ollama server ทำงานอยู่แล้ว (อาจมาจาก Ollama.app)"
else
  if ! command -v ollama >/dev/null 2>&1; then
    c_info "ติดตั้ง Ollama ผ่าน Homebrew..."
    brew install ollama
  fi
  c_info "เปิด Ollama server เป็น background service (เปิดเองทุกครั้งที่ login)..."
  brew services start ollama

  for _ in $(seq 1 30); do
    server_up && break
    sleep 1
  done
  if ! server_up; then
    c_err "Ollama server ไม่ตอบที่ $OLLAMA_URL — ลองรัน 'ollama serve' ดู error"
    exit 1
  fi
fi
OLLAMA_VER="$(curl -fsS "$OLLAMA_URL/api/version" | sed -E 's/.*"version":"([^"]+)".*/\1/')"
c_ok "Ollama พร้อม (version $OLLAMA_VER)"

# ---------------------------------------------------------------------------
# 4) เลือกโมเดลตาม RAM
#    กติกาคร่าวๆ: โมเดลควรใหญ่ไม่เกิน ~60–65% ของ RAM เพื่อเหลือให้ macOS + context
# ---------------------------------------------------------------------------
if [ -z "${MODELS:-}" ]; then
  # 3 หน้าที่ (โหลดเข้า RAM ทีละตัวตามที่ใช้ ไม่ต้องอยู่พร้อมกัน):
  #   ถามตอบภาษาไทย  → Typhoon (SCB 10X) เทรนเพิ่มภาษาไทย อ่านได้แค่ข้อความ
  #   อ่านรูป/ภาพหน้าจอ → gemma3 (vision) ภาษาไทยใช้ได้
  #   สแกนเอกสาร (OCR) → typhoon-ocr1.5-3b แปลง PDF/รูปเอกสารไทย-อังกฤษ เป็นข้อความ
  OCR="scb10x/typhoon-ocr1.5-3b"
  if   [ "$RAM_GB" -le 8 ] && [ "${MODEL_SET:-single}" = "single" ]; then
    # เครื่อง 8 GB: โมเดลเดียวทำทุกอย่าง (ไทย/อังกฤษ/อ่านรูป) ~3.4 GB + bge-m3 ~1.2 GB
    # รวม Open WebUI + macOS แล้วไม่เกิน 8 GB และไม่ต้องสลับโมเดลเข้าออก RAM
    # + Typhoon OCR สำหรับเอกสารสแกน: แอปเรียกใช้เองตอนแนบ PDF สแกน/รูปเอกสาร
    #   Ollama จะเอา qwen ออกจาก RAM ชั่วคราวระหว่าง OCR แล้วโหลดกลับ (RAM ไม่เกิน 8 GB)
    MODELS="qwen3.5:4b $OCR"
  elif [ "$RAM_GB" -le 8 ]; then MODELS="scb10x/typhoon2.1-gemma3-4b gemma3:4b $OCR"
  elif [ "$RAM_GB" -le 16 ]; then MODELS="scb10x/typhoon2.1-gemma3-12b gemma3:4b $OCR"
  elif [ "$RAM_GB" -le 24 ]; then MODELS="scb10x/typhoon2.1-gemma3-12b gemma3:12b $OCR"
  else                            MODELS="scb10x/typhoon2.1-gemma3-12b gemma3:27b $OCR"
  fi
  # โมเดล embedding สำหรับทำ RAG / ค้นเอกสาร (รองรับภาษาไทย, ~1.2 GB)
  MODELS="$MODELS bge-m3"
fi

echo
c_info "โมเดลที่แนะนำสำหรับ RAM ${RAM_GB} GB:"
for m in $MODELS; do echo "   - $m"; done

if [ "$NO_PULL" -eq 1 ]; then
  c_warn "ข้ามการโหลดโมเดล (--no-pull)"
elif confirm "โหลดโมเดลเหล่านี้เลยไหม? (ใช้เน็ตหลาย GB)"; then
  FAILED=""
  for m in $MODELS; do
    c_info "กำลังโหลด $m ..."
    if ollama pull "$m"; then c_ok "$m"; else c_warn "โหลด $m ไม่สำเร็จ"; FAILED="$FAILED $m"; fi
  done
  [ -n "$FAILED" ] && c_warn "โหลดไม่สำเร็จ:$FAILED — ลองใหม่ด้วย: ollama pull <ชื่อโมเดล>"
fi

# ---------------------------------------------------------------------------
# 5) ทดสอบสั้นๆ
# ---------------------------------------------------------------------------
FIRST_CHAT_MODEL=""
INSTALLED="$(ollama list | awk 'NR>1 {print $1}')"
for m in $MODELS; do
  case "$m" in bge-m3|*ocr*) continue ;; esac   # OCR ใช้ได้กับ prompt เฉพาะเท่านั้น
  if grep -qxF -e "$m" -e "$m:latest" <<<"$INSTALLED"; then FIRST_CHAT_MODEL="$m"; break; fi
done

if [ -n "$FIRST_CHAT_MODEL" ]; then
  echo
  c_info "ทดสอบโมเดล $FIRST_CHAT_MODEL ..."
  Q="แนะนำตัวเองเป็นภาษาไทยสั้นๆ 1 ประโยค"
  # ปิดโหมด "คิดก่อนตอบ" (qwen3.5) ให้ตอบเร็ว — Ollama รุ่นเก่าไม่มี flag นี้ก็ลองแบบปกติ
  ollama run "$FIRST_CHAT_MODEL" "$Q" --think=false 2>/dev/null \
    || ollama run "$FIRST_CHAT_MODEL" "$Q" --hidethinking 2>/dev/null \
    || ollama run "$FIRST_CHAT_MODEL" "$Q"
fi

echo
c_ok "ติดตั้งเสร็จแล้ว"
cat <<EOF

ขั้นต่อไป:
  • คุยใน terminal       : ollama run ${FIRST_CHAT_MODEL:-scb10x/typhoon2.1-gemma3-4b}
  • ดูโมเดลที่มี          : ollama list
  • ดูโมเดลที่โหลดอยู่ใน RAM: ollama ps
  • ทดสอบ API + ความเร็ว  : ./test-api.sh ${FIRST_CHAT_MODEL:-scb10x/typhoon2.1-gemma3-4b}
  • เปิดหน้าเว็บแชต       : ./webui.sh   แล้วเข้า http://localhost:8080
  • API (OpenAI-compatible): $OLLAMA_URL/v1
EOF
