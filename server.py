"""Local prototype only. Run with uvicorn server:app --host 127.0.0.1"""

import os
import json
from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from spine.service import lifespan
from spine.runtime import router
from assistant_api import router as assistant_router
from assurance_api import router as assurance_router
from local_guard import local_only

ROOT = Path(__file__).resolve().parent
app = FastAPI(title="Auralis sandbox", lifespan=lifespan)
app.middleware("http")(local_only)
app.include_router(router)
app.include_router(assistant_router)
app.include_router(assurance_router)


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/metrics/automation")
async def automation():
    return app.state.controller.snapshot()


@app.get("/{asset}")
def asset_file(asset: str):
    if asset not in {
        "enterprise.html", "assurance.html", "assurance.js",
        "leadership.html", "leadership.js", "leadership.css",
        "scale.html",
        "site.css", "support.html",
        "scale.js",
        "automation-worker.js",
        "catalog.js",
        "resilience.js",
        "resilience.html",
        "index.html",
        "sample.mp3",
        "desk.js",
        "genesis.html",
        "genesis.js",
        "architecture.html",
        "replay.js",
        "tour.html",
        "engine.js",
        "lab.js",
        "lab.css",
    }:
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

    return {
        "spine": True,
        "genesis": os.getenv("GENESIS_DESK") == "1",
        "speech": bool(find_spec("vosk") and (MODEL / "am/final.mdl").is_file()),
    }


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
