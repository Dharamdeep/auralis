# Auralis bounded-pilot assurance
The application has two demonstrations: a deterministic browser walkthrough on GitHub Pages, and a local Python assurance engine with independently committed SQLite provider and case databases. Neither connects to real enterprise accounts. The existing engine, Temporal activities and catalog are unchanged; this is a separately testable vertical slice, not a claim that all existing paths use this mechanism.

## Critical failure proof
Create a synthetic approved repair, durably reserve its unique operation key, then send it to an independent provider. The provider atomically records its effect and receipt. Inject acknowledgement loss after that transaction commits. Auralis records UNKNOWN (or leaves INFLIGHT on simulated process loss). Reconcile via the provider receipt and verify operation, account, action and expected effect. Never retry an unknown result or blindly compensate. A verified absence allows the original key to be dispatched again in the synthetic provider's explicitly authoritative pre-commit timeout scenario. A real provider must guarantee final absence, including late in-flight effects; absence alone is not sufficient.

Under an unavailable provider or contradictory receipt, a case enters the specialist queue, not resolved. The synthetic roster must acknowledge acceptance; the SLA escalation test routes an unacknowledged case to the fallback queue. No actual staff is contacted. Human completion is outside the sandbox.

Commercial decisions are default-deny, separate and revocable, and require verified outcome plus customer confirmation. A deterministic holdout is used in the Python engine; no offer is delivered, revenue estimated or external CRM connected. Genesis requires evidence, confirmation and distinct synthetic QA/risk reviewers. It records a reviewed candidate, never automatically publishes it. This is not real identity authentication, independent human sign-off or candidate-specific negative-test certification.

## Guided public lab
The public Assurance Lab opens with three recommended failure scenarios and a single policy-checked next action. Additional failure scenarios, consent, reviews, SLA fallback and case history are available in the dropdown and technical evidence panel. The guided UI uses the unchanged browser case engine; the local Python tests are separate.

## Reproduce
```sh
python -m unittest test_assurance -v
node test_assurance.js
node test_assurance_guide.js
# With the existing Python dependencies installed:
AURALIS_ASSURANCE_DIR=/tmp/auralis-assurance uvicorn server:app --host 127.0.0.1
curl -X POST 'http://127.0.0.1:8000/assurance-api/cases?scenario=lost_ack'
# Substitute returned case id:
curl -X POST http://127.0.0.1:8000/assurance-api/cases/ID/dispatch
curl -X POST http://127.0.0.1:8000/assurance-api/cases/ID/reconcile
```
The lab API is synthetic and unauthenticated; bind to localhost only. Real provider adapters, durable workflow leases/fencing, tenant isolation, authenticated policy and reviewer identities, notification/acceptance integrations, data governance, fault injection against a live Temporal cluster, calibrated capacity and controlled commercial trials remain pilot gates. The Python crash case simulates process loss by omitting the case completion write and re-opening the database in the test; it does not kill a real Temporal worker.

## Leadership position
Fund a bounded operator-controlled pilot; do not estimate staffing reductions or revenue from synthetic scenarios. Measure verified resolution rate, duplicate effects, time to safe resolution, acknowledged handoffs and escalations, independently reviewed automation reuse, and consent-policy violations against an agreed baseline.

## Four-plane architecture and leadership walkthrough
See [CONTROL_PLANE.md](CONTROL_PLANE.md) for the revised architecture, shared execution contract, review-only Genesis gate, engineering backlog, gated pilot and explicit maturity limitations. [Leadership walkthrough](https://dharamdeep.github.io/auralis/leadership.html) is a browser simulation.
