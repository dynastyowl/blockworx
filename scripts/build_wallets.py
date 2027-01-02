"""Write pages/hardware-wallets.html and pages/desktop-wallets.html from the lists below.

To recheck a wallet: edit its entry, change CHECKED, run this, then build_pages.py.
Points per wallet follow CRIT order. Reader presets (data-w) re-weight the same points in js/wallets.js.
"""
import html, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHECKED = 'December 30, 2026'
A = lambda u, t: f'<a href="{u}"' + ('' if u.startswith('/') else ' rel="noopener"') + f'>{t}</a>'

# ---------- drawings: our own schematics of the type of device or app, not product pictures ----------
def dev(kind):
    s = 'fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"'
    line = lambda x, y, w: f'<path class="g" d="M{x} {y}h{w}"/>'
    d = {
     'cam': '<rect x="14" y="26" width="92" height="50" rx="10"/><rect class="s" x="26" y="35" width="50" height="32" rx="4"/><circle cx="92" cy="43" r="5"/><path d="M87 60h10"/>' + line(33, 46, 34) + line(33, 56, 22),
     'slab': '<rect x="38" y="10" width="44" height="82" rx="10"/><rect class="s" x="45" y="18" width="30" height="40" rx="4"/><path d="M52 73h16"/>' + line(50, 31, 20) + line(50, 41, 13),
     'btn': '<rect x="36" y="14" width="48" height="74" rx="12"/><rect class="s" x="44" y="24" width="32" height="24" rx="3"/><circle cx="51" cy="68" r="5"/><circle cx="69" cy="68" r="5"/>' + line(50, 33, 20) + line(50, 40, 12),
     'touch': '<rect x="32" y="6" width="56" height="90" rx="9"/><rect class="s" x="39" y="14" width="42" height="68" rx="4"/>' + line(46, 30, 28) + line(46, 41, 18) + '<rect x="46" y="58" width="28" height="13" rx="6"/>',
     'board': '<rect x="16" y="22" width="88" height="58" rx="4"/><rect class="s" x="28" y="32" width="38" height="38" rx="2"/><circle cx="84" cy="40" r="7"/><path d="M78 58h12M78 66h12M24 22v-6M36 22v-6M48 22v-6M60 22v-6"/>' + line(35, 46, 24) + line(35, 56, 15),
     'keys': '<rect x="32" y="6" width="56" height="92" rx="7"/><rect class="s" x="39" y="13" width="42" height="34" rx="3"/><path d="M42 58h4M53 58h4M64 58h4M75 58h4M42 69h4M53 69h4M64 69h4M75 69h4M42 80h4M53 80h15M75 80h4"/>' + line(46, 25, 28) + line(46, 35, 18),
     'round': '<rect x="28" y="18" width="64" height="64" rx="20"/><rect class="s" x="38" y="28" width="44" height="44" rx="10"/>' + line(47, 44, 26) + line(47, 55, 17),
    }
    w = '<rect x="10" y="14" width="100" height="76" rx="8"/><path d="M10 29h100"/><circle cx="19" cy="21.500" r="1.500"/><circle cx="26" cy="21.500" r="1.500"/>'
    d.update({
     'coins': w + '<circle class="s" cx="33" cy="60" r="13"/>' + ''.join(line(56, y, x) for y, x in ((45, 42), (55, 30), (65, 38), (75, 22))),
     'clock': w + '<circle class="s" cx="60" cy="60" r="21"/><path class="g" d="M60 48v12l9 6"/>',
     'bolt': w + '<path class="s" d="M64 37L46 63h13l-4 19 19-27H61z"/>',
     'multi': w + ''.join(f'<circle class="s" cx="{x}" cy="53" r="8"/><path class="g" d="M{x} 61v15M{x} 70h6"/>' for x in (33, 60, 87)),
     'node': w + ''.join(f'<rect class="s" x="{x}" y="49" width="20" height="20" rx="3"/>' for x in (20, 50, 80)) + '<path class="g" d="M40 59h10M70 59h10"/>',
     'shield': w + '<path class="s" d="M60 36l19 7v14c0 13-9 21-19 26-10-5-19-13-19-26V43z"/><path class="g" d="M52 58l6 7 11-13"/>',
     'plug': w + '<rect class="s" x="24" y="46" width="30" height="28" rx="4"/><path class="g" d="M54 60h16"/><rect x="70" y="42" width="24" height="36" rx="6"/>',
     'mix': w + '<path class="g" d="M24 46h16c18 0 22 28 40 28h16M24 74h16c18 0 22-28 40-28h16"/><circle class="s" cx="60" cy="60" r="7"/>',
     'plain': w + '<rect class="s" x="24" y="42" width="72" height="18" rx="5"/><rect x="24" y="68" width="32" height="12" rx="6"/><rect x="64" y="68" width="32" height="12" rx="6"/>',
    })
    return f'<svg class="wl-d" viewBox="0 0 120 104" {s} aria-hidden="true">{d[kind]}</svg>'

HW = dict(
 slug='hardware-wallets', other='desktop-wallets',
 crit=[('Track record', 30), ('Code you can check', 25), ('Protection', 20), ('Ease and recovery', 15), ('Price', 10)],
 presets=[('Our ranking', [1, 1, 1, 1, 1]), ('Easiest', [.6, .4, .5, 4, .6]), ('Most open', [.7, 2.6, .8, .3, .4]), ('Lowest price', [.7, .6, .5, .6, 4])],
 filters=[('u100', 'Under $100'), ('nocable', 'No cable needed'), ('iphone', 'Works with iPhone'), ('chip', 'Has a security chip'), ('diy', 'Build it yourself')],
 cols=['Price', 'Signs over', 'Security chip', 'Works with iPhone', 'Code'],
 items=[
 dict(n='Blockstream Jade Plus', k='cam', p=[24, 25, 17, 12, 7], price='$149', tag='Best overall', f='nocable iphone',
  one='Bitcoin-focused, fully open, and it can sign with nothing but its camera.',
  good='The hardware plans and the software are both public. It signs by scanning QR codes, so it never has to touch your computer.',
  bad='There’s no security chip. Your PIN is checked with help from Blockstream’s server, or one you run yourself. It also handles assets on Liquid, a separate network that lost about 4,000 bitcoin to an attack in September 2026. Most came back, and plain bitcoin on a Jade wasn’t affected.',
  rec='Two security updates, in August and November. No thefts from devices that we could find.', ver='1.0.42 or later',
  more='The smaller Jade costs $79. Jade Core is $99 but has no camera.', site=('https://store.blockstream.com/products/jade-plus', 'Blockstream’s store'), src=('https://github.com/Blockstream/Jade/blob/master/CHANGELOG.md', 'Update history'), cols=['$149', 'QR, SD card, USB, Bluetooth', 'No', 'Yes', 'Open']),
 dict(n='BitBox02 Nova', k='slab', p=[22, 24, 16, 15, 6], price='$185', tag='Easiest to live with', f='nocable iphone chip',
  one='Swiss made, open source, and the gentlest setup here. Order the Bitcoin-only edition.',
  good='Backs up to a microSD card in seconds, so setup is quick. The Bitcoin-only edition leaves out the code for every other coin, which leaves less to go wrong.',
  bad='2026 brought several serious bugs. BitBox’s own team found the worst ones and explained each in public.',
  rec='Fixes in January, July, August and November. BitBox knows of no stolen funds.', ver='the November 2026 “Cresta” update or later',
  more='The older BitBox02 is $157 but doesn’t work with iPhone.', site=('https://shop.bitbox.swiss/en/', 'BitBox’s shop'), src=('https://blog.bitbox.swiss/en/bitbox-11-2026-cresta-update/', 'November security notes'), cols=['$185', 'USB, Bluetooth', 'Yes', 'Yes', 'Open']),
 dict(n='Trezor Safe 3, 5 and 7', k='btn', p=[20, 23, 15, 15, 8], price='From $59', tag='Best first wallet', f='u100 chip iphone',
  one='The oldest name in the business. The $59 Safe 3 is the cheapest ready-made pick here.',
  good='Open code, a clear app, and a Bitcoin-only edition of every model at the same price. It can split a backup into several shares.',
  bad='Customer details leaked from outside companies it uses three times in 2026, so expect fake Trezor emails and letters.',
  rec='Spy chips turned up in three Safe 5s, all from one reseller, CryptoBilis. A lab attack on a chip in the Safe 7 needs the device in hand.', ver='2.13.2 or later',
  more='Safe 5 ($129) adds a color touchscreen. Safe 7 ($249) adds Bluetooth and iPhone support.', site=('https://trezor.io/trezor-safe-3-bitcoin-only', 'Trezor’s Bitcoin-only page'), src=('https://trezor.io/blog/news/our-cryptobilis-investigation-what-we-found-and-what-weve-changed', 'Trezor’s report on the implants'), cols=['$59 to $249', 'USB. Bluetooth on Safe 7', 'Yes', 'Safe 7 only', 'Open']),
 dict(n='Passport Prime', k='touch', p=[21, 24, 18, 12, 3], price='$349', tag='Best big screen', f='nocable iphone chip',
  one='A phone-sized touchscreen makes checking addresses easy. It also stores 2FA codes.',
  good='Open source, assembled in the US, and reviewed by an outside security lab that published its findings. Signs by QR code or encrypted Bluetooth.',
  bad='It costs the most here, and it does far more than bitcoin. More features mean more code to keep safe.',
  rec='A September update fixed bugs that could mislabel where money was going in shared wallets. December’s update fixed more. On iPhones, its Envoy app had saved its share of the Magic Backup to iCloud without encryption. The ' + A('https://github.com/Foundation-Devices/envoy/releases/tag/2.4.0-beta1', 'fix') + ' is in Envoy 2.4.0, which was in public testing on December 18.', ver='KeyOS 1.5.0 or later',
  more='The older, simpler Passport Core is no longer sold.', site=('https://foundation.xyz/products/passport-prime', 'Foundation’s store'), src=('https://foundation.xyz/blog/keyos-version-1-4-0-is-now-available', 'September security notes'), cols=['$349', 'QR, Bluetooth', 'Yes', 'Yes', 'Open']),
 dict(n='Krux', k='board', p=[22, 25, 15, 5, 10], price='About $40', tag='Best to build', f='u100 nocable iphone diy',
  one='Free software that turns a small camera board into a bitcoin wallet.',
  good='The key can be wiped every time you switch it off. No company, no customer list and no reseller.',
  bad='You install it and check it yourself. There’s no security chip and no support line.',
  rec='Three rounds of fixes, all rated minor by an independent tracker.', ver='26.11.0 or later',
  more='', site=('https://github.com/selfcustody/krux', 'Krux on GitHub'), src=('https://github.com/selfcustody/krux/releases/tag/v26.11.0', 'Latest release notes'), cols=['About $40', 'QR, SD card', 'No', 'Yes', 'Open']),
 dict(n='SeedSigner', k='board', p=[19, 25, 15, 7, 10], price='About $50', tag='Most popular build', f='u100 nocable iphone diy',
  one='A kit-built signer that forgets your key when you unplug it.',
  good='Uses common Raspberry Pi parts, and the guides are excellent. It works well as one key in a shared wallet.',
  bad='You scan your seed in for every payment, so that paper backup comes out more often. There’s no security chip.',
  rec='Three serious bugs in how it showed how it showed payments were found in 2026. The last six flaws were fixed on December 9.', ver='0.8.8 or later',
  more='', site=('https://seedsigner.com', 'SeedSigner’s site'), src=('https://github.com/SeedSigner/seedsigner/releases/tag/0.8.8', 'Latest release notes'), cols=['About $50', 'QR', 'No', 'Yes', 'Open']),
 dict(n='Specter DIY', k='touch', p=[22, 25, 14, 4, 7], price='About $120', tag='', f='nocable iphone diy',
  one='The build-it-yourself option with a big touchscreen.',
  good='A large screen for checking addresses, and it’s strong at shared wallets with several keys.',
  bad='The parts cost more and the build is the hardest of the three kits.',
  rec='Only minor issues logged by an independent tracker.', ver='the newest release',
  more='', site=('https://github.com/cryptoadvance/specter-diy', 'Specter DIY on GitHub'), src=('https://bitcoinerreviews.com/wallets/hardware', 'Independent tracker'), cols=['About $120', 'QR, SD card, USB', 'Not built in', 'Yes', 'Open']),
 dict(n='Bitkey', k='round', p=[21, 14, 16, 15, 4], price='$250', tag='No seed phrase to lose', f='nocable iphone chip',
  one='Three keys, any two can spend: one on the device, one on your phone, one held by Block.',
  good='Lose the phone or the device and you can still recover. Handing coins to family is built in, and the newest model has a touchscreen.',
  bad='You depend on Block’s app and server for everyday use, and only part of the code is open.',
  rec='A handful of minor issues, mostly fixed on Block’s side.', ver='the newest app and firmware',
  more='The first model had no screen. Get the new one.', site=('https://bitkey.world', 'Bitkey’s site'), src=('https://bitkey.world/security-updates', 'Bitkey’s security updates'), cols=['$250', 'Tap (NFC)', 'Yes', 'Yes', 'Partly open']),
 dict(n='OneKey Classic 1S, Bitcoin edition', k='slab', p=[20, 15, 12, 11, 9], price='$79', tag='', f='u100 chip',
  one='A thin card-shaped wallet with a security chip for under $100.',
  good='Good value, and the bitcoin version comes with bitcoin-only software already on it.',
  bad='The code inside the security chip isn’t public. The company’s main business is trading many coins.',
  rec='Dropped the reseller CryptoBilis in October. Its website briefly served bad code from a partner in November.', ver='the newest release',
  more='', site=('https://onekey.so', 'OneKey’s site'), src=('https://onekey.so/blog/en/updates/cryptobilis-incident-free-onekey-replacement-and-reseller-review/', 'OneKey’s reseller notice'), cols=['$79', 'USB', 'Yes', 'Not confirmed', 'Partly open']),
 dict(n='Coldcard Q and Mk5', k='keys', p=[6, 20, 20, 8, 4], price='From $269', tag='Experts only', f='nocable iphone chip', warn=1,
  one='The strongest feature set here, and the worst failure of 2026.',
  good='Two security chips, no cable needed, and every advanced option there is. It now makes you add your own randomness, and an outside review of the fix has been published.',
  bad='From 2021 to July 2026 its software made keys that could be guessed. Thieves took at least 1,778 bitcoin. That’s hard to come back from in one year.',
  rec='Fixed on July 31. The fix protects new keys only. Old ones must be replaced.', ver='5.6.3 (Mk4, Mk5) or 1.5.3Q (Q), then a brand-new seed',
  more='Q ($369) has a keyboard and QR scanner. Mk5 is $269.', site=('https://store.coinkite.com/store/coldcard', 'Coinkite’s store'), src=('https://coldcard.com/security/status', 'Coldcard’s security status'), cols=['$269 to $369', 'QR (Q only), SD card, NFC, USB', 'Two', 'Yes', 'Public, with limits']),
 ],
 off=[('Ledger', 'Its main software is closed. In December 2026 it fixed a flaw that could give away keys for some Taproot accounts. Spy chips were also found in devices from resellers, with losses estimated near $90 million.', 'https://www.ledger.com/blog-os-randomness-signatures-technical-report'),
      ('Tangem', 'The cards have no screen, so you can’t check where money is going except on your phone.', 'https://donjon.ledger.com/blog/bypassing-tangem-card-security-with-laser-attack/'),
      ('Keystone', 'An October 2026 breach exposed the secret it uses to prove a device is genuine. It’s destroying 18,835 unsold units.', 'https://bitcoinerreviews.com/security-incidents'),
      ('Ellipal', 'Closed code, and built for thousands of coins.', 'https://www.nordiccrypto.io/pages/compare-hardware-wallets'),
      ('SafePal', 'No bitcoin-only option, only partly open, and a breach exposed nearly 40,000 customers’ home addresses.', 'https://www.bitcoin.com/wallets/hardware/'),
      ('Cypherock X1', 'Good open design that splits your key across cards, but it has no bitcoin-only version.', 'https://walletinsights.io/en/hardware-wallets/cypherock-x1/')],
 later='Not reviewed yet: D’CENT, NGRAVE, KeepKey and Tapsigner.',
)

DW = dict(
 slug='desktop-wallets', other='hardware-wallets',
 crit=[('Track record', 30), ('Code you can check', 25), ('Control and privacy', 20), ('Ease of use', 15), ('Works with hardware wallets', 10)],
 presets=[('Our ranking', [1, 1, 1, 1, 1]), ('Easiest', [.5, .4, .4, 4, .6]), ('Most private', [.6, .7, 3, .2, .4]), ('For a hardware wallet', [.7, .6, .6, .8, 4])],
 filters=[('begin', 'Good for beginners'), ('multi', 'Shared or multisig'), ('ln', 'Has Lightning'), ('node', 'Uses your own node'), ('heir', 'Built for inheritance')],
 cols=['Newest version seen', 'Multisig', 'Your own node', 'Hardware wallets', 'Code'],
 items=[
 dict(n='Sparrow', k='coins', p=[27, 24, 19, 11, 10], price='Free', tag='Best overall', f='multi node',
  one='Shows you everything a payment does before you send it, and works with nearly every device.',
  good='Full control over which coins you spend and what fee you pay. It pairs by cable, QR code or file, and connects to your own node.',
  bad='One developer writes it, and no outside audit has been published. New users may find it busy.',
  rec='August’s big security update came from the developer’s own review. No known break-ins.',
  more='Desktop only. Any “Sparrow” in a phone app store is fake, and one stole about $1.8 million in 2025.', site=('https://sparrowwallet.com/download/', 'sparrowwallet.com'), src=('https://tech.yahoo.com/cybersecurity/articles/bitcoin-privacy-wallet-sparrow-issues-213605341.html', 'Report on the August update'), cols=['2.5.7', 'Yes', 'Yes', 'Most brands', 'Open']),
 dict(n='Liana', k='clock', p=[23, 24, 17, 10, 9], price='Free', tag='Best for inheritance', f='multi node heir',
  one='Adds a backup key that only works after your coins sit still for a time you choose.',
  good='If you die or lose your main key, the backup key wakes up on its own. No company is needed, because the bitcoin network enforces the wait.',
  bad='You need to move your coins now and then to reset the clock. You also have to keep the wallet file with your seed.',
  rec='October’s version 16 included a security fix for people using someone else’s server.',
  more='', site=('https://wizardsardine.com/liana/', 'Liana’s site'), src=('https://github.com/wizardsardine/liana/releases/tag/v16.0', 'Version 16 notes'), cols=['16.0', 'Yes', 'Yes', 'Several brands', 'Open']),
 dict(n='Electrum', k='bolt', p=[22, 24, 17, 10, 9], price='Free', tag='Best with Lightning', f='multi node ln',
  one='Fast, light and around since 2011. The rare desktop wallet with Lightning built in.',
  good='Opens in seconds without downloading the blockchain. Fifteen years of use have tested it hard.',
  bad='It looks its age. By default it asks public servers for your balance, and fake copies are a long-running problem.',
  rec='October fixed a serious bug where a bad server could trick you into paying again.',
  more='', site=('https://electrum.org', 'electrum.org'), src=('https://github.com/spesmilo/electrum/blob/master/RELEASE-NOTES', 'Release notes'), cols=['4.9.0', 'Yes', 'With extra setup', 'Several brands', 'Open']),
 dict(n='Nunchuk', k='multi', p=[23, 19, 17, 11, 10], price='Free, paid extras', tag='Best for sharing', f='multi node heir',
  one='Made for wallets that need more than one person, or more than one device, to spend.',
  good='Couples and families can each hold a key. It runs on phones too, and works with most devices.',
  bad='The apps are open, but the server that syncs shared wallets isn’t. Inheritance and assisted plans cost money.',
  rec='We found no reported break-ins.',
  more='', site=('https://nunchuk.io', 'nunchuk.io'), src=('https://github.com/nunchuk-io/nunchuk-desktop', 'Nunchuk on GitHub'), cols=['2.9.7', 'Yes', 'Yes', 'Most brands', 'Apps open, server closed']),
 dict(n='Bitcoin Core', k='node', p=[26, 25, 18, 6, 4], price='Free', tag='Trusts nobody', f='multi node',
  one='The software that runs most of the network, with a plain wallet inside.',
  good='It checks every bitcoin payment ever made for itself, so nobody else can lie to you or see your balance.',
  bad='The first run downloads about 600 GB. You can keep as little as 10 GB of it. The wallet is basic.',
  rec='January: versions 30.0 and 30.1 could delete old wallet files during an upgrade, fixed in 30.2. November: a researcher showed a cheap way to link a stuck payment to your internet address. We found no released fix yet.',
  more='', site=('https://bitcoincore.org/en/download/', 'bitcoincore.org'), src=('https://bitcoincore.org/en/2026/01/05/wallet-migration-bug/', 'January warning'), cols=['32.1', 'For experts', 'It is one', 'For experts', 'Open']),
 dict(n='Bitcoin Safe', k='shield', p=[20, 23, 16, 12, 7], price='Free', tag='Best guided setup', f='begin multi node',
  one='Walks you through a hardware wallet setup and prints your backup sheets.',
  good='Built around keeping keys off the computer. The step-by-step setup suits a first serious savings wallet.',
  bad='It’s younger and less widely used than the names above.',
  rec='We found no reported break-ins, but it has a shorter history to judge.',
  more='', site=('https://bitcoin-safe.org', 'bitcoin-safe.org'), src=('https://github.com/andreasgriffin/bitcoin-safe', 'Bitcoin Safe on GitHub'), cols=['2.4.1', 'Yes', 'Yes', 'Several brands', 'Open']),
 dict(n='Specter Desktop', k='plug', p=[22, 23, 16, 6, 9], price='Free', tag='', f='multi node',
  one='Turns your own node and a few hardware wallets into a vault.',
  good='Keys stay on your devices, and your node does the looking up. It even warns owners of affected Coldcards.',
  bad='It needs a node to be worth using, and setup takes patience.',
  rec='Active again, with regular releases through December.',
  more='', site=('https://github.com/cryptoadvance/specter-desktop', 'Specter on GitHub'), src=('https://github.com/cryptoadvance/specter-desktop/releases/tag/v2.5.0', 'Latest release notes'), cols=['2.5.0', 'Yes', 'Needed', 'Many brands', 'Open']),
 dict(n='Wasabi', k='mix', p=[21, 24, 19, 8, 3], price='Free', tag='Best for privacy', f='node',
  one='Mixes your coins with other people’s, so a payment is harder to trace back to you.',
  good='Everything runs over Tor. Mixing happens without handing your coins to anyone.',
  bad='The company that ran the mixing service quit in 2024. Now you choose an independent one yourself. Some exchanges question mixed coins.',
  rec='We found no reported break-ins in 2026.',
  more='', site=('https://wasabiwallet.io', 'wasabiwallet.io'), src=('https://github.com/WalletWasabi/WalletWasabi/releases', 'Release notes'), cols=['2.8.5', 'No', 'Yes', 'Several, but not for mixing', 'Open']),
 dict(n='Blockstream app', k='plain', p=[20, 22, 13, 14, 5], price='Free', tag='Easiest to start', f='begin',
  one='The simplest screen on this list, on computers and phones.',
  good='Clean, quick to learn, and the natural partner for a Jade.',
  bad='You get less control over coins and fees. It also holds assets on Liquid, a separate network that was attacked in September 2026. Stick to plain bitcoin.',
  rec='The Liquid theft didn’t touch ordinary bitcoin in the app.',
  more='', site=('https://blockstream.com/app/', 'Blockstream’s site'), src=('https://status.blockstream.com/incidents/b8b719f3-db70-4487-9cff-946e69509228', 'Blockstream’s Liquid notice'), cols=['3.7.0', 'Limited', 'With extra setup', 'Jade', 'Open']),
 ],
 off=[('Kraken', 'It’s an exchange. Kraken holds the keys, so it isn’t your wallet.', 'https://99bitcoins.com/bitcoin-wallet/desktop/'),
      ('Margex', 'It’s a trading site that holds your coins for you.', 'https://99bitcoins.com/bitcoin-wallet/desktop/'),
      ('Zengo', 'Splits the key between you and the company, and covers more than 120 coins.', 'https://99bitcoins.com/bitcoin-wallet/desktop/'),
      ('Ledger’s app', 'Only useful with a Ledger, which we left off the ' + 'hardware list.', 'https://support.ledger.com/article/15158192560157-zd'),
      ('Copay', 'Abandoned. Its own page says it’s no longer maintained.', 'https://github.com/bitpay/wallet'),
      ('Armory', 'The last finished version is from December 2018.', 'https://revain.org/wallets/armory-wallet/'),
      ('Bitcoin Knots', 'Versions since May 9 can follow new rules that split them from the main bitcoin network in August. Use Bitcoin Core.', 'https://www.learnbitcoin.com/glossary/bitcoin-knots')],
 later='Already own a device? Trezor Suite and the BitBoxApp are fine to use with their own hardware. Not reviewed yet: Exodus, BlueWallet for Mac, Stack Wallet and Jam.',
)

# Owners' checkup on the hardware page: (name, level, headline, what to do, link)
CHECK = [
 ('Coldcard', 'red', 'Act today if the seed was made on the device before July 31, 2026', 'Update to 5.6.3 (Mk4, Mk5), 1.5.3Q (Q) or 4.2.0 or later (Mk2, Mk3). Then make a brand-new seed and move your coins to it. Updating alone doesn’t fix an old seed. Seeds made with 50 or more private dice rolls weren’t weakened.', 'https://coldcard.com/security/migrate', 'Coldcard’s move guide'),
 ('Ledger', 'red', 'Act today if you’ve sent from an address starting bc1p', 'If you did that with a Bitcoin app older than 2.6.0, move everything in that account now. Addresses starting bc1q aren’t affected. If you bought from CryptoBilis, don’t set up an unused device, and move any coins to a wallet with a new seed.', 'https://support.ledger.com/article/Do-I-have-a-Taproot-account-How-to-check', 'Ledger’s two-minute check'),
 ('Trezor', 'amber', 'Update to the newest firmware', 'That’s 2.13.2 for the Safe models and Model T, and 1.15.0 for Model One. If you bought it from CryptoBilis, follow Trezor’s steps and move your coins. Everyone else: treat any call, email or letter from “Trezor” as fake, because customer details leaked.', 'https://trezor.io/blog/news/our-cryptobilis-investigation-what-we-found-and-what-weve-changed', 'Trezor’s advice'),
 ('BitBox', 'amber', 'Install the November 2026 “Cresta” update', 'Get it through the BitBoxApp from bitbox.swiss. Your seed is fine and doesn’t need to change.', 'https://blog.bitbox.swiss/en/bitbox-11-2026-cresta-update/', 'BitBox’s notes'),
 ('Jade', 'amber', 'Update to 1.0.42 or later', 'Update only through the Blockstream app. Blockstream has warned about fake update messages.', 'https://github.com/Blockstream/Jade/blob/master/CHANGELOG.md', 'Update history'),
 ('Passport', 'amber', 'Passport Prime: update to KeyOS 1.5.0 or later', 'Most important if you use it in a shared wallet. Foundation says no Passport ever made weak seeds. Update the Envoy phone app too. ' + A('https://github.com/Foundation-Devices/envoy/releases/tag/2.4.0-beta1', 'Version 2.4.0') + ' stops iPhones from saving its share of your Magic Backup to iCloud without encryption. It was still in public testing on December 18, 2026, so take it when it reaches the App Store.', 'https://foundation.xyz/blog/keyos-version-1-4-0-is-now-available', 'Foundation’s notes'),
 ('SeedSigner', 'amber', 'Update to 0.8.8 or later', 'Older versions could show the wrong details for a payment. Your seed doesn’t need to change.', 'https://github.com/SeedSigner/seedsigner/releases/tag/0.8.8', 'Release notes'),
 ('Keystone', 'amber', 'Don’t rely on the “genuine device” check', 'The secret behind that check was exposed in October 2026. Buyer details leaked too, so ignore anyone who contacts you about your device.', 'https://bitcoinerreviews.com/security-incidents', 'Independent tracker'),
 ('Tangem', 'ok', 'Keep the card out of other people’s hands', 'A lab broke the card’s password in July 2026, but it needs your card and very costly equipment.', 'https://donjon.ledger.com/blog/bypassing-tangem-card-security-with-laser-attack/', 'The research'),
 ('Another brand', 'ok', 'Update it, then check the maker’s site', 'Type the maker’s address in yourself. Look for a page called “security” or “release notes.” Never type your seed words into a computer or phone.', '/scams.html', 'Common wallet scams'),
]

def row(i, it, cfg):
    tot = sum(it['p'])
    seg = ''.join(f'<i style="--w:{p}" data-c="{j}"></i>' for j, p in enumerate(it['p']))
    label = ', '.join(f'{c} {p} of {m}' for (c, m), p in zip(cfg['crit'], it['p']))
    pts = ''.join(f'<li><span>{c}</span><b>{p}<small>/{m}</small></b></li>' for (c, m), p in zip(cfg['crit'], it['p']))
    more = f'<p>{it["more"]}</p>' if it['more'] else ''
    ver = f'<div><dt>Update to</dt><dd>{it["ver"][0].upper() + it["ver"][1:]}</dd></div>' if it.get('ver') else ''
    tag = f'<em class="wl-tag{" warn" if it.get("warn") else ""}">{it["tag"]}</em>' if it['tag'] else ''
    return (f'<li class="wl-r" data-p="{",".join(map(str, it["p"]))}" data-f="{it["f"]}"><details><summary>'
      f'<span class="wl-n">{i}</span>{dev(it["k"])}<span class="wl-t"><span class="wl-h"><b>{it["n"]}</b>{tag}</span><span class="wl-o">{it["one"]}</span></span>'
      f'<span class="wl-pr">{it["price"]}</span><span class="wl-sc"><strong>{tot}</strong><span class="wl-bar" role="img" aria-label="{label}">{seg}</span></span>'
      '<svg class="wl-v" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>'
      f'<div class="wl-b"><dl><div><dt>Why it’s good</dt><dd>{it["good"]}</dd></div><div><dt>The catch</dt><dd>{it["bad"]}</dd></div><div><dt>What happened in 2026</dt><dd>{it["rec"]}</dd></div>{ver}</dl>'
      f'<div class="wl-side"><ul>{pts}</ul>{more}<p class="wl-ln">{A(*it["site"])}{A(*it["src"])}</p></div></div></details></li>')

def page(cfg, top, extra, tips, head):
    items = cfg['items']
    assert [sum(i['p']) for i in items] == sorted((sum(i['p']) for i in items), reverse=True), [(i['n'], sum(i['p'])) for i in items]
    assert all(p <= m for i in items for p, (_, m) in zip(i['p'], cfg['crit']))
    pre = ''.join(f'<button type="button" data-w="{",".join(map(str, w))}"{" class=on aria-pressed=true" if not k else " aria-pressed=false"}>{t}</button>' for k, (t, w) in enumerate(cfg['presets']))
    fil = ''.join(f'<button type="button" data-f="{k}" aria-pressed="false">{t}</button>' for k, t in cfg['filters'])
    key = ''.join(f'<li><i data-c="{j}"></i>{c} <b>{m}</b></li>' for j, (c, m) in enumerate(cfg['crit']))
    tbl = '<tr><th>Wallet</th>' + ''.join(f'<th>{c}</th>' for c in cfg['cols']) + '</tr>'
    body = ''.join(f'<tr><td><b>{i["n"]}</b></td>' + ''.join(f'<td data-l="{c}">{v}</td>' for c, v in zip(cfg['cols'], i['cols'])) + '</tr>' for i in items)
    off = ''.join(f'<div><dt>{n}</dt><dd>{t} {A(u, "Source")}</dd></div>' for n, t, u in cfg['off'])
    is_hw = cfg is HW
    how = ('We read each maker’s own shop, update notes and security notices, plus independent trackers. We haven’t taken the devices apart or lab-tested them. The points are our judgment, and a gap of two or three is close to a tie.' if is_hw else
           'We read each project’s own site, release notes and security notices, plus independent reviews. We haven’t audited the code. The points are our judgment, and a gap of two or three is close to a tie.')
    return head + f'''---
{top}
<section class="pg wl-list" id="ranking"><div class="wrap"><div class="wl-lh"><div><h2>{'The top ten' if is_hw else 'The top nine'}</h2><p class="wl-sub">Tap one for the good, the catch and its 2026 record. Checked {CHECKED}.</p></div>
<div class="wl-ct"><div class="wl-seg" id="wlP" role="group" aria-label="What matters most to you">{pre}</div><div class="wl-f" id="wlF" role="group" aria-label="Filter">{fil}</div></div></div>
<ol class="wl-ol" id="wlL">{''.join(row(i + 1, it, cfg) for i, it in enumerate(items))}</ol><p id="wlM" class="wl-none" role="status"></p>
<div class="wl-key"><h3>How the 100 points work</h3><ul>{key}</ul><p>{how} Nobody paid to be here, and no link earns us anything.{' Drawings show the kind of device, not the exact product.' if is_hw else ''}</p></div></div></section>
{extra}
<section class="pg" id="compare"><div class="wrap"><h2>Side by side</h2><div class="wl-tw"><table class="wl-tb"><thead>{tbl}</thead><tbody>{body}</tbody></table></div><p class="wl-src">{'List prices in US dollars before sales or shipping. Kit prices are rough costs for the parts.' if is_hw else 'Versions move fast. Always take the newest one from the official site.'}</p></div></section>
<section class="pg wl-off" id="left-off"><div class="wrap"><h2>Left off, and why</h2><dl>{off}</dl><p class="wl-src">{cfg['later']} Spotted a mistake? <a href="https://github.com/dynastyowl/blockworx/issues/new" rel="noopener">Tell us</a>.</p></div></section>
{tips}'''

LOCK = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="12" r="4"/><path d="M12 12h9M18 12v4M15 12v3"/></svg>'
sim = f'''<section class="wl-sim" id="try-it"><div class="wrap"><div class="wl-sh"><h2>Why the little screen matters</h2><p id="sgAsk" role="status">Your computer has a virus. Can you still pay safely?</p></div>
<div class="sg" id="sg"><div class="sg-pc"><p class="sg-lb">Your computer <span>online</span></p><div class="sg-win"><p>Pay <b id="sgAmt">0.0500</b> BTC to <b id="sgWho">Dana</b></p><code id="sgA"></code></div><i class="sg-foot"></i></div>
<div class="sg-w" aria-hidden="true"><i></i><b></b></div>
<div class="sg-dv"><p class="sg-lb">Hardware wallet <span>offline</span></p><div class="sg-scr"><p>Really send to</p><code id="sgB"></code></div><div class="sg-bt"><button type="button" id="sgNo">Reject</button><button type="button" id="sgYes">Approve</button></div><p class="sg-key">{LOCK}Your key never leaves</p></div></div>
<div class="sg-out"><p id="sgMsg" role="status">Compare the two addresses, then approve or reject.</p><button type="button" id="sgNext" hidden>Next payment</button></div></div></section>'''
chk = '<section class="wl-ck" id="already-own-one"><div class="wrap"><div><h2>Already own one?</h2><p>Several popular wallets needed action from their owners in 2026. Pick yours.</p><div class="wl-ckb" id="ckB" role="group" aria-label="Your wallet">' + ''.join(f'<button type="button" aria-pressed="{"true" if not i else "false"}" aria-controls="ck{i}">{c[0]}</button>' for i, c in enumerate(CHECK)) + '</div></div><div class="wl-cko">' + ''.join(f'<article id="ck{i}" class="{c[1]}"{"" if not i else " hidden"}><p class="wl-lv">{dict(red="Check this now", amber="Update needed", ok="No urgent action")[c[1]]}</p><h3>{c[0]}: {c[2][0].lower() + c[2][1:] if c[0] not in ("Passport",) else c[2]}</h3><p>{c[3]}</p><p>{A(c[4], c[5])}</p></article>' for i, c in enumerate(CHECK)) + '</div></div></section>'
tips_h = f'''<section class="pg wl-tips" id="before-you-buy"><div class="wrap"><h2>Before you buy</h2><div class="wl-t4">
<div><h3>Buy from the maker</h3><p>The spy chips found in 2026 came in devices from resellers. Skip marketplaces, used devices and deals that look too good.</p></div>
<div><h3>Let the device pick the words</h3><p>If a seed phrase comes printed in the box, it’s a trap. Send it back.</p></div>
<div><h3>Add your own dice</h3><p>If your wallet lets you roll dice for the seed, do it. Coldcard seeds made with 50 or more rolls weren’t weakened.</p></div>
<div><h3>For big savings, mix brands</h3><p>With three keys from three makers, any two can spend, and one bad company can’t sink you. {A('/custody.html', 'How that works')}</p></div></div>
<p class="wl-next">{A('/desktop-wallets.html', 'Next: the app to use it with →')}</p><p class="wl-src">General education, not security or financial advice.</p></div></section>'''

node = lambda c, ic, t, s, i: f'<div class="ds-n {c}"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{ic}"/></svg><b id="{i}">{t}</b><span id="{i}S">{s}</span></div>'
desk = '''<section class="wl-sim" id="try-it"><div class="wrap"><div class="wl-sh"><h2>Two choices decide how safe it is</h2><p>The app matters less than where your keys live and who it asks for your balance. Flip both.</p></div>
<div class="ds" id="ds">''' + node('ds-k', 'M8 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h9M18 12v4M15 12v3', 'Keys', 'On this computer', 'dsK') + '<i class="ds-l l1" aria-hidden="true"></i>' + node('ds-a', 'M3 5h18v12H3zM8 21h8M12 17v4', 'Wallet app', 'On your computer', 'dsA') + '<i class="ds-l l2" aria-hidden="true"></i>' + node('ds-s', 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01', 'Blockchain', 'A stranger’s server', 'dsV') + '''</div>
<div class="ds-c"><div class="wl-seg" id="dsKeys" role="group" aria-label="Where your keys live"><button type="button" class="on" aria-pressed="true">Keys on the computer</button><button type="button" aria-pressed="false">Keys on a hardware wallet</button></div><div class="wl-seg" id="dsNode" role="group" aria-label="Who the app asks"><button type="button" class="on" aria-pressed="true">Public server</button><button type="button" aria-pressed="false">Your own node</button></div></div>
<div class="ds-r" role="status"><p id="dsR1"></p><p id="dsR2"></p></div></div></section>'''
tips_d = f'''<section class="pg wl-tips" id="before-you-install"><div class="wrap"><h2>Before you install</h2><div class="wl-t4">
<div><h3>Type the address yourself</h3><p>Fake wallets buy search ads. Use the links on this page or type the site in by hand.</p></div>
<div><h3>Check the download</h3><p>Good wallets publish a signature that proves the file is real. Sparrow can check the next update for you.</p></div>
<div><h3>Keep savings off the computer</h3><p>A desktop wallet alone is fine for small amounts. For savings, pair it with {A('/hardware-wallets.html', 'a hardware wallet')}.</p></div>
<div><h3>Test the backup first</h3><p>Send a few dollars, delete the wallet, and restore it from your seed. Then move the rest. {A('/custody.html', 'Step by step')}</p></div></div>
<p class="wl-next">{A('/hardware-wallets.html', 'Next: pick a hardware wallet →')}</p><p class="wl-src">General education, not security or financial advice.</p></div></section>'''
hd = lambda t, d, h, l, og: f'title: {t}\ndescription: {d}\nh1: {h}\nlede: {l}\nog: {og}\ncss: wallets.css\njs: wallets.js\n'
out = {
 HW['slug']: page(HW, sim, chk, tips_h, hd('Best bitcoin hardware wallets, ranked | Keys and Bones', 'Ten bitcoin hardware wallets ranked on their security record, open code, protection, ease and price, with the 2026 hacks and fixes taken into account.', 'Bitcoin hardware wallets, ranked', '2026 was a rough year for these devices. Here’s who still deserves your trust.', 'og-hardware-wallets.png')),
 DW['slug']: page(DW, desk, '', tips_d, hd('Best bitcoin desktop wallets, ranked | Keys and Bones', 'Nine bitcoin wallets for Windows, Mac and Linux, ranked on track record, open code, privacy and ease, plus the popular names that aren’t really wallets.', 'Bitcoin desktop wallets, ranked', 'Free apps for Windows, Mac and Linux that leave you holding the keys.', 'og-desktop-wallets.png')),
}
for k, v in out.items():
    open(f'{ROOT}/pages/{k}.html', 'w').write(v)
    print(k, len(v))
