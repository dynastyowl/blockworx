// Cloudflare Worker for blockworx.org and www.blockworx.org.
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
