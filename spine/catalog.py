PUBLIC = "4d4f7b46367935492f8e16ec9d74c02cf7c1a966a3b9e736c233365493902958"

import json
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

ROOT = Path(__file__).resolve().parent


def verified():
    raw = (
        (ROOT.parent / "catalog.js")
        .read_text()
        .splitlines()[0]
        .strip()
        .removeprefix("const approvedCatalog = ")
        .removesuffix(";")
    )
    signature = (ROOT / "signature").read_text().splitlines()[0].strip()
    Ed25519PublicKey.from_public_bytes(bytes.fromhex(PUBLIC)).verify(
        bytes.fromhex(signature), raw.encode()
    )
    return json.loads(raw), signature
