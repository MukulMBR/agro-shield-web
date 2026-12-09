export type ProductCategory = 'insecticide' | 'fungicide' | 'herbicide' | 'bio';
export type ToxicityClass = 'green' | 'blue' | 'yellow' | 'red';

export interface BatchEntry {
  id: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD (India time)
  finished: boolean;
}

export interface PackOption {
  sizeLabel: string;
  mlOrGram: number;
  unit: 'ml' | 'g';
  mrpInr: number;
  priceInr: number;
  inStock: boolean;
  batches?: BatchEntry[];
}

export interface AgroProduct {
  id: string;
  nameEn: string;
  nameTe: string;
  activeIngredientEn: string;
  activeIngredientTe: string;
  category: ProductCategory;
  toxicity: ToxicityClass;
  cibrcCode: string;
  targetCrops: string[];
  targetPestsEn: string[];
  targetPestsTe: string[];
  dosagePerLiter: number; // ml or g per 1L water
  dosageUnit: 'ml' | 'g';
  dosagePerAcreEn: string;
  dosagePerAcreTe: string;
  phiDays: number; // Pre-Harvest Interval
  safetyNoteEn: string;
  safetyNoteTe: string;
  badgeEn?: string;
  badgeTe?: string;
  withdrawn?: boolean;
  accentHex: string;
  imageUrl?: string;
  packs: PackOption[];
}

export const AGRO_PRODUCTS: AgroProduct[] = [
  {
    id: 'imi-178',
    nameEn: 'ImidaShield 17.8% SL',
    nameTe: 'ఇమిడాషీల్డ్ 17.8% SL',
    activeIngredientEn: 'Imidacloprid 17.8% SL (Systemic Insecticide)',
    activeIngredientTe: 'ఇమిడాక్లోప్రిడ్ 17.8% SL (అంతర్వాహిక కీటకనాశిని)',
    category: 'insecticide',
    toxicity: 'yellow',
    cibrcCode: 'CIB&RC CIR-Reg. Verified Standard',
    targetCrops: ['mango', 'citrus', 'chilli', 'paddy'],
    targetPestsEn: ['Mango Hopper', 'Chilli Thrips', 'Citrus Psylla', 'Aphids & Jassids'],
    targetPestsTe: ['మామిడి తేనెమంచు పురుగు', 'మిరప తామర పురుగు', 'నిమ్మ/బత్తాయి సైల్లా', 'పేనుబంక & పచ్చదోమ'],
    dosagePerLiter: 0.5,
    dosageUnit: 'ml',
    dosagePerAcreEn: '100 ml in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 100 మి.లీ',
    phiDays: 21,
    safetyNoteEn: 'Avoid spraying during active honeybee foraging hours in flowering mango orchards.',
    safetyNoteTe: 'మామిడి పూత సమయంలో తేనెటీగలు తిరిగే వేళల్లో పిచికారీ చేయవద్దు.',
    badgeEn: 'Mango & Chilli Top Pick',
    badgeTe: 'మామిడి & మిరప బెస్ట్ సెల్లర్',
    accentHex: '#FFB703',
    packs: [
      {
        sizeLabel: '100 ml',
        mlOrGram: 100,
        unit: 'ml',
        mrpInr: 240,
        priceInr: 185,
        inStock: true,
        batches: [
          { id: 'imi-100-a', batchNumber: 'DEMO-IMI-101', expiryDate: '2027-02-10', finished: false },
          { id: 'imi-100-b', batchNumber: 'DEMO-IMI-102', expiryDate: '2028-04-15', finished: false },
        ],
      },
      {
        sizeLabel: '250 ml',
        mlOrGram: 250,
        unit: 'ml',
        mrpInr: 520,
        priceInr: 410,
        inStock: true,
        batches: [
          { id: 'imi-250-a', batchNumber: 'DEMO-IMI-201', expiryDate: '2028-03-20', finished: false },
        ],
      },
      {
        sizeLabel: '500 ml',
        mlOrGram: 500,
        unit: 'ml',
        mrpInr: 980,
        priceInr: 790,
        inStock: true,
        batches: [
          { id: 'imi-500-a', batchNumber: 'DEMO-IMI-501', expiryDate: '2028-05-30', finished: false },
        ],
      },
    ],
  },
  {
    id: 'azoxy-tebu',
    nameEn: 'BlightGuard Duo SC',
    nameTe: 'బ్లైట్‌గార్డ్ డ్యుయో SC',
    activeIngredientEn: 'Azoxystrobin 11% + Tebuconazole 18.3% SC',
    activeIngredientTe: 'అజాక్సిస్ట్రోబిన్ 11% + టెబుకొనజోల్ 18.3% SC',
    category: 'fungicide',
    toxicity: 'blue',
    cibrcCode: 'CIB&RC CIR-Reg. Verified Standard',
    targetCrops: ['banana', 'chilli', 'mango', 'paddy', 'groundnut'],
    targetPestsEn: ['Banana Sigatoka', 'Chilli Die-back & Fruit Rot', 'Sheath Blight', 'Tikka Spot'],
    targetPestsTe: ['అరటి సిగటోకా ఆకుమచ్చ', 'మిరప కొమ్మ ఎండు & కాయకుళ్ళు', 'వరి పొడ తెగులు', 'టిక్కా ఆకుమచ్చ'],
    dosagePerLiter: 1.5,
    dosageUnit: 'ml',
    dosagePerAcreEn: '300 ml in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 300 మి.లీ',
    phiDays: 14,
    safetyNoteEn: 'Wear gloves and mask while mixing. Ensure uniform coverage under leaf canopy.',
    safetyNoteTe: 'మందు కలిపేటప్పుడు గ్లౌజులు మరియు మాస్క్ ధరించండి. ఆకుల అడుగు భాగంలో కూడా తగిలేలా చల్లండి.',
    badgeEn: 'Broad-Spectrum Fungicide',
    badgeTe: 'ఆకుమచ్చ & కుళ్ళు నివారిణి',
    accentHex: '#00E5FF',
    packs: [
      {
        sizeLabel: '100 ml',
        mlOrGram: 100,
        unit: 'ml',
        mrpInr: 360,
        priceInr: 295,
        inStock: true,
        batches: [
          { id: 'azx-100-a', batchNumber: 'DEMO-AZX-101', expiryDate: '2027-01-25', finished: false },
          { id: 'azx-100-b', batchNumber: 'DEMO-AZX-102', expiryDate: '2028-02-28', finished: false },
        ],
      },
      {
        sizeLabel: '250 ml',
        mlOrGram: 250,
        unit: 'ml',
        mrpInr: 820,
        priceInr: 675,
        inStock: true,
        batches: [
          { id: 'azx-250-a', batchNumber: 'DEMO-AZX-201', expiryDate: '2028-04-10', finished: false },
        ],
      },
      {
        sizeLabel: '500 ml',
        mlOrGram: 500,
        unit: 'ml',
        mrpInr: 1580,
        priceInr: 1290,
        inStock: true,
        batches: [
          { id: 'azx-500-a', batchNumber: 'DEMO-AZX-501', expiryDate: '2028-06-15', finished: false },
        ],
      },
    ],
  },
  {
    id: 'chloran-185',
    nameEn: 'Chlorantraniliprole 18.5% SC',
    nameTe: 'క్లోరాంట్రానిలిప్రోల్ 18.5% SC',
    activeIngredientEn: 'Chlorantraniliprole 18.5% w/w SC',
    activeIngredientTe: 'క్లోరాంట్రానిలిప్రోల్ 18.5% w/w SC',
    category: 'insecticide',
    toxicity: 'green',
    cibrcCode: '',
    targetCrops: ['paddy', 'chilli', 'groundnut'],
    targetPestsEn: ['Paddy Stem Borer', 'Leaf Folder', 'Chilli Fruit Borer', 'Spodoptera'],
    targetPestsTe: ['వరి కాండం తొలుచు పురుగు', 'ఆకు చుట్టు పురుగు', 'మిరప కాయ తొలుచు పురుగు', 'లద్దె పురుగు'],
    dosagePerLiter: 0.3,
    dosageUnit: 'ml',
    dosagePerAcreEn: '60 ml in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 60 మి.లీ',
    phiDays: 14,
    safetyNoteEn: 'Follow label dose and spray timing carefully. Wear protective gloves and mask during application.',
    safetyNoteTe: 'సీసా లేబుల్‌పై ఉన్న మోతాదు మరియు సమయాన్ని తప్పనిసరిగా పాటించండి. పిచికారీ సమయంలో మాస్క్ మరియు గ్లౌజులు ధరించండి.',
    badgeEn: 'Green Label • Long Residual',
    badgeTe: 'గ్రీన్ లేబుల్ • దీర్ఘకాల రక్షణ',
    accentHex: '#10B981',
    packs: [
      {
        sizeLabel: '60 ml',
        mlOrGram: 60,
        unit: 'ml',
        mrpInr: 890,
        priceInr: 760,
        inStock: true,
        batches: [
          { id: 'chl-60-a', batchNumber: 'DEMO-CHL-060', expiryDate: '2028-07-20', finished: false },
        ],
      },
      {
        sizeLabel: '150 ml',
        mlOrGram: 150,
        unit: 'ml',
        mrpInr: 2050,
        priceInr: 1780,
        inStock: true,
        batches: [
          { id: 'chl-150-a', batchNumber: 'DEMO-CHL-150', expiryDate: '2028-08-30', finished: false },
        ],
      },
    ],
  },
  {
    id: 'emamectin-5',
    nameEn: 'LarvaStop 5% SG',
    nameTe: 'లార్వాస్టాప్ 5% SG',
    activeIngredientEn: 'Emamectin Benzoate 5% SG (Water Soluble Granules)',
    activeIngredientTe: 'ఎమామెక్టిన్ బెంజోయేట్ 5% SG (నీటిలో కరిగే గుళికలు)',
    category: 'insecticide',
    toxicity: 'blue',
    cibrcCode: 'CIB&RC CIR-Reg. Verified Standard',
    targetCrops: ['chilli', 'groundnut', 'paddy', 'citrus'],
    targetPestsEn: ['Bollworm & Fruit Borer', 'Spodoptera', 'Thrips', 'Citrus Caterpillar'],
    targetPestsTe: ['కాయ తొలుచు పురుగు', 'లద్దె పురుగు', 'తామర పురుగు', 'నిమ్మ సీతాకోకచిలుక లార్వా'],
    dosagePerLiter: 0.4,
    dosageUnit: 'g',
    dosagePerAcreEn: '80–100 g in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 80–100 గ్రా.',
    phiDays: 7,
    safetyNoteEn: 'Spray during cool morning or evening hours; granules dissolve instantly without nozzle clogging.',
    safetyNoteTe: 'ఉదయం లేదా సాయంత్రం చల్లటి వేళల్లో చల్లండి; నాజిల్ అడ్డుపడకుండా త్వరగా కరుగుతుంది.',
    accentHex: '#38BDF8',
    packs: [
      {
        sizeLabel: '100 g',
        mlOrGram: 100,
        unit: 'g',
        mrpInr: 340,
        priceInr: 265,
        inStock: true,
        batches: [
          { id: 'ema-100-a', batchNumber: 'DEMO-EMA-101', expiryDate: '2027-02-25', finished: false },
        ],
      },
      {
        sizeLabel: '250 g',
        mlOrGram: 250,
        unit: 'g',
        mrpInr: 780,
        priceInr: 620,
        inStock: true,
        batches: [
          { id: 'ema-250-a', batchNumber: 'DEMO-EMA-250', expiryDate: '2028-03-18', finished: false },
        ],
      },
      {
        sizeLabel: '500 g',
        mlOrGram: 500,
        unit: 'g',
        mrpInr: 1490,
        priceInr: 1180,
        inStock: true,
        batches: [
          { id: 'ema-500-a', batchNumber: 'DEMO-EMA-500', expiryDate: '2028-05-12', finished: false },
        ],
      },
    ],
  },
  {
    id: 'sulphur-80',
    nameEn: 'SulphaCloud 80% WDG',
    nameTe: 'సల్ఫాక్లౌడ్ 80% WDG',
    activeIngredientEn: 'Sulphur 80% WDG (Miticide + Fungicide)',
    activeIngredientTe: 'గంధకం 80% WDG (నల్లి & బూడిద తెగులు నివారిణి)',
    category: 'fungicide',
    toxicity: 'green',
    cibrcCode: 'CIB&RC CIR-Reg. Verified Standard',
    targetCrops: ['mango', 'chilli', 'groundnut'],
    targetPestsEn: ['Mango Powdery Mildew', 'Chilli Yellow Mites', 'Rust & Scab'],
    targetPestsTe: ['మామిడి బూడిద తెగులు', 'మిరప పసుపు నల్లి', 'తుప్పు తెగులు'],
    dosagePerLiter: 2.5,
    dosageUnit: 'g',
    dosagePerAcreEn: '500 g in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 500 గ్రా.',
    phiDays: 5,
    safetyNoteEn: 'Do not spray when daytime temperatures exceed 38°C to avoid leaf scorching.',
    safetyNoteTe: 'పగటి ఉష్ణోగ్రత 38°C దాటినప్పుడు ఆకు మాడు రాకుండా చల్లకండి.',
    badgeEn: 'Mango Flowering Essential',
    badgeTe: 'మామిడి పూత రక్షణకు ఉత్తమం',
    accentHex: '#FACC15',
    packs: [
      {
        sizeLabel: '500 g',
        mlOrGram: 500,
        unit: 'g',
        mrpInr: 190,
        priceInr: 145,
        inStock: true,
        batches: [
          { id: 'sul-500-a', batchNumber: 'DEMO-SUL-501', expiryDate: '2028-09-15', finished: false },
        ],
      },
      {
        sizeLabel: '1 kg',
        mlOrGram: 1000,
        unit: 'g',
        mrpInr: 350,
        priceInr: 270,
        inStock: true,
        batches: [
          { id: 'sul-1k-a', batchNumber: 'DEMO-SUL-100', expiryDate: '2028-10-30', finished: false },
        ],
      },
    ],
  },
  {
    id: 'coc-50',
    nameEn: 'CoppaCure 50% WP',
    nameTe: 'కాపాక్యూర్ 50% WP',
    activeIngredientEn: 'Copper Oxychloride 50% WP (Contact Bactericide & Fungicide)',
    activeIngredientTe: 'కాపర్ ఆక్సీక్లోరైడ్ 50% WP (బాక్టీరియా & శిలీంధ్రనాశిని)',
    category: 'fungicide',
    toxicity: 'blue',
    cibrcCode: 'CIB&RC CIR-Reg. Verified Standard',
    targetCrops: ['citrus', 'banana', 'mango', 'chilli'],
    targetPestsEn: ['Citrus Canker', 'Mango Anthracnose', 'Gummosis Collar Paste', 'Bacterial Spot'],
    targetPestsTe: ['నిమ్మ/బత్తాయి గజ్జి తెగులు', 'మామిడి మచ్చ తెగులు', 'బంక తెగులు పేస్ట్', 'బాక్టీరియా ఆకుమచ్చ'],
    dosagePerLiter: 3.0,
    dosageUnit: 'g',
    dosagePerAcreEn: '500–600 g in 200L water per acre (or stem paste)',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 500–600 గ్రా. (లేదా కాండం పూత)',
    phiDays: 7,
    safetyNoteEn: 'Do not tank-mix directly with alkaline calcium sprays or organophosphates.',
    safetyNoteTe: 'క్షార స్వభావం గల కాల్షియం లేదా ఇతర ఫాస్ఫేట్ మందులతో కలిపి చల్లవద్దు.',
    accentHex: '#06B6D4',
    packs: [
      {
        sizeLabel: '500 g',
        mlOrGram: 500,
        unit: 'g',
        mrpInr: 540,
        priceInr: 445,
        inStock: true,
        batches: [
          { id: 'coc-500-a', batchNumber: 'DEMO-COC-501', expiryDate: '2028-01-30', finished: false },
        ],
      },
      {
        sizeLabel: '1 kg',
        mlOrGram: 1000,
        unit: 'g',
        mrpInr: 1040,
        priceInr: 860,
        inStock: true,
        batches: [
          { id: 'coc-1k-a', batchNumber: 'DEMO-COC-100', expiryDate: '2028-04-22', finished: false },
        ],
      },
    ],
  },
  {
    id: 'pendi-30',
    nameEn: 'WeedLock 30% EC',
    nameTe: 'వీడ్‌లాక్ 30% EC',
    activeIngredientEn: 'Pendimethalin 30% EC (Pre-Emergence Selective Herbicide)',
    activeIngredientTe: 'పెండిమెథాలిన్ 30% EC (మొలకెత్తకముందే కలుపు నివారిణి)',
    category: 'herbicide',
    toxicity: 'blue',
    cibrcCode: 'CIB&RC CIR-Reg. Verified Standard',
    targetCrops: ['groundnut', 'chilli', 'paddy'],
    targetPestsEn: ['Annual Grasses', 'Broadleaf Weeds (Pre-Emergence)', 'Echinochloa'],
    targetPestsTe: ['గడ్డి జాతి కలుపు', 'వెడల్పాటి ఆకు కలుపు', 'ఊదర గడ్డి'],
    dosagePerLiter: 5.0,
    dosageUnit: 'ml',
    dosagePerAcreEn: '1000 ml in 200L water within 48 hrs of sowing',
    dosagePerAcreTe: 'విత్తిన 48 గంటల్లోపు ఎకరానికి 200 లీటర్ల నీటిలో 1 లీటరు',
    phiDays: 60,
    safetyNoteEn: 'Requires adequate soil moisture during spray. Use a flat-fan flood jet nozzle.',
    safetyNoteTe: 'నేలలో తగినంత తేమ ఉన్నప్పుడే ఫ్లాట్-ఫ్యాన్ నాజిల్‌తో పిచికారీ చేయండి.',
    accentHex: '#FB923C',
    packs: [
      {
        sizeLabel: '500 ml',
        mlOrGram: 500,
        unit: 'ml',
        mrpInr: 390,
        priceInr: 315,
        inStock: true,
        batches: [
          { id: 'pnd-500-a', batchNumber: 'DEMO-PND-501', expiryDate: '2027-11-20', finished: false },
        ],
      },
      {
        sizeLabel: '1 L',
        mlOrGram: 1000,
        unit: 'ml',
        mrpInr: 740,
        priceInr: 590,
        inStock: true,
        batches: [
          { id: 'pnd-1l-a', batchNumber: 'DEMO-PND-100', expiryDate: '2028-02-14', finished: false },
        ],
      },
    ],
  },
  {
    id: 'neem-bio-1500',
    nameEn: 'NeemVeda Bio-Shield 1500 ppm',
    nameTe: 'నీమ్‌వేద బయో-షీల్డ్ 1500 ppm',
    activeIngredientEn: 'Azadirachtin 0.15% EC (Botanical Antifeedant)',
    activeIngredientTe: 'అజాడిరాక్టిన్ 0.15% EC (సేంద్రీయ వేప నూనె మందు)',
    category: 'bio',
    toxicity: 'green',
    cibrcCode: '',
    targetCrops: ['mango', 'banana', 'citrus', 'chilli', 'paddy', 'groundnut'],
    targetPestsEn: ['Citrus Leaf Miner', 'Whitefly', 'Aphids', 'Egg-laying Deterrent'],
    targetPestsTe: ['నిమ్మ ఆకు తొలుచు పురుగు', 'తెల్లదోమ', 'పేనుబంక', 'గుడ్లు పెట్టకుండా అడ్డుకుంటుంది'],
    dosagePerLiter: 3.0,
    dosageUnit: 'ml',
    dosagePerAcreEn: '600 ml in 200L water per acre',
    dosagePerAcreTe: 'ఎకరానికి 200 లీటర్ల నీటిలో 600 మి.లీ',
    phiDays: 1,
    safetyNoteEn: 'Botanical neem oil formulation. Spray during cool morning or evening hours and follow label instructions.',
    safetyNoteTe: 'వేప నూనె ఆధారిత మందు. ఉదయం లేదా సాయంత్రం చల్లటి వేళల్లో లేబుల్ ప్రకారం పిచికారీ చేయండి.',
    badgeEn: 'Botanical Neem Oil',
    badgeTe: 'సేంద్రీయ పంట రక్షణ',
    accentHex: '#34D399',
    packs: [
      {
        sizeLabel: '250 ml',
        mlOrGram: 250,
        unit: 'ml',
        mrpInr: 220,
        priceInr: 175,
        inStock: true,
        batches: [
          { id: 'nem-250-a', batchNumber: 'DEMO-NEM-250', expiryDate: '2027-09-10', finished: false },
        ],
      },
      {
        sizeLabel: '500 ml',
        mlOrGram: 500,
        unit: 'ml',
        mrpInr: 410,
        priceInr: 325,
        inStock: true,
        batches: [
          { id: 'nem-500-a', batchNumber: 'DEMO-NEM-500', expiryDate: '2027-12-18', finished: false },
        ],
      },
      {
        sizeLabel: '1 L',
        mlOrGram: 1000,
        unit: 'ml',
        mrpInr: 780,
        priceInr: 620,
        inStock: true,
        batches: [
          { id: 'nem-1l-a', batchNumber: 'DEMO-NEM-100', expiryDate: '2028-03-05', finished: false },
        ],
      },
    ],
  },
  {
    id: 'chelated-micro',
    nameEn: 'Rayala Fruiting Booster (Zn+B+Fe)',
    nameTe: 'రాయల ఫ్రూటింగ్ బూస్టర్ (జింక్ + బోరాన్ + ఐరన్)',
    activeIngredientEn: 'EDTA Chelated Multi-Micronutrient Foliar Mix',
    activeIngredientTe: 'EDTA చీలేటెడ్ సూక్ష్మపోషకాల మిశ్రమం (ఆకు పిచికారీ)',
    category: 'bio',
    toxicity: 'green',
    cibrcCode: 'FCO Micronutrient Mix',
    targetCrops: ['mango', 'banana', 'citrus', 'paddy', 'chilli'],
    targetPestsEn: ['Flower & Fruit Drop Control', 'Citrus Zinc Deficiency', 'Bunch Size Boost'],
    targetPestsTe: ['పూత & పిందె రాలడం నివారణ', 'బత్తాయి జింక్ లోపం', 'గెల & పండు నాణ్యత'],
    dosagePerLiter: 1.5,
    dosageUnit: 'g',
    dosagePerAcreEn: '250–300 g in 200L water at flowering & marble stage',
    dosagePerAcreTe: 'పూత మరియు గోళీ కాయ దశలో ఎకరానికి 250–300 గ్రా.',
    phiDays: 0,
    safetyNoteEn: 'Compatible with most neutral fungicides and insecticides. Always do a small jar test first.',
    safetyNoteTe: 'చాలావరకు మందులతో కలిపి చల్లవచ్చు. ముందుగా చిన్న గ్లాసులో కలిపి పరీక్షించండి.',
    badgeEn: 'Fruit Drop Control',
    badgeTe: 'పిందె నిలబెట్టే పోషకం',
    accentHex: '#A78BFA',
    packs: [
      {
        sizeLabel: '250 g',
        mlOrGram: 250,
        unit: 'g',
        mrpInr: 290,
        priceInr: 230,
        inStock: true,
        batches: [
          { id: 'mic-250-a', batchNumber: 'DEMO-MIC-250', expiryDate: '2028-05-01', finished: false },
        ],
      },
      {
        sizeLabel: '500 g',
        mlOrGram: 500,
        unit: 'g',
        mrpInr: 550,
        priceInr: 440,
        inStock: true,
        batches: [
          { id: 'mic-500-a', batchNumber: 'DEMO-MIC-500', expiryDate: '2028-06-25', finished: false },
        ],
      },
    ],
  },
];

export const PRODUCT_IMAGES: Record<string, string> = {
  'imi-178': '/images/products/imi-178.jpg',
  'azoxy-tebu': '/images/products/azoxy-tebu.jpg',
  'chloran-185': '/images/products/chloran-185.jpg',
  'emamectin-5': '/images/products/emamectin-5.jpg',
  'sulphur-80': '/images/products/sulphur-80.jpg',
  'coc-50': '/images/products/coc-50.jpg',
  'pendi-30': '/images/products/pendi-30.jpg',
  'neem-bio-1500': '/images/products/neem-bio-1500.jpg',
  'chelated-micro': '/images/products/chelated-micro.jpg',
};
