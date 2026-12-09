export interface CropProfile {
  id: string;
  nameEn: string;
  nameTe: string;
  seasonEn: string;
  seasonTe: string;
  keyPestsEn: string[];
  keyPestsTe: string[];
  regionNoteEn: string;
  regionNoteTe: string;
  accentColor: string;
}

export const CROP_PROFILES: CropProfile[] = [
  {
    id: 'mango',
    nameEn: 'Mango',
    nameTe: 'మామిడి',
    seasonEn: 'Dec – May (Flowering & Fruit)',
    seasonTe: 'డిసెం – మే (పూత & పిందె దశ)',
    keyPestsEn: ['Mango Hopper', 'Powdery Mildew', 'Thrips', 'Fruit Fly'],
    keyPestsTe: ['తేనెమంచు పురుగు', 'బూడిద తెగులు', 'తామర పురుగు', 'పండు ఈగ'],
    regionNoteEn: 'High-acreage Rajampet & Kodur belt orchard priority',
    regionNoteTe: 'రాజంపేట & కోడూరు బెల్ట్ ప్రధాన తోటల పంట',
    accentColor: '#FFB703',
  },
  {
    id: 'banana',
    nameEn: 'Banana',
    nameTe: 'అరటి',
    seasonEn: 'Year-Round (Cheyyeru Belt)',
    seasonTe: 'సంవత్సరం పొడవునా (చెయ్యేరు ప్రాంతం)',
    keyPestsEn: ['Sigatoka Leaf Spot', 'Rhizome Weevil', 'Aphids'],
    keyPestsTe: ['సిగటోకా ఆకుమచ్చ', 'దుంప పురుగు', 'పేనుబంక'],
    regionNoteEn: 'Critical foliar protection during humid monsoon weeks',
    regionNoteTe: 'తేమ వాతావరణంలో ఆకుమచ్చ నివారణ అత్యవసరం',
    accentColor: '#10B981',
  },
  {
    id: 'citrus',
    nameEn: 'Sweet Orange / Lime',
    nameTe: 'బత్తాయి / నిమ్మ',
    seasonEn: 'Flush & Monsoon Growth',
    seasonTe: 'చిగురు & వర్షాకాలం',
    keyPestsEn: ['Citrus Leaf Miner', 'Psylla', 'Canker / Gummosis'],
    keyPestsTe: ['ఆకు తొలుచు పురుగు', 'సిట్రస్ సైల్లా', 'గజ్జి / బంక తెగులు'],
    regionNoteEn: 'Cheeni & Acid Lime flush protection across Nandaluru',
    regionNoteTe: 'నందలూరు ప్రాంతపు బత్తాయి & నిమ్మ తోటల రక్షణ',
    accentColor: '#34D399',
  },
  {
    id: 'paddy',
    nameEn: 'Paddy (Rice)',
    nameTe: 'వరి',
    seasonEn: 'Kharif & Rabi',
    seasonTe: 'ఖరీఫ్ & రబీ',
    keyPestsEn: ['Stem Borer', 'Brown Planthopper (BPH)', 'Sheath Blight'],
    keyPestsTe: ['కాండం తొలుచు పురుగు', 'దోమపోటు (BPH)', 'పొడ తెగులు'],
    regionNoteEn: 'Canal & borewell paddy tracts around Nandaluru',
    regionNoteTe: 'నందలూరు కాలువ & బోరు ఆధారిత వరి పొలాలు',
    accentColor: '#00E5FF',
  },
  {
    id: 'chilli',
    nameEn: 'Chilli & Vegetables',
    nameTe: 'మిరప & కూరగాయలు',
    seasonEn: 'Aug – Mar',
    seasonTe: 'ఆగస్టు – మార్చి',
    keyPestsEn: ['Thrips & Yellow Mites', 'Pod Borer', 'Die-back'],
    keyPestsTe: ['తామర పురుగు & నల్లి', 'కాయ తొలుచు పురుగు', 'కొమ్మ ఎండు తెగులు'],
    regionNoteEn: 'Fast knock-down for viral-vector sucking pests',
    regionNoteTe: 'ముడత తెగులు వ్యాపించే రసం పీల్చే పురుగుల నియంత్రణ',
    accentColor: '#F43F5E',
  },
  {
    id: 'groundnut',
    nameEn: 'Groundnut & Pulses',
    nameTe: 'వేరుశెనగ & అపరాలు',
    seasonEn: 'Kharif Rainfed & Irrigated',
    seasonTe: 'ఖరీఫ్ వర్షాధారం & ఆరుతడి',
    keyPestsEn: ['Tikka Leaf Spot', 'Spodoptera Caterpillar', 'Weeds'],
    keyPestsTe: ['టిక్కా ఆకుమచ్చ', 'లద్దె పురుగు', 'కలుపు మొక్కలు'],
    regionNoteEn: 'Red-soil rainfed groundnut & redgram protection',
    regionNoteTe: 'ఎర్ర నేలల వేరుశెనగ & కంది పంటల రక్షణ',
    accentColor: '#FB923C',
  },
];
