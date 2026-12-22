# Auralis reliability lab

[Automation worker scaling](SCALING.md) covers browser and PostgreSQL queue policies and operating limits.

[Run the account-free browser simulation](https://dharamdeep.github.io/auralis/resilience.html). Select false success, run the scenario and expand the evidence. A successful response leaves the entitlement inactive. The device change is reversed and sales is blocked. Try a successful repair and explicitly request a callback.

## Local execution

Use fictional data only. Python 3.12 on Linux with pgserver wheels was tested. From this repository run

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest test_api
python -m uvicorn server:app --host 127.0.0.1 --port 8108
```

Open http://127.0.0.1:8108/resilience.html and verify the local PostgreSQL indicator. API docs are at /docs. No signup, cloud endpoint, model key or payment is needed. The first install downloads open-source packages. pgserver starts a private PostgreSQL instance in .pgdata. Use one API process for embedded mode. For shared deployments set AURALIS_DSN to an existing PostgreSQL database with pgvector and provision schema permissions. Never expose this sandbox. IDs act as capabilities, identity and consent are simulated, and the database stores unredacted fictional dialogue.

The reliability lab uses the server locally. GitHub Pages cannot host Python and uses a separate in-page simulation. The four-channel desk and trace viewer remain browser fixtures, with their own state and register. The original optional engineering desk retains its own signed catalog. Only the Auralis browser Genesis lab and Python service share catalog.js. Python verifies its manifest against the pinned Ed25519 key and detached signature. Browser edits and session releases cannot publish server changes. No release private key is distributed.

## Target topology

The 2,000-interaction figure is a design target. The load balancer, real external systems, identity provider, live media service and separate deployed pools are deployment boundaries. The default sandbox co-locates Python workers and uses PostgreSQL to coordinate concurrent turns.

```mermaid
flowchart TD
  C[Voice · chat · email · web] --> LB[Load balancer]
  LB --> M[Media and transcript adapters]
  M --> D[Stateless dialogue workers]
  D -->|Typed request and expected version| S[FastAPI execution spine]
  D -. optional .-> V[Valkey limiter and cache]
  S --> P[(PostgreSQL · pgvector · events · outbox)]
  P --> W[Durable repair workers]
  W --> T[Temporal composite workflow]
  T --> A[Identity · policy · signed catalog]
  A --> L[Idempotency ledger]
  L --> X[External adapters]
  X --> R[Read back and reconcile]
  R -->|Mismatch| H[Compensate and hand off]
  R -->|Verified plus customer confirmation| P
  P -->|RESOLUTION_VERIFIED| G[Async commercial worker]
  G --> B{Consent · suppression · holdout · score}
  B -->|Eligible| O[Ask permission]
  O -->|Callback accepted| Q[Lead register and routing outbox]
  P --> F[Repeat attribution and defect queue]
  F --> J[Offline draft and review]
  J -->|Independent signed release| A
```

## Operating contract

- POST /turn with {"expected_version":0,"text":"Restore my team access","customer":"demo","channel":"Chat","consent":true}. Each case gets an isolated synthetic account. Follow with session_id, the returned version as expected_version, and action verify then approve. Approval queues work. Poll GET /case/{session_id} until confirmation or handoff. Send confirm only after customer success. An offer accepts callback or decline. HTTP 409 means refresh state. Never replay a mutation blindly.
- Session updates compare versions inside transactions. Workers claim outbox rows with SKIP LOCKED. Each plan is a linear DAG with a signed order. A ledger key is inserted before the synthetic update in the same database transaction. Timeouts are simulated. Remote deployments must commit reservations separately before network calls, pass stable keys to providers and reconcile pending operations by provider ID before retry or compensation. The local transaction alone cannot guarantee remote exactly-once execution.
- POST /evaluate-offer?session_id=... only accepts persisted verified events. The outbox worker normally handles this independently. The endpoint can also claim the existing event and returns 202 with the result URL. Repeated requests cannot generate another row. No client-supplied score or verification flag is trusted. The priority score is a transparent heuristic, not a purchase probability. A SHA-256 customer bucket holds out approximately 10%. Track revenue per eligible customer in both cohorts before claiming lift. HUMAN_QUEUE and LEAD_ROUTED are pending integration records, with no external delivery.
- Repeats match verified customer and intent across channels within 72 hours. Count a resolution as durable only after that window with no repeat. Three failures of the same intent and reason flag a product review in defects. The offline command python -m spine.backlog reads a fictional summary on stdin and outputs a review-only proposal. Optionally use a trusted loopback OpenAI-compatible endpoint via LOCAL_MODEL_URL and LOCAL_MODEL. Unknown or unavailable inference yields an empty plan. Drafts cannot be executed.
- The SQL contract lives in spine/schema.sql. Store vector embeddings only after choosing and validating an embedding model. No embedding service is required for the sandbox.

## Failure handling

| Condition | Action |
|---|---|
| False success | Compare all sandbox fields with expected values. Stop on mismatch, reverse verified earlier operations when state still matches and record the evidence for a specialist. |
| Timeout | Mark uncertain and hand off. The fixture models no remote side effect. For a live ambiguous write, freeze dependent actions until a provider read confirms the outcome. |
| Model outage | Keep free-form inference outside execution. Use deterministic routes for supported requests and hand off unknowns. The outage test forces a handoff. |
| Kill switch | Set switches.disabled for an intent or * globally. At least 40% failed forward operations in the latest 20 with at least five samples opens a persistent breaker. Inspect evidence and reset manually after remediation. |
| Voice delay | Target under 800 ms to first audio after end of speech. Budget 180 ms final transcript, 100 ms routing, 350 ms response and 150 ms audio start. Acknowledge pending work and never announce success before verification. This budget is unmeasured. |
| Worker crash | Uncommitted local steps roll back. A committed step and next event survive together. Add poison-event quarantine and operational alerts before live use. |

For example, pause device restoration from a trusted database console with
```sql
INSERT INTO switches VALUES ('restore',true) ON CONFLICT(intent) DO UPDATE SET disabled=true;
SELECT * FROM switches;
SELECT * FROM defects;
SELECT count(*) FROM repeat_contact_tracking
WHERE verified_at <= now()-interval '72 hours' AND repeated_at IS NULL;
```

## Optional scale components

Install requirements-scale.txt for optional integrations. VALKEY_URL enables the compatible Redis client limiter of 100 turns per peer IP per second. Use trusted proxy handling and tenant-specific quotas before deployment. It returns 503 if the configured limiter is unavailable. No customer data is cached. For self-hosted Temporal use a shared AURALIS_DSN, set AURALIS_TEMPORAL=1 on all API replicas and run python -m spine.temporal_worker with the same DSN and TEMPORAL_ADDRESS. Only the restore plan moves to Temporal. Monitor failed workflows and reconcile stranded approvals. The activity logic has been tested directly. A live Temporal cluster and Valkey deployment have not been verified.

## Measurement and rollout

Run python -m spine.load only against a disposable sandbox on port 8108. It creates 2,000 distinct sessions using 32 concurrent client threads and leaves them open. One local run took 3.9 seconds with 86 ms p95 creation time. No audio, repairs or simultaneous 2,000-call traffic were measured.

- First month. Replay redacted historical requests, verify classification and permissions against human labels, and measure repeat contacts.
- Second month. Pilot reversible operations with authenticated approvals, signed release custody, redaction, independent monitoring and tested emergency stops. Compare verified outcomes and specialist minutes.
- Third month. Test provider timeouts, worker restarts, simultaneous media streams and peak queues. Validate satisfaction and incremental sales with a holdout. Expand only when reliability and staffing evidence justify it.

## Bounded-pilot assurance
See [ASSURANCE.md](ASSURANCE.md) for the independent provider-commit / lost-acknowledgement recovery lab, handoff acceptance and escalation, revocable commercial consent, and Genesis candidate-review controls. The [interactive assurance lab](https://dharamdeep.github.io/auralis/assurance.html) is a synthetic walkthrough; the local Python engine persists separate provider and case databases. Production integrations and staffed operational validation remain pilot gates.

## Four-plane architecture and leadership walkthrough
See [CONTROL_PLANE.md](CONTROL_PLANE.md) for the revised architecture, shared execution contract, review-only Genesis gate, engineering backlog, gated pilot and explicit maturity limitations. [Leadership walkthrough](https://dharamdeep.github.io/auralis/leadership.html) is a browser simulation.
