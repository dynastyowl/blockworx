"""Social preview image for every chart page -> assets/og/<id>.png (1200x630).
Only draws images that don't exist yet, so new charts get one automatically. Use --all to redraw everything."""
import json, os, sys, math
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = os.path.join(ROOT, 'scripts', 'fonts'); F = lambda f, s: ImageFont.truetype(os.path.join(FD, f), s)
OUT = os.path.join(ROOT, 'assets', 'og'); os.makedirs(OUT, exist_ok=True)
COL = {'ETFs': '#6fd3ff', 'Derivatives': '#ff9ec7', 'Keys and Bones Originals': '#ffb000', 'Moving Averages': '#f7931a', 'Price': '#ffb347', 'Indicators': '#5ac8fa', 'Price Models': '#b18cff', 'Stock to Flow': '#ff7eb6', 'Valuation': '#3ddc84', 'Mining': '#ffd84d', 'On-chain': '#4dd0c8', 'Sentiment': '#ff8a65', 'Macro': '#8fa8ff', 'Priced in BTC': '#e3c07a', 'Bitcoin vs Gold': '#ffd23f', 'Cycles & Halvings': '#c3e88d', 'Calculators': '#9ad0ff'}
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
meta = json.load(open(os.path.join(ROOT, 'data', 'chart-meta.json')))['charts']
b = json.load(open(os.path.join(ROOT, 'data', 'btc-daily.json')))['c']
pts = [math.log10(v) for v in b[::7] if v > 0]
lo, hi = min(pts), max(pts)
def wrap(d, text, font, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=font) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines
n = 0
for cid, m in meta.items():
    path = os.path.join(OUT, cid + '.png')
    if os.path.exists(path) and '--all' not in sys.argv: continue
    c = hexc(COL.get(m['section'], '#f7931a'))
    im = Image.new('RGB', (1200, 630), (13, 13, 15)); d = ImageDraw.Draw(im, 'RGBA')
    # faint price history in the section color
    xy = [(i / (len(pts) - 1) * 1200, 615 - (p - lo) / (hi - lo) * 215) for i, p in enumerate(pts)]
    d.polygon(xy + [(1200, 630), (0, 630)], fill=c + (22,)); d.line(xy, fill=c + (90,), width=4)
    d.rectangle((0, 0, 1200, 8), fill=c)
    d.text((64, 54), 'Keys and Bones', font=F('ArchivoBlack-Regular.ttf', 34), fill=(247, 147, 26))
    sec = m['section'].upper(); f = F('Inter-ExtraBold.otf', 20); w = d.textlength(sec, font=f)
    d.rounded_rectangle((64, 118, 64 + w + 32, 158), 20, fill=c + (40,), outline=c, width=2); d.text((80, 127), sec, font=f, fill=c)
    tf = F('Inter-ExtraBold.otf', 76 if len(m['title']) < 22 else 62)
    y = 186
    for line in wrap(d, m['title'], tf, 1060)[:2]: d.text((64, y), line, font=tf, fill=(255, 255, 255)); y += tf.size + 8
    for line in wrap(d, m['desc'], F('Inter-Medium.otf', 30), 1000)[:2]: d.text((66, y + 10), line, font=F('Inter-Medium.otf', 30), fill=(190, 190, 198)); y += 42
    d.text((1136, 566), f'keysandbones.com/charts/{cid}', font=F('Inter-SemiBold.otf', 24), fill=(235, 235, 240), anchor='rs')
    im.quantize(colors=128, method=Image.Quantize.FASTOCTREE).save(path, optimize=False); n += 1
print('drew', n, 'chart preview images')
