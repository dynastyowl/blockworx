"""Build data/bah-YYYY.json from DTMO's official BAH ASCII zip.

DTMO's server blocks automated downloads (HTTP 403), so download the zip in a browser from
https://www.travel.dod.mil/Allowances/Basic-Allowance-for-Housing/BAH-Rate-Lookup/
("BAH rates for all locations, all pay grades", ASCII) and run:
    python scripts/build_bah.py BAH-ASCII-2027.zip 2027
Output: {"year", "grades", "mha": {code: [name, [with deps x27], [without deps x27]]},
         "zip": {"454": "33OH231,34OH231,..."}}   (zip codes grouped by first 3 digits)
"""
import io, json, re, sys, zipfile, datetime
GRADES = ["E1","E2","E3","E4","E5","E6","E7","E8","E9","W1","W2","W3","W4","W5","O1E","O2E","O3E",
          "O1","O2","O3","O4","O5","O6","O7","O8","O9","O10"]
def pick(z, pat):
    names = [n for n in z.namelist() if re.search(pat, n.lower()) and "old" not in n.lower()]
    names.sort(key=lambda n: (not n.lower().endswith(".dat"), n))  # .dat files carry DTMO's mid-year corrections
    return z.read(names[0]).decode("latin-1")
def rates(text):
    out = {}
    for l in text.splitlines():
        p = l.strip().split(",")
        if len(p) >= 28 and re.fullmatch(r"[A-Z]{2}\d{3}", p[0]): out[p[0]] = [round(float(x)) for x in p[1:28]]
    return out
def main(path, year):
    z = zipfile.ZipFile(path)
    w, wo = rates(pick(z, r"bahw_?\d\d\.(dat|txt)$")), rates(pick(z, r"bahwo_?\d\d\.(dat|txt)$"))
    names = dict(l.strip().split(";", 1) for l in pick(z, r"mhanames").splitlines() if ";" in l)
    zips = {}
    for l in pick(z, r"sorted_zipmha").splitlines():
        p = l.split()
        if len(p) == 2 and re.fullmatch(r"\d{5}", p[0]): zips.setdefault(p[0][:3], []).append(p[0][3:] + p[1])
    out = {"year": int(year), "grades": GRADES, "built": str(datetime.date.today()),
           "source": "DoD Defense Travel Management Office (DTMO) BAH ASCII release",
           "mha": {k: [names.get(k, k).title(), w[k], wo.get(k, w[k])] for k in sorted(w)},
           "zip": {k: ",".join(v) for k, v in sorted(zips.items())}}
    fn = f"data/bah-{year}.json"
    json.dump(out, open(fn, "w"), separators=(",", ":"))
    print(fn, len(out["mha"]), "areas", sum(len(v) for v in zips.values()), "zips")
if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
