// Keys and Bones military pay data. Sources: DFAS 2026 basic pay tables (DoD FMR Vol. 7A, Ch. 1),
// DoD BAS rates, IRS Rev. Proc. 2025-32, SSA 2026 wage base, DTMO 2026 CONUS COLA locations.
// Columns are cumulative years of service: <2, over 2, 3, 4, 6, 8 ... 40. A 0 means no rate at that column.
window.BW_PAY = {
  year: 2026,
  cols: [0, 2, 3, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40],
  basic: {
    'E-1': [2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2, 2407.2],
    'E-2': [2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9, 2697.9],
    'E-3': [2836.8, 3015.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0, 3198.0],
    'E-4': [3142.2, 3303.0, 3482.4, 3658.5, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4, 3815.4],
    'E-5': [3342.9, 3598.2, 3775.8, 3946.8, 4110.0, 4299.9, 4395.3, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7, 4421.7],
    'E-6': [3401.1, 3743.1, 3908.1, 4068.9, 4235.7, 4612.8, 4759.5, 5043.3, 5130.3, 5193.6, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7, 5267.7],
    'E-7': [3932.1, 4291.5, 4456.2, 4673.1, 4843.8, 5135.7, 5300.4, 5591.7, 5835.0, 6000.9, 6177.3, 6245.7, 6475.2, 6598.2, 7067.4, 7067.4, 7067.4, 7067.4, 7067.4, 7067.4, 7067.4, 7067.4],
    'E-8': [0, 0, 0, 0, 0, 5656.5, 5907.0, 6061.8, 6247.2, 6448.2, 6811.2, 6995.4, 7308.3, 7481.7, 7908.9, 7908.9, 8067.3, 8067.3, 8067.3, 8067.3, 8067.3, 8067.3],
    'E-9': [0, 0, 0, 0, 0, 0, 6910.2, 7066.5, 7263.6, 7496.1, 7730.7, 8105.1, 8423.1, 8756.7, 9267.9, 9267.9, 9730.2, 9730.2, 10217.4, 10217.4, 10729.2, 10729.2],
    'W-1': [4056.6, 4493.7, 4611.0, 4859.1, 5152.2, 5584.2, 5786.1, 6069.3, 6346.5, 6564.9, 6766.2, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1, 7010.1],
    'W-2': [4621.8, 5058.9, 5193.3, 5286.0, 5585.4, 6051.0, 6282.6, 6509.4, 6787.5, 7005.0, 7201.5, 7437.0, 7591.5, 7714.2, 7714.2, 7714.2, 7714.2, 7714.2, 7714.2, 7714.2, 7714.2, 7714.2],
    'W-3': [5223.3, 5440.5, 5664.3, 5736.9, 5970.9, 6431.1, 6910.5, 7136.4, 7397.7, 7665.9, 8150.4, 8476.5, 8671.8, 8879.7, 9162.6, 9162.6, 9162.6, 9162.6, 9162.6, 9162.6, 9162.6, 9162.6],
    'W-4': [5719.8, 6152.1, 6328.5, 6502.2, 6801.9, 7098.0, 7398.0, 7848.3, 8243.7, 8619.9, 8928.6, 9228.9, 9669.6, 10032.0, 10445.4, 10445.4, 10653.6, 10653.6, 10653.6, 10653.6, 10653.6, 10653.6],
    'W-5': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10169.7, 10685.7, 11070.3, 11495.1, 11495.1, 12070.8, 12070.8, 12673.5, 12673.5, 13308.3, 13308.3],
    'O-1E': [0, 0, 0, 5222.4, 5576.7, 5783.1, 5993.7, 6200.7, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5, 6484.5],
    'O-2E': [0, 0, 0, 6484.5, 6617.7, 6828.0, 7183.8, 7458.9, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5, 7663.5],
    'O-3E': [0, 0, 0, 7382.7, 7737.0, 8125.5, 8375.7, 8788.2, 9137.1, 9336.9, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6, 9609.6],
    'O-1': [4150.2, 4320.0, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4, 5222.4],
    'O-2': [4782.0, 5446.2, 6272.4, 6484.5, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7, 6617.7],
    'O-3': [5534.1, 6273.9, 6770.4, 7382.7, 7737.0, 8125.5, 8375.7, 8788.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2, 9004.2],
    'O-4': [6294.6, 7286.4, 7773.6, 7881.0, 8332.2, 8816.4, 9420.0, 9888.3, 10214.4, 10401.6, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9, 10509.9],
    'O-5': [7295.4, 8218.2, 8787.0, 8894.1, 9249.6, 9461.4, 9928.5, 10271.7, 10715.1, 11391.3, 11713.8, 12032.7, 12394.8, 12394.8, 12394.8, 12394.8, 12394.8, 12394.8, 12394.8, 12394.8, 12394.8, 12394.8],
    'O-6': [8751.3, 9613.8, 10245.0, 10245.0, 10284.3, 10725.0, 10783.5, 10783.5, 11396.4, 12479.7, 13115.4, 13751.1, 14112.9, 14479.2, 15188.7, 15188.7, 15408.3, 15408.3, 15408.3, 15408.3, 15408.3, 15408.3],
    'O-7': [11540.1, 12076.2, 12324.3, 12522.0, 12878.7, 13231.8, 13639.2, 14045.7, 14454.3, 15735.3, 16817.7, 16817.7, 16817.7, 16817.7, 16904.4, 16904.4, 17242.2, 17242.2, 17242.2, 17242.2, 17242.2, 17242.2],
    'O-8': [13888.5, 14343.9, 14645.4, 14729.4, 15106.5, 15735.3, 15882.0, 16479.6, 16651.8, 17166.6, 17911.8, 18598.2, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9],
    'O-9': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9],
    'O-10': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9, 18999.9]
  },
  e1Under4mo: 2225.70,
  capO7up: 18999.90, capO6down: 15408.30,
  bas: {enlisted: 476.95, officer: 328.48},
  // 2027 basic pay is NOT official yet (checked Jan 1, 2027: no pay order, no DFAS table, no defense bill).
  // These are the President's planned raises (House Doc. 119-189, Aug 26, 2026), due Jan 1, 2027. The legal default is 3.6%.
  // When DFAS posts the table: put it in `basic`, move the rest of y2027 up, and drop the "planned" wording
  // in paycalc.js, career.js, pages/career.html and pages/originals.html.
  raise2027: g => /^E-[1-5]$/.test(g) ? 0.07 : /^O-(4|5|6|7|8|9|10)$/.test(g) ? 0.05 : 0.06,
  // Planned 2027 monthly rate, held at the 2026 legal caps because the 2027 caps aren't published.
  plan2027(g, v){
    const cap = /^O-(7|8|9|10)$/.test(g) ? this.capO7up : this.capO6down;
    return Math.min(Math.round(v * (1 + this.raise2027(g)) * 10) / 10, cap);
  },
  grades: ["E-1", "E-2", "E-3", "E-4", "E-5", "E-6", "E-7", "E-8", "E-9", "W-1", "W-2", "W-3", "W-4", "W-5", "O-1E", "O-2E", "O-3E", "O-1", "O-2", "O-3", "O-4", "O-5", "O-6", "O-7", "O-8", "O-9", "O-10"],
  bahIdx: {'E-1':0,'E-2':1,'E-3':2,'E-4':3,'E-5':4,'E-6':5,'E-7':6,'E-8':7,'E-9':8,'W-1':9,'W-2':10,'W-3':11,'W-4':12,'W-5':13,'O-1E':14,'O-2E':15,'O-3E':16,'O-1':17,'O-2':18,'O-3':19,'O-4':20,'O-5':21,'O-6':22,'O-7':23,'O-8':24,'O-9':25,'O-10':26},
  ranks: {
    'Army': [['E-1','Private (PV1)'],['E-2','Private (PV2)'],['E-3','Private First Class'],['E-4','Specialist'],['E-4','Corporal'],['E-5','Sergeant'],['E-6','Staff Sergeant'],['E-7','Sergeant First Class'],['E-8','Master Sergeant'],['E-8','First Sergeant'],['E-9','Sergeant Major'],['E-9','Command Sergeant Major'],['W-1','Warrant Officer 1'],['W-2','Chief Warrant Officer 2'],['W-3','Chief Warrant Officer 3'],['W-4','Chief Warrant Officer 4'],['W-5','Chief Warrant Officer 5'],['O-1','Second Lieutenant'],['O-2','First Lieutenant'],['O-3','Captain'],['O-1E','Second Lieutenant (prior enlisted)'],['O-2E','First Lieutenant (prior enlisted)'],['O-3E','Captain (prior enlisted)'],['O-4','Major'],['O-5','Lieutenant Colonel'],['O-6','Colonel'],['O-7','Brigadier General'],['O-8','Major General'],['O-9','Lieutenant General'],['O-10','General']],
    'Marine Corps': [['E-1','Private'],['E-2','Private First Class'],['E-3','Lance Corporal'],['E-4','Corporal'],['E-5','Sergeant'],['E-6','Staff Sergeant'],['E-7','Gunnery Sergeant'],['E-8','Master Sergeant'],['E-8','First Sergeant'],['E-9','Master Gunnery Sergeant'],['E-9','Sergeant Major'],['W-1','Warrant Officer'],['W-2','Chief Warrant Officer 2'],['W-3','Chief Warrant Officer 3'],['W-4','Chief Warrant Officer 4'],['W-5','Chief Warrant Officer 5'],['O-1','Second Lieutenant'],['O-2','First Lieutenant'],['O-3','Captain'],['O-1E','Second Lieutenant (prior enlisted)'],['O-2E','First Lieutenant (prior enlisted)'],['O-3E','Captain (prior enlisted)'],['O-4','Major'],['O-5','Lieutenant Colonel'],['O-6','Colonel'],['O-7','Brigadier General'],['O-8','Major General'],['O-9','Lieutenant General'],['O-10','General']],
    'Navy': [['E-1','Seaman Recruit'],['E-2','Seaman Apprentice'],['E-3','Seaman'],['E-4','Petty Officer Third Class'],['E-5','Petty Officer Second Class'],['E-6','Petty Officer First Class'],['E-7','Chief Petty Officer'],['E-8','Senior Chief Petty Officer'],['E-9','Master Chief Petty Officer'],['W-1','Warrant Officer 1'],['W-2','Chief Warrant Officer 2'],['W-3','Chief Warrant Officer 3'],['W-4','Chief Warrant Officer 4'],['W-5','Chief Warrant Officer 5'],['O-1','Ensign'],['O-2','Lieutenant (Junior Grade)'],['O-3','Lieutenant'],['O-1E','Ensign (prior enlisted)'],['O-2E','Lieutenant (Junior Grade) (prior enlisted)'],['O-3E','Lieutenant (prior enlisted)'],['O-4','Lieutenant Commander'],['O-5','Commander'],['O-6','Captain'],['O-7','Rear Admiral (Lower Half)'],['O-8','Rear Admiral'],['O-9','Vice Admiral'],['O-10','Admiral']],
    'Air Force': [['E-1','Airman Basic'],['E-2','Airman'],['E-3','Airman First Class'],['E-4','Senior Airman'],['E-5','Staff Sergeant'],['E-6','Technical Sergeant'],['E-7','Master Sergeant'],['E-8','Senior Master Sergeant'],['E-9','Chief Master Sergeant'],['W-1','Warrant Officer'],['W-2','Chief Warrant Officer 2'],['W-3','Chief Warrant Officer 3'],['W-4','Chief Warrant Officer 4'],['W-5','Chief Warrant Officer 5'],['O-1','Second Lieutenant'],['O-2','First Lieutenant'],['O-3','Captain'],['O-1E','Second Lieutenant (prior enlisted)'],['O-2E','First Lieutenant (prior enlisted)'],['O-3E','Captain (prior enlisted)'],['O-4','Major'],['O-5','Lieutenant Colonel'],['O-6','Colonel'],['O-7','Brigadier General'],['O-8','Major General'],['O-9','Lieutenant General'],['O-10','General']],
    'Space Force': [['E-1','Specialist 1'],['E-2','Specialist 2'],['E-3','Specialist 3'],['E-4','Specialist 4'],['E-5','Sergeant'],['E-6','Technical Sergeant'],['E-7','Master Sergeant'],['E-8','Senior Master Sergeant'],['E-9','Chief Master Sergeant'],['O-1','Second Lieutenant'],['O-2','First Lieutenant'],['O-3','Captain'],['O-1E','Second Lieutenant (prior enlisted)'],['O-2E','First Lieutenant (prior enlisted)'],['O-3E','Captain (prior enlisted)'],['O-4','Major'],['O-5','Lieutenant Colonel'],['O-6','Colonel'],['O-7','Brigadier General'],['O-8','Major General'],['O-9','Lieutenant General'],['O-10','General']],
    'Coast Guard': [['E-1','Seaman Recruit'],['E-2','Seaman Apprentice'],['E-3','Seaman'],['E-4','Petty Officer Third Class'],['E-5','Petty Officer Second Class'],['E-6','Petty Officer First Class'],['E-7','Chief Petty Officer'],['E-8','Senior Chief Petty Officer'],['E-9','Master Chief Petty Officer'],['W-2','Chief Warrant Officer 2'],['W-3','Chief Warrant Officer 3'],['W-4','Chief Warrant Officer 4'],['O-1','Ensign'],['O-2','Lieutenant (Junior Grade)'],['O-3','Lieutenant'],['O-1E','Ensign (prior enlisted)'],['O-2E','Lieutenant (Junior Grade) (prior enlisted)'],['O-3E','Lieutenant (prior enlisted)'],['O-4','Lieutenant Commander'],['O-5','Commander'],['O-6','Captain'],['O-7','Rear Admiral (Lower Half)'],['O-8','Rear Admiral'],['O-9','Vice Admiral'],['O-10','Admiral']]
  },
  tax: {
    std: {single: 16100, mfj: 32200, hoh: 24150},
    brackets: {
      single: [[12400, .10], [50400, .12], [105700, .22], [201775, .24], [256225, .32], [640600, .35], [Infinity, .37]],
      mfj: [[24800, .10], [100800, .12], [211400, .22], [403550, .24], [512450, .32], [768700, .35], [Infinity, .37]],
      hoh: [[17700, .10], [67450, .12], [105700, .22], [201750, .24], [256200, .32], [640600, .35], [Infinity, .37]]
    },
    ctc: 2200, ssRate: .062, ssBase: 184500, medRate: .0145,
    // Combat zone exclusion cap for officers: senior enlisted advisor basic pay + $225 imminent danger pay (DFAS note 2)
    cztOfficerCap: 11166.80 + 225
  },
  // Approximate rate a state applies to taxable military pay. Editable in the calculator.
  // none: no wage income tax. exempt: active-duty pay fully exempt for residents.
  // outside: exempt only while stationed outside the state.
  states: {
    AL:[4.0],AK:['none'],AZ:['exempt'],AR:[3.9],CA:[4.5,'outside'],CO:[4.4],CT:[5.0],DE:[5.0],DC:[6.0],FL:['none'],GA:[5.19],HI:[6.5],ID:[5.3,'outside'],IL:['exempt'],IN:[3.0],IA:['exempt'],KS:[5.2],KY:['exempt'],LA:[3.0],ME:[5.5,'outside'],MD:[4.75],MA:[5.0],MI:['exempt'],MN:['exempt'],MS:[4.0],MO:['exempt'],MT:['exempt'],NE:[4.55],NV:['none'],NH:['none'],NJ:[4.0,'outside'],NM:[4.7],NY:[5.5,'outside'],NC:[3.99],ND:['exempt'],OH:[2.75,'outside'],OK:['exempt'],OR:[7.5,'outside'],PA:[3.07,'outside'],RI:[4.75],SC:[3.9],SD:['none'],TN:['none'],TX:['none'],UT:[4.5],VT:[6.0,'outside'],VA:[5.75],WA:['none'],WV:[4.82],WI:[5.3,'outside'],WY:['none']
  },
  stateNames: {AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'},
  // DTMO 2026 CONUS COLA index by military housing area
  conusCola: {CA024:1,CA037:3,CA027:1,CA018:6,CA034:3,CA038:1,CA019:8,CA044:5,IL325:1,MD129:1,MA119:1,NY218:2,NY219:4,NY413:5,NY349:2,VA302:1,WA307:2,WA309:5},
  // Published for 2027: BAS, IRS Rev. Proc. 2026-35, SSA 2027 wage base, DTMO 2027 CONUS COLA list (8 areas, posted Dec 23, 2026).
  y2027: {
    bas: {enlisted: 486.80, officer: 335.38},
    tax: {
      std: {single: 16600, mfj: 33200, hoh: 24925},
      brackets: {
        single: [[12800, .10], [52025, .12], [109125, .22], [208325, .24], [264550, .32], [661375, .35], [Infinity, .37]],
        mfj: [[25600, .10], [104050, .12], [218250, .22], [416650, .24], [529100, .32], [793650, .35], [Infinity, .37]],
        hoh: [[18250, .10], [69650, .12], [109100, .22], [208300, .24], [264550, .32], [661375, .35], [Infinity, .37]]
      },
      ctc: 2300, ssRate: .062, ssBase: 192300, medRate: .0145,
      cztOfficerCap: 11166.80 * 1.06 + 225   // planned 6% on the top enlisted rate
    },
    conusCola: {CA019:4,CA044:3,NY413:3,CA018:2,CA037:2,WA309:2,NY218:1,NY219:1}
  }
};
