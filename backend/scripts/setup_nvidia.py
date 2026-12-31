"""Check a replacement NVIDIA key with a synthetic request before saving locally."""

import json
import os
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile
from threading import Thread
from queue import Queue, Empty

BACKEND = Path(__file__).resolve().parents[1]
ENV = BACKEND / ".env"
MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b"
BASE = "https://integrate.api.nvidia.com/v1"


def setup(key):
    if not re.fullmatch(r"nvapi-[A-Za-z0-9_-]{20,}", key):
        raise ValueError("Enter a new NVIDIA API key.")
    if ENV.is_symlink():
        raise ValueError("Check the backend .env file location.")
    original = ENV.read_bytes() if ENV.exists() else b""
    values = dict(NVIDIA_API_KEY=key, NVIDIA_API_BASE=BASE, NVIDIA_MODEL=MODEL, LOCAL_ONLY="false")
    # Validate in this process only. Never send a key to a configurable URL.
    os.environ.update(values)
    sys.path.insert(0, str(BACKEND))
    from llm1 import nvidia_llm

    nvidia_llm.NVIDIA_API_KEY = key
    nvidia_llm.NVIDIA_API_BASE = BASE
    nvidia_llm.NVIDIA_MODEL = MODEL
    client = nvidia_llm.NvidiaChatLLM(json_mode=True)
    answer = client.invoke('Return only the JSON object {"ok":true}.', max_tokens=100)
    if json.loads(answer) != {"ok": True}:
        raise ValueError("The model did not return the expected JSON.")
    lines = original.decode("utf-8-sig").splitlines()
    keep = [line for line in lines if line.partition("=")[0].strip() not in values]
    config = "\n".join(keep + [f"{k}={v}" for k, v in values.items()]) + "\n"
    with NamedTemporaryFile(dir=ENV.parent, prefix=".env.", suffix=".tmp", delete=False) as tmp:
        temp = Path(tmp.name)
        try:
            tmp.write(config.encode("utf-8"))
            tmp.close()
            if (ENV.read_bytes() if ENV.exists() else b"") != original:
                raise ValueError("Settings changed. Try again.")
            os.replace(temp, ENV)
        finally:
            temp.unlink(missing_ok=True)


def main():
    import tkinter as tk
    from tkinter import ttk
    import webbrowser

    root = tk.Tk()
    root.title("Vocal Persona · NVIDIA setup")
    box = ttk.Frame(root, padding=20)
    box.pack(fill="both", expand=True)
    ttk.Label(box, text="New NVIDIA API key", font=("Segoe UI", 13, "bold")).pack(anchor="w")
    ttk.Label(box, text="Revoke the key pasted into chat. Enter the replacement only here.").pack(
        anchor="w", pady=6
    )
    field = ttk.Entry(box, show="*", width=60)
    field.pack(fill="x", pady=6)
    field.focus_set()
    status = tk.StringVar(value="Checks NVIDIA with synthetic JSON, then saves to backend/.env.")
    ttk.Label(box, textvariable=status, wraplength=420).pack(anchor="w", pady=8)
    messages = Queue()

    def run(key):
        try:
            setup(key)
        except RuntimeError as exc:
            error = str(exc)
            messages.put(
                error if re.fullmatch("NVIDIA API error [0-9]{3}", error) else "NVIDIA request failed."
            )
        except Exception as exc:
            messages.put(f"Setup failed ({type(exc).__name__}). Check your key and connection.")
        else:
            messages.put(None)

    def poll():
        try:
            error = messages.get_nowait()
        except Empty:
            root.after(200, poll)
            return
        if error:
            status.set(error + " No key saved.")
            save.configure(state="normal")
        else:
            field.delete(0, "end")
            status.set("NVIDIA verified and saved. Restart the FastAPI server to activate it.")
            save.configure(text="Close", state="normal", command=root.destroy)

    def submit():
        save.configure(state="disabled")
        status.set("Checking the hosted model with a synthetic request…")
        Thread(target=run, args=(field.get().strip(),), daemon=True).start()
        root.after(200, poll)

    ttk.Button(
        box,
        text="Manage NVIDIA keys",
        command=lambda: webbrowser.open("https://build.nvidia.com/settings/api-keys"),
    ).pack(side="left")
    save = ttk.Button(box, text="Verify and save", command=submit)
    save.pack(side="right")
    root.mainloop()


if __name__ == "__main__":
    main()
