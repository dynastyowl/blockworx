"""One-time rebrand: Blockworx -> Keys and Bones, blockworx.org -> keysandbones.com. Run from the repo root on the latest main."""
import subprocess,re,os,shutil,sys
ART=os.path.join(os.path.dirname(os.path.abspath(__file__)),'art/')
files=subprocess.run(['git','ls-files'],capture_output=True,text=True).stdout.split('\n')
REPO='dynastyowl/blockworx'; n=0
for f in files:
    if not f or not os.path.isfile(f) or f.endswith(('.png','.webp','.jpg','.pyc','.ttf','.otf')) or 'vendor/' in f: continue
    try: s=open(f,encoding='utf-8',newline='').read()
    except UnicodeDecodeError: print('skip',f); continue
    t=s.replace(REPO,'\0R\0')                       # the GitHub address stays
    t=t.replace('blockworx\\.org','keysandbones\\.com').replace('blockworx.org','keysandbones.com')
    t=t.replace('blockworx-data/','keysandbones-data/').replace('@blockworx','@keysandbones').replace('blockworx-bot','keysandbones-bot')
    t=t.replace('blockworx-','keys-and-bones-').replace('Blockworx','Keys and Bones')
    t=t.replace('\0R\0',REPO)
    if t!=s: open(f,'w',encoding='utf-8',newline='').write(t); n+=1
for f in files:
    if os.path.basename(f).startswith('blockworx-'): subprocess.run(['git','mv',f,f.replace('blockworx-','keys-and-bones-')],check=True)
print('text files',n)
for a in('wordmark.webp','wordmark.png','icon-512.png','icon-192.png','apple-touch-icon.png','favicon-32.png','mark.png','og.png'): shutil.copy(ART+a,'assets/'+a)
def sub(f,pairs):
    s=open(f,encoding='utf-8').read()
    for a,b in pairs:
        assert a in s,(f,a[:80]); s=s.replace(a,b)
    open(f,'w',encoding='utf-8').write(s)
# logo sizes (the new wordmark is wider)
for f in subprocess.run(['git','grep','-lE','wordmark.webp" alt="Keys and Bones" width="1(39|10)"'],capture_output=True,text=True).stdout.split('\n'):
    if f:
        s=open(f,encoding='utf-8').read(); s=re.sub(r'(alt="Keys and Bones" )width="139"( height="38")?',r'\1width="213"\2',s); s=re.sub(r'(alt="Keys and Bones" )width="110"( height="30")?',r'\1width="168"\2',s); open(f,'w',encoding='utf-8').write(s)
# footer: the logo now carries the skull, so the separate emblem goes
s=open('scripts/build_pages.py',encoding='utf-8').read()
s,k=re.subn(r"# The skull-and-keys emblem in the footer\.[^\n]*\nFLAG_MARK = '''.*?'''\n","FLAG_MARK = ''  # the logo carries the skull, so the footer has no separate emblem\n",s,flags=re.S); assert k==1
v=int(re.search(r"^V = 'p(\d+)'",s,re.M)[1]); s=re.sub(r"^V = 'p\d+'",f"V = 'p{v+1}'",s,flags=re.M)
open('scripts/build_pages.py','w',encoding='utf-8').write(s)
for f in files:
    f=f.replace('blockworx-','keys-and-bones-')
    if f.endswith('.html') and os.path.isfile(f):
        s=open(f,encoding='utf-8').read(); t=re.sub(r'<a class="ft-fl".*?</a>','',s,flags=re.S)
        if t!=s: open(f,'w',encoding='utf-8').write(t)
# homepage slogan band: the waving flag
sub('index.html',[('<canvas data-field="orange" aria-hidden="true"></canvas>','<canvas class="sl-flag" data-flag="" data-knob="#141416" aria-hidden="true"></canvas>')])
s=open('index.html',encoding='utf-8').read(); s,k=re.subn(r'(<script src="js/slogans\.js\?v=(p\d+)"></script>)',r'<script src="js/flag.js?v=\2"></script>\n\1',s); assert k==1; open('index.html','w',encoding='utf-8').write(s)
sub('js/flag.js',[('(g, x, y, m, h) =>',"(g, x, y, m, h, knob = '#f7931a') =>"),("g.fillStyle = '#f7931a'; g.beginPath(); g.arc(x","g.fillStyle = knob; g.beginPath(); g.arc(x"),('pole(g, w * .03, h * .05, m, h);','pole(g, w * .03, h * .05, m, h, c.dataset.knob);')])
open('css/slogans.css','a',encoding='utf-8').write('\n.sl-home canvas.sl-flag{inset:56px 4vw 0 auto;width:min(36vw,600px);height:calc(100% - 56px)}\n@media(max-width:760px){.sl-home canvas.sl-flag{inset:auto 20px 0 20px;width:calc(100% - 40px);max-width:420px;height:300px}}\n')
# preview images: use the repo's own fonts, so they look the same on any machine
s=open('scripts/make_og.py',encoding='utf-8').read()
s,k=re.subn(r"def font\(name, size\):\n.*?return [^\n]*\n","def font(name, size):\n    return ImageFont.truetype('scripts/fonts/' + {'Archivo Black': 'ArchivoBlack-Regular.ttf', 'Inter:weight=500': 'Inter-Medium.otf', 'Inter:weight=600': 'Inter-SemiBold.otf'}[name], size)\n",s,flags=re.S); assert k==1
open('scripts/make_og.py','w',encoding='utf-8').write(s.replace('import subprocess\n',''))
# the move notice, with a way to bring saved data over
open('js/site.js','a',encoding='utf-8').write(r'''
// ---- the move from blockworx.org (shows until March 1, 2027; delete this block after that) ----
// Saved data lives in the browser under the old address. The button opens the old address in a small window, which
// hands the bw- entries back with postMessage (cloudflare/old-domain-worker.js). Nothing passes through a server.
(function(){
  const OLD = 'https://blockworx.org', DONE = 'bw-moved', bar = document.querySelector('.topbar');
  const ls = f => { try { return f(localStorage); } catch(e){ return null; } };
  if (!bar || window.top !== window || Date.now() > Date.UTC(2027, 2, 1) || ls(s => s.getItem(DONE))) return;
  const el = document.createElement('div'); el.className = 'mvd'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'New name');
  el.innerHTML = '<p><b>Blockworx is now Keys and Bones.</b> Same site, new name.</p><button type="button" class="mvd-b">Bring my saved data</button><button type="button" class="mvd-x" aria-label="Close">&times;</button>';
  const msg = t => { el.querySelector('p').textContent = t; }, done = () => ls(s => s.setItem(DONE, '1'));
  el.querySelector('.mvd-x').onclick = () => { done(); el.remove(); };
  el.querySelector('.mvd-b').onclick = () => { if (!window.open(OLD + '/carry', 'bwcarry', 'width=460,height=340')) msg('Your browser blocked the window. Allow pop-ups for this site and try again.'); };
  addEventListener('message', e => {
    if (e.origin !== OLD || !e.data || e.data.t !== 'bw-carry' || typeof e.data.d !== 'object') return;
    const rows = Object.entries(e.data.d || {}).filter(([k, v]) => k.startsWith('bw-') && k !== DONE && typeof v === 'string');
    rows.forEach(([k, v]) => ls(s => s.setItem(k, v)));
    if (!rows.length) return msg('Nothing was saved on the old site in this browser.');
    done(); msg('Your saved data is here. Reloading…'); setTimeout(() => location.reload(), 900);
  });
  bar.before(el);
})();
''')
open('css/site.css','a',encoding='utf-8').write('\n/* move notice (js/site.js), until March 1, 2027 */\n.mvd{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 14px;position:relative;background:#f7931a;color:#141416;padding:8px 52px 8px 20px;font-size:14px}.mvd p{margin:0}.mvd button{font:600 14px Inter,system-ui,sans-serif;color:#141416;background:none;border:0;cursor:pointer}.mvd .mvd-b{min-height:36px;padding:0 14px;border:1.5px solid #141416;border-radius:9px}.mvd .mvd-b:hover{background:#141416;color:#fff}.mvd .mvd-x{position:absolute;right:4px;top:4px;width:44px;height:44px;font-size:24px}.mvd :focus-visible{outline:3px solid #141416;outline-offset:2px}@media print{.mvd{display:none}}\n')
os.makedirs('cloudflare',exist_ok=True)
open('cloudflare/old-domain-worker.js','w').write(r'''// Cloudflare Worker for blockworx.org and www.blockworx.org.
// Sends every old link to the same page on keysandbones.com with a permanent (301) redirect.
// /carry is the one page that stays: it hands a visitor's saved data to the new site, browser to browser.
const NEW = 'https://keysandbones.com';
const CARRY = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Bring your saved data</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;padding:24px;background:#0e0e10;color:#fff;font:17px/1.5 system-ui,sans-serif;text-align:center}a{color:#f7931a}</style></head>
<body><p id="m">Moving your saved data…</p><script>
(function(){
  var m = document.getElementById('m'), d = {};
  if (!window.opener) { m.innerHTML = 'Blockworx is now <a href="${NEW}/">Keys and Bones</a>. Use the "Bring my saved data" button there.'; return; }
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('bw-') === 0) d[k] = localStorage.getItem(k); } } catch (e) {}
  window.opener.postMessage({t: 'bw-carry', d: d}, '${NEW}');
  m.textContent = 'Done. You can close this window.';
  setTimeout(function(){ window.close(); }, 700);
})();
</script></body></html>`;
export default {
  fetch(request) {
    const u = new URL(request.url);
    if (u.pathname === '/carry') {
      if (u.hostname !== 'blockworx.org') return Response.redirect('https://blockworx.org/carry', 302);
      return new Response(CARRY, {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store'}});
    }
    return Response.redirect(NEW + u.pathname + u.search, 301);
  }
};
''')
print('CNAME',open('CNAME').read())
