#!/usr/bin/env bash
# =============================================================================
#  เปลี่ยน Mac mini ให้เป็นเซิร์ฟเวอร์ ICONNEX AI ที่เปิดตลอดเวลา
#
#  ต้องรัน ../setup-mac.sh (ติดตั้ง Ollama + โหลดโมเดล) ให้เสร็จก่อน
#
#  วิธีใช้:
#    ./setup-server.sh                       # เปิดให้เครื่องใน LAN เข้าได้ (http://icn-ai.local:8080)
#    ACCESS=tailscale ./setup-server.sh      # เข้าผ่าน Tailscale เท่านั้น (HTTPS, แนะนำ)
#    SERVER_NAME=icn-ai ./setup-server.sh    # ตั้งชื่อเครื่อง (ค่าเริ่มต้น icn-ai)
#
#  สิ่งที่สคริปต์ทำ:
#    1) ตั้งค่าไฟ: ไม่ sleep, ไฟดับแล้วเปิดเครื่องเอง, ค้างแล้วรีสตาร์ทเอง
#    2) ตั้งชื่อเครื่อง → เข้าได้ที่ <ชื่อ>.local
#    3) ติดตั้ง Open WebUI
#    4) ตั้ง Ollama + Open WebUI เป็น LaunchAgent (เริ่มเองตอน login, ล่มแล้วเปิดใหม่เอง)
#    5) ติดตั้งครั้งแรก: ถามชื่อผู้ใช้/รหัสผ่านผู้ดูแล (CEO) แล้วสร้างบัญชี admin ให้ + ปิดการสมัครเอง
# =============================================================================
set -euo pipefail

SERVER_NAME="${SERVER_NAME:-icn-ai}"
LOGIN_DOMAIN="${LOGIN_DOMAIN:-icn.local}"   # พิมพ์ชื่อ "ceo" ในแอป = ceo@icn.local
ACCESS="${ACCESS:-lan}"           # lan | tailscale
WEBUI_PORT="${WEBUI_PORT:-8080}"
DATA_DIR="$HOME/.open-webui"
AGENTS="$HOME/Library/LaunchAgents"
LOGS="$HOME/Library/Logs/iconnex-ai"
UID_NUM="$(id -u)"

ok()   { printf "\033[32m✔ %s\033[0m\n" "$*"; }
info() { printf "\033[36m➜ %s\033[0m\n" "$*"; }
warn() { printf "\033[33m⚠ %s\033[0m\n" "$*"; }
die()  { printf "\033[31m✘ %s\033[0m\n" "$*" >&2; exit 1; }

[ "$(uname -s)" = "Darwin" ] || die "ใช้กับ macOS เท่านั้น"
[ "$(uname -m)" = "arm64" ]  || die "ต้องเป็น Apple Silicon"
case "$ACCESS" in lan|tailscale) ;; *) die "ACCESS ต้องเป็น lan หรือ tailscale" ;; esac
[ -x /opt/homebrew/bin/brew ] && eval "$(/opt/homebrew/bin/brew shellenv)"
command -v brew   >/dev/null || die "ไม่พบ Homebrew — รัน ../setup-mac.sh ก่อน"
command -v ollama >/dev/null || die "ไม่พบ Ollama — รัน ../setup-mac.sh ก่อน"
OLLAMA_BIN="$(command -v ollama)"

RAM_GB=$(( $(sysctl -n hw.memsize) / 1024 / 1024 / 1024 ))
if [ "$RAM_GB" -le 8 ]; then CTX=4096; else CTX=8192; fi

echo "เครื่อง: $(sysctl -n machdep.cpu.brand_string), RAM ${RAM_GB} GB"
echo "ชื่อเซิร์ฟเวอร์: $SERVER_NAME | การเข้าถึง: $ACCESS"
echo
info "ขั้นที่ 1–2 ต้องใช้รหัสผ่านเครื่อง (sudo)"
sudo -v

# ---------------------------------------------------------------------------
# 1) ไฟและการ sleep
# ---------------------------------------------------------------------------
info "ตั้งค่าไฟ: ไม่ sleep / ไฟกลับมาแล้วเปิดเครื่องเอง / ปลุกผ่านเครือข่ายได้"
sudo pmset -a sleep 0 disksleep 0 displaysleep 10 autorestart 1 womp 1 powernap 0 tcpkeepalive 1
sudo systemsetup -setrestartfreeze on >/dev/null 2>&1 || warn "ตั้ง 'ค้างแล้วรีสตาร์ทเอง' ไม่ได้ (ข้ามได้)"
ok "ตั้งค่าไฟแล้ว"

# ---------------------------------------------------------------------------
# 2) ชื่อเครื่อง
# ---------------------------------------------------------------------------
sudo scutil --set ComputerName  "$SERVER_NAME"
sudo scutil --set LocalHostName "$SERVER_NAME"
sudo scutil --set HostName      "$SERVER_NAME"
ok "ชื่อเครื่อง: $SERVER_NAME (ในวง LAN เข้าที่ $SERVER_NAME.local)"

# ---------------------------------------------------------------------------
# 3) Open WebUI
# ---------------------------------------------------------------------------
command -v uv >/dev/null || { info "ติดตั้ง uv..."; brew install uv; }
if ! [ -x "$HOME/.local/bin/open-webui" ]; then
  info "ติดตั้ง Open WebUI (ครั้งแรกใช้เวลาหลายนาที)..."
  uv tool install --python 3.11 open-webui
else
  info "อัปเดต Open WebUI..."
  uv tool upgrade open-webui || warn "อัปเดตไม่สำเร็จ ใช้เวอร์ชันเดิมต่อ"
fi
WEBUI_BIN="$HOME/.local/bin/open-webui"
[ -x "$WEBUI_BIN" ] || die "ไม่พบ $WEBUI_BIN"

mkdir -p "$DATA_DIR" "$LOGS" "$AGENTS"
# secret key คงที่ — ไม่งั้นทุกครั้งที่รีสตาร์ท ทุกคนจะโดน logout
if [ ! -s "$DATA_DIR/.secret_key" ]; then
  openssl rand -hex 32 > "$DATA_DIR/.secret_key"
  chmod 600 "$DATA_DIR/.secret_key"
fi
SECRET="$(cat "$DATA_DIR/.secret_key")"

if [ "$ACCESS" = "lan" ]; then WEBUI_HOST="0.0.0.0"; else WEBUI_HOST="127.0.0.1"; fi

# ---------------------------------------------------------------------------
# บัญชีผู้ดูแล (ครั้งแรกเท่านั้น — Open WebUI สร้างให้ตอนเปิดครั้งแรกถ้ายังไม่มีผู้ใช้)
# ---------------------------------------------------------------------------
xml_escape() { printf '%s' "$1" | sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }
ADMIN_ENV=""
if [ ! -f "$DATA_DIR/webui.db" ]; then
  echo
  info "ตั้งบัญชีผู้ดูแล (CEO) — ใช้ login แอป ICONNEX AI และหน้าหลังบ้าน"
  read -r -p "  ชื่อผู้ใช้ผู้ดูแล [ceo]: " ADMIN_LOGIN; ADMIN_LOGIN="${ADMIN_LOGIN:-ceo}"
  read -r -p "  ชื่อที่แสดง [ผู้บริหาร]: " ADMIN_NAME; ADMIN_NAME="${ADMIN_NAME:-ผู้บริหาร}"
  while :; do
    read -r -s -p "  รหัสผ่าน (อย่างน้อย 10 ตัว): " P1; echo
    read -r -s -p "  พิมพ์รหัสผ่านอีกครั้ง: " P2; echo
    [ "$P1" = "$P2" ] || { warn "รหัสผ่านไม่ตรงกัน ลองใหม่"; continue; }
    [ "${#P1}" -ge 10 ] || { warn "สั้นเกินไป ต้องอย่างน้อย 10 ตัว"; continue; }
    break
  done
  case "$ADMIN_LOGIN" in *@*) ADMIN_EMAIL="$ADMIN_LOGIN" ;; *) ADMIN_EMAIL="$ADMIN_LOGIN@$LOGIN_DOMAIN" ;; esac
  ADMIN_ENV="    <key>WEBUI_ADMIN_EMAIL</key><string>$(xml_escape "$ADMIN_EMAIL")</string>
    <key>WEBUI_ADMIN_NAME</key><string>$(xml_escape "$ADMIN_NAME")</string>
    <key>WEBUI_ADMIN_PASSWORD</key><string>$(xml_escape "$P1")</string>"
  ADMIN_PW="$P1"; unset P1 P2
fi

# ---------------------------------------------------------------------------
# 4) LaunchAgents
# ---------------------------------------------------------------------------
info "หยุด Ollama ที่รันผ่าน brew services (จะใช้ LaunchAgent ของเราแทน)"
brew services stop ollama >/dev/null 2>&1 || true

OLLAMA_PLIST="$AGENTS/com.iconnex.ollama.plist"
WEBUI_PLIST="$AGENTS/com.iconnex.openwebui.plist"

cat > "$OLLAMA_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.iconnex.ollama</string>
  <key>ProgramArguments</key><array><string>$OLLAMA_BIN</string><string>serve</string></array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>OLLAMA_HOST</key><string>127.0.0.1:11434</string>
    <key>OLLAMA_KEEP_ALIVE</key><string>24h</string>
    <key>OLLAMA_CONTEXT_LENGTH</key><string>$CTX</string>
    <key>OLLAMA_FLASH_ATTENTION</key><string>1</string>
    <key>OLLAMA_KV_CACHE_TYPE</key><string>q8_0</string>
    <key>OLLAMA_NUM_PARALLEL</key><string>1</string>
    <key>OLLAMA_MAX_LOADED_MODELS</key><string>2</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$LOGS/ollama.log</string>
  <key>StandardErrorPath</key><string>$LOGS/ollama.log</string>
</dict>
</plist>
EOF

cat > "$WEBUI_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.iconnex.openwebui</string>
  <key>ProgramArguments</key>
  <array><string>$WEBUI_BIN</string><string>serve</string><string>--host</string><string>$WEBUI_HOST</string><string>--port</string><string>$WEBUI_PORT</string></array>
  <key>WorkingDirectory</key><string>$DATA_DIR</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>$HOME/.local/bin:/opt/homebrew/bin:/usr/bin:/bin</string>
    <key>DATA_DIR</key><string>$DATA_DIR</string>
    <key>WEBUI_SECRET_KEY</key><string>$SECRET</string>
    <key>WEBUI_NAME</key><string>ICONNEX AI</string>
    <key>OLLAMA_BASE_URL</key><string>http://127.0.0.1:11434</string>
    <key>DEFAULT_USER_ROLE</key><string>pending</string>
    <key>ENABLE_SIGNUP</key><string>false</string>
$ADMIN_ENV
    <key>RAG_EMBEDDING_ENGINE</key><string>ollama</string>
    <key>RAG_EMBEDDING_MODEL</key><string>bge-m3</string>
    <key>RAG_OLLAMA_BASE_URL</key><string>http://127.0.0.1:11434</string>
    <key>ENABLE_OPENAI_API</key><string>false</string>
    <key>OFFLINE_MODE</key><string>true</string>
    <key>SCARF_NO_ANALYTICS</key><string>true</string>
    <key>DO_NOT_TRACK</key><string>true</string>
    <key>ANONYMIZED_TELEMETRY</key><string>false</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>StandardOutPath</key><string>$LOGS/openwebui.log</string>
  <key>StandardErrorPath</key><string>$LOGS/openwebui.log</string>
</dict>
</plist>
EOF
chmod 600 "$WEBUI_PLIST"   # มี secret key อยู่ข้างใน

for plist in "$OLLAMA_PLIST" "$WEBUI_PLIST"; do
  label="$(basename "$plist" .plist)"
  launchctl bootout "gui/$UID_NUM/$label" 2>/dev/null || true
  launchctl bootstrap "gui/$UID_NUM" "$plist"
done
ok "สร้าง LaunchAgent แล้ว (ล่มเมื่อไหร่ macOS เปิดให้ใหม่อัตโนมัติ)"

info "รอ Ollama..."
for _ in $(seq 1 30); do curl -fsS http://127.0.0.1:11434/api/version >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:11434/api/version >/dev/null 2>&1 && ok "Ollama ทำงาน" || warn "Ollama ยังไม่ตอบ ดู log: $LOGS/ollama.log"
ollama list | grep -q '^bge-m3' || { info "โหลด bge-m3 สำหรับค้นเอกสาร..."; ollama pull bge-m3; }

info "รอ Open WebUI (ครั้งแรกอาจนาน 1–3 นาที)..."
for _ in $(seq 1 180); do curl -fsS "http://127.0.0.1:$WEBUI_PORT/health" >/dev/null 2>&1 && break; sleep 1; done
curl -fsS "http://127.0.0.1:$WEBUI_PORT/health" >/dev/null 2>&1 && ok "Open WebUI ทำงาน" || warn "Open WebUI ยังไม่ตอบ ดู log: $LOGS/openwebui.log"

# สร้าง admin เสร็จแล้ว → ลบรหัสผ่านออกจากไฟล์ตั้งค่า แล้วเปิด service ใหม่
if [ -n "$ADMIN_ENV" ]; then
  # ลอง login ด้วยบัญชีที่เพิ่งสร้าง (สร้าง JSON ด้วย python ของ Open WebUI — รหัสผ่านไม่โผล่ใน ps)
  UVPY="$HOME/.local/share/uv/tools/open-webui/bin/python"
  ROLE=""
  for _ in $(seq 1 20); do
    ROLE="$(ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PW="$ADMIN_PW" "$UVPY" -c 'import json,os;print(json.dumps({"email":os.environ["ADMIN_EMAIL"],"password":os.environ["ADMIN_PW"]}))' \
      | curl -fsS -X POST "http://127.0.0.1:$WEBUI_PORT/api/v1/auths/signin" -H 'Content-Type: application/json' -d @- 2>/dev/null \
      | "$UVPY" -c 'import json,sys;print(json.load(sys.stdin).get("role",""))' 2>/dev/null || true)"
    [ "$ROLE" = "admin" ] && break
    sleep 3
  done
  unset ADMIN_PW
  # ลบรหัสผ่านออกจากไฟล์ตั้งค่าเสมอ แล้วเปิด service ใหม่
  sed -i '' '/WEBUI_ADMIN_/d' "$WEBUI_PLIST"
  launchctl bootout "gui/$UID_NUM/com.iconnex.openwebui" 2>/dev/null || true
  launchctl bootstrap "gui/$UID_NUM" "$WEBUI_PLIST"
  if [ "$ROLE" = "admin" ]; then
    ok "สร้างบัญชีผู้ดูแล $ADMIN_EMAIL แล้ว (ในแอปพิมพ์ชื่อผู้ใช้: $ADMIN_LOGIN)"
  else
    warn "login บัญชีผู้ดูแลไม่สำเร็จ — ดู log: $LOGS/openwebui.log แล้วดู server/README.md หัวข้อ \"ลืมรหัสผ่านผู้ดูแล\""
  fi
fi

# ---------------------------------------------------------------------------
# สรุป
# ---------------------------------------------------------------------------
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo '?')"
echo
ok "เซิร์ฟเวอร์พร้อมแล้ว"
if [ "$ACCESS" = "lan" ]; then
cat <<EOF

เข้าใช้งานจากเครื่องในออฟฟิศ:  http://$SERVER_NAME.local:$WEBUI_PORT   (หรือ http://$IP:$WEBUI_PORT)
⚠ โหมด LAN เป็น HTTP — ใช้เฉพาะในวงแลนออฟฟิศ ห้าม forward port $WEBUI_PORT ออกอินเทอร์เน็ต
EOF
else
cat <<EOF

Open WebUI ฟังเฉพาะในเครื่อง — เปิด HTTPS ผ่าน Tailscale:
  brew install --cask tailscale     # แล้ว login ในแอป Tailscale
  tailscale serve --bg $WEBUI_PORT  # ได้ลิงก์ https://$SERVER_NAME.<tailnet>.ts.net
EOF
fi
cat <<EOF

สิ่งที่ต้องทำเองต่อ (ดู server/README.md):
  1. login แอป ICONNEX AI ด้วยบัญชีผู้ดูแล → เมนู "หลังบ้าน" → เพิ่มบัญชีพนักงาน + อัปโหลดเอกสารเข้าคลังความรู้
     (ปิดการสมัครเองไว้แล้ว — มีแต่ผู้ดูแลที่เพิ่มบัญชีได้)
  2. ตั้งค่าละเอียด: เปิด http://$SERVER_NAME.local:$WEBUI_PORT/admin ในเบราว์เซอร์ (ในเว็บต้องพิมพ์อีเมลเต็ม เช่น ${ADMIN_EMAIL:-ceo@$LOGIN_DOMAIN})
  3. ลืมรหัสผู้ดูแล: ดู server/README.md หัวข้อ "ลืมรหัสผ่านผู้ดูแล"
  4. System Settings → Users & Groups → ตั้ง Automatically log in (ให้ service เริ่มเองหลังไฟดับ)
  5. ตั้ง IP คงที่ให้เครื่องนี้ในเราเตอร์ (DHCP reservation)
  6. เช็คสถานะ: ./status.sh   สำรองข้อมูล: ./backup.sh
EOF
