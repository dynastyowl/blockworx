"""Tells Bing, Yandex and the other IndexNow search engines which pages changed today.

Reads .indexnow-pending.json (written by build_sitemap.py) and sends the list to api.indexnow.org,
which shares it with every participating engine. The key file at the site root
(c6413e449836cfcfa383aef696d67803.txt) proves the site is ours. Google does not use IndexNow;
it reads the sitemap's lastmod dates instead.
Run after the daily commit is pushed: python scripts/indexnow.py
"""
import json, sys, urllib.request

KEY = 'c6413e449836cfcfa383aef696d67803'
HOST = 'keysandbones.com'


def main():
    try:
        urls = json.load(open('.indexnow-pending.json', encoding='utf-8'))
    except (OSError, ValueError):
        urls = []
    urls = [u for u in urls if u.startswith('https://' + HOST + '/')][:10000]
    if not urls:
        print('indexnow: nothing changed')
        return
    body = json.dumps({'host': HOST, 'key': KEY, 'keyLocation': f'https://{HOST}/{KEY}.txt', 'urlList': urls}).encode()
    req = urllib.request.Request('https://api.indexnow.org/indexnow', data=body, method='POST',
                                 headers={'Content-Type': 'application/json; charset=utf-8'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print(f'indexnow: sent {len(urls)} urls, HTTP {r.status}')
    except urllib.error.HTTPError as e:
        print(f'indexnow: HTTP {e.code} {e.read()[:200]!r}')
        sys.exit(0 if e.code in (200, 202) else 1)


if __name__ == '__main__':
    main()
