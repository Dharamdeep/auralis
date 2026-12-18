"""Local prototype only. Run with uvicorn server:app --host 127.0.0.1"""
import os
import json
import secrets
import sqlite3
import subprocess
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
DB = ROOT / "sessions.sqlite3"
app = FastAPI(title="Auralis sandbox")


class New(BaseModel):
    id: str = Field(pattern="^(maya|ira|dev|sam)$")


class Event(BaseModel):
    version: int = Field(ge=0)
    event: str = Field(max_length=24)
    text: str = Field(default="", max_length=500)


def engine(payload):
    result = subprocess.run(["node", str(ROOT / "engine.js")],
                            input=json.dumps(payload), text=True, capture_output=True, timeout=5)
    if result.returncode:
        raise HTTPException(422, "Unsupported event or invalid workflow state")
    return json.loads(result.stdout)


def connect():
    db = sqlite3.connect(DB)
    db.execute("CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, version INTEGER, data TEXT)")
    return db


@app.post("/api/sessions")
def create(body: New):
    sid = secrets.token_urlsafe(24)
    state = engine({"id": body.id})
    with closing(connect()) as db, db:
        db.execute("INSERT INTO sessions VALUES (?,0,?)", (sid, json.dumps(state)))
    return {"sid": sid, "state": state}


@app.get("/api/sessions/{sid}")
def get(sid: str):
    with closing(connect()) as db:
        row = db.execute("SELECT data FROM sessions WHERE sid=?", (sid,)).fetchone()
    if not row:
        raise HTTPException(404)
    return json.loads(row[0])


@app.post("/api/sessions/{sid}")
def update(sid: str, body: Event):
    state = get(sid)
    if state["version"] != body.version:
        raise HTTPException(409, "Stale event")
    updated = engine({"state": state, "event": body.event, "text": body.text})
    with closing(connect()) as db, db:
        if not db.execute("UPDATE sessions SET data=?,version=? WHERE sid=? AND version=?",
                          (json.dumps(updated), updated["version"], sid, body.version)).rowcount:
            raise HTTPException(409, "Concurrent event")
    return updated


@app.get("/")
def home():
    return HTMLResponse((ROOT / "index.html").read_text().replace('data-api="off"', 'data-api="on"'))


@app.get("/{asset}")
def asset_file(asset: str):
    if asset not in {"sample.mp3", "desk.js", "genesis.html", "genesis.js", "architecture.html", "replay.js", "tour.html", "engine.js", "lab.js", "lab.css"}:
        raise HTTPException(404)
    return FileResponse(ROOT / asset)

# Adapted from Automation Genesis showcase/server.py (see GENESIS-LICENSE).
from functools import lru_cache
from fastapi import Request
from starlette.concurrency import run_in_threadpool

MODEL = ROOT / ".models/vosk-model-small-en-us-0.15"

@app.get("/desk/status")
def status():
    from importlib.util import find_spec
    return {"genesis": os.getenv("GENESIS_DESK") == "1", "speech": bool(find_spec("vosk") and (MODEL / "am/final.mdl").is_file())}

@lru_cache(maxsize=1)
def model():
    import vosk

    vosk.SetLogLevel(-1)
    return vosk.Model(str(MODEL))


def recognize(pcm: bytes) -> dict:
    import vosk

    rec = vosk.KaldiRecognizer(model(), 16000)
    rec.SetWords(True)
    rec.AcceptWaveform(pcm)
    output = json.loads(rec.FinalResult())
    words = output.get("result", [])
    return dict(
        text=output.get("text", ""),
        confidence=sum(w["conf"] for w in words) / len(words) if words else 0,
    )


@app.post("/desk/speech")
async def speech(request: Request):
    if not (MODEL / "am/final.mdl").is_file():
        raise HTTPException(503, "Install the offline model first.")
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415, "Expected mono signed PCM16 at 16 kHz")
    audio = bytearray()
    async for block in request.stream():
        if len(block) + len(audio) > 480000:
            raise HTTPException(413, "Maximum 15 seconds")
        audio.extend(block)
    if not audio or len(audio) % 2:
        raise HTTPException(400, "Invalid audio")
    return await run_in_threadpool(recognize, bytes(audio))
