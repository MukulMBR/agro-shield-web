export interface DeliveryZone {
  id: string;
  maxKm: number;
  nameEn: string;
  nameTe: string;
  villagesEn: string[];
  villagesTe: string[];
  etaEn: string;
  etaTe: string;
  feeInr: number;
  freeAboveInr: number;
}

export const SHOP_CONFIG = {
  brandEn: 'Annapurna Agro Shield',
  brandTe: 'అన్నపూర్ణ ఆగ్రో షీల్డ్',
  taglineEn: 'Precision Crop Protection • Andhra Pradesh',
  taglineTe: 'ఆధునిక పంట రక్షణ • ఆంధ్రప్రదేశ్',
  whatsappNumber: '918919866652',
  displayPhone: '+91 89198 66652',
  // Broad regional weather centroid for Open-Meteo spray condition forecast (no exact store GPS)
  coordinates: {
    lat: 14.47,
    lng: 78.82,
  },
  addressEn: 'Regional Dispatch Hub • Andhra Pradesh, India',
  addressTe: 'ప్రాంతీయ డెలివరీ కేంద్రం • ఆంధ్రప్రదేశ్, భారతదేశం',
  hoursEn: 'Daily: 6:30 AM – 8:30 PM (Urgent Spray Dispatch Available)',
  hoursTe: 'ప్రతిరోజూ: ఉదయం 6:30 – రాత్రి 8:30 (అత్యవసర పిచికారీ డెలివరీ కలదు)',
  compliance: {
    // Replace placeholder license numbers with official State Agriculture Dept Form III/VIII values before launch
    apRetailLicense: 'AP-KDP-NAND-FORM-VIII-PENDING-UPDATE',
    gstin: '37XXXXX0000X1Z5',
    actReferenceEn: 'Operated under Insecticides Act, 1968 & Insecticides Rules, 1971. Only CIB&RC registered formulations sold with mandatory batch & expiry billing.',
    actReferenceTe: 'క్రిమిసంహారక చట్టం 1968 & నియమాలు 1971 ప్రకారం నిర్వహించబడుతుంది. CIB&RC ఆమోదించిన మందులు మాత్రమే బ్యాచ్ మరియు గడువు తేదీ బిల్లుతో విక్రయించబడతాయి.',
  },
  deliveryZones: [
    {
      id: 'zone-a',
      maxKm: 8,
      nameEn: 'Zone A — Nandaluru & Adapur Local (0–8 km)',
      nameTe: 'జోన్ A — నందలూరు & ఆదాపూర్ పరిసరాలు (0–8 కి.మీ)',
      villagesEn: ['Rachapalle', 'Adapur', 'Nandaluru', 'Tangutur', 'Lebaka', 'Cheyyeru Belt'],
      villagesTe: ['రాచపల్లె', 'ఆదాపూర్', 'నందలూరు', 'టంగుటూరు', 'లేబాక', 'చెయ్యేరు పరిసరాలు'],
      etaEn: '2–4 Hours (Same-Day Bike/Auto Dispatch)',
      etaTe: '2–4 గంటల్లో (అదే రోజు బైక్/ఆటో డెలివరీ)',
      feeInr: 30,
      freeAboveInr: 1200,
    },
    {
      id: 'zone-b',
      maxKm: 20,
      nameEn: 'Zone B — Rajampet & Ontimitta Belt (8–20 km)',
      nameTe: 'జోన్ B — రాజంపేట & ఒంటిమిట్ట ప్రాంతం (8–20 కి.మీ)',
      villagesEn: ['Rajampet', 'Ontimitta', 'Pullampet', 'Mannur', 'Penagalur'],
      villagesTe: ['రాజంపేట', 'ఒంటిమిట్ట', 'పుల్లంపేట', 'మన్నూరు', 'పెనగలూరు'],
      etaEn: 'Same Evening / Next Morning 7:00 AM',
      etaTe: 'అదే సాయంత్రం / మరుసటి ఉదయం 7:00 గం.',
      feeInr: 60,
      freeAboveInr: 2500,
    },
    {
      id: 'zone-c',
      maxKm: 38,
      nameEn: 'Zone C — Kodur & Siddavatam Orchards (20–38 km)',
      nameTe: 'జోన్ C — కోడూరు & సిద్ధవటం తోటలు (20–38 కి.మీ)',
      villagesEn: ['Railway Kodur', 'Siddavatam', 'Obulavaripalle', 'Chitvel'],
      villagesTe: ['రైల్వే కోడూరు', 'సిద్ధవటం', 'ఓబులవారిపల్లె', 'చిట్వేల్'],
      etaEn: 'Next-Day Morning Bus/Van Parcel or Shop Pickup',
      etaTe: 'మరుసటి రోజు ఉదయం బస్సు/వ్యాన్ పార్శిల్ లేదా షాప్ పికప్',
      feeInr: 90,
      freeAboveInr: 4000,
    },
  ] satisfies DeliveryZone[],
};
