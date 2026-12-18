# Auralis

[Combined architecture and Genesis lab](https://dharamdeep.github.io/auralis/genesis.html) · [Two-case walkthrough](ARCHITECTURE.md#auralis-and-automation-genesis)


[Architecture lab](https://dharamdeep.github.io/auralis/architecture.html) · [System design](ARCHITECTURE.md)
*Resolve autonomously. Grow intelligently.*

[Open the interactive lab](https://dharamdeep.github.io/auralis/) · [Guided presentation](https://dharamdeep.github.io/auralis/tour.html)

No keys, paid services or build step. Use fictional inputs only. This is a working sandbox with a small local text classifier and finite workflows. All account actions, identity checks, cases and leads are synthetic. No purchases, external tickets or calls are sent.

## Five-minute walkthrough

1. Choose Maya. Type “I can’t activate the software on my new laptop for my team.” Approve demo sign-in, confirm the change and watch occupied slots drop from two to one. Confirm resolution to unlock Teams. Request a callback to create a lead. Download the session log.
2. Choose Dev and report a double charge. Reverse one payment. Service recovery blocks sales even if the caller mentions a team.
3. Choose Ira. Report full storage, clear 8 GB of cache and verify the 91 GB balance. Decline the storage callback.
4. Choose Sam to exercise failed verification. A specialist case replaces the account change.
5. Try a receipt download, a plan status check, a crash or two unrecognized requests. Request a specialist at any point before closure.

Voice output uses speech synthesis. Dictation fills the text box for review before Send. Browser and microphone support vary and speech processing may use a network service. Confirmations require buttons. No audio is stored by this app.

## Run locally

GitHub Pages loads engine.js in the browser and stores each session in sessionStorage. New session and account changes start fresh fixtures. To run the same UI with server-owned state, install Node.js 22+ and Python 3.11+ and run from the repository root:

    python -m venv .venv
    source .venv/bin/activate
    python -m pip install -r requirements.txt
    node test.js
    python -m unittest test_api
    python -m uvicorn server:app --host 127.0.0.1 --port 8000

On Windows use .venv\Scripts\activate instead of source. Open http://127.0.0.1:8000 and /docs for the interactive API. SQLite persists JSON snapshots including the profile, messages, records and ordered events in sessions.sqlite3. Sessions are isolated even for the same fixture. Save the session ID to retrieve an earlier snapshot. There is no automatic deletion.

POST /api/sessions with {"id":"maya"}. GET /api/sessions/{sid} reads state. POST to that same session URL with {"version":0,"event":"message","text":"activate my laptop"}. Continue with the returned version and events verify, approve and fixed. Stale versions return 409. Out-of-order events return 422. The server calls the same JS engine through Node per turn. No browser-provided account snapshot is accepted.

## Replaceable boundaries

- lab.js handles the text / speech channel. A future contact handler can translate turns to session events and associate a contact with a server session.
- engine.js exports turn(state,event,text,ports). Inject a replacement ports object, e.g. spread adapters and override profile for a test. test.js exercises revoked consent and a failed write verification.
- intent uses multinomial naive Bayes with a tiny hand-written English vocabulary. It classifies the initial request only. Replace with a validated classifier for wider coverage. Free text never grants action permission.
- profile supplies current consent and usage. Map a customer profile projection here with freshness and suppression checks. The simulator panel shows fixture data before verification for demonstration purposes.
- identity stands in for a trusted login assertion. diagnose reads operational facts. apply updates demo records. record writes a case or lead inside session state. Replace with trusted adapters for identity, licensing, payments and CRM.
- The adapters are synchronous simulations. For remote I/O move execution into a trusted async worker, with durable idempotency keys, timeouts, reconciliation and a transactional outbox. SQLite version checks protect simulated state only. Add cross-session frequency limits, consent history, authentication, redaction, retention and monitoring before any production use.

Local development only. Do not expose this API to the internet. Session IDs grant access, identity is simulated, logs contain input, and the client can simulate approvals. Never place secrets in GitHub Pages. The architecture and cost tabs are illustrative proposals. No production accuracy, savings or throughput claims are implied.

## Operating model

A single workflow owns each supported request. It checks identity, reads the relevant record, asks for approval, applies one bounded change and verifies the result. Specialists take unsupported or disputed cases. A verified resolution plus permission can create an opt-in sales handoff with an owner and 24-hour deadline. In the lab, simulate a win or loss under Cases & leads. Only a win records sample revenue. Amounts are fixed examples, not price quotes. There is no real CRM, outbound contact or cross-session revenue attribution.

Use **Run six cases** to inspect the traces from six independent in-browser fixtures. The [staffing calculator](https://dharamdeep.github.io/auralis/tour.html#cost) uses separate assumptions. Durable resolution equals the automated share times the fraction that stays resolved. Multiply the remaining share by 2,000 and the relative specialist effort, round up, then add oversight staff. Compare against 500 and 200 remaining roles. Validate these hypotheses with a controlled pilot, repeat contacts within seven days, customer satisfaction, queue peaks, actual handling minutes and closed sales.

## License

Original code and documentation are MIT licensed. Embedded photos are separate third-party works under the [Pexels license](https://www.pexels.com/license/) (8867263 and 7709141) and [Unsplash license](https://unsplash.com/license) (1553877522-43269d4ea984).
