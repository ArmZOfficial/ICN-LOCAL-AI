#!/usr/bin/env bash
# =============================================================================
#  เปลี่ยน Mac mini ให้เป็นเซิร์ฟเวอร์ ICONNEX AI ที่เปิดตลอดเวลา
#
#  ต้องรัน ../setup-mac.sh (ติดตั้ง Ollama + โหลดโมเดล) ให้เสร็จก่อน
#
#  วิธีใช้:
#    ./setup-server.sh                       # ถามว่าจะให้ใช้ได้ที่ไหน (ในออฟฟิศ / นอกออฟฟิศด้วย)
#    ACCESS=lan ./setup-server.sh            # เฉพาะในวง LAN ออฟฟิศ (http://icn-ai.local)
#    ACCESS=both ./setup-server.sh           # ในออฟฟิศ + นอกออฟฟิศ/มือถือ ผ่าน Tailscale (HTTPS)
#    ACCESS=tailscale ./setup-server.sh      # ผ่าน Tailscale เท่านั้น
#    SERVER_NAME=icn-ai ./setup-server.sh    # ตั้งชื่อเครื่อง (ค่าเริ่มต้น icn-ai)
#    WEB_PORT=8000 ./setup-server.sh         # พอร์ตหน้าเว็บ (ค่าเริ่มต้น 80 = ไม่ต้องพิมพ์พอร์ต)
#
#  สิ่งที่สคริปต์ทำ:
#    1) ตั้งค่าไฟ: ไม่ sleep, ไฟดับแล้วเปิดเครื่องเอง, ค้างแล้วรีสตาร์ทเอง
#    2) ตั้งชื่อเครื่อง → เข้าได้ที่ <ชื่อ>.local
#    3) ติดตั้ง Open WebUI
#    4) ตั้ง Ollama + Open WebUI เป็น LaunchAgent (เริ่มเองตอน login, ล่มแล้วเปิดใหม่เอง)
#    5) ติดตั้งครั้งแรก: ถามชื่อผู้ใช้/รหัสผ่านผู้ดูแล (CEO) แล้วสร้างบัญชี admin ให้ + ปิดการสมัครเอง
#    6) สร้างหน้าเว็บ ICONNEX AI แล้วเปิดด้วย Caddy → ใช้ผ่านเบราว์เซอร์/มือถือได้ ไม่ต้องลงโปรแกรม
#    7) (ถ้าเลือก) ติดตั้งและเชื่อม Tailscale ให้เอง → ใช้นอกออฟฟิศได้ผ่าน HTTPS
# =============================================================================
set -euo pipefail

SERVER_NAME="${SERVER_NAME:-icn-ai}"
LOGIN_DOMAIN="${LOGIN_DOMAIN:-icn.local}"   # พิมพ์ชื่อ "ceo" ในแอป = ceo@icn.local
ACCESS="${ACCESS:-}"              # lan | both | tailscale (ว่าง = ถาม)
WEBUI_PORT="${WEBUI_PORT:-8080}"
WEB_PORT="${WEB_PORT:-80}"
REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
WEB_DIR="$HOME/.iconnex-web"
CADDYFILE="$HOME/.config/iconnex/Caddyfile"
DATA_DIR="$HOME/.open-webui"
AGENTS="$HOME/Library/LaunchAgents"
LOGS="$HOME/Library/Logs/iconnex-ai"
UID_NUM="$(id -u)"

ok()   { printf "\033[32m✔ %s\033[0m\n" "$*"; }
info() { printf "\033[36m➜ %s\033[0m\n" "$*"; }
warn() { printf "\033[33m⚠ %s\033[0m\n" "$*"; }
die()  { printf "\033[31m✘ %s\033[0m\n" "$*" >&2; exit 1; }
# bootout คืนค่าก่อน service ปิดเสร็จ — ต้องรอให้หายไปก่อน ไม่งั้น bootstrap ล้มด้วย error 5
reload_agent() {
  local label; label="$(basename "$1" .plist)"
  launchctl bootout "gui/$UID_NUM/$label" 2>/dev/null || true
  for _ in $(seq 1 60); do launchctl print "gui/$UID_NUM/$label" >/dev/null 2>&1 || break; sleep 0.5; done
  launchctl bootstrap "gui/$UID_NUM" "$1"
}

[ "$(uname -s)" = "Darwin" ] || die "ใช้กับ macOS เท่านั้น"
[ "$(uname -m)" = "arm64" ]  || die "ต้องเป็น Apple Silicon"
if [ -z "$ACCESS" ]; then
  echo "จะให้พนักงานใช้ ICONNEX AI ได้ที่ไหน?"
  echo "  1) เฉพาะในออฟฟิศ (Wi-Fi/LAN เดียวกัน)"
  echo "  2) ในออฟฟิศ + นอกออฟฟิศ/มือถือ ผ่าน Tailscale (แนะนำ ถ้า CEO จะใช้ข้างนอก)"
  echo "  3) ผ่าน Tailscale เท่านั้น"
  read -r -p "เลือก [2]: " C
  case "${C:-2}" in 1) ACCESS=lan ;; 3) ACCESS=tailscale ;; *) ACCESS=both ;; esac
fi
case "$ACCESS" in lan|both|tailscale) ;; *) die "ACCESS ต้องเป็น lan, both หรือ tailscale" ;; esac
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

# lan/both: เครื่องใน LAN เข้าได้ · tailscale: ฟังเฉพาะในเครื่อง ให้ Tailscale เป็นทางเข้าเดียว
if [ "$ACCESS" = "tailscale" ]; then WEBUI_HOST="127.0.0.1"; WEB_BIND="bind 127.0.0.1"; else WEBUI_HOST="0.0.0.0"; WEB_BIND=""; fi
UVPY="$HOME/.local/share/uv/tools/open-webui/bin/python"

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
  reload_agent "$plist"
done
ok "สร้าง LaunchAgent แล้ว (ล่มเมื่อไหร่ macOS เปิดให้ใหม่อัตโนมัติ)"

info "รอ Ollama..."
for _ in $(seq 1 30); do curl -fsS http://127.0.0.1:11434/api/version >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:11434/api/version >/dev/null 2>&1 && ok "Ollama ทำงาน" || warn "Ollama ยังไม่ตอบ ดู log: $LOGS/ollama.log"
# ไม่ใช้ grep -q: มันปิด pipe ก่อน ollama เขียนจบ แล้ว pipefail ทำให้ดูเหมือนไม่มีโมเดล
ollama list | grep '^bge-m3' >/dev/null || { info "โหลด bge-m3 สำหรับค้นเอกสาร..."; ollama pull bge-m3; }

info "รอ Open WebUI (ครั้งแรกอาจนาน 1–3 นาที)..."
for _ in $(seq 1 180); do curl -fsS "http://127.0.0.1:$WEBUI_PORT/health" >/dev/null 2>&1 && break; sleep 1; done
curl -fsS "http://127.0.0.1:$WEBUI_PORT/health" >/dev/null 2>&1 && ok "Open WebUI ทำงาน" || warn "Open WebUI ยังไม่ตอบ ดู log: $LOGS/openwebui.log"

# สร้าง admin เสร็จแล้ว → ลบรหัสผ่านออกจากไฟล์ตั้งค่า แล้วเปิด service ใหม่
if [ -n "$ADMIN_ENV" ]; then
  # ลอง login ด้วยบัญชีที่เพิ่งสร้าง (สร้าง JSON ด้วย python ของ Open WebUI — รหัสผ่านไม่โผล่ใน ps)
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
  reload_agent "$WEBUI_PLIST"
  if [ "$ROLE" = "admin" ]; then
    ok "สร้างบัญชีผู้ดูแล $ADMIN_EMAIL แล้ว (ในแอปพิมพ์ชื่อผู้ใช้: $ADMIN_LOGIN)"
  else
    warn "login บัญชีผู้ดูแลไม่สำเร็จ — ดู log: $LOGS/openwebui.log แล้วดู server/README.md หัวข้อ \"ลืมรหัสผ่านผู้ดูแล\""
  fi
fi

# ---------------------------------------------------------------------------
# 6) หน้าเว็บ ICONNEX AI (ใช้ผ่านเบราว์เซอร์/มือถือ) — Caddy เปิดหน้าเว็บ และส่ง /api ต่อให้ Open WebUI
# ---------------------------------------------------------------------------
command -v npm   >/dev/null || { info "ติดตั้ง Node.js (ใช้สร้างหน้าเว็บ)..."; brew install node; }
command -v caddy >/dev/null || { info "ติดตั้ง Caddy (ตัวเปิดหน้าเว็บ ใช้ RAM ราว 20–40 MB)..."; brew install caddy; }
CADDY_BIN="$(command -v caddy)"
if [ -f "$REPO_DIR/desktop-app/package.json" ]; then
  info "สร้างหน้าเว็บ ICONNEX AI..."
  ( cd "$REPO_DIR/desktop-app" && npm ci --no-audit --no-fund --loglevel=error && npm run build ) \
    && mkdir -p "$WEB_DIR" && rsync -a --delete "$REPO_DIR/desktop-app/dist/" "$WEB_DIR/" \
    && ok "สร้างหน้าเว็บแล้ว" || warn "สร้างหน้าเว็บไม่สำเร็จ — แอปบนคอมยังใช้ได้ตามปกติ ลองรันสคริปต์นี้ใหม่ภายหลัง"
else
  warn "ไม่พบโฟลเดอร์ desktop-app — ข้ามการสร้างหน้าเว็บ (ต้อง clone ทั้ง repo มาไว้บนเครื่องนี้)"
fi

mkdir -p "$(dirname "$CADDYFILE")"
cat > "$CADDYFILE" <<EOF
{
	admin off
	auto_https off
	persist_config off
}
http://:$WEB_PORT {
	$WEB_BIND
	# API ของ Open WebUI (แชตแบบ stream ส่งต่อทันที ไม่พักไว้)
	@api path /api/* /health /ws/*
	handle @api {
		reverse_proxy 127.0.0.1:$WEBUI_PORT {
			flush_interval -1
		}
	}
	handle {
		root * $WEB_DIR
		encode zstd gzip
		try_files {path} /index.html
		header /assets/* Cache-Control "public, max-age=31536000, immutable"
		header /index.html Cache-Control "no-cache"
		file_server
	}
}
EOF
"$CADDY_BIN" validate --config "$CADDYFILE" --adapter caddyfile >/dev/null 2>&1 || warn "ไฟล์ตั้งค่า Caddy มีปัญหา: $CADDYFILE"

WEB_PLIST="$AGENTS/com.iconnex.web.plist"
cat > "$WEB_PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.iconnex.web</string>
  <key>ProgramArguments</key><array><string>$CADDY_BIN</string><string>run</string><string>--config</string><string>$CADDYFILE</string><string>--adapter</string><string>caddyfile</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$LOGS/web.log</string>
  <key>StandardErrorPath</key><string>$LOGS/web.log</string>
</dict>
</plist>
EOF
reload_agent "$WEB_PLIST"
for _ in $(seq 1 15); do curl -fsS "http://127.0.0.1:$WEB_PORT/health" >/dev/null 2>&1 && break; sleep 1; done
if curl -fsS "http://127.0.0.1:$WEB_PORT/health" >/dev/null 2>&1; then ok "หน้าเว็บทำงานที่พอร์ต $WEB_PORT"
else warn "หน้าเว็บยังไม่ตอบ — ดู log: $LOGS/web.log (ถ้าพอร์ต $WEB_PORT ถูกใช้อยู่ ลอง WEB_PORT=8000 ./setup-server.sh)"; fi

# ---------------------------------------------------------------------------
# 7) Tailscale — ใช้นอกออฟฟิศ/มือถือได้ผ่าน HTTPS โดยไม่เปิดพอร์ตออกอินเทอร์เน็ต
# ---------------------------------------------------------------------------
TS_URL=""
if [ "$ACCESS" != "lan" ]; then
  command -v tailscale >/dev/null || { info "ติดตั้ง Tailscale..."; brew install tailscale; }
  # tailscaled เป็น LaunchDaemon → เชื่อมเองตั้งแต่เปิดเครื่อง ไม่ต้องรอ login หน้าจอ
  # ถ้ามีแอป Tailscale อยู่แล้ว ใช้ตัวแอป ไม่ติดตั้งซ้อน
  [ -d /Applications/Tailscale.app ] || sudo "$(command -v tailscaled)" install-system-daemon >/dev/null 2>&1 || warn "ติดตั้ง tailscaled เป็น system daemon ไม่สำเร็จ"
  ts_state() { sudo tailscale status --json 2>/dev/null | "$UVPY" -c 'import json,sys;print(json.load(sys.stdin).get("BackendState",""))' 2>/dev/null; }
  for _ in $(seq 1 20); do [ -n "$(ts_state)" ] && break; sleep 1; done
  if [ "$(ts_state)" != "Running" ]; then
    echo
    info "เชื่อม Mac mini เข้า Tailscale (ใช้บัญชีกลางของบริษัทบนแพ็กเกจฟรี Personal)"
    echo "  ใส่ Auth key (สร้างที่ https://login.tailscale.com/admin/settings/keys)"
    read -r -s -p "  หรือกด Enter เพื่อ login ผ่านลิงก์แทน: " TS_KEY; echo
    if [ -n "$TS_KEY" ]; then
      KEYFILE="$(mktemp)"; chmod 600 "$KEYFILE"; printf '%s' "$TS_KEY" > "$KEYFILE"; unset TS_KEY
      sudo tailscale up --hostname="$SERVER_NAME" --auth-key="file:$KEYFILE" || warn "เชื่อม Tailscale ไม่สำเร็จ"
      rm -f "$KEYFILE"
    else
      sudo tailscale up --hostname="$SERVER_NAME" || warn "เชื่อม Tailscale ไม่สำเร็จ"
    fi
  fi
  if [ "$(ts_state)" = "Running" ]; then
    TS_HOST="$(sudo tailscale status --json | "$UVPY" -c 'import json,sys;print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))' 2>/dev/null || true)"
    # 443 = หน้าเว็บ/แอป ICONNEX · 8443 = Open WebUI (ตั้งค่าขั้นสูง)
    # ไม่ซ่อนข้อความ: ครั้งแรก Tailscale จะพิมพ์ลิงก์ให้กดเปิด Serve แล้วรอจนกว่าจะกด
    if sudo tailscale serve --bg --https=443 "http://127.0.0.1:$WEB_PORT" \
       && sudo tailscale serve --bg --https=8443 "http://127.0.0.1:$WEBUI_PORT"; then
      TS_URL="https://$TS_HOST"; ok "เปิด HTTPS ผ่าน Tailscale แล้ว: $TS_URL"
    else
      warn "เปิด HTTPS ไม่สำเร็จ — ใน Tailscale admin console เปิด DNS → MagicDNS และ HTTPS Certificates แล้วรันสคริปต์นี้ใหม่"
    fi
  else
    warn "ยังไม่ได้เชื่อม Tailscale — รันสคริปต์นี้ใหม่เมื่อพร้อม"
  fi
fi

# ---------------------------------------------------------------------------
# สรุป
# ---------------------------------------------------------------------------
IP="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo '?')"
echo
ok "เซิร์ฟเวอร์พร้อมแล้ว"
if [ "$WEB_PORT" = "80" ]; then WEB_SUFFIX=""; else WEB_SUFFIX=":$WEB_PORT"; fi
if [ "$ACCESS" != "tailscale" ]; then
cat <<EOF

ในออฟฟิศ (เบราว์เซอร์/มือถือ หรือใส่ในแอป):  http://$SERVER_NAME.local$WEB_SUFFIX   (หรือ http://$IP$WEB_SUFFIX)
⚠ ในวง LAN เป็น HTTP — ห้าม forward port $WEB_PORT / $WEBUI_PORT ออกอินเทอร์เน็ต
EOF
fi
if [ -n "$TS_URL" ]; then
cat <<EOF

ทุกที่ผ่าน Tailscale (HTTPS):  $TS_URL
  แอดมิน (สำหรับ 1–4 คนที่ใช้นอกออฟฟิศ · ฟรีไม่ต้องจ่ายรายเดือน):
    เข้า https://login.tailscale.com/admin/machines → กด ... หลังเครื่อง $SERVER_NAME → Share this machine... → ส่งลิงก์เชิญ
  ฝั่งผู้ใช้ (เช่น CEO บนมือถือ):
    1. ลงแอป Tailscale → login ด้วยบัญชีส่วนตัว (Gmail / Apple ID) → กดรับลิงก์เชิญ (Accept)
    2. เปิดลิงก์เต็ม $TS_URL ใน Safari/Chrome → แชร์ → "เพิ่มไปยังหน้าจอโฮม"
    3. login ด้วยบัญชี ICONNEX AI ของตัวเอง (แยกแชตและสิทธิ์ในหลังบ้าน)
EOF
fi
cat <<EOF

สิ่งที่ต้องทำเองต่อ (ดู server/README.md):
  1. login แอป ICONNEX AI ด้วยบัญชีผู้ดูแล → เมนู "หลังบ้าน" → เพิ่มบัญชีพนักงาน + อัปโหลดเอกสารเข้าคลังความรู้
     (ปิดการสมัครเองไว้แล้ว — มีแต่ผู้ดูแลที่เพิ่มบัญชีได้)
  2. ตั้งค่าละเอียด: ปุ่ม "ตั้งค่าขั้นสูง" ในหลังบ้าน (หรือ http://$SERVER_NAME.local:$WEBUI_PORT/admin) (ในเว็บต้องพิมพ์อีเมลเต็ม เช่น ${ADMIN_EMAIL:-ceo@$LOGIN_DOMAIN})
  3. ลืมรหัสผู้ดูแล: ดู server/README.md หัวข้อ "ลืมรหัสผ่านผู้ดูแล"
  4. System Settings → Users & Groups → ตั้ง Automatically log in (ให้ service เริ่มเองหลังไฟดับ)
  5. ตั้ง IP คงที่ให้เครื่องนี้ในเราเตอร์ (DHCP reservation)
  6. เช็คสถานะ: ./status.sh   สำรองข้อมูล: ./backup.sh
EOF
