#!/usr/bin/env python3
"""
แชตกับ Local AI ผ่าน Ollama API แบบ streaming — ไม่ต้องติดตั้ง package เพิ่ม
วิธีใช้:  python3 examples/chat.py [ชื่อโมเดล]
พิมพ์ /exit เพื่อออก, /clear เพื่อล้างประวัติ
"""
import json
import os
import sys
import urllib.request

BASE = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
URL = BASE + "/api/chat"


def first_chat_model():
    """ไม่ระบุโมเดล = ใช้โมเดลแชตตัวแรกที่ติดตั้งไว้ (ข้ามโมเดล embedding)"""
    try:
        with urllib.request.urlopen(BASE + "/api/tags") as r:
            names = [m["name"] for m in json.load(r)["models"]]
    except Exception:
        return "scb10x/typhoon2.1-gemma3-4b"
    chat = [n for n in names if not any(k in n for k in ("embed", "bge", "ocr"))]
    return chat[0] if chat else "scb10x/typhoon2.1-gemma3-4b"


MODEL = sys.argv[1] if len(sys.argv) > 1 else first_chat_model()
SYSTEM = "คุณคือผู้ช่วย AI ที่ตอบเป็นภาษาไทย กระชับ ชัดเจน และสุภาพ"


def chat(messages):
    body = json.dumps({"model": MODEL, "messages": messages, "stream": True, "think": False}).encode()
    req = urllib.request.Request(URL, data=body, headers={"Content-Type": "application/json"})
    reply = []
    with urllib.request.urlopen(req) as resp:
        for line in resp:
            chunk = json.loads(line)
            piece = chunk.get("message", {}).get("content", "")
            print(piece, end="", flush=True)
            reply.append(piece)
            if chunk.get("done"):
                n, d = chunk.get("eval_count", 0), chunk.get("eval_duration", 0)
                if d:
                    print(f"\n\033[90m[{n / (d / 1e9):.1f} tok/s]\033[0m", end="")
    print()
    return "".join(reply)


def main():
    history = [{"role": "system", "content": SYSTEM}]
    print(f"โมเดล: {MODEL}  (พิมพ์ /exit เพื่อออก, /clear เพื่อล้างประวัติ)")
    while True:
        try:
            text = input("\nคุณ: ").strip()
        except (EOFError, KeyboardInterrupt):
            break
        if not text:
            continue
        if text == "/exit":
            break
        if text == "/clear":
            history = history[:1]
            print("ล้างประวัติแล้ว")
            continue
        history.append({"role": "user", "content": text})
        print("AI: ", end="")
        try:
            history.append({"role": "assistant", "content": chat(history)})
        except Exception as e:  # server ปิดอยู่ / ไม่มีโมเดลนี้
            history.pop()
            print(f"\n[error] {e} — เช็คว่า Ollama ทำงานอยู่และมีโมเดล {MODEL} (ollama list)")


if __name__ == "__main__":
    main()
