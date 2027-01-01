"""Bitcoin node counts, once a day, from Luke Dashjr's public feed. Writes data/nodes.json.
Columns in the feed: unix time, listening nodes, estimated unreachable nodes, then counts by software.
Only the first two counts are kept. History already on file is never dropped, so the chart outlives the feed's own window."""
import datetime, json, os, statistics, sys, time, urllib.request
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'nodes.json')
URL = 'https://luke.dashjr.org/programs/bitcoin/files/charts/data/history.txt'

raw = None
for k in range(4):
    try:
        raw = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'keysandbones.com node chart (once a day)'}), timeout=60).read().decode('utf-8', 'replace'); break
    except Exception as e:
        print('nodes:', repr(e)[:120]); time.sleep(5 * (k + 1))
if raw is None: sys.exit(0)   # keep yesterday's file

days = {}
for ln in raw.splitlines():
    p = ln.split()
    try: t, a, b = int(p[0]), float(p[1]), float(p[2])
    except (ValueError, IndexError): continue
    if a > 0 and b > 0 and a + b > 2000: days.setdefault(datetime.datetime.fromtimestamp(t, datetime.timezone.utc).date().isoformat(), []).append((a, b))
new = {d: (round(statistics.median(x[0] for x in v)), round(statistics.median(x[1] for x in v))) for d, v in days.items()}
old = json.load(open(OUT)) if os.path.exists(OUT) else {'d': [], 'l': [], 'u': []}
m = {d: (l, u) for d, l, u in zip(old['d'], old['l'], old['u'])}; m.update(new)
ks = sorted(m); tot = {d: sum(m[d]) for d in ks}
# drop days when the crawler clearly failed: under a quarter of the usual count around that date
keep = [d for i, d in enumerate(ks) if tot[d] >= .25 * statistics.median(tot[x] for x in ks[max(0, i - 15):i + 16])]
if not keep: sys.exit('nodes: nothing usable in the feed')
json.dump({'source': URL, 'd': keep, 'l': [m[d][0] for d in keep], 'u': [m[d][1] for d in keep]}, open(OUT, 'w'), separators=(',', ':'))
print('nodes:', len(keep), 'days', keep[0], 'to', keep[-1], 'latest', m[keep[-1]], 'dropped', len(ks) - len(keep))
