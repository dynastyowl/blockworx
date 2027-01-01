"""Big bitcoin moves for whale-watch.html -> data/whales.json. Runs hourly (.github/workflows/whales.yml) and
catches up from the last block it read, so a late or skipped run leaves no gap (up to MAX blocks), then reads
BACK older blocks per run until the record covers a full week. `low` is the oldest block read, `since` its time.
`recent` holds every big move in the newest 12 blocks, so the page can draw at once.
Keeps seven days: each day's biggest moves, and every one whose coins had been still for five years or more.

  python scripts/update_whales.py --test   checks the rules without the network
A move leaves out coins sent back to an address they came from. Age is the age of the largest input, as in js/whales.js."""
import hashlib, json, os, sys, time, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'whales.json')
# Two public explorers with the same API. GitHub's machines often can't reach mempool.space, so whichever answers first is used.
HOSTS = ['https://blockstream.info/api', 'https://mempool.space/api']
API = HOSTS[0]
DAY, YEAR = 86400, 31557600
OLD, MIN, TOP, MAX, BACK, KEEP = 5 * YEAR, 100, 12, 432, 450, 7 * DAY
BUDGET, used = 600, 0      # requests per run, to stay under the free limit; the next run carries on from there


def fetch(url, timeout=30):
    r = urllib.request.Request(url, headers={'User-Agent': 'keysandbones.com whale watch'})
    with urllib.request.urlopen(r, timeout=timeout) as f: return f.read()


def connect():
    """Use the first explorer that answers; returns the newest block's height."""
    global API
    for h in HOSTS * 2:
        try:
            tip = int(fetch(h + '/blocks/tip/height', 12)); API = h; print('reading from', h, 'tip', tip, flush=True); return tip
        except Exception as e: print('no answer from', h, repr(e), flush=True)
    sys.exit('no explorer could be reached')


def get(path, raw=False, tries=4):
    global used
    used += 1
    if used > BUDGET: raise RuntimeError('request budget used up')
    for i in range(tries):
        try:
            d = fetch(API + path); time.sleep(.3)
            if raw: return d
            t = d.decode(); return json.loads(t) if t[:1] in '[{"' else t
        except urllib.error.HTTPError as e:
            if e.code in (404, 429) or i == tries - 1: raise      # 429 is "too many requests": stop and leave the rest for later
            time.sleep(3 * (i + 1))
        except Exception:
            if i == tries - 1: raise
            time.sleep(3 * (i + 1))


sha2 = lambda b: hashlib.sha256(hashlib.sha256(b).digest()).digest()


def parse(raw):
    """Every transaction's id and total output from a raw block, checked against the block's own merkle root."""
    p = 80
    def var():
        nonlocal p
        n = raw[p]; p += 1
        if n < 0xfd: return n
        k = {0xfd: 2, 0xfe: 4, 0xff: 8}[n]; v = int.from_bytes(raw[p:p + k], 'little'); p += k; return v
    ids, L = [], []
    for _ in range(var()):
        a = p; p += 4; seg = raw[p] == 0
        if seg: p += 2
        body = p; n = var()
        for _ in range(n): p += 36; k = var(); p += k + 4
        total = 0
        for _ in range(var()): total += int.from_bytes(raw[p:p + 8], 'little'); p += 8; k = var(); p += k
        end = p
        if seg:
            for _ in range(n):
                for _ in range(var()): k = var(); p += k
        p += 4; h = sha2(raw[a:a + 4] + raw[body:end] + raw[p - 4:p]); ids.append(h); L.append((h[::-1].hex(), total / 1e8))
    row = ids
    while len(row) > 1:
        if len(row) % 2: row = row + row[-1:]
        row = [sha2(row[i] + row[i + 1]) for i in range(0, len(row), 2)]
    if p != len(raw) or row[0] != raw[36:68]: raise ValueError('block did not add up')
    return L


def pick(txs):
    """Transactions worth opening: large ones, and the exact size of an untouched early mining reward."""
    L = txs[1:]      # the first is the miner's own reward
    return [i for i, v in sorted(L, key=lambda x: -x[1]) if v >= MIN][:25] + [i for i, v in L if 49.8 < v <= 50.0001][:3]


def read(tx, block, parent):
    vin = tx.get('vin') or []
    if not vin or vin[0].get('is_coinbase'): return None
    pre = lambda v: v.get('prevout') or {}
    src = {pre(v).get('scriptpubkey_address') for v in vin} - {None}
    out = [o['value'] for o in tx['vout'] if o.get('scriptpubkey_address') not in src and o.get('value')]
    if sum(out) < 45e8: return None
    big = max(vin, key=lambda v: pre(v).get('value', 0))
    t0 = (parent(big['txid']).get('status') or {}).get('block_time')
    if not t0: return None
    return {'id': tx['txid'], 'v': round(sum(out) / 1e8, 2), 'm': round(max(out) / 1e8, 2), 'o': len(tx['vout']), 'i': len(vin),
            'a': max(0, block['timestamp'] - t0), 'h': block['height'], 't': block['timestamp']}


def trim(moves, now):
    days, out = {}, []
    for m in sorted({m['id']: m for m in moves}.values(), key=lambda m: -m['v']):
        if m['t'] < now - KEEP or (m['v'] < MIN and m['a'] < OLD): continue
        d = m['t'] // DAY; days[d] = days.get(d, 0) + 1
        if days[d] <= TOP or m['a'] >= OLD: out.append(m)
    return sorted(out, key=lambda m: -m['t'])


def block_moves(h):
    hsh = get(f'/block-height/{h}'); raw = get(f'/block/{hsh}/raw', raw=True); txs = parse(raw)
    block = {'height': h, 'timestamp': int.from_bytes(raw[68:72], 'little')}
    got = [read(get(f'/tx/{i}'), block, lambda p: get(f'/tx/{p}')) for i in pick(txs)]
    got = [m for m in got if m]
    if '-v' in sys.argv: print(h, [(m['v'], round(m['a'] / YEAR, 1)) for m in got], flush=True)
    return block['timestamp'], got


def main():
    try: old = json.load(open(OUT))
    except Exception: old = {}
    tip = connect(); last = old.get('height') or tip - 72
    moves, recent = old.get('moves', []), old.get('recent', [])
    low, since, newest, done = old.get('low'), old.get('since'), old.get('updated'), last
    start = max(last + 1, tip - MAX + 1)
    if start > last + 1: low = since = None; moves = [m for m in moves if m['a'] >= OLD]      # a gap too long to fill: the record starts again
    began, read_n = time.time(), 0
    try:
        for h in range(start, tip + 1):
            if time.time() - began > 1300: break
            t, got = block_moves(h); read_n += 1
            moves, done, newest = moves + got, h, t
            recent = [b for b in recent if b['h'] < h][-11:] + [{'h': h, 't': t, 'm': [m for m in got if m['v'] >= MIN or m['a'] >= OLD]}]
            if low is None: low, since = h, t
        for _ in range(BACK):
            if done < tip or low is None or since <= newest - KEEP or time.time() - began > 1300: break
            t, got = block_moves(low - 1); read_n += 1
            low, since, moves = low - 1, t, moves + got
    except Exception as e:
        print('stopped:', repr(e))
        if not read_n: sys.exit(1)
    if not read_n: print('nothing new'); return
    kept = trim(moves, newest)
    json.dump({'height': done, 'updated': newest, 'low': low, 'since': since, 'recent': recent, 'moves': kept}, open(OUT, 'w'), separators=(',', ':'))
    print(f'{read_n} blocks read, {low} to {done}, {len(kept)} moves kept, {sum(m["a"] >= OLD for m in kept)} old, {os.path.getsize(OUT) // 1024} KB')


def test():
    assert pick([('cb', 312), ('a', 500), ('b', 50), ('c', 99)]) == ['a', 'b']
    # bitcoin's first block, whose only transaction pays 50 BTC
    g = ('0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c'
         '0101000000010000000000000000000000000000000000000000000000000000000000000000ffffffff4d04ffff001d0104455468652054696d65732030332f4a616e2f32303039204368616e63656c6c6f72206f6e206272696e6b206f66207365636f6e64206261696c6f757420666f722062616e6b73ffffffff'
         '0100f2052a01000000434104678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb649f6bc3f4cef38c4f35504e51ec112de5c384df7ba0b8d578a4c702b6bf11d5fac00000000')
    assert parse(bytes.fromhex(g)) == [('4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b', 50.0)]
    P = lambda a, v: {'txid': 'p' + a, 'prevout': {'scriptpubkey_address': a, 'value': v}}
    tx = {'txid': 'x', 'vin': [P('A', 3e10), P('B', 2e10)], 'vout': [{'scriptpubkey_address': 'A', 'value': 1e10}, {'scriptpubkey_address': 'C', 'value': 4e10}]}
    m = read(tx, {'timestamp': 10 * YEAR, 'height': 9}, lambda i: {'status': {'block_time': YEAR if i == 'pA' else 9 * YEAR}})
    assert m['v'] == 400 and m['a'] == 9 * YEAR and m['o'] == 2, m
    now = 100 * DAY; mk = lambda n, v, a, t: {'id': n, 'v': v, 'a': a, 't': t}
    L = trim([mk(f'n{i}', 200 + i, 0, now) for i in range(20)] + [mk('o', 50, OLD, now), mk('s', 50, 1, now), mk('late', 9e3, OLD, now - 8 * DAY)], now)
    assert len(L) == TOP + 1 and any(m['id'] == 'o' for m in L)
    print('rules OK')


if __name__ == '__main__': test() if '--test' in sys.argv else main()
