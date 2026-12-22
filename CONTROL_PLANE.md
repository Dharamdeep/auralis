# Auralis: governed resolution and continuous improvement
A four-plane target architecture. Complement CRM, ITSM, contact center and RPA; do not replace them. Resolve → verify → learn → reuse. No workforce or commercial claims from synthetic evidence.

## Architecture and trust boundaries
- Edge & session: authenticate customer and tenant, redact PII, isolate streaming media from durable workflow state.
- Control & policy: central policy decision/enforcement, signed capability registry, scoped consent, model gateway. Model proposes structured intent; cannot perform direct mutations.
- Durable execution: typed adapters, transactional outbox, persistent operation ledger, Temporal workflow orchestration, independent reconciliation, human handoff. Provider authentication, freshness and fencing contracts required.
- Learning & assurance: multi-case verified evidence, semantic dedup, declarative composition, sandbox tests, independent signoffs, signed release, canaries and retirement. Production releases remain separate and revoked when necessary.

```mermaid
flowchart TD
  Edge[Edge and session] --> Policy[Control and policy]
  Policy -->|Approved typed request| Execution[Durable execution and ledger]
  Execution -->|Authorized mutation| Provider[Existing enterprise systems]
  Provider -->|Independent evidence| Execution
  Execution -->|Verified outcomes| Learning[Learning and assurance]
  Learning -->|Qualified signed capability - target| Policy
  Execution -->|Unknown outcome| Human[Staffed specialist queue - target]
```

## Lost acknowledgement
Reserve operation, persist stable idempotency key and outbox event; dispatch only after policy decision. If a provider commits but reply is lost, state is unknown. Query the provider by stable key and fresh postcondition. If evidence matches, verify without writing twice. If receipt and state disagree or retrieval fails, stop and hand off. Retry only if authoritative absence is final (no delayed execution possible), still authorized and the same operation key is used. For multi-system partial commits, retain every verified effect. Compensate only known effects when explicitly approved and safe; otherwise hold for a specialist. Never silently close partial repairs.

## What changed in this prototype
- Shared deterministic authorization and outcome functions in execution_contract.py used by the SQLite assurance engine and PostgreSQL adapter. Unknown results cannot authorize retry or compensation. Core PostgreSQL outbox and per-operation ledger retained, with provider_evidence metadata and inflight reservation semantics. The local PostgreSQL provider shares its transaction; its lost-ack case is scripted, unlike the separate-transaction SQLite lab. These are TWO local stores, not yet one distributed/production ledger. No cross-store dual-write or shared distributed workflow is claimed.
- Fictional local PostgreSQL operations use the signed existing catalog and deterministic adapter. Unknown outcomes block compensation; known local pre-commit failure or mismatch permits existing local compensating steps.
- The unauthenticated sandbox is restricted to loopback host/peer and local Origin; this is not real OIDC, RBAC or tenancy. Run uvicorn on 127.0.0.1, never expose behind a reverse proxy. TestClient bypass requires explicit environment flag and synthetic peer.
- GenesisGate persists candidate digest, evidence, exact tool composition, fixture results and two role-bound synthetic reviews. Only the fixed restore-sync composition is supported. Two independently identified synthetic verified/confirmed cases are required; same composition deduplicates by canonical hash (not semantic similarity). The harness runs six scenarios and blocks blind retry. Arbitrary code/high-risk drafts are rejected. Candidate never auto-publishes; signing, authenticated release identities and general declarative interpreter are target-state.
- Leadership walkthrough is a deterministic browser simulation, independent of Python. Existing detailed assurance lab stays available.

## Engineering gates
| Priority | Change | Verification |
|---|---|---|
| P0 | Common execution contract and durable ledger integration | Every mutation through gateway; SQL ledger records evidence; no unsafe retry; remaining target: consolidate production stores with adapter contract |
| P0 | OIDC, RBAC/ABAC, tenant scope, reauthorization | Cross-tenant denial, revoked tokens and expired approval fail closed; loopback restriction is not identity |
| P0 | Lease/fencing and provider idempotency contracts | Concurrent worker, delayed request and stale-epoch provider commit rejected; no external duplicate effects |
| P1 | Multi-system saga and fresh receipt | Partial commit, stale read, delayed receipt and disagreement never result in false closure |
| P1 | Live Temporal and provider chaos | Kill worker, partition network, delayed ack, 409/429; verify persistent state and no duplicate effects |
| P1 | Staffed queue | Real acknowledgement SLA, escalation and unresolved-case ownership; no synthetic receipt interpreted as staffing proof |
| P1 | Genesis release | General allowlisted typed compositions, adversarial fixtures, authenticated dual signoff, signed canary and automatic retirement |
| P1 | Commercial governance | Separate revocable consent, disputed/unresolved suppression, randomized holdout; no offer without verified resolution |
| P2 | Observability/production capacity | Traces, SLO alerts, dead-letter reconciler, kill switch, version rollback, representative workload; add infrastructure only as needed |

## Genesis promotion specification
Candidate binds source-case IDs, verified receipts, confirmation, normalized manifest, tool IDs, typed inputs, pre/postconditions, risk class, test evidence and review identity to a digest. Reject raw code, unknown tool or invalid parameter, weak evidence, cross-tenant access and high-risk autonomous operations. Require normal resolution, lost ack, definitive absence, crash/replay, conflict, unavailable provider, unauthorized step, duplicate dispatch, stale evidence and consent-revocation fixtures. Require engineering and risk approval for exact digest. Signed publication and authenticated identities are production gates, not implemented by the synthetic Gate. Canary a small eligible cohort; halt on unsafe effects or mismatch, investigate excess 72-hour repeat contacts against control; retire via reversible release and preserve audit history. Existing static signed catalog is separate from the review-only gate.

## Pilot: 12 weeks, gated
Weeks 1–3: read-only shadow, compare diagnoses and citations, test privacy and agreed p95 latency; zero observed leakage. Weeks 4–8: one or two reversible idempotent writes, 5–10% eligible traffic with kill switch; zero observed duplicate effects, complete reconciliation coverage, rollback drill. Weeks 9–12: staffed specialist acknowledgement, independently qualified Genesis, holdout commercial trial; agreed acknowledgement SLA, no observed consent violations, non-degrading CSAT. Stop if a safety gate fails; zero observed incidents is not proof of zero risk.

Measure verified autonomous resolutions/eligible cases, FCR, AHT, cost per verified resolution (including model, infrastructure, human supervision), 72-hour repeat rate, escalation and acknowledgment latency, automation reuse, time-to-approved capability, CSAT and randomized holdout incremental gross profit. Illustrative low/mid/high automation coverage assumptions 20/40/60% are not outputs or workforce commitments.

## Reproduce
```sh
python -m unittest test_assurance test_contract test_assistant -v
node test.js
node test_assurance.js
node test_leadership.js
# With requirements-scale installed and local PostgreSQL permitted:
python -m unittest test_api -v
```
The current environment may block embedded PostgreSQL sockets. Direct activity tests do not constitute a live Temporal cluster or fault drill. Never use real customer data in the public or unauthenticated local sandbox.
