"""One-time collection for the Satoshi fingerprint: time, extra nonce and nonce of blocks 0 to 54,999, from mempool.space.
Writes data/early-blocks.json: {n, b64} where each block is 9 bytes, little-endian: uint32 time, uint32 extra nonce, uint8 lowest nonce byte.
These blocks never change, so this only needs to run again if the format does (.github/workflows/early-blocks.yml, run by hand)."""
import base64, json, os, struct, time, urllib.request
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'early-blocks.json')
N, API = 55000, 'https://mempool.space/api'
got, calls = {}, 0
PART, T0 = OUT.replace('.json', '.part.json'), time.time()   # unfinished work, so a run that hits the time limit can be picked up by the next one
if os.path.exists(PART): got = {int(k): tuple(v) for k, v in json.load(open(PART)).items()}; print('resuming with', len(got), 'blocks', flush=True)


def get(u):
    global calls
    for k in range(9):
        try:
            calls += 1
            return json.load(urllib.request.urlopen(urllib.request.Request(API + u, headers={'User-Agent': 'keysandbones.com one-time early block study'}), timeout=30))
        except Exception as e:
            print(u, repr(e)[:90], flush=True); time.sleep(min(90, 3 * 2 ** k))
    raise SystemExit('gave up at ' + u)


def extra(hx):
    """The second push in the coinbase script: a little-endian number that goes up when a miner runs out of nonces."""
    b = bytes.fromhex(hx); i = 1 + b[0]
    if i >= len(b): return 0
    n = b[i]
    if n > 8: return n - 0x50 if 0x51 <= n <= 0x60 else 0
    return min(int.from_bytes(b[i + 1:i + 1 + n], 'little'), 0xffffffff)


top = N - 1
while top in got: top -= 1
while top >= 0:
    page = get(f'/v1/blocks/{top}')
    for x in page:
        raw = (x.get('extras') or {}).get('coinbaseRaw')
        if not raw: raw = get(f'/block/{x["id"]}/txs/0')[0]['vin'][0]['scriptsig']
        got[x['height']] = (x['timestamp'], extra(raw), x['nonce'] & 255)
    top = min(x['height'] for x in page) - 1
    if calls % 200 < 1: print('down to', top, flush=True)
    time.sleep(.22)
    if time.time() - T0 > 100 * 60 and top >= 0:
        json.dump(got, open(PART, 'w'), separators=(',', ':')); print('time is up, saved', len(got), 'blocks; run again to finish'); raise SystemExit(0)
miss = [h for h in range(N) if h not in got]
if miss: raise SystemExit(f'missing {len(miss)} blocks, first {miss[0]}')
json.dump({'source': 'mempool.space', 'n': N, 'b64': base64.b64encode(b''.join(struct.pack('<IIB', *got[h]) for h in range(N))).decode()}, open(OUT, 'w'), separators=(',', ':'))
if os.path.exists(PART): os.remove(PART)
print('saved', N, 'blocks,', calls, 'calls')
