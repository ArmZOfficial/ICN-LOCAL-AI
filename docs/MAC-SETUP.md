# ติดตั้ง Local AI บน Mac (ละเอียด)

> กลับไปหน้าแรก: [README](../README.md)

ชุดไฟล์สำหรับรัน AI (LLM) บนเครื่อง Mac Apple Silicon แบบออฟไลน์ ข้อมูลไม่ออกนอกเครื่อง ใช้ **Ollama** เป็นตัวรันโมเดล (ใช้ GPU ของ M2 ผ่าน Metal ให้อัตโนมัติ) และ **Open WebUI** เป็นหน้าเว็บแชต

```
Local Ai/
├── setup-mac.sh       # ติดตั้งทุกอย่าง + เลือกโมเดลตาม RAM ให้อัตโนมัติ
├── test-api.sh        # ทดสอบ API และวัดความเร็ว tokens/sec
├── webui.sh           # เปิดหน้าเว็บแชต (Open WebUI) ที่ http://localhost:8080
└── examples/
    ├── chat.py        # ตัวอย่างโค้ด Python แชตผ่าน API (ไม่ต้องลง package)
    └── Modelfile      # สร้างโมเดลผู้ช่วยที่ตั้ง system prompt ภาษาไทยไว้
```

---

## 1. สิ่งที่ต้องมี

| รายการ | ขั้นต่ำ | แนะนำ |
|---|---|---|
| ชิป | Apple M1/M2/M3/M4 | M2 Pro/Max ขึ้นไป (memory bandwidth สูงกว่า = เร็วกว่า) |
| RAM | 8 GB | 16 GB ขึ้นไป |
| macOS | 14 Sonoma | ล่าสุด |
| พื้นที่ว่าง | 20 GB | 50 GB+ |
| อินเทอร์เน็ต | ใช้ตอนโหลดโมเดลครั้งแรกเท่านั้น | |

เช็ค RAM: เมนู  → About This Mac → Memory

## 2. ติดตั้ง (ทำครั้งเดียว)

1. คัดลอกโฟลเดอร์นี้ไปไว้บน Mac (AirDrop / USB / Google Drive)
2. เปิด **Terminal** แล้ว `cd` เข้าโฟลเดอร์ (ลากโฟลเดอร์ใส่ Terminal หลังพิมพ์ `cd ` ได้)
3. รัน:

```bash
chmod +x *.sh
./setup-mac.sh
```

สคริปต์จะ:
- ตรวจว่าเป็น Apple Silicon, ดู RAM / พื้นที่ว่าง
- ติดตั้ง Homebrew (ถ้ายังไม่มี — จะถามรหัสผ่านเครื่อง) และ Ollama
- เปิด Ollama เป็น service ที่เริ่มเองทุกครั้งที่ login
- เลือกและโหลดโมเดลให้เหมาะกับ RAM แล้วทดสอบถามภาษาไทย 1 ข้อ

> ถ้า macOS เตือนว่าไฟล์มาจากเครื่องอื่น ให้รัน `xattr -d com.apple.quarantine *.sh` ก่อน

## 3. โมเดลที่สคริปต์เลือกให้

**เครื่อง 8 GB (ค่าเริ่มต้น): โมเดลเดียว `qwen3.5:4b` (3.4 GB)** — ถามตอบไทย/อังกฤษ + อ่านรูปได้ในตัว
คู่กับ `bge-m3` (ค้นเอกสาร) + `typhoon-ocr1.5-3b` (อ่านเอกสารสแกน — แอปสลับไปใช้เองเมื่อแนบ PDF สแกน) รวม RAM ทั้งเครื่องไม่เกิน 8 GB — งบ RAM ละเอียดดูใน [server/README.md](../server/README.md)
ต้องการชุด Typhoon (ภาษาไทยเฉพาะทาง) แทน: `MODEL_SET=typhoon ./setup-mac.sh`

เครื่อง RAM มากกว่านี้ แบ่งเป็น 3 หน้าที่ — โหลดเข้า RAM ทีละตัวตามงาน

| RAM | ถามตอบภาษาไทย | อ่านรูป (vision) | สแกนเอกสาร (OCR) |
|---|---|---|---|
| 8 GB (`MODEL_SET=typhoon`) | `scb10x/typhoon2.1-gemma3-4b` (2.6 GB) | `gemma3:4b` (3.4 GB) | `scb10x/typhoon-ocr1.5-3b` (3.2 GB) |
| 16 GB | `scb10x/typhoon2.1-gemma3-12b` | `gemma3:4b` | 〃 |
| 24 GB | `scb10x/typhoon2.1-gemma3-12b` | `gemma3:12b` (8.2 GB) | 〃 |
| 32 GB+ | `scb10x/typhoon2.1-gemma3-12b` | `gemma3:27b` (17 GB) | 〃 |

ทุกขนาดจะได้ `bge-m3` (โมเดล embedding ภาษาไทยได้) ไว้ทำ RAG / ค้นเอกสาร — วิธีใช้แต่ละแบบดู [server/README.md](../server/README.md) หัวข้อ "อ่านรูปและเอกสาร"

### ภาษาไทย: ใช้ Typhoon
**Typhoon** ของ SCB 10X คือโมเดลที่นำ Gemma3 / Qwen3 มาเทรนเพิ่มด้วยข้อมูลภาษาไทย จึงตอบไทยเป็นธรรมชาติกว่ารุ่นต้นฉบับขนาดเท่ากัน
- `scb10x/typhoon2.1-gemma3-4b` — **ตัวหลัก** คนใช้เยอะที่สุดในกลุ่ม Typhoon รับข้อความอย่างเดียว (ไม่อ่านรูป)
- `scb10x/typhoon2.5-qwen3-4b` — รุ่นใหม่กว่า ฐาน Qwen3 ไฟล์เล็กกว่าเล็กน้อย
- `scb10x/typhoon-ocr1.5-3b` — (ไม่บังคับ) อ่านข้อความจากรูป/PDF สแกนภาษาไทย เอาไว้แปลงเอกสารเข้าคลังความรู้

ข้อควรรู้: ใช้ Typhoon ถือว่ายอมรับเงื่อนไข OpenTyphoon (https://opentyphoon.ai/tac) — ควรอ่านก่อนใช้ในบริษัท
ควรลองเทียบ 2 ตัวด้วยคำถามจริงของบริษัท: `./test-api.sh scb10x/typhoon2.1-gemma3-4b` กับ `./test-api.sh scb10x/typhoon2.5-qwen3-4b`

### โมเดลทั่วไปตัวอื่น
- **qwen3 / qwen3.5** — เก่งเหตุผล/โค้ด มีโหมดคิดก่อนตอบ (ปิดได้ด้วย `--think=false`)
- **gemma3** — อ่านรูปภาพได้ (ลากรูปใส่ Open WebUI)
- **gpt-oss:20b** — โมเดล open-weight ของ OpenAI เก่งงาน reasoning/tool use
- **qwen4** — ใหม่ล่าสุดแต่ไฟล์ 36 GB ขึ้นไป ต้องใช้ Mac RAM 48 GB+

เลือกเองได้: `MODELS="scb10x/typhoon2.1-gemma3-4b qwen3.5:4b" ./setup-mac.sh`
ดูโมเดลอื่นที่ https://ollama.com/library — กติกาคร่าวๆ คือขนาดไฟล์โมเดลไม่ควรเกิน ~60% ของ RAM

## 4. วิธีใช้งาน

**แชตใน Terminal**
```bash
ollama run scb10x/typhoon2.1-gemma3-4b
```
(พิมพ์ `/bye` เพื่อออก)

**หน้าเว็บแบบ ChatGPT**
```bash
./webui.sh
```
แล้วเปิด http://localhost:8080 — ครั้งแรกให้สมัครบัญชี (บัญชีแรกเป็น admin เก็บในเครื่องที่ `~/.open-webui`) อัปโหลด PDF/เอกสารแล้วถามได้

**ทดสอบ API + วัดความเร็ว**
```bash
./test-api.sh scb10x/typhoon2.1-gemma3-4b
```

**เขียนโปรแกรมเรียกใช้**
- Native API: `http://localhost:11434/api/chat`
- OpenAI-compatible: `http://localhost:11434/v1` (ใช้กับ OpenAI SDK ได้เลย ใส่ `api_key="ollama"` อะไรก็ได้)
- ตัวอย่าง: `python3 examples/chat.py scb10x/typhoon2.1-gemma3-4b`

```python
from openai import OpenAI
client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")
r = client.chat.completions.create(model="scb10x/typhoon2.1-gemma3-4b",
        messages=[{"role": "user", "content": "สวัสดี"}])
print(r.choices[0].message.content)
```

**สร้างผู้ช่วยของทีมเอง (มี system prompt ในตัว)**
```bash
ollama create icn-assistant -f examples/Modelfile
ollama run icn-assistant
```

## 5. คำสั่งที่ใช้บ่อย

| คำสั่ง | ทำอะไร |
|---|---|
| `ollama list` | ดูโมเดลที่ติดตั้ง |
| `ollama ps` | ดูโมเดลที่โหลดอยู่ใน RAM และใช้ GPU กี่ % |
| `ollama pull <model>` | โหลด/อัปเดตโมเดล |
| `ollama rm <model>` | ลบโมเดล คืนพื้นที่ |
| `ollama stop <model>` | เอาโมเดลออกจาก RAM |
| `brew services restart ollama` | รีสตาร์ท server |
| `brew upgrade ollama` | อัปเดต Ollama |

โมเดลเก็บอยู่ที่ `~/.ollama/models`

## 6. ปรับแต่ง (ไม่บังคับ)

Ollama ที่รันด้วย `brew services` อ่านค่าจากไฟล์ service ให้ตั้งค่าแล้วรีสตาร์ท:

```bash
# ใช้ context ยาวขึ้น (ใช้ RAM เพิ่ม)
launchctl setenv OLLAMA_CONTEXT_LENGTH 8192
# ค้างโมเดลไว้ใน RAM นานขึ้น ไม่ต้องโหลดใหม่บ่อย (ค่าเริ่มต้น 5m)
launchctl setenv OLLAMA_KEEP_ALIVE 30m
# ลด RAM ของ context ลงครึ่งหนึ่ง
launchctl setenv OLLAMA_FLASH_ATTENTION 1
launchctl setenv OLLAMA_KV_CACHE_TYPE q8_0

brew services restart ollama
```

(`launchctl setenv` หายเมื่อรีบูต ถ้าต้องการถาวรให้ใส่ใน `~/.zprofile` แล้วเปลี่ยนไปรัน `ollama serve` เอง หรือใช้ Ollama.app)

### เครื่อง RAM 8 GB

macOS ใช้ RAM ไปเองราว 3–4 GB จึงเหลือให้ AI ประมาณ 4–5 GB ตั้งค่าแบบนี้จะลื่นที่สุด:

```bash
launchctl setenv OLLAMA_FLASH_ATTENTION 1      # ลด RAM ของ context
launchctl setenv OLLAMA_KV_CACHE_TYPE q8_0
launchctl setenv OLLAMA_CONTEXT_LENGTH 4096    # ไม่ควรเกินนี้
launchctl setenv OLLAMA_NUM_PARALLEL 1         # ตอบทีละคน ไม่แย่ง RAM
launchctl setenv OLLAMA_MAX_LOADED_MODELS 1
brew services restart ollama
```

- ใช้ `qwen3.5:4b` ตัวเดียว (ปิด Think ในผู้ช่วย) หรือชุด Typhoon — อย่าโหลดโมเดล 8B ขึ้นไป จะ swap ลงดิสก์และช้ามาก
- ใช้เครื่องนี้เป็นเซิร์ฟเวอร์อย่างเดียว ไม่เปิด Chrome/แอปหนักๆ บนเครื่อง ให้คนอื่นเข้าผ่าน LAN แทน
- ทำคลังความรู้ (RAG) ได้ แต่ใช้ไฟล์เอกสารสั้น กระชับ แบบถาม-ตอบ จะได้คำตอบแม่นกว่าเอกสารยาวๆ
- ถ้าใช้จริงจังทั้งบริษัทหรือหลายคนพร้อมกัน ควรขยับเป็นเครื่อง 16 GB ขึ้นไป (เช่น Mac mini)

**ให้เครื่องอื่นใน LAN ใช้ได้** — `launchctl setenv OLLAMA_HOST 0.0.0.0` แล้วรีสตาร์ท
⚠️ Ollama ไม่มีระบบรหัสผ่าน ใครอยู่วงแลนเดียวกันก็ใช้ได้ ห้ามเปิดพอร์ต 11434 ออกอินเทอร์เน็ต

## 7. ทางเลือก: MLX (เร็วกว่าบน Apple Silicon ประมาณ 10–30%)

MLX เป็น framework ของ Apple เอง เหมาะกับคนที่อยากรีดความเร็ว หรือจะ fine-tune (LoRA) บนเครื่อง

```bash
brew install uv
uv tool install mlx-lm
mlx_lm.chat --model mlx-community/Qwen3-8B-4bit
# หรือเปิดเป็น API (OpenAI-compatible) ที่พอร์ต 8081
mlx_lm.server --model mlx-community/Qwen3-8B-4bit --port 8081
```

ถ้าอยากได้แอปแบบกดใช้ ไม่ใช้ Terminal: **LM Studio** (https://lmstudio.ai) รองรับทั้ง GGUF และ MLX

## 8. แก้ปัญหา

| อาการ | วิธีแก้ |
|---|---|
| ตอบช้ามาก / เครื่องค้าง | โมเดลใหญ่เกิน RAM → ใช้ตัวเล็กลง ดู `ollama ps` ถ้าไม่ใช่ `100% GPU` แปลว่า RAM ไม่พอ |
| `could not connect to ollama` | `brew services restart ollama` หรือรัน `ollama serve` เพื่อดู error |
| port 11434 ถูกใช้ | มี Ollama.app เปิดซ้อนอยู่ — ใช้อย่างใดอย่างหนึ่ง |
| qwen3 พิมพ์ `<think>` ยาว | ใส่ `/no_think` ท้ายคำถาม หรือ `ollama run qwen3:8b --think=false` |
| Open WebUI ไม่เห็นโมเดล | Settings → Connections → Ollama URL = `http://127.0.0.1:11434` |
| ภาษาไทยแปลกๆ | ใช้ Typhoon (`scb10x/...`) และใส่ system prompt ให้ตอบภาษาไทย (ดู `examples/Modelfile`) |

**ความเร็วโดยประมาณบน M2 (16 GB):** โมเดล 4B ~35–45 tok/s, 8B ~20–25 tok/s, 12–14B ~10–14 tok/s (M2 Pro/Max เร็วกว่านี้ 1.5–3 เท่า) — วัดจริงด้วย `./test-api.sh`
