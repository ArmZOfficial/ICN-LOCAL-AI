#!/usr/bin/env bash
# =============================================================================
#  ตั้งรหัสผ่านใหม่ให้บัญชีผู้ดูแล (กรณีลืมรหัส) — รันบนเครื่องเซิร์ฟเวอร์เท่านั้น
#    ./reset-admin.sh                 # ถามอีเมลและรหัสใหม่
#  พนักงานลืมรหัส: ไม่ต้องใช้สคริปต์นี้ — ผู้ดูแลกด "ตั้งรหัสใหม่" ในหน้าหลังบ้านได้เลย
# =============================================================================
set -euo pipefail

DATA_DIR="$HOME/.open-webui"
DB="$DATA_DIR/webui.db"
UVPY="$HOME/.local/share/uv/tools/open-webui/bin/python"
UID_NUM="$(id -u)"

ok()   { printf "\033[32m✔ %s\033[0m\n" "$*"; }
die()  { printf "\033[31m✘ %s\033[0m\n" "$*" >&2; exit 1; }

[ -f "$DB" ]   || die "ไม่พบฐานข้อมูล $DB"
[ -x "$UVPY" ] || die "ไม่พบ Python ของ Open WebUI ($UVPY)"

echo "บัญชีผู้ดูแลในระบบ:"
sqlite3 "$DB" "SELECT '  ' || email FROM user WHERE role = 'admin';"
read -r -p "อีเมลบัญชีที่จะตั้งรหัสใหม่ (เช่น ceo@icn.local): " EMAIL
[ -n "$(sqlite3 "$DB" "SELECT 1 FROM auth WHERE email = '$(printf '%s' "$EMAIL" | sed "s/'/''/g")';")" ] || die "ไม่พบบัญชี $EMAIL"

while :; do
  read -r -s -p "รหัสผ่านใหม่ (อย่างน้อย 10 ตัว): " P1; echo
  read -r -s -p "พิมพ์อีกครั้ง: " P2; echo
  [ "$P1" = "$P2" ] && [ "${#P1}" -ge 10 ] && break
  echo "รหัสไม่ตรงกันหรือสั้นเกินไป ลองใหม่"
done

# hash แบบ bcrypt (รูปแบบเดียวกับ Open WebUI) แล้วเขียนลงฐานข้อมูลผ่าน python — รหัสไม่โผล่ใน ps
EMAIL="$EMAIL" NEWPW="$P1" DB="$DB" "$UVPY" - <<'PY'
import bcrypt, os, sqlite3
h = bcrypt.hashpw(os.environ["NEWPW"].encode(), bcrypt.gensalt()).decode()
con = sqlite3.connect(os.environ["DB"])
n = con.execute("UPDATE auth SET password = ? WHERE email = ?", (h, os.environ["EMAIL"])).rowcount
con.commit(); con.close()
raise SystemExit(0 if n == 1 else 1)
PY
unset P1 P2

launchctl kickstart -k "gui/$UID_NUM/com.iconnex.openwebui" 2>/dev/null || true
ok "ตั้งรหัสผ่านใหม่ให้ $EMAIL แล้ว — login ใหม่ได้เลย"
