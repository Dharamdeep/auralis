"""Download the Apache-2.0 English model once, verify the digest before extraction."""

import hashlib
import zipfile
from pathlib import Path

import httpx

target = Path(__file__).resolve().parent / ".models"
target.mkdir(exist_ok=True)
name = "vosk-model-small-en-us-0.15"
archive = target / (name + ".zip")
if not (target / name / "am/final.mdl").exists():
    print("Downloading the 40 MB English speech model...")
    with (
        httpx.stream(
            "GET",
            "https://alphacephei.com/vosk/models/" + name + ".zip",
            timeout=120,
            follow_redirects=True,
        ) as response,
        archive.open("wb") as output,
    ):
        response.raise_for_status()
        for block in response.iter_bytes():
            output.write(block)
    if (
        hashlib.sha256(archive.read_bytes()).hexdigest()
        != "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498"
    ):
        raise ValueError("Model checksum mismatch")
    with zipfile.ZipFile(archive) as z:
        z.extractall(target)
    archive.unlink()
print("Speech model ready.")
