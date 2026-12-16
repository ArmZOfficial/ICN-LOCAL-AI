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
| 📱 **ใช้บนเว็บและมือถือได้** | เปิด `http://icn-ai.local` ในเบราว์เซอร์ไหนก็ได้ ไม่ต้องลงโปรแกรม · มือถือกด "เพิ่มไปยังหน้าจอโฮม" ได้ไอคอนเหมือนแอป · นอกออฟฟิศผ่าน Tailscale ที่สคริปต์ตั้งให้เอง |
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
./server/setup-server.sh       # เปิด Open WebUI + หน้าเว็บ 24 ชม. + สร้างบัญชีผู้ดูแล + (เลือกได้) Tailscale
```

**2 · ใช้งาน** — เปิด `http://icn-ai.local` ในเบราว์เซอร์/มือถือได้ทันที หรือสร้างตัวติดตั้งแอป: GitHub → Actions → **Build ICONNEX AI desktop app** → Run workflow
ได้ไฟล์ `.exe` (Windows) และ `.dmg` (Mac) ในหน้า Releases

**3 · เพิ่มพนักงานและสอน AI** — เข้าแอปด้วยบัญชีผู้ดูแล → เมนู **หลังบ้าน**

> อยากลองหน้าตาแอปก่อนโดยไม่ต้องมี Mac: `cd desktop-app && npm install && npm run mock` แล้วอีกหน้าต่าง `npm run dev` → เปิด http://localhost:5173 (บัญชีทดสอบ `ceo` / `ceo1234`)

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
