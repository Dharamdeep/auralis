# Auralis

[Present live autoscaling](https://dharamdeep.github.io/auralis/scale.html) · [Worker policy and test results](SCALING.md)

[Open the reliability lab](https://dharamdeep.github.io/auralis/resilience.html) · [Three-plane architecture and operating guide](PLATFORM.md)

[Combined architecture and Genesis lab](https://dharamdeep.github.io/auralis/genesis.html) · [Two-case walkthrough](ARCHITECTURE.md#auralis-and-automation-genesis)

## Local Qwen with Ollama

The public site replays saved model output for matching examples only. Live analysis runs on your own machine. Use fictional messages. Install [Ollama](https://ollama.com/download) and start it locally (run `ollama serve` in another terminal if needed). Keep the default loopback address. From the repository on a supported Python 3.12 Linux or macOS system run

```sh
ollama pull qwen2.5:0.5b
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m uvicorn server:app --host 127.0.0.1 --port 8108
```

Open [the local demo](http://127.0.0.1:8108/genesis.html#demo). Send the Studio sample, then click **Analyse with local Qwen**. Repeat after confirming the guided Chat sync fix to draft a reviewer note. Only the opening message (including any email subject) and the guided sync success flag go to the local API. Model output is advisory, can be inaccurate and is displayed as plain text. No model output is executed. The endpoint uses Ollama on 127.0.0.1 port 11434 and validates structured output. If unavailable, the existing classifier and workflow still work. Keep this unauthenticated development service local.

## Voice and channel demo

[Open the desk](https://dharamdeep.github.io/auralis/genesis.html#demo). Play the sample call, check the transcript and send it. Verify the demo identity, approve the device change, confirm success and request a callback. Review the decision trace, download case evidence and check the lead register. Try declining the offer or asking for a specialist. The sample audio was synthesized with Flite.

- GitHub Pages plays a prepared transcript for the recorded sample. Use microphone for actual dictation in a compatible browser. Browser speech recognition may use an external service. Use fictional data only. Agent speech is optional.
- Chat, web forms and email subject/body all use the same workflow. These simulate channel intake. No telephony, live mailbox or external CRM is connected.
- The page keeps normalized demo leads in memory for the current page session. Mark leads won or lost, export JSON or clear the register. Reloading clears leads, current cases and approvals. Case evidence includes decisions and normalized records. Audio and raw transcripts are excluded from the register and downloads.
- Select the workspace sync example to test the guided repair, replay, rejection, two simulated approvals and release. Repeat it in the same tab. Two confirmed cases of one type in the latest five flag a prevention review.

### Run speech recognition locally

On macOS or Linux with Python 3.12, Git and Node.js installed, run the following inside the repository.

```sh
bash Start-Auralis.command
```

Open [Auralis](http://127.0.0.1:8061/genesis.html#demo) and check for the Local Vosk indicator before using the mic. The launcher installs dependencies and downloads a checksum-verified English model of about 40 MB. Auralis sends up to 14 seconds of microphone audio to the loopback server for transcription. Review the transcript before submission. The local sample also runs through the recognizer.

The launcher starts the [original Genesis desk](http://127.0.0.1:8090/#contact) alongside Auralis using a pinned checkout in .genesis. Use it for the original application scenarios, signed sandbox releases, SQLite audit chain and historical comparison. The desks share a speech model and maintain separate cases. The Auralis lead register covers Auralis interactions only. Stop both with Ctrl+C. Keep the servers on loopback.

Speech setup and endpoint adapted from [Automation Genesis](https://github.com/Dharamdeep/automation-genesis/tree/db0d29a331aa92c65786c76bc7493c60410725d7) under [MIT](GENESIS-LICENSE).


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

GitHub Pages runs browser simulations. For the PostgreSQL reliability lab use Python 3.12 on Linux or macOS with a supported pgserver wheel. Node is only needed for the JS tests.

    python -m venv .venv
    source .venv/bin/activate
    python -m pip install -r requirements.txt
    node test.js
    python -m unittest test_api
    python -m uvicorn server:app --host 127.0.0.1 --port 8000

Open http://127.0.0.1:8000/resilience.html and /docs. The legacy /api/sessions interface was retired. Use POST /turn and GET /case/{session_id}. The support and channel demos remain browser labs.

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

Use **Run six cases** to inspect the traces from six independent in-browser fixtures.

## License

Original code and documentation are MIT licensed. Embedded photos are separate third-party works under the [Pexels license](https://www.pexels.com/license/) (8867263 and 7709141) and [Unsplash license](https://unsplash.com/license) (1553877522-43269d4ea984).

## Bounded-pilot assurance
See [ASSURANCE.md](ASSURANCE.md) for the independent provider-commit / lost-acknowledgement recovery lab, handoff acceptance and escalation, revocable commercial consent, and Genesis candidate-review controls. The [interactive assurance lab](https://dharamdeep.github.io/auralis/assurance.html) is a synthetic walkthrough; the local Python engine persists separate provider and case databases. Production integrations and staffed operational validation remain pilot gates.

## Four-plane architecture and leadership walkthrough
See [CONTROL_PLANE.md](CONTROL_PLANE.md) for the revised architecture, shared execution contract, review-only Genesis gate, engineering backlog, gated pilot and explicit maturity limitations. [Leadership walkthrough](https://dharamdeep.github.io/auralis/leadership.html) is a browser simulation.
