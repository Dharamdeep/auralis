#!/usr/bin/env bash
# Start both local demos on separate loopback ports. Use Python 3.12.
set -eu
cd "$(dirname "$0")"
pin=db0d29a331aa92c65786c76bc7493c60410725d7
if [ ! -d .genesis/.git ]; then
  git clone https://github.com/Dharamdeep/automation-genesis.git .genesis
  git -C .genesis checkout --detach "$pin"
fi
test "$(git -C .genesis rev-parse HEAD)" = "$pin"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-voice.txt -r .genesis/requirements-voice.txt
python setup_voice.py
export VOSK_MODEL="$PWD/.models/vosk-model-small-en-us-0.15"
(cd .genesis && exec python -m uvicorn showcase.server:app --host 127.0.0.1 --port 8090) &
desk=$!
trap 'kill "$desk" 2>/dev/null || true' EXIT
echo "Open http://127.0.0.1:8061/genesis.html#demo"
GENESIS_DESK=1 python -m uvicorn server:app --host 127.0.0.1 --port 8061
