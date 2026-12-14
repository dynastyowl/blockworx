"""Download DoD BAH rates (DTMO) and build data/bah.json for the pay calculator.

Output: {"year": 2026, "grades": [...24 grades...], "mha": {"OH065": ["DAYTON, OH", [w x24], [wo x24]]},
         "zip": {"454": {"33": "OH065", ...}}, "fetched": "YYYY-MM-DD"}
Grade order used by DTMO: E01-E09, W01-W05, O01E-O03E, O01-O07.
"""
import io, json, os, re, sys, time, zipfile, urllib.request, datetime
from html import unescape

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      "Accept": "*/*"}
BASE = "https://www.travel.dod.mil"
LOOKUP = BASE + "/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/"
GRADES = ["E01","E02","E03","E04","E05","E06","E07","E08","E09","W01","W02","W03","W04","W05",
          "O01E","O02E","O03E","O01","O02","O03","O04","O05","O06","O07"]
MHA_RE = re.compile(r"^[A-Z]{2}\d{3}$")
log = []
def say(*a):
    s = " ".join(str(x) for x in a); print(s); log.append(s)

def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except Exception as e:
            say("  fetch failed", url, "->", e)
            time.sleep(3 * (i + 1))
    return None

def find_zip_links():
    html = get(LOOKUP)
    links = []
    if html:
        t = html.decode("utf-8", "replace")
        for m in re.finditer(r'href="([^"]+)"', t):
            h = unescape(m.group(1))
            if ".zip" in h.lower() or "ascii" in h.lower():
                links.append(h if h.startswith("http") else BASE + (h if h.startswith("/") else "/" + h))
        if not links:
            for m in re.finditer(r"(?i).{0,200}(zip|ascii|download).{0,200}", t):
                say("  context:", m.group(0).replace("\n", " ")[:400])
    say("zip links found:", links)
    return links

def nums(tokens):
    out = []
    for x in tokens:
        x = x.replace("$", "").replace(",", "")
        try: out.append(float(x))
        except ValueError: pass
    return out

def parse_zip(blob):
    z = zipfile.ZipFile(io.BytesIO(blob))
    say("zip members:", [(i.filename, i.file_size) for i in z.infolist()])
    w, wo, names, zips = {}, {}, {}, {}
    for info in z.infolist():
        fn = info.filename.lower()
        if info.is_dir(): continue
        raw = z.read(info)
        if fn.endswith(".zip"):
            sub = parse_zip(raw)
            for a, b in zip((w, wo, names, zips), sub): a.update(b)
            continue
        text = raw.decode("latin-1")
        lines = [l for l in text.splitlines() if l.strip()]
        say(f"  {info.filename}: {len(lines)} lines; first: {lines[:2]}")
        base = os.path.basename(fn)
        for line in lines:
            toks = [t.strip().strip('"') for t in re.split(r"[,\t]", line)] if ("," in line or "\t" in line) else line.split()
            toks = [t for t in toks if t != ""]
            if not toks: continue
            # zip -> mha
            if re.fullmatch(r"\d{5}", toks[0]) and len(toks) >= 2 and MHA_RE.match(toks[1]):
                zips[toks[0]] = toks[1]; continue
            if not MHA_RE.match(toks[0]): continue
            vals = nums(toks[1:])
            if len(vals) >= 24 and ("bah" in base or "rate" in base or "w" in base):
                vals = vals[-24:]
                target = wo if ("wo" in base or "without" in base) else w
                target[toks[0]] = [round(v) for v in vals]
            else:
                name = " ".join(t for t in toks[1:] if not re.fullmatch(r"[\d.$,]+", t)).strip()
                if name: names[toks[0]] = name
    return w, wo, names, zips

def main():
    today = datetime.date.today()
    years = [today.year + 1, today.year] if today.month >= 12 else [today.year]
    links = find_zip_links()
    results = {}
    for y in years:
        yy = str(y)[2:]
        cands = [l for l in links if str(y) in l or ("%s" % yy) in l.rsplit("/", 1)[-1]]
        cands += [f"{BASE}/Portals/119/Documents/BAH/BAH_Rates_ASCII/{y}-BAH-Rates-ASCII.zip",
                  f"{BASE}/Portals/119/Documents/BAH/BAH-Rates-ASCII/{y}-BAH-Rates.zip",
                  f"{BASE}/Portals/119/Documents/BAH/{y}-BAH-Rates.zip",
                  f"{BASE}/Portals/119/Documents/BAH/BAH_ASCII_{y}.zip",
                  f"{BASE}/Portals/119/Documents/BAH/ASCII/BAH_ASCII_{y}.zip"]
        for url in dict.fromkeys(cands):
            say("try", y, url)
            blob = get(url, tries=1)
            if not blob or blob[:2] != b"PK":
                if blob: say("  not a zip:", blob[:120])
                continue
            w, wo, names, zips = parse_zip(blob)
            say(f"  parsed {y}: with={len(w)} without={len(wo)} names={len(names)} zips={len(zips)}")
            if len(w) > 200 and len(zips) > 10000:
                results[y] = (w, wo, names, zips); break
    if not results:
        say("No BAH data parsed; keeping existing file.")
        write_log(); sys.exit(0)
    os.makedirs("data", exist_ok=True)
    for y, (w, wo, names, zips) in results.items():
        pref = {}
        for zc, m in zips.items(): pref.setdefault(zc[:3], {})[zc[3:]] = m
        mha = {k: [names.get(k, ""), w[k], wo.get(k, w[k])] for k in w}
        out = {"year": y, "grades": GRADES, "fetched": str(datetime.date.today()), "mha": mha, "zip": pref}
        fn = f"data/bah-{y}.json"
        with open(fn, "w") as f: json.dump(out, f, separators=(",", ":"))
        say("wrote", fn, os.path.getsize(fn), "bytes; sample OH065:", mha.get("OH065"))
    write_log()

def write_log():
    os.makedirs("data", exist_ok=True)
    with open("data/bah-log.txt", "w") as f: f.write("\n".join(log) + "\n")

if __name__ == "__main__":
    main()
