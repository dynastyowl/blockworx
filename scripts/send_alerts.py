"""Post new signal alerts to the Keys and Bones Telegram channel.
Does nothing until two repository secrets exist: TELEGRAM_BOT_TOKEN and TELEGRAM_CHANNEL (like @keysandbones).
Each live alert is sent once: data/alerts.json records it, and the daily job commits that file.
The first run with the secrets posts one welcome message, which proves the connection works."""
import datetime as dt, html, json, os, sys, urllib.parse, urllib.request

TOKEN, CHAT = os.environ.get('TELEGRAM_BOT_TOKEN', '').strip(), os.environ.get('TELEGRAM_CHANNEL', '').strip()
API, F, SITE = os.environ.get('TELEGRAM_API', 'https://api.telegram.org'), 'data/alerts.json', 'https://keysandbones.com'


def post(text):
    body = urllib.parse.urlencode({'chat_id': CHAT, 'text': text, 'parse_mode': 'HTML', 'disable_web_page_preview': 'true'}).encode()
    try:
        r = json.load(urllib.request.urlopen(f'{API}/bot{TOKEN}/sendMessage', body, timeout=20))
        return bool(r.get('ok'))
    except Exception as e:  # never print the address: it holds the token
        why = ''
        try:
            why = json.loads(e.read()).get('description', '')
        except Exception:
            pass
        print('telegram: not sent,', type(e).__name__, why)
        return False


def message(a):
    e = html.escape
    price = f"${a['price']:,.0f}"
    parts = [f"<b>{e(i['t'])}</b>" + (f"\n{e(i['note'])}" if i.get('note') else '') for i in a['items']]
    return '\n\n'.join(parts) + f"\n\nBitcoin closed at {price}.\n<a href=\"{SITE}{a['items'][0]['href']}\">See the chart</a> · <a href=\"{SITE}/alerts.html\">All alerts</a>\n<i>Educational only, not financial advice.</i>"


def main():
    if not TOKEN or not CHAT:
        print('telegram: not set up'); return
    j = json.load(open(F, encoding='utf-8'))
    ok = True
    if not j.get('tgWelcome'):
        ok = post(f'<b>Keys and Bones signal alerts are on.</b>\nYou’ll hear from us when the Cycle Gauge changes zone or an A or B graded signal fires, about ten times a year.\n\nRight now the gauge reads {j["now"]["gauge"]} out of 100: {j["now"]["zone"]}.\n<a href="{SITE}/alerts.html">How the alerts work</a>')
        if ok:
            j['tgWelcome'] = True
            if CHAT.startswith('@'):
                j['telegram'] = 'https://t.me/' + CHAT[1:]   # the page shows its Telegram button once this is set
    today = dt.date.fromisoformat(j['updated'])
    for a in j['live']:
        if ok and not a.get('sent') and (today - dt.date.fromisoformat(a['d'])).days <= 5:
            if post(message(a)):
                a['sent'] = True; print('telegram: sent', a['id'])
    json.dump(j, open(F, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
