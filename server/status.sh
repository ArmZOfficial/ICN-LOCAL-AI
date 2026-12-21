#!/usr/bin/env bash
# เช็คสถานะเซิร์ฟเวอร์ ICONNEX AI
# วิธีใช้: ./status.sh          ดูสถานะ
#         ./status.sh restart  รีสตาร์ท Ollama + Open WebUI + หน้าเว็บ
set -uo pipefail

UID_NUM="$(id -u)"
PORT="${WEBUI_PORT:-8080}"
LOGS="$HOME/Library/Logs/iconnex-ai"
LABELS="com.iconnex.ollama com.iconnex.openwebui com.iconnex.web"
WEB_PORT="${WEB_PORT:-80}"

if [ "${1:-}" = "restart" ]; then
  for l in $LABELS; do launchctl kickstart -k "gui/$UID_NUM/$l" && echo "รีสตาร์ท $l แล้ว"; done
  exit 0
fi

check() { if curl -fsS -m 5 "$2" >/dev/null 2>&1; then printf "  %-12s \033[32mออนไลน์\033[0m\n" "$1"; else printf "  %-12s \033[31mไม่ตอบ\033[0m  (log: %s)\n" "$1" "$3"; fi; }

echo "== เครื่อง"
echo "  ชื่อ        : $(scutil --get LocalHostName).local"
echo "  IP          : $(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo '-')"
echo "  เปิดมาแล้ว   : $(uptime | sed -E 's/.*up ([^,]+),.*/\1/')"
echo "  พื้นที่ว่าง   : $(df -h "$HOME" | awk 'NR==2 {print $4}')"
PAGES_FREE=$(vm_stat | awk '/Pages free/ {gsub(/\./,"",$3); print $3}')
PAGE_SIZE=$(sysctl -n hw.pagesize)
SWAP=$(sysctl -n vm.swapusage | awk '{print $6}')
echo "  RAM ว่าง     : $(( PAGES_FREE * PAGE_SIZE / 1024 / 1024 )) MB   swap ที่ใช้: $SWAP"
echo "  ไฟดับแล้วเปิดเอง: $(pmset -g | awk '$1=="autorestart" {print ($2==1?"เปิด":"ปิด")}')   sleep: $(pmset -g | awk '$1=="sleep" {print ($2==0?"ปิด":$2" นาที")}')"

echo
echo "== บริการ"
check "Ollama"     "http://127.0.0.1:11434/api/version" "$LOGS/ollama.log"
check "Open WebUI" "http://127.0.0.1:$PORT/health"      "$LOGS/openwebui.log"
check "หน้าเว็บ"    "http://127.0.0.1:$WEB_PORT/health"  "$LOGS/web.log"
if command -v tailscale >/dev/null 2>&1; then
  TS="$(tailscale status --peers=false 2>/dev/null | head -n 1)"
  printf "  %-12s %s\n" "Tailscale" "${TS:-ไม่ได้เชื่อม}"
fi

echo
echo "== โมเดลที่อยู่ใน RAM ตอนนี้"
ollama ps 2>/dev/null || echo "  (เรียก ollama ไม่ได้)"

echo
echo "== error ล่าสุด"
for f in "$LOGS/ollama.log" "$LOGS/openwebui.log" "$LOGS/web.log"; do
  [ -f "$f" ] || continue
  last="$(grep -iE 'error|exception|panic' "$f" | tail -n 3)"
  [ -n "$last" ] && { echo "  $(basename "$f"):"; echo "$last" | sed 's/^/    /'; }
done
echo "  (ไม่มีข้อความด้านบน = ไม่มี error)"
