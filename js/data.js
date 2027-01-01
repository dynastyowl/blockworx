// Static reference data for Keys and Bones. Historical figures are approximate.
// Update yearly averages and the quarterly series once a year (or swap in a cached feed).
window.BW = {
  // Approximate quarter-end BTC/USD closes, Q1 2013 through Q4 2025
  quarters: [93,97,133,732,458,640,386,320,244,263,236,430,416,673,609,963,1071,2480,4338,13860,6926,6404,6626,3742,4105,10817,8293,7193,6438,9137,10784,28990,58800,35040,43790,46306,45538,19785,19431,16547,28478,30477,26967,42265,71333,62678,63329,93429,82548,107135,114000,87500],
  firstQuarterYear: 2013,
  // Approximate prices before 2013: first exchange price (Jul 2010), then quarter-end closes
  early: [['2010-07-17',0.05],['2010-09-30',0.06],['2010-12-31',0.30],['2011-03-31',0.79],['2011-06-30',16.1],['2011-09-30',5.14],['2011-12-31',4.72],['2012-03-31',4.92],['2012-06-30',6.70],['2012-09-30',12.4],['2012-12-31',13.45]],
  // Approximate daily closes at major cycle peaks and lows, so the long-term chart shows the real highs
  turns: [['2013-12-04',1150],['2015-01-14',178],['2017-12-17',19140],['2018-12-15',3240],['2020-03-12',4970],['2021-11-08',67550],['2022-11-21',15780],['2024-03-13',73100],['2024-12-17',106100],['2025-10-06',124700]],
  halvings: [['2012-11-28','1st halving'],['2016-07-09','2nd halving'],['2020-05-11','3rd halving'],['2024-04-20','4th halving']],
  // Approximate yearly average BTC/USD
  yearAvg: {2015:272,2016:568,2017:4000,2018:7500,2019:7400,2020:11100,2021:47400,2022:28200,2023:28800,2024:65600,2025:101000},
  // Everyday items, approximate US national average prices
  itemYears: [2015,2018,2021,2024,2025],
  items: {
    'Gallon of gas': [2.45,2.72,3.01,3.30,3.10],
    'Big Mac': [4.79,5.28,5.65,5.69,5.79],
    'Dozen eggs': [2.00,1.60,1.67,3.00,4.50],
    'Median US home': [296000,326000,397000,420000,410000]
  },
  // Notable blocks
  blocks: [
    [0,'Jan 3, 2009','The genesis block','Satoshi mined the first block and embedded a newspaper headline about bank bailouts in it, a timestamp and a statement of purpose in one line.'],
    [170,'Jan 12, 2009','First person-to-person payment','Satoshi sent 10 BTC to Hal Finney, the first bitcoin transaction between two people.'],
    [57043,'May 22, 2010','Pizza day','Laszlo Hanyecz paid 10,000 BTC for two pizzas, the first well-known purchase of real goods with bitcoin.'],
    [74638,'Aug 15, 2010','The overflow bug','A bug let a transaction create over 184 billion BTC. It was caught and fixed within hours, and the chain was rolled back.'],
    [210000,'Nov 28, 2012','First halving','The block reward dropped from 50 to 25 BTC.'],
    [420000,'Jul 9, 2016','Second halving','The reward fell to 12.5 BTC.'],
    [481824,'Aug 24, 2017','SegWit activates','Segregated Witness went live after a long fight over how to scale Bitcoin.'],
    [630000,'May 11, 2020','Third halving','The reward fell to 6.25 BTC as the world shut down for COVID.'],
    [709632,'Nov 14, 2021','Taproot activates','The first major upgrade since SegWit, improving privacy and script flexibility.'],
    [840000,'Apr 20, 2024','Fourth halving','The reward fell to 3.125 BTC.']
  ],
  nextHalving: 1050000,
  // Prediction scorecard. Every call links to a public source.
  // dir: 'above' = BTC must trade at or above target by the deadline; 'below' = at or below.
  // result: set for calls graded by hand ('hit'/'miss'); leave out to let the site grade it automatically.
  // Dates are YYYY-MM-DD. "madeLabel" is what the page shows when the exact day is not known.
  calls: [
    {who:'John McAfee', claim:'$1,000,000 by the end of 2020', dir:'above', target:1000000, made:'2017-11-29', deadline:'2020-12-31', result:'miss', evidence:'2020 high was about $29,300.', src:'https://cointelegraph.com/news/john-mcafee-doubles-down-predicts-1-mln-btc-bets-his-dk-on-it', srcName:'Cointelegraph'},
    {who:'Tim Draper', claim:'$250,000 by 2022', dir:'above', target:250000, made:'2018-04-13', deadline:'2022-12-31', result:'miss', evidence:'Peak before the deadline was about $69,000 (Nov 2021). He later hedged to "maybe Q1 2023"; it missed that too.', src:'https://fortune.com/2018/04/13/tim-draper-bitcoin-price-prediction-tesla-skype-dfj/', srcName:'Fortune'},
    {who:'PlanB', claim:'$100,000 by December 2021 (stock-to-flow)', dir:'above', target:100000, made:'2020-11-08', deadline:'2021-12-31', result:'miss', evidence:'Peaked at about $69,000 in Nov 2021.', src:'https://cointelegraph.com/markets/s2f-creator-has-no-doubt-bitcoin-will-hit-100k-by-december-2021', srcName:'Cointelegraph'},
    {who:'Standard Chartered (Robertsen)', claim:'Could fall to $5,000 in 2023', dir:'below', target:5000, made:'2022-12-15', madeLabel:'Dec 2022', deadline:'2023-12-31', result:'miss', evidence:'2023 low was about $16,500. BTC ended the year above $42,000.', src:'https://www.theblock.co/post/227935/crypto-winter-bitcoin-price-standard-chartered', srcName:'The Block'},
    {who:'Standard Chartered (Kendrick)', claim:'$100,000 by the end of 2024', dir:'above', target:100000, made:'2023-04-24', deadline:'2024-12-31', result:'hit', evidence:'BTC first traded above $100,000 on Dec 5, 2024.', src:'https://www.cnbc.com/2023/04/24/bitcoin-btc-price-could-hit-100000-by-end-2024-standard-chartered.html', srcName:'CNBC'},
    {who:'Standard Chartered (Kendrick)', claim:'$120,000 by the end of 2024', dir:'above', target:120000, made:'2023-07-10', madeLabel:'Jul 2023', deadline:'2024-12-31', result:'miss', evidence:'2024 high was about $108,000 (Dec 2024).', src:'https://www.thenews.com.pk/latest/1089096-bitcoins-value-can-shoot-past-100000-standard-chartered', srcName:'The News (Reuters)'},
    {who:'Pantera Capital', claim:'$117,482 by Aug 11, 2025', dir:'above', target:117482, made:'2022-11-15', madeLabel:'Nov 2022', deadline:'2025-08-11', result:'hit', evidence:'BTC closed above $119,000 on Aug 11, 2025.', src:'https://cointelegraph.com/news/pantera-bitcoin-halving-prediction-2025-accuracy', srcName:'Cointelegraph'},
    {who:'Bernstein', claim:'$200,000 by the end of 2025', dir:'above', target:200000, made:'2024-06-14', deadline:'2025-12-31', result:'miss', evidence:'2025 high was about $125,000 (Oct 2025).', src:'https://www.theblock.co/post/300138/bernstein-bitcoin-price-target-2025', srcName:'The Block'},
    {who:'Tom Lee', claim:'$250,000 within 12 months (by end of 2025)', dir:'above', target:250000, made:'2024-11-29', deadline:'2025-12-31', result:'miss', evidence:'2025 high was about $125,000 (Oct 2025).', src:'https://cointelegraph.com/markets/bitcoin-fund-6-figure-btc-price-250k-in-2025', srcName:'Cointelegraph'},
    {who:'Standard Chartered (Kendrick)', claim:'$200,000 by the end of 2025', dir:'above', target:200000, made:'2024-12-10', madeLabel:'Dec 2024', deadline:'2025-12-31', result:'miss', evidence:'2025 high was about $125,000 (Oct 2025).', src:'https://www.theblock.co/post/360731/standard-chartered-corporate-bicoin', srcName:'The Block'},
    {who:'Bernstein', claim:'$150,000 by the end of 2026', dir:'above', target:150000, made:'2026-03-24', deadline:'2026-12-31', src:'https://finance.yahoo.com/markets/crypto/articles/5-star-analyst-sets-massive-221000851.html', srcName:'Yahoo Finance'},
    {who:'ARK Invest', claim:'$1.2 million by the end of 2030 (base case)', dir:'above', target:1200000, made:'2025-04-24', deadline:'2030-12-31', src:'https://cointelegraph.com/news/ark-invest-predicts-bitcoin-could-rise-to-over-2-million-by-2030', srcName:'Cointelegraph'},
    {who:'Michael Saylor', claim:'$13 million by 2045', dir:'above', target:13000000, made:'2024-07-26', deadline:'2045-12-31', src:'https://www.coindesk.com/markets/2024/07/26/bitcoin-to-account-for-7-of-global-wealth-be-worth-13m-in-21-years-michael-saylor', srcName:'CoinDesk'}
  ],
  // All-time high known up to "through". Used when grading open bullish calls made before that date
  // (valid while every such call was made before the high itself). Later prices come from Coinbase daily candles.
  known: {through:'2025-12-31', high:126000},
  checklist: [
    'Hardware wallet stored somewhere secure that your spouse or trusted person can find',
    'Seed phrase backed up on metal, kept separate from the wallet',
    'Written instructions for your next of kin, without the seed itself',
    'Exchange accounts: 2FA backup codes stored safely',
    'Decide whether exchange balances should move to self-custody first',
    'Power of attorney covers digital assets if you want it to',
    'Tell one trusted person the plan exists'
  ]
};
