"""Local sandbox boundary; not enterprise auth or tenant isolation."""
import os
from urllib.parse import urlsplit
from starlette.responses import JSONResponse

LOOPBACK = {"localhost", "127.0.0.1", "::1"}

async def local_only(request, call_next):
    host = request.url.hostname
    peer = request.client.host if request.client else ""
    test = os.getenv("AURALIS_TEST_CLIENT") == "1" and peer == "testclient" and host in ("testserver", "localhost")
    origin = request.headers.get("origin")
    if not test and (host not in LOOPBACK or peer not in LOOPBACK
                     or (origin and urlsplit(origin).hostname not in LOOPBACK)):
        return JSONResponse({"detail": "Local synthetic sandbox only"}, status_code=403)
    return await call_next(request)
