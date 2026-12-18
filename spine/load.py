"""Run against an isolated local sandbox, never a real customer endpoint."""

from concurrent.futures import ThreadPoolExecutor
from time import perf_counter
import httpx
import uuid


def main():
    with httpx.Client(
        base_url="http://127.0.0.1:8108", timeout=30, trust_env=False
    ) as client:

        def create(i):
            start = perf_counter()
            data = dict(
                expected_version=0,
                text="Restore access",
                customer=uuid.uuid4().hex,
                channel=["Voice", "Chat", "Web", "Email"][i % 4],
            )
            s = client.post("/turn", json=data).raise_for_status().json()
            assert s["stage"] == "identity"
            return s["session_id"], round((perf_counter() - start) * 1000)

        start = perf_counter()
        with ThreadPoolExecutor(max_workers=32) as executor:
            sessions = list(executor.map(create, range(2000)))
        print(
            len(set(k for k, _ in sessions)),
            "open sessions / 32 request threads",
            round(perf_counter() - start, 2),
            "seconds, p95 ms",
            sorted(t for _, t in sessions)[1899],
        )


if __name__ == "__main__":
    main()
