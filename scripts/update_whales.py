"""Big bitcoin moves for whale-watch.html -> data/whales.json. Runs hourly (.github/workflows/whales.yml) and
catches up from the last block it read, so a late or skipped run leaves no gap (up to MAX blocks).
Keeps seven days: each day's biggest moves, and every one whose coins had been still for five years or more.

  python scripts/update_whales.py --test   checks the rules without the network
A move leaves out coins sent back to an address they came from. Age is the age of the largest input, as in js/whales.js."""
import json, os, sys, time, urllib.request, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'whales.json')
API = 'https://mempool.space/api'
DAY, YEAR = 86400, 31557600
OLD, MIN, TOP, MAX, KEEP = 5 * YEAR, 100, 12, 432, 7 * DAY


def get(path, tries=4):
    for i in range(tries):
        try:
            r = urllib.request.Request(API + path, headers={'User-Agent': 'blockworx.org whale watch'})
            with urllib.request.urlopen(r, timeout=30) as f:
                t = f.read().decode()
            time.sleep(.3)
            return json.loads(t) if t[:1] in '[{"' or t.isdigit() else t
        except urllib.error.HTTPError as e:
            if e.code == 404 or i == tries - 1: raise
            time.sleep(20 * (i + 1) if e.code == 429 else 3 * (i + 1))
        except Exception:
            if i == tries - 1: raise
            time.sleep(3 * (i + 1))


def pick(summary):
    """Transactions worth opening: large ones, and the exact size of an untouched early mining reward."""
    L = [(x[0], x[3] / 1e8) if isinstance(x, list) else (x['txid'], x['value'] / 1e8) for x in summary[1:]]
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


def main():
    try: old = json.load(open(OUT))
    except Exception: old = {'moves': [], 'spans': []}
    tip = int(get('/blocks/tip/height')); last = old.get('height') or tip - 144
    start = max(last + 1, tip - MAX + 1); moves, done, since = old['moves'], last, old.get('since')
    if start > last + 1: since = None      # a gap too long to fill: say honestly where the record now starts
    began = time.time()
    for h in range(start, tip + 1):
        if time.time() - began > 1500: break
        try:
            hsh = get(f'/block-height/{h}'); block = get(f'/block/{hsh}'); summary = get(f'/v1/block/{hsh}/summary')
            got = []
            for i in pick(summary):
                m = read(get(f'/tx/{i}'), block, lambda p: get(f'/tx/{p}'))
                if m: got.append(m)
        except Exception as e:
            print('stopped at', h, repr(e)); break
        moves = moves + got; done = h; since = since or block['timestamp']; newest = block['timestamp']
        if '-v' in sys.argv: print(h, [(m['v'], round(m['a'] / YEAR, 1)) for m in got])
    if done == last: print('nothing new'); sys.exit(0 if tip == last else 1)
    kept = trim(moves, newest)
    json.dump({'height': done, 'updated': newest, 'since': max(since, newest - KEEP), 'moves': kept}, open(OUT, 'w'), separators=(',', ':'))
    print(f'{done - start + 1} blocks read to {done}, {len(kept)} moves kept, {sum(m["a"] >= OLD for m in kept)} old, {os.path.getsize(OUT) // 1024} KB')


def test():
    s = [['cb', 0, 1, 312e8], ['a', 1, 1, 500e8], ['b', 1, 1, 50e8], ['c', 1, 1, 99e8]]
    assert pick(s) == ['a', 'b']
    P = lambda a, v: {'txid': 'p' + a, 'prevout': {'scriptpubkey_address': a, 'value': v}}
    tx = {'txid': 'x', 'vin': [P('A', 3e10), P('B', 2e10)], 'vout': [{'scriptpubkey_address': 'A', 'value': 1e10}, {'scriptpubkey_address': 'C', 'value': 4e10}]}
    m = read(tx, {'timestamp': 10 * YEAR, 'height': 9}, lambda i: {'status': {'block_time': YEAR if i == 'pA' else 9 * YEAR}})
    assert m['v'] == 400 and m['a'] == 9 * YEAR and m['o'] == 2, m
    now = 100 * DAY; mk = lambda n, v, a, t: {'id': n, 'v': v, 'a': a, 't': t}
    L = trim([mk(f'n{i}', 200 + i, 0, now) for i in range(20)] + [mk('o', 50, OLD, now), mk('s', 50, 1, now), mk('late', 9e3, OLD, now - 8 * DAY)], now)
    assert len(L) == TOP + 1 and any(m['id'] == 'o' for m in L)
    print('rules OK')


if __name__ == '__main__': test() if '--test' in sys.argv else main()
