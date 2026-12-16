#!/usr/bin/env bash
# สำรองข้อมูล ICONNEX AI (บัญชีผู้ใช้, ประวัติแชต, คลังความรู้, การตั้งค่า)
# ไม่รวมไฟล์โมเดล (โหลดใหม่ได้เสมอ)
#
# วิธีใช้: ./backup.sh [โฟลเดอร์ปลายทาง]
#   ค่าเริ่มต้น: ~/ICONNEX-AI-Backups  (ควรชี้ไปที่ฮาร์ดดิสก์ภายนอก เช่น /Volumes/Backup)
#   เก็บไว้ล่าสุด 8 ชุด
#
# ตั้งให้สำรองอัตโนมัติทุกวันอาทิตย์ตี 2:
#   (crontab -l 2>/dev/null; echo "0 2 * * 0 $PWD/backup.sh /Volumes/Backup") | crontab -
set -euo pipefail

SRC="$HOME/.open-webui"
DEST="${1:-$HOME/ICONNEX-AI-Backups}"
KEEP=8
STAMP="$(date +%Y-%m-%d_%H%M)"

[ -d "$SRC" ] || { echo "ไม่พบ $SRC — ยังไม่ได้ติดตั้ง Open WebUI?"; exit 1; }
mkdir -p "$DEST"

OUT="$DEST/iconnex-ai_$STAMP.tar.gz"
echo "➜ สำรอง $SRC → $OUT"
# ข้าม cache ที่สร้างใหม่ได้
tar -czf "$OUT" -C "$HOME" --exclude='.open-webui/cache' .open-webui
chmod 600 "$OUT"   # มีรหัสผ่าน (hash) และ secret key อยู่ข้างใน
echo "✔ เสร็จ ขนาด $(du -h "$OUT" | cut -f1)"

# ลบชุดเก่าเกิน KEEP
ls -1t "$DEST"/iconnex-ai_*.tar.gz 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
  rm -f "$old" && echo "  ลบชุดเก่า: $(basename "$old")"
done

cat <<EOF

กู้คืน: หยุดบริการก่อน แล้วแตกไฟล์ทับ
  launchctl bootout gui/\$(id -u)/com.iconnex.openwebui
  tar -xzf "$OUT" -C "\$HOME"
  launchctl bootstrap gui/\$(id -u) ~/Library/LaunchAgents/com.iconnex.openwebui.plist
EOF
