# Auralis architecture

[Current execution service, event contract and rollout](PLATFORM.md). The following flows describe the browser demo.
## Auralis and Automation Genesis

[Run the two-case walkthrough](https://dharamdeep.github.io/auralis/genesis.html#demo). Choose workspace sync. Verify identity, confirm the guided fix, answer the callback question and follow the workshop through release. Send the same request again, verify identity, authorize the change and confirm the result. Decline the callback to see suppression. Reset to try rejecting a draft.

```mermaid
flowchart TD
  A[Voice transcript, chat, web or email] --> B[Auralis intent and identity]
  B -->|Verified| C[Genesis catalog]
  B -->|Denied| H[Specialist]
  C -->|Known or permitted combination| D[Customer authorization]
  D -->|Yes| E[Execute on synthetic account]
  D -->|No| H
  E --> F[Read back and confirm]
  F -->|Mismatch or dispute| H
  F -->|Confirmed| G{Relevant and eligible?}
  G -->|Yes| I[Ask for opt-in]
  I -->|Accepted| J[Browser lead register with owner and deadline]
  I -->|Declined| K[Close]
  G -->|No| K
  A --> S[Listen for needs throughout support]
  S --> G
  T[Approved historical cases] --> C
  C -->|Missing sync repair| U[Guide customer]
  U -->|Unresolved| H
  U -->|Customer confirms| G
  U -->|Customer confirms| L[Capture guided steps]
  L --> M[Sandbox replay]
  M -->|Passed| N[Engineering and security review]
  N -->|Approved and published| C
  N -->|Rejected| L
  M -->|Failed| L
```

### Implementation boundaries

- engine.js owns the shared state machine, baseline repair catalog, synthetic operations and customer confirmation. Invoice and plan inquiries are read-only. The combined migration executes two allowed operations on a private copy and checks both resulting values.
- genesis.js implements the [Genesis four-layer design](https://github.com/Dharamdeep/automation-genesis/blob/main/docs/architecture.md) in the browser. It extends the catalog for this page only. The standalone Python Genesis service is independent. The picker fills an editable request. The submitted text determines the route using sync and migration rules plus the local text classifier. desk.js handles four channel inputs, transcript confirmation, decision trace and the local sales register.
- The workshop captures one predefined refresh operation and tests three fixtures. Reviews are simulated role buttons. Publication changes only the current page's in-memory registry. No model generates executable code. The original sync case uses customer-confirmed guidance. Only future cases run the published action. Repeated request counts trigger prevention suggestions, without changing any live system.
- For deployment, replace the local registry and apply adapter with a trusted ticket service. Bind approvals to the exact account, request, policy and recipe version. Enforce independent reviewer identities, signed releases, durable case IDs and audit history outside the browser. Test safe retries, compensation and rollback on each connected service. Keep offline authoring isolated from live credentials.
- Measure repeat contacts, specialist minutes, verified completion and incorrect actions by version before making staffing decisions.


[Run the architecture lab](https://dharamdeep.github.io/auralis/architecture.html) or [enter a request](https://dharamdeep.github.io/auralis/#lab). Both use the same transition function. All records are synthetic.

## One workflow owns each request

The orchestrator is the turn function in engine.js. It accepts a snapshot, event, optional text and service adapters. It returns a fresh snapshot. The classifier has no direct access to account changes.

```mermaid
flowchart TD
 Input[Text or browser speech] --> Channel[Channel adapter]
 Channel --> Engine[Workflow state machine]
 Engine --> Intent[Intent classifier]
 Intent -->|Unclear| Clarify[Ask once]
 Clarify -->|Still unclear| Human[Specialist case]
 Clarify -->|Recognized| Auth
 Intent -->|Supported| Auth[Demo identity check]
 Intent -->|Technical fault| Human
 Auth -->|Failed| Human
 Auth -->|Verified| Facts[Read account facts]
 Facts -->|Read only| Check[Customer confirms result]
 Facts -->|Change| Gate[Policy and approval]
 Gate -->|Declined| Human
 Gate -->|Approved| Write[Update synthetic record]
 Write --> Read[Read back state]
 Read -->|Mismatch| Human
 Read -->|Matches| Check
 Check -->|Unresolved| Human
 Check -->|Resolved| Policy[Check relevance, service hold and permission]
 Policy -->|Suppressed| Close[Close]
 Policy -->|Eligible| Offer[Request callback permission]
 Offer -->|Declined| Close
 Offer -->|Accepted and still eligible| Lead[Assign sales owner]
 Lead --> Outcome[Pending, won or lost]
 Outcome --> Log[Session events]
 Human --> Log
 Close --> Log
```

A specialist can be requested during any open conversation. A closed support conversation can still accept a single valid outcome for its pending record. The sales deadline is metadata only. No external notifications are sent.

## Execution boundaries

| Mode | Input and execution | Storage |
|---|---|---|
| Public support lab | lab.js calls engine.js in the browser | Tab session storage |
| Architecture lab | replay.js supplies synthetic events and wraps the adapters to capture actual reads, writes and outcomes | In memory with optional JSON export |
| Local reliability lab | FastAPI and persistent Python workers | PostgreSQL expected version, operation ledger and transactional outbox |
| Guided call and calculator | tour.html uses prepared narratives and a separate staffing model | Page memory |

The browser demo is untrusted. Account panels expose fixture values for teaching even before sign-in. Run server.py only on localhost. Browser dictation may use an external speech provider. Text-only testing needs no keys or paid services.

## Reproduce a failure

Choose Device activation and Service reports false success. The adapter accepts the request but leaves two occupied slots. The workflow expects one, detects the mismatch and opens a specialist case. Compare the exported trace with Standard workflow. The successful path requires customer confirmation before evaluating a team offer. Only an explicit callback request creates a lead. Won and lost are synthetic sales events. Sample revenue is not an estimate of incremental sales.

## Proposed deployment

1. Convert authenticated channel events into a session ID, unique event ID, expected version and typed input. Authenticate operators separately. Bind requests to tenant, customer and device. Enforce access before exposing account facts.
2. Run stateless API workers with durable workflows and a transactional database. Benchmark persistent workers under load. Keep media handling outside the workflow. Optional local speech and language models must pass held-out accuracy and latency tests.
3. Add retrieval over approved, versioned knowledge with citations and tenant filters. Combine guidance with authoritative live telemetry. Escalate conflicting evidence. Current diagnostics are rules only.
4. Put mutations behind an independent policy service and least-privilege adapters. Record approval against exact parameters. Persist an operation key before calling external systems. Reconcile unknown outcomes before retries. A local version check alone cannot prevent duplicate external writes.
5. Use an outbox to publish redacted outcome events. Deduplicate leads, recheck channel permission and apply contact frequency limits. Route exceptions with context, track follow-up deadlines and link closed deals to original contact IDs.
6. Monitor queue delay, transaction failures, repeat contacts, specialist minutes, satisfaction and incremental gross profit against a control group. Sample escalations for review, test candidate workflows and require approval before rollout. No autonomous learning or production scaling has been demonstrated.

Start with read-only inquiries in shadow mode. Pilot reversible changes with a small cohort, a rollback switch and immediate specialist transfer. Model staffing from measured durable resolution and peak shift requirements. The calculator and six fixtures cannot validate staffing reductions.

## Bounded-pilot assurance
See [ASSURANCE.md](ASSURANCE.md) for the independent provider-commit / lost-acknowledgement recovery lab, handoff acceptance and escalation, revocable commercial consent, and Genesis candidate-review controls. The [interactive assurance lab](https://dharamdeep.github.io/auralis/assurance.html) is a synthetic walkthrough; the local Python engine persists separate provider and case databases. Production integrations and staffed operational validation remain pilot gates.

## Four-plane architecture and leadership walkthrough
See [CONTROL_PLANE.md](CONTROL_PLANE.md) for the revised architecture, shared execution contract, review-only Genesis gate, engineering backlog, gated pilot and explicit maturity limitations. [Leadership walkthrough](https://dharamdeep.github.io/auralis/leadership.html) is a browser simulation.
