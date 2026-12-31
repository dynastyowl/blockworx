// Checks js/obituaries-data.js: field shapes, date order, duplicates, known causes. Run after every edit: node scripts/check_obituaries.js
const fs = require('fs'); global.window = {}; eval(fs.readFileSync(__dirname + '/../js/obituaries-data.js', 'utf8'));
const E = window.BW_OBITS, bad = [], today = new Date(Date.now() + 864e5).toISOString().slice(0, 10), seen = new Set();
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
E.forEach((e, i) => { const t = `#${i} ${e[0]} ${e[3]}`, [d, who, out, title, q, c, note, url, label] = e;
  if (e.length !== 9) bad.push(t + ': needs 9 fields');
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || isNaN(Date.parse(d)) || d > today) bad.push(t + ': bad date');
  if (i && d < E[i - 1][0]) bad.push(t + ': out of date order');
  if (!out || !title || !note || !label) bad.push(t + ': empty field');
  if (![0, 1].includes(q)) bad.push(t + ': quoted must be 0 or 1');
  if (!['hack', 'bubble', 'design', 'rules', 'novalue'].includes(c)) bad.push(t + ': unknown cause');
  if (!/^https:\/\/\S+$/.test(url) || /["<>]/.test(url)) bad.push(t + ': bad link');
  if (/(99bitcoins|bitcoindeaths|bitcoinsdead|ripbtc|creditdonkey)\.com|newhedge\.io/.test(url)) bad.push(t + ': do not link entries to another obituary archive');
  if (/<|>/.test(title + note + who + out)) bad.push(t + ': no HTML in text');
  if (note.split(' ').length > 45) bad.push(t + ': note is too long');
  const k = norm(title); if (seen.has(k + d)) bad.push(t + ': duplicate'); seen.add(k + d); });
const by = {}; E.forEach(e => by[e[0].slice(0, 4)] = (by[e[0].slice(0, 4)] || 0) + 1);
console.log(E.length + ' obituaries', by); if (bad.length){ console.error(bad.join('\n')); process.exit(1); } console.log('ok');
