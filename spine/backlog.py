"""Offline only. Emit reviewable draft text. No release keys or DB writes."""

import asyncio
import json
import os
import sys
from .adapters import suggest
from .catalog import verified


async def draft(summary):
    intent = await suggest(
        os.getenv("LOCAL_MODEL_URL", "http://127.0.0.1:8001/v1"),
        os.getenv("LOCAL_MODEL", "local"),
        summary,
    )
    plans = verified()[0]["plans"]
    return {
        "type": "review-only",
        "intent": intent,
        "candidate_steps": plans.get(intent, []),
        "requires": [
            "independent reproduction",
            "negative tests",
            "engineering review",
            "security review",
            "signed release",
        ],
    }


if __name__ == "__main__":
    print(json.dumps(asyncio.run(draft(sys.stdin.read(500))), indent=2))
