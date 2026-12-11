/**
 * Lightweight, 100% offline client-side leaf visual stress analyzer.
 * Inspects resized canvas RGBA pixels for chlorosis (yellowing), necrotic brown/black spots,
 * and white powdery patches to pre-select likely symptoms for WhatsApp shop verification.
 */

export type AdvisorySymptomKey = 'curl' | 'spots' | 'borer' | 'drop' | 'weeds';

export interface LeafScanResult {
  greenPct: number;
  yellowPct: number;
  brownDarkPct: number;
  whitePct: number;
  suggestedSymptom: AdvisorySymptomKey;
  findingEn: string;
  findingTe: string;
}

/** Pure pixel-classifier for unit testing and offscreen canvas inspection. */
export function analyzeLeafPixels(rgba: Uint8ClampedArray | number[]): LeafScanResult {
  const totalPixels = Math.floor(rgba.length / 4);
  if (totalPixels <= 0) {
    return {
      greenPct: 0,
      yellowPct: 0,
      brownDarkPct: 0,
      whitePct: 0,
      suggestedSymptom: 'curl',
      findingEn: 'No leaf pixels detected — try a closer daylight photo.',
      findingTe: 'ఆకు స్పష్టంగా కనిపించలేదు — పగటి వెలుతురులో దగ్గరగా ఫోటో తీయండి.',
    };
  }

  let greenCount = 0;
  let yellowCount = 0;
  let brownDarkCount = 0;
  let whiteCount = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];
    if (a < 128) continue;

    if (r > 205 && g > 205 && b > 200 && Math.abs(r - g) < 25) {
      whiteCount++;
    } else if (r > 135 && g > 120 && b < 95 && r >= g - 15) {
      yellowCount++;
    } else if (r < 115 && g < 95 && b < 85 && r >= g) {
      brownDarkCount++;
    } else if (g > r + 10 && g > b + 10) {
      greenCount++;
    }
  }

  const greenPct = Math.round((greenCount / totalPixels) * 100);
  const yellowPct = Math.round((yellowCount / totalPixels) * 100);
  const brownDarkPct = Math.round((brownDarkCount / totalPixels) * 100);
  const whitePct = Math.round((whiteCount / totalPixels) * 100);

  if (brownDarkPct >= 14 || whitePct >= 18) {
    return {
      greenPct,
      yellowPct,
      brownDarkPct,
      whitePct,
      suggestedSymptom: 'spots',
      findingEn: `Detected dark/brown spots (${brownDarkPct}%) or white powdery area (${whitePct}%). Matched to fungal/spot advice — confirm photo on WhatsApp before spraying.`,
      findingTe: `ఆకుపై గోధుమ/నల్ల మచ్చలు (${brownDarkPct}%) లేదా బూడిద పొడి (${whitePct}%) కనిపించాయి. మందు వాడే ముందు వాట్సాప్‌లో ఫోటో నిర్ధారించండి.`,
    };
  }

  if (yellowPct >= 18) {
    return {
      greenPct,
      yellowPct,
      brownDarkPct,
      whitePct,
      suggestedSymptom: 'drop',
      findingEn: `Detected yellowing/chlorosis (${yellowPct}%). Matched to nutrient/drop support — share photo on WhatsApp for exact check.`,
      findingTe: `ఆకు పసుపు పచ్చగా మారడం (${yellowPct}%) గుర్తించబడింది. ఖచ్చితమైన మందు కోసం వాట్సాప్‌లో ఫోటో పంపండి.`,
    };
  }

  return {
    greenPct,
    yellowPct,
    brownDarkPct,
    whitePct,
    suggestedSymptom: 'curl',
    findingEn: `Mostly green foliage (${greenPct}%). If you see curling or tiny insects underneath, send this photo on WhatsApp for counter verification.`,
    findingTe: `ఆకు ఎక్కువగా ఆకుపచ్చగా ఉంది (${greenPct}%). ఆకు ముడత లేదా పురుగులు ఉంటే వాట్సాప్‌లో ఫోటో పంపి నిర్ధారించండి.`,
  };
}

/** Downscale an uploaded/camera image file on an offscreen canvas and analyze leaf stress patterns. */
export async function analyzeLeafImageFile(file: File): Promise<{
  previewUrl: string;
  result: LeafScanResult;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose or capture a valid image file.');
  }

  const previewUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read image.'));
      el.src = previewUrl;
    });

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const result = analyzeLeafPixels(data);
    return { previewUrl, result };
  } catch (err) {
    URL.revokeObjectURL(previewUrl);
    throw err;
  }
}
