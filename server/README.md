# เปลี่ยน Mac mini เป็นเซิร์ฟเวอร์ ICONNEX AI

Mac mini เหมาะทำเซิร์ฟเวอร์: กินไฟขณะว่างแค่ไม่กี่วัตต์ เงียบ เปิดทิ้งไว้ทั้งปีได้ ไม่ต้องต่อจอ

```
server/
├── setup-server.sh   # ตั้งค่าเครื่องให้เป็นเซิร์ฟเวอร์ + ติดตั้ง Open WebUI เป็น service
├── status.sh         # เช็คสถานะ / รีสตาร์ท
├── backup.sh         # สำรองบัญชี แชต คลังความรู้
└── ocr.sh            # แปลง PDF สแกน/รูปเอกสาร → ข้อความ เพื่อใส่คลังความรู้
```

## ขั้นตอน

**0. ก่อนเริ่ม** — รัน `../setup-mac.sh` ให้เสร็จ (ติดตั้ง Ollama + โหลดโมเดล)

**1. รันสคริปต์เซิร์ฟเวอร์**
```bash
cd server
chmod +x *.sh
./setup-server.sh                    # ใช้ในวง LAN ออฟฟิศ
# หรือ
ACCESS=tailscale ./setup-server.sh   # เข้าผ่าน Tailscale (HTTPS, ใช้นอกออฟฟิศได้) — แนะนำ
```
สคริปต์จะ: ปิด sleep, ตั้งให้ไฟดับแล้วเปิดเครื่องเอง, ตั้งชื่อเครื่องเป็น `icn-ai`, ติดตั้ง Open WebUI และตั้ง Ollama + Open WebUI เป็น service ที่ **ล่มแล้วเปิดใหม่เอง**

**2. ตั้งค่าใน System Settings (ทำเอง ครั้งเดียว)**
| ที่ | ตั้งเป็น | ทำไม |
|---|---|---|
| Users & Groups → Automatically log in | บัญชีที่รันเซิร์ฟเวอร์ | ไฟดับแล้วเครื่องเปิดเอง service จะเริ่มหลัง login |
| General → Software Update → Automatic updates | ปิด "Install macOS updates" (เปิดแค่ Security Responses) | กันเครื่องรีสตาร์ทเองกลางวัน — อัปเดตเองเดือนละครั้งนอกเวลางาน |
| General → Sharing → Remote Login (SSH) และ Screen Sharing | เปิด | ดูแลเครื่องจากคอมเครื่องอื่นได้ ไม่ต้องต่อจอ |
| Network | ใช้สาย LAN (Ethernet) | เสถียรกว่า Wi-Fi |

> ⚠️ **Auto-login ใช้กับ FileVault ไม่ได้** — ถ้าเปิด FileVault ไว้ ไฟดับแล้วเครื่องจะค้างรอรหัสผ่านตอนบูต (เซิร์ฟเวอร์ล่มจนกว่าจะมีคนไปพิมพ์) ต้องเลือกว่า: ปิด FileVault + ล็อกห้อง/ตัวเครื่อง หรือเปิด FileVault + ยอมให้ต้องมีคนไปปลดล็อกหลังไฟดับ

**3. เราเตอร์** — ตั้ง DHCP reservation ให้ Mac mini ได้ IP เดิมเสมอ
**ห้าม** forward port 8080 / 11434 ออกอินเทอร์เน็ต — ถ้าต้องใช้นอกออฟฟิศให้ใช้ Tailscale

**4. ตั้งค่า Open WebUI** (เปิด `http://icn-ai.local:8080` จากคอมเครื่องไหนก็ได้)
1. สมัครบัญชีแรก → เป็น **admin** อัตโนมัติ (ให้ CEO เป็นคนสมัคร)
2. Admin Panel → Settings → General → ปิด **Enable New Sign Ups**
   (ถึงลืมปิด คนที่สมัครเองจะค้างสถานะ "pending" รอ admin อนุมัติ)
3. Admin Panel → Users → **+** สร้างบัญชีพนักงานทีละคน
4. Workspace → Knowledge → สร้างคลังความรู้ "ข้อมูลบริษัท" อัปโหลดเอกสาร
5. Workspace → Models → สร้าง "ผู้ช่วย ICONNEX" เลือกโมเดล Typhoon + ผูกคลังความรู้ + ใส่ system prompt

**5. แนะนำเพิ่ม**
- **UPS** ตัวเล็ก กันไฟกระพริบ/ไฟดับสั้นๆ ทำให้เครื่องไม่ดับบ่อย
- **ฮาร์ดดิสก์ภายนอก** สำหรับ `./backup.sh /Volumes/<ชื่อดิสก์>`

## เรื่องอินเทอร์เน็ต
- ตัว AI **ไม่ต้องใช้เน็ต** หลังโหลดโมเดลเสร็จ — คำถามและเอกสารไม่ออกนอกเครื่อง
- เน็ตใช้แค่: อัปเดตระบบ/โมเดล, Tailscale (ถ้าใช้นอกออฟฟิศ)
- เปิด Open WebUI ไว้ที่ LAN เท่านั้น ไม่เปิดออกอินเทอร์เน็ตตรงๆ

## อ่านรูปและเอกสาร
| งาน | ทำยังไง | โมเดล |
|---|---|---|
| PDF / Word / Excel / PowerPoint ที่มีข้อความ | อัปโหลดเข้า Knowledge หรือแนบในแชตได้เลย Open WebUI ดึงข้อความเอง | `bge-m3` ค้น + Typhoon ตอบ |
| PDF สแกน / รูปถ่ายเอกสาร | `./ocr.sh ไฟล์.pdf` → ได้ `.md` → อัปโหลดเข้า Knowledge | `typhoon-ocr1.5-3b` |
| ถามเกี่ยวกับรูป (สกรีนช็อต, รูปสินค้า, กราฟ) | แนบรูปในแชต แล้วเลือกผู้ช่วย "อ่านรูป" | `gemma3:4b` (vision) |

บนเครื่อง 8 GB โมเดลจะสลับกันโหลดเข้า RAM ตามงาน — ครั้งแรกที่สลับรอ 3–10 วินาที

## ดูแลประจำ
```bash
./status.sh            # สถานะเครื่อง, บริการ, RAM, error ล่าสุด
./status.sh restart    # รีสตาร์ท Ollama + Open WebUI
./backup.sh /Volumes/Backup
uv tool upgrade open-webui && ./status.sh restart   # อัปเดต Open WebUI
brew upgrade ollama && ./status.sh restart           # อัปเดต Ollama
```
Log อยู่ที่ `~/Library/Logs/iconnex-ai/`
