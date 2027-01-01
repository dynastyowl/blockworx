"""Weekly "Everything gets cheaper in sats" snapshot image -> assets/sats-weekly.png.
Runs in the daily job; redraws on Mondays (UTC) or when the image is missing. Force with --force."""
import json, os, sys, datetime as dt
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'sats-weekly.png')
FD = os.path.join(ROOT, 'scripts', 'fonts')
F = lambda f, s: ImageFont.truetype(os.path.join(FD, f), s)
ITEMS = [('Gallon of gas', 'm', 'GASREGW', 1), ('Dozen eggs', 'm', 'APU0000708111', 1), ('Gallon of milk', 'm', 'APU0000709112', 1),
         ('Big Mac', 'p', 'bigmac', 1), ('An hour of work', 'm', 'CES0500000003', 1), ('Ounce of gold', 'p', 'gold', 1)]
today = dt.datetime.now(dt.timezone.utc).date()
if '--force' not in sys.argv and os.path.exists(OUT) and today.weekday() != 0:
    print('not Monday; snapshot kept'); sys.exit(0)
load = lambda n: json.load(open(os.path.join(ROOT, 'data', n)))
b, m, p = load('btc-daily.json'), load('everyday.json'), load('prices.json')
d0 = dt.date.fromisoformat(b['start'])
mon = {}
for i, v in enumerate(b['c']):
    k = (d0 + dt.timedelta(days=i)).strftime('%Y-%m'); a = mon.setdefault(k, [0, 0]); a[0] += v; a[1] += 1
btc = {k: a[0] / a[1] for k, a in mon.items()}
now = b['c'][-1]
ago = lambda yrs: f"{today.year - yrs}-{today.month:02d}"
def monthly(s):
    per = {}
    for d, v in zip(s['d'], s['v']): a = per.setdefault(d[:7], [0, 0]); a[0] += v; a[1] += 1
    return {k: a[0] / a[1] for k, a in per.items()}
def at(per, k):
    ks = [x for x in sorted(per) if x <= k]; return per[ks[-1]] if ks else None
rows = []
for name, kind, sid, mult in ITEMS:
    s = (m if kind == 'm' else p).get('s', {}).get(sid)
    if not s or not s.get('d'): continue
    per = monthly(s); cur = s['v'][-1] * mult
    sats = cur / now * 1e8
    y1 = at(per, ago(1)); y1s = y1 * mult / btc[ago(1)] * 1e8 if y1 and ago(1) in btc else None
    y5 = at(per, ago(5)); y5s = y5 * mult / btc[ago(5)] * 1e8 if y5 and ago(5) in btc else None
    rows.append((name, cur, sats, y1s, y5s))
W, H = 1200, 1200
im = Image.new('RGB', (W, H), (13, 13, 15)); d = ImageDraw.Draw(im)
for r in range(700, 0, -10):  # soft orange glow top right
    a = int(42 * (1 - r / 700)); d.ellipse((W - r, -r, W + r, r), fill=(13 + a, 13 + a // 2, 15))
OR, MUT, WH = (247, 147, 26), (154, 154, 163), (255, 255, 255)
d.text((64, 64), 'Keys and Bones', font=F('ArchivoBlack-Regular.ttf', 40), fill=OR)
d.text((W - 64, 74), today.strftime('Week of %b %-d, %Y'), font=F('Inter-SemiBold.otf', 26), fill=MUT, anchor='ra')
# Headline follows the data: only claim "cheaper" when most items really cost fewer sats than a year ago.
cheaper = sum(1 for r in rows if r[3] and r[2] < r[3])
h1, h2 = ('Everything gets', 'cheaper in sats') if cheaper * 2 > len(rows) else ('What things cost', 'in sats this week')
d.text((64, 140), h1, font=F('ArchivoBlack-Regular.ttf', 70), fill=WH)
d.text((64, 222), h2, font=F('ArchivoBlack-Regular.ttf', 70), fill=OR)
d.text((66, 318), f'Prices in sats at 1 BTC = ${now:,.0f}, compared with 1 and 5 years ago.', font=F('Inter-Medium.otf', 26), fill=MUT)
def sh(s):
    if s is None: return '—'
    if s >= 1e8: return f'{s/1e8:.2f} BTC'
    if s >= 1e6: return f'{s/1e6:.2f}M'
    return f'{s:,.0f}'
def chg(a, b):
    if not b: return ('—', MUT)
    x = a / b - 1; return ((f'+{x*100:.0f}%' if x >= 0 else f'−{abs(x)*100:.0f}%'), (214, 69, 69) if x >= 0 else (31, 189, 95))
y = 390
d.text((64, y), 'ITEM', font=F('Inter-SemiBold.otf', 20), fill=MUT)
for x, t in [(640, 'SATS NOW'), (880, '1 YEAR'), (W - 64, '5 YEARS')]: d.text((x, y), t, font=F('Inter-SemiBold.otf', 20), fill=MUT, anchor='ra')
y += 40
for name, cur, sats, y1s, y5s in rows:
    d.rounded_rectangle((48, y, W - 48, y + 96), 18, fill=(26, 26, 30))
    d.text((72, y + 16), name, font=F('Inter-ExtraBold.otf', 32), fill=WH)
    d.text((72, y + 58), f'${cur:,.2f}' if cur < 1000 else f'${cur:,.0f}', font=F('Inter-Medium.otf', 22), fill=MUT)
    d.text((640, y + 26), sh(sats), font=F('Inter-ExtraBold.otf', 38), fill=OR, anchor='ra')
    for x, ref in [(880, y1s), (W - 72, y5s)]:
        t, c = chg(sats, ref); d.text((x, y + 30), t, font=F('Inter-ExtraBold.otf', 32), fill=c, anchor='ra')
    y += 106
d.line((64, H - 110, W - 64, H - 110), fill=(40, 40, 46), width=2)
d.text((64, H - 78), 'Green: fewer sats than before. Red: more. Data: BLS, EIA, Economist, Bitstamp.', font=F('Inter-Medium.otf', 21), fill=MUT)
d.text((W - 64, H - 80), 'keysandbones.com', font=F('Inter-ExtraBold.otf', 26), fill=OR, anchor='ra')
im.save(OUT); print('wrote', OUT, len(rows), 'items')
