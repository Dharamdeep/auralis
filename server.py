"""Local prototype only. Run with uvicorn server:app --host 127.0.0.1"""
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
    if asset not in {"genesis.html", "genesis.js", "architecture.html", "replay.js", "tour.html", "engine.js", "lab.js", "lab.css"}:
        raise HTTPException(404)
    return FileResponse(ROOT / asset)
