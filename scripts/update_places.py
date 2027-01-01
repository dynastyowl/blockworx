"""Places that take bitcoin, from BTC Map (api.btcmap.org, OpenStreetMap data, ODbL). Writes data/places-map.json (dots) and data/places.json (details),
once a week so the repo stays small. If the download fails, the last good files stay."""
import collections, json, math, sys, urllib.request, datetime as dt, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'data'
F = 'id,lat,lon,icon,name,address,verified_at,osm:payment:lightning,osm:payment:onchain,osm:payment:lightning_contactless,osm:addr:city'
SKIP = {'local_atm', 'currency_exchange', 'atm', 'attach_money', 'account_balance', 'delete'}   # cash machines, exchanges and finance offices: not places to spend it
CATS = ['Food and drink', 'Groceries', 'Shops', 'Places to stay', 'Health and beauty', 'Cars and fuel', 'Services', 'Fun and sports']
ICON = {0: 'restaurant local_cafe lunch_dining local_bar bakery_dining local_pizza sports_bar icecream wine_bar tapas cooking coffee cake outdoor_grill emoji_food_beverage nightlife',
        1: 'local_grocery_store liquor agriculture grass hive shopping_cart',
        2: 'storefront local_mall diamond local_florist card_giftcard chair smartphone hardware smoking_rooms vaping_rooms visibility menu_book toys checkroom watch computer pets pedal_bike',
        3: 'hotel chalet cottage camping home', 4: 'medical_services content_cut spa dentistry local_pharmacy local_hospital surgical colorize sauna',
        5: 'local_gas_station car_repair directions_car local_car_wash car_rental local_taxi two_wheeler airport_shuttle local_parking minor_crash',
        7: 'fitness_center sports tour music_note games palette museum attractions sports_martial_arts scuba_diving surfing sailing golf_course sports_soccer stadium local_movies casino paragliding kitesurfing videogame_asset piano beach_access pool park'}
CAT = {n: k for k, v in ICON.items() for n in v.split()}
SPOTS = [('Austin', 'Texas', 30.27, -97.74), ('Nashville', 'Tennessee', 36.16, -86.78), ('Denver', 'Colorado', 39.74, -104.99), ('Dallas', 'Texas', 32.78, -96.8), ('Miami', 'Florida', 25.77, -80.19), ('Los Angeles', 'California', 34.05, -118.24), ('San Francisco', 'California', 37.77, -122.42), ('Atlanta', 'Georgia', 33.75, -84.39), ('Chicago', 'Illinois', 41.85, -87.65), ('Portland', 'Oregon', 45.52, -122.68),
         ('Lugano', 'Switzerland', 46.01, 8.96), ('London', 'United Kingdom', 51.51, -.13), ('San Salvador', 'El Salvador', 13.69, -89.19), ('Prague', 'Czechia', 50.09, 14.42), ('Cape Town', 'South Africa', -33.93, 18.42), ('Buenos Aires', 'Argentina', -34.61, -58.38), ('Berlin', 'Germany', 52.52, 13.41), ('Toronto', 'Canada', 43.7, -79.42), ('Rio de Janeiro', 'Brazil', -22.91, -43.18), ('Seoul', 'South Korea', 37.57, 126.98), ('Sydney', 'Australia', -33.87, 151.21)]
km = lambda a, b, c, d: 6371 * math.acos(min(1, math.sin(math.radians(a)) * math.sin(math.radians(c)) + math.cos(math.radians(a)) * math.cos(math.radians(c)) * math.cos(math.radians(b - d))))

def build(raw, now):
    """raw: list of [id, lat, lon, icon, name, address, verified, pay]"""
    today, old = now.date().isoformat(), (now.date() - dt.timedelta(days=730)).isoformat()
    rows = []
    for i, la, lo, ic, name, addr, ver, pay in raw:
        if ic in SKIP or not name: continue
        if ver > today or ver < '2015': ver = ''
        rows.append([i, la, lo, CAT.get(ic, 6), name, addr, ver[:7], pay & 7, 0 if ver >= old else 1])
    if len(rows) < 5000: raise SystemExit(f'only {len(rows)} places, keeping the old files')
    rows.sort(key=lambda r: r[0])
    spots = [[c, s, a, b, sum(1 for r in rows if not r[8] and abs(r[1] - a) < .5 and km(a, b, r[1], r[2]) <= 40.3)] for c, s, a, b in SPOTS]
    head = {'updated': now.isoformat(timespec='seconds'), 'source': 'BTC Map, from OpenStreetMap contributors (ODbL)'}
    dump = lambda f, o: (ROOT / f).write_text(json.dumps(o, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    dump('places-map.json', {**head, 'n': len(rows), 'fresh': sum(r[6] >= (now.date() - dt.timedelta(days=365)).isoformat()[:7] for r in rows), 'spots': sorted(spots, key=lambda x: -x[4]), 'p': [v for r in rows for v in (round(r[1] * 100), round(r[2] * 100), r[8])]})
    dump('places.json', {**head, 'cats': CATS, 'cols': ['id', 'lat', 'lon', 'category', 'name', 'address', 'checked', 'pay (1 Lightning, 2 on-chain, 4 tap)', 'not checked in two years'], 'rows': rows})
    print(len(rows), 'places', collections.Counter(CATS[r[3]] for r in rows), sorted(spots, key=lambda x: -x[4])[:12])

def main():
    now = dt.datetime.now(dt.timezone.utc)
    f = ROOT / 'places-map.json'
    if f.exists() and now - dt.datetime.fromisoformat(json.loads(f.read_text())['updated']) < dt.timedelta(days=6.5): return print('places: refreshed weekly, not due yet')
    req = urllib.request.Request('https://api.btcmap.org/v4/places?fields=' + F, headers={'User-Agent': 'keysandbones.com weekly update'})
    yes = lambda p, k: p.get('osm:payment:' + k) == 'yes'
    build([[p['id'], round(p['lat'], 5), round(p['lon'], 5), p.get('icon') or 'storefront', (p.get('name') or '')[:70], (p.get('address') or p.get('osm:addr:city') or '')[:90], (p.get('verified_at') or '')[:10],
            yes(p, 'lightning') | yes(p, 'onchain') * 2 | yes(p, 'lightning_contactless') * 4] for p in json.load(urllib.request.urlopen(req, timeout=180)) if p.get('lat') is not None and p.get('lon') is not None and not p.get('deleted_at')], now)

if __name__ == '__main__':
    try: main()
    except SystemExit: raise
    except Exception as e: print('places: kept the last files,', repr(e)); sys.exit(0 if (ROOT / 'places.json').exists() else 1)
