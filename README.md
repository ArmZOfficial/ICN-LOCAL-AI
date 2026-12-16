<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="desktop-app/public/brand/mark-white.png">
  <img src="desktop-app/public/brand/mark.png" width="92" alt="">
</picture>

<br><br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="desktop-app/public/brand/wordmark-white.png">
  <img src="desktop-app/public/brand/wordmark.png" width="340" alt="ICONNEX WORLD">
</picture>

### ICONNEX AI — ผู้ช่วย AI ประจำบริษัท

ถามเรื่องงาน · อ่านเอกสาร รูป และไฟล์สแกน · ตอบจากความรู้ของบริษัท<br>
รันบน **Mac mini ในออฟฟิศ** ทั้งหมด — ข้อมูลไม่ออกนอกบริษัท ไม่มีค่ารายเดือน

![Mac](https://img.shields.io/badge/Server-Mac_mini_M2-0549B0?style=flat-square&logo=apple&logoColor=white)
![Windows](https://img.shields.io/badge/App-Windows_·_macOS-0549B0?style=flat-square&logo=tauri&logoColor=white)
![Ollama](https://img.shields.io/badge/Ollama-qwen3.5_·_Typhoon_OCR-0B1533?style=flat-square)
![Thai](https://img.shields.io/badge/ภาษา-ไทย_·_English-1E6BFF?style=flat-square)
![RAM](https://img.shields.io/badge/RAM-ไม่เกิน_8_GB-12B76A?style=flat-square)

</div>

<br>

<p align="center">
  <img src="docs/screenshots/chat-ocr.jpg" width="860" alt="แชตถามเอกสารสแกน — Typhoon OCR อ่านทีละหน้าแล้วผู้ช่วยสรุปยอดให้">
</p>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/login.jpg" alt="หน้าเข้าสู่ระบบ"></td>
    <td width="33%"><img src="docs/screenshots/home-dark.jpg" alt="หน้าแรก ธีมมืด"></td>
    <td width="33%"><img src="docs/screenshots/admin-dark.jpg" alt="หลังบ้านสำหรับผู้ดูแล"></td>
  </tr>
  <tr>
    <td align="center"><sub>เข้าสู่ระบบด้วยบัญชีบริษัท</sub></td>
    <td align="center"><sub>ธีมมืด / สว่าง / ตามระบบ</sub></td>
    <td align="center"><sub>หลังบ้านสำหรับผู้ดูแล</sub></td>
  </tr>
</table>

## ✨ ทำอะไรได้

| | |
|---|---|
| 💬 **ถามตอบภาษาไทย** | ตอบแบบ streaming มีตาราง / รายการ / ลิงก์ บอกแหล่งเอกสารที่ใช้ตอบทุกครั้ง |
| 📚 **ตอบจากความรู้บริษัท** | อัปโหลดคู่มือ ราคา นโยบาย เข้าคลังความรู้ — AI ค้นแล้วตอบตามเอกสารจริง |
| 🖼️ **อ่านรูปและไฟล์** | แนบรูป PDF Word Excel ได้ ลากวางหรือวางจากคลิปบอร์ด |
| 🧾 **อ่านเอกสารสแกนอัตโนมัติ** | แนบ PDF สแกน / ใบเสร็จ / ใบเสนอราคา → แอปสลับไปใช้ **Typhoon OCR** อ่านทีละหน้าเอง |
| 🧠 **เรียนรู้วิธีถามของคนในบริษัท** | จับกลุ่มคำถามที่พิมพ์ต่างกันแต่ความหมายเดียวกัน แสดงคำถามยอดฮิต และเดาคำถามให้ตั้งแต่พิมพ์ไม่กี่ตัว |
| 🎓 **สอน AI ได้เรื่อยๆ** | พนักงานกด 👎 คำตอบที่ผิด → ผู้ดูแลพิมพ์คำตอบที่ถูก → เข้าคลังความรู้ทันที |
| 🛡️ **หลังบ้านผู้ดูแล** | เพิ่มพนักงานแค่ใส่ชื่อ + ชื่อผู้ใช้ ระบบสุ่มรหัสชั่วคราว `ICN-xxxxxx` ให้ พนักงานตั้งรหัสเองตอนเข้าครั้งแรก · อนุมัติ/ระงับ จัดการคลังความรู้ ดูคำตอบที่ถูกแจ้งผิด |
| 📱 **ใช้บนเว็บและมือถือได้** | ในออฟฟิศเปิด `http://icn-ai.local` ได้เลยไม่จำกัดคน ไม่ต้องลงโปรแกรม · นอกออฟฟิศ/มือถือ (1–4 คน เช่น CEO) แชร์ผ่าน Tailscale ฟรี + กด "เพิ่มไปยังหน้าจอโฮม" ได้ไอคอนเหมือนแอป |
| 🔒 **ปลอดภัย** | ใช้ได้เฉพาะบัญชีที่ผู้ดูแลสร้าง ปิดการสมัครเอง แอปคุยได้เฉพาะเครื่องในวง LAN / Tailscale |
| 🪶 **เบาเครื่อง** | แอปขนาดเล็ก (Tauri) animation ลดเองบนเครื่องสเปคต่ำ เซิร์ฟเวอร์ใช้ RAM ไม่เกิน 8 GB |

## 🧭 ทำงานยังไง

```mermaid
flowchart LR
  subgraph PCs["💻📱 เครื่องพนักงาน / มือถือ"]
    APP["แอป ICONNEX AI<br/>หรือเว็บเบราว์เซอร์"]
  end
  subgraph MINI["🖥️ Mac mini ในออฟฟิศ (เปิด 24 ชม.)"]
    OW["Open WebUI<br/>บัญชีผู้ใช้ · คลังความรู้ · API"]
    subgraph OL["Ollama — สลับโมเดลเข้า RAM ตามงาน"]
      Q["qwen3.5:4b<br/>ตอบคำถาม · อ่านรูป"]
      O["Typhoon OCR<br/>อ่านเอกสารสแกน"]
      E["bge-m3<br/>ค้นเอกสาร"]
    end
    KB[("เอกสารบริษัท")]
  end
  APP -- "LAN / Tailscale" --> OW
  OW --> Q & O & E
  E -.-> KB
```

**เครื่อง 8 GB** ใช้โมเดลหลักตัวเดียว (`qwen3.5:4b`) — ตอนอ่านเอกสารสแกน Ollama เอามันออกจาก RAM ชั่วคราวแล้วโหลด Typhoon OCR แทน จากนั้นสลับกลับเอง

| ส่วน | RAM โดยประมาณ |
|---|---|
| `qwen3.5:4b` (หรือ Typhoon OCR ตอนอ่านสแกน) | ~4 GB |
| `bge-m3` ค้นเอกสาร | ~1.2 GB |
| Open WebUI | ~0.7–1 GB |
| macOS | ~1.5–2 GB |

## 🚀 เริ่มต้นใช้งาน

**1 · ตั้งเซิร์ฟเวอร์บน Mac mini** (ครั้งเดียว — สร้างบัญชีผู้ดูแลให้ระหว่างติดตั้ง)

```bash
./setup-mac.sh                 # ติดตั้ง Ollama + โหลดโมเดลตาม RAM
./server/setup-server.sh       # เลือกข้อ 2: ในออฟฟิศ (LAN) + นอกออฟฟิศ (Tailscale ฟรี + Share machine)
```

**2 · ใช้งาน (ฟรี 0 บาท/เดือน)**
- **ในออฟฟิศ (Wi-Fi / LAN บริษัท · ไม่จำกัดคน):** เปิด `http://icn-ai.local` ในเบราว์เซอร์ได้เลย ไม่ต้องลงแอปหรือ Tailscale
- **นอกออฟฟิศ / มือถือ (1–4 คน เช่น CEO):** แอดมินกด **Share this machine...** ใน Tailscale ส่งลิงก์ให้แต่ละคนกดรับ → เปิด `https://icn-ai.<ชื่อ>.ts.net` แล้วกด "เพิ่มไปยังหน้าจอโฮม" (ดูขั้นตอนละเอียดใน [server/README.md](server/README.md))
- **แอปบนคอม (ไม่บังคับ):** สร้างตัวติดตั้งได้จาก GitHub → Actions → **Build ICONNEX AI desktop app** → Run workflow (ได้ไฟล์ `.exe` และ `.dmg` ในหน้า Releases)

**3 · เพิ่มพนักงานและสอน AI** — เข้าแอปด้วยบัญชีผู้ดูแล → เมนู **หลังบ้าน**

> อยากลองหน้าตาแอปก่อนโดยไม่ต้องมี Mac: `cd desktop-app && npm install && npm run mock` แล้วอีกหน้าต่าง `npm run dev` → เปิด http://localhost:5173 (บัญชีทดสอบ `ceo` / `ceo1234`)

### 🤖 Prompt สำหรับสั่ง AI ติดตั้งบน Mac mini

เวลาไปอยู่หน้าเครื่อง Mac mini สามารถคัดลอกข้อความด้านล่างไปสั่ง AI (เช่น Antigravity / Claude Code / Codex / Cursor) ให้ช่วยติดตั้งทั้งหมดทีละขั้นได้เลย:

````text
ช่วยติดตั้งและตั้งค่าเซิร์ฟเวอร์ ICONNEX AI บนเครื่อง Mac mini เครื่องนี้ให้พร้อมใช้งานจริง โดยอ้างอิงคู่มือใน README.md และ server/README.md ของโปรเจกต์ https://github.com/ArmZOfficial/ICN-LOCAL-AI.git

แผนระบบที่ตกลงกันไว้ (ฟรี 0 บาท/เดือน):
1. ในออฟฟิศ (Wi-Fi / LAN บริษัท): พนักงานทุกคนเข้าผ่าน http://icn-ai.local ไม่จำกัดคน และไม่ต้องลง Tailscale
2. นอกออฟฟิศ / มือถือ (1–4 คน เช่น CEO): ใช้ Tailscale แพ็กเกจฟรี (Personal) โดยเชื่อม Mac mini ด้วย Gmail กลางของบริษัท แล้วใช้ฟีเจอร์ Share this machine ส่งลิงก์เชิญให้บัญชีส่วนตัวของแต่ละคน (ไม่ต้องซื้อแพ็กเกจเสียเงิน และไม่ต้องแชร์รหัสผ่าน Gmail กลาง)
3. การแยกผู้ใช้: แยกบัญชีพนักงาน ประวัติแชต และสิทธิ์ผู้ดูแลในเมนู "หลังบ้าน" ของ ICONNEX AI

ให้ทำทีละขั้นตอนเป็นภาษาไทยที่เข้าใจง่าย และหยุดรอเมื่อถึงจุดที่ต้องให้ฉันพิมพ์รหัสผ่านหรือกดยืนยัน:
1. เช็คสเปกเครื่อง Mac (ชิป Apple Silicon, RAM, พื้นที่ว่าง) และ clone หรือ git pull โปรเจกต์ให้เป็นเวอร์ชันล่าสุด
2. รัน ./setup-mac.sh เพื่อติดตั้ง Ollama และโหลดโมเดลให้เหมาะกับ RAM เครื่อง
3. รัน ./server/setup-server.sh โดยเลือกโหมดข้อ 2 (ในออฟฟิศ + Tailscale) — หยุดให้ฉันใส่รหัส sudo, ตั้งบัญชีผู้ดูแล (admin) และล็อกอิน Tailscale ด้วยบัญชีกลางของบริษัท
4. ถ้า Tailscale HTTPS ยังเปิดไม่สำเร็จ ให้บอกวิธีเปิด MagicDNS และ HTTPS Certificates ใน Tailscale Admin Console แล้วรันสคริปต์ซ้ำจนได้ลิงก์ https://icn-ai.<ชื่อ>.ts.net (หากพอร์ต 80 ถูกใช้อยู่ให้ใช้ WEB_PORT=8000 ./setup-server.sh)
5. รัน ./server/status.sh และทดสอบว่าหน้าเว็บทั้งฝั่ง LAN และ HTTPS ของ Tailscale ตอบสนองปกติ (ไม่มี error)
6. จบงานด้วยการสรุปลิงก์ใช้งานทั้งหมด พร้อมเช็กลิสต์สั้นๆ ที่ฉันต้องคลิกทำเองต่อ:
   - วิธีส่งลิงก์ Share machine ใน Tailscale ให้ 1–4 คน + วิธีเพิ่มไอคอนลงหน้าจอโฮมบนมือถือ
   - การเปิด Auto-login ใน macOS System Settings และตั้ง IP คงที่ในเราเตอร์
   - การสร้างผู้ช่วยหลัก "ผู้ช่วย ICONNEX" ใน Open WebUI และเพิ่มบัญชีพนักงาน/อัปโหลดเอกสารในหน้าหลังบ้าน

ข้อห้าม: ห้ามเปิด port forward ออกอินเทอร์เน็ต และห้ามเก็บรหัสผ่านไว้ในไฟล์หรือ commit ลง git
````

## 📁 โครงสร้าง

```
├── setup-mac.sh          ติดตั้ง Ollama + เลือกโมเดลตาม RAM
├── server/               ทำ Mac mini เป็นเซิร์ฟเวอร์ (Open WebUI, สำรองข้อมูล, OCR, รีเซ็ตรหัสผู้ดูแล)
├── desktop-app/          แอป Windows / Mac (Tauri 2 + React)
├── examples/             ตัวอย่างเรียก API และ Modelfile
└── docs/                 คู่มือติดตั้งละเอียด + ภาพหน้าจอ
```

## 📖 คู่มือ

| เรื่อง | ไฟล์ |
|---|---|
| เปลี่ยน Mac mini เป็นเซิร์ฟเวอร์ บัญชีผู้ดูแล งบ RAM การสำรองข้อมูล | [server/README.md](server/README.md) |
| แอปพนักงาน: ลองบนเครื่อง สร้างตัวติดตั้ง ตั้งผู้ช่วยใน Open WebUI | [desktop-app/README.md](desktop-app/README.md) |
| ติดตั้ง Ollama บน Mac แบบละเอียด เลือกโมเดล แก้ปัญหา | [docs/MAC-SETUP.md](docs/MAC-SETUP.md) |
| แนวคิดออกแบบแอปและห้องสอน AI | [desktop-app/PLAN.md](desktop-app/PLAN.md) |

## 🔐 ความปลอดภัย

- เปิดใช้เฉพาะในวง LAN ของออฟฟิศ หรือผ่าน Tailscale — **ห้ามเปิดพอร์ต 80 / 8080 / 11434 ออกอินเทอร์เน็ต**
- ไม่มีการสมัครเอง: ผู้ดูแลเป็นคนสร้างบัญชีพนักงานทุกคน
- แชตเก็บบนเซิร์ฟเวอร์ของบริษัทเท่านั้น (แชตชั่วคราวไม่เก็บ) · หน้าคำถามยอดฮิตไม่แสดงชื่อคนถาม
- ใช้เน็ตแค่ตอนติดตั้ง หลังจากนั้นทำงานในวง LAN ของออฟฟิศได้โดยไม่ต้องต่ออินเทอร์เน็ต
- ไฟล์ลับ (รหัสผ่าน, ฐานข้อมูล, ไฟล์สำรอง) ไม่ถูกเก็บใน git
- Typhoon อยู่ภายใต้เงื่อนไข OpenTyphoon (https://opentyphoon.ai/tac) — ควรอ่านก่อนใช้ในบริษัท

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="desktop-app/public/brand/mark-white.png">
  <img src="desktop-app/public/brand/mark.png" width="28" alt="">
</picture>
<br>
<sub>ใช้ภายใน ICONNEX WORLD</sub>
</div>
