"""Local-only synthetic sandbox API; no real connector or authentication."""
from pathlib import Path
import os
from fastapi import APIRouter, HTTPException
from assurance import Lab

router = APIRouter(prefix="/assurance-api")

def lab():
    return Lab(Path(os.environ.get("AURALIS_ASSURANCE_DIR", ".auralis-assurance")))

@router.post("/cases")
def create(scenario: str):
    try:
        instance = lab()
        return instance.snapshot(instance.create(scenario))
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc

@router.get("/cases/{cid}")
def read(cid: str):
    try:
        return lab().snapshot(cid)
    except ValueError as exc:
        raise HTTPException(404, str(exc)) from exc

@router.post("/cases/{cid}/{action}")
def act(cid: str, action: str):
    instance = lab()
    actions = {
        "dispatch": instance.dispatch, "reconcile": instance.reconcile,
        "confirm": instance.confirm, "grant": lambda c: instance.consent(c, True),
        "revoke": lambda c: instance.consent(c, False),
        "ack": lambda c: instance.acknowledge(c, "specialist-01"),
        "fallback-ack": lambda c: instance.acknowledge(c, "oncall-02"),
        "escalate": instance.escalate,
        "qa": lambda c: instance.review(c, "qa", "qa-01"),
        "risk": lambda c: instance.review(c, "risk", "risk-02"),
    }
    if action not in actions:
        raise HTTPException(404, "Unsupported action")
    try:
        actions[action](cid)
        return instance.snapshot(cid)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

from genesis_gate import GenesisGate, candidate_for
from pydantic import BaseModel

class CandidateRequest(BaseModel):
    cases: list[str]

@router.post("/genesis/qualify")
def qualify_candidate(body: CandidateRequest):
    try:
        return GenesisGate(lab()).qualify(candidate_for(body.cases))
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

@router.post("/genesis/{digest}/review/{role}")
def review_candidate(digest: str, role: str):
    try:
        reviewer = {"engineering": "eng-01", "risk": "risk-02"}.get(role)
        if not reviewer:
            raise ValueError("Unsupported reviewer role")
        return GenesisGate(lab()).approve(digest, role, reviewer)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
