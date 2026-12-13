// Static reference data for Blockworx. Historical figures are approximate.
// Update yearly averages and the quarterly series once a year (or swap in a cached feed).
window.BW = {
  // Approximate quarter-end BTC/USD closes, Q1 2013 through Q4 2025
  quarters: [93,97,133,732,458,640,386,320,244,263,236,430,416,673,609,963,1071,2480,4338,13860,6926,6404,6626,3742,4105,10817,8293,7193,6438,9137,10784,28990,58800,35040,43790,46306,45538,19785,19431,16547,28478,30477,26967,42265,71333,62678,63329,93429,82548,107135,114000,87500],
  firstQuarterYear: 2013,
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
  // Prediction scorecard. SAMPLE entries with placeholder names until real, sourced calls are added.
  // Format: [caller, prediction, deadline, result ('hit'|'miss'|'open'), source URL or '']
  calls: [
    ['Analyst A','BTC above $100,000','Dec 2021','miss',''],
    ['Analyst A','BTC above $100,000','Dec 2024','hit',''],
    ['Fund manager B','BTC goes to zero','Dec 2020','miss',''],
    ['Economist C','BTC below $10,000','Dec 2023','miss',''],
    ['Podcaster D','BTC above $60,000','Dec 2024','hit',''],
    ['Podcaster D','BTC above $250,000','Dec 2027','open','']
  ],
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
