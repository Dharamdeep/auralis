# Presenting autonomous capacity

[Open the live lab](https://dharamdeep.github.io/auralis/scale.html). No sign-in, subscription, microphone, cloud account or installation is required.

Select 500 requests and run the burst. Watch the queue grow and the number of automation workers increase. Once the queue empties, spare workers retire. Repeat with 2,000 requests, then show how the activity log and peak capacity differ.

## What runs on the public website

The page starts one real Web Worker. Every 200 ms it samples outstanding demand and targets one worker per 110 queued cases, rounded up and bounded between one and eight. It adds up to two per sample. After four consecutive samples of lower demand it retires at most two idle workers. Workers finish their current batch before retirement. The queue excludes batches already dispatched. The chart shows worker count over time.

Each worker loads engine.js and processes ten independent synthetic journeys per batch. A scripted customer supplies sign-in, permissions, resolution confirmation and callback choices. The script exercises activation, storage, duplicate billing, receipts, failed identity, specialist requests and marketing opt-out. An opted-in lead is a subset of completed cases. The lab counts records in memory without flooding the separate demo sales register.

Traffic and batch dispatch are deliberately paced for presentation. The mix repeats every ten cases. Outcome percentages reflect the fixtures and cannot predict production containment, revenue, latency or staffing savings. Web Workers run deterministic automation code. They do not start GPUs or model replicas.

## What runs in Python

The FastAPI lifespan starts a per-process capacity controller instead of a fixed pair of consumers. It samples the pending PostgreSQL outbox every 200 ms and requests one asynchronous consumer per four eligible events, rounded up, with a minimum of one and maximum of eight. The ten-connection pool leaves headroom for API traffic. Workers claim tasks under row locks and commit before checking for retirement. A three-second scale-in delay limits churn. Human handoffs, sales delivery records and steps owned by optional Temporal workers do not drive the queue count.

Follow the [local setup](PLATFORM.md). Run the following test with a temporary PostgreSQL database.

```sh
python -m unittest test_api.Sessions.test_autoscale
```

The test commits 64 simulated, customer-approved device repairs in a burst. It checks that the controller increased capacity, returned to one, produced 64 verified repairs awaiting customer confirmation and stored exactly 64 operation records. In a local run the peak was eight. The result is a queue-consumer test, not a telephony benchmark.

With the API running, GET /metrics/automation returns the local worker count, pending events, peak, processed task count and last 60 samples. The local scaling page shows these counters separately. Browser runs do not add work to the PostgreSQL queue. Use the local reliability lab to submit server-side work.

This scales workers within a process. Multiple API replicas sharing a database would each respond to the same backlog. Before enabling cluster-level autoscaling, coordinate a global replica budget, cap downstream concurrency, load-test media and inference separately, and size database connections across all replicas.
