export interface AgroSuggestionItem {
  label: string;
  chemicalEn?: string;
  chemicalTe?: string;
  source: 'cibrc' | 'google';
}

interface CibrcNameEntry {
  label: string;
  aliases?: string[];
  chemicalEn?: string;
  chemicalTe?: string;
}

/**
 * Curated Indian agrochemical names/brand aliases for typing assistance only.
 * Category, toxicity label, target crops, dose, and PHI must be verified and entered manually from the label.
 */
const CIBRC_NAME_SUGGESTIONS: CibrcNameEntry[] = [
  {
    label: 'Imidacloprid 17.8% SL',
    aliases: ['confidor', 'tatamida', 'imidashield', 'media'],
    chemicalEn: 'Imidacloprid 17.8% SL',
    chemicalTe: 'ఇమిడాక్లోప్రిడ్ 17.8% SL',
  },
  {
    label: 'Chlorantraniliprole 18.5% SC',
    aliases: ['coragen', 'cover', 'chloran'],
    chemicalEn: 'Chlorantraniliprole 18.5% w/w SC',
    chemicalTe: 'క్లోరాంట్రానిలిప్రోల్ 18.5% w/w SC',
  },
  {
    label: 'Emamectin Benzoate 5% SG',
    aliases: ['proclaim', 'larvastop', 'emamectin'],
    chemicalEn: 'Emamectin Benzoate 5% SG',
    chemicalTe: 'ఎమామెక్టిన్ బెంజోయేట్ 5% SG',
  },
  {
    label: 'Thiamethoxam 25% WG',
    aliases: ['actara', 'renova', 'areva'],
    chemicalEn: 'Thiamethoxam 25% WG',
    chemicalTe: 'థయామెథాక్సామ్ 25% WG',
  },
  {
    label: 'Fipronil 5% SC',
    aliases: ['regent', 'jump', 'fipro'],
    chemicalEn: 'Fipronil 5% SC',
    chemicalTe: 'ఫిప్రోనిల్ 5% SC',
  },
  {
    label: 'Spinosad 45% SC',
    aliases: ['tracer', 'spintor', 'conserve'],
    chemicalEn: 'Spinosad 45% SC',
    chemicalTe: 'స్పినోసాడ్ 45% SC',
  },
  {
    label: 'Lambda Cyhalothrin 5% EC',
    aliases: ['karate', 'reeva', 'matador'],
    chemicalEn: 'Lambda-Cyhalothrin 5% EC',
    chemicalTe: 'లాంబ్డా-సైహలోత్రిన్ 5% EC',
  },
  {
    label: 'Azoxystrobin 11% + Tebuconazole 18.3% SC',
    aliases: ['custodia', 'blightguard', 'azoxy', 'amistar'],
    chemicalEn: 'Azoxystrobin 11% + Tebuconazole 18.3% SC',
    chemicalTe: 'అజాక్సిస్ట్రోబిన్ 11% + టెబుకొనజోల్ 18.3% SC',
  },
  {
    label: 'Copper Oxychloride 50% WP',
    aliases: ['blitox', 'coppacure', 'blue copper', 'coc'],
    chemicalEn: 'Copper Oxychloride 50% WP',
    chemicalTe: 'కాపర్ ఆక్సీక్లోరైడ్ 50% WP',
  },
  {
    label: 'Carbendazim 12% + Mancozeb 63% WP',
    aliases: ['saaf', 'sixer', 'companion', 'bavistin', 'mancozeb'],
    chemicalEn: 'Carbendazim 12% + Mancozeb 63% WP',
    chemicalTe: 'కార్బెండజిమ్ 12% + మాంకోజెబ్ 63% WP',
  },
  {
    label: 'Sulphur 80% WDG',
    aliases: ['sulphex', 'sulphacloud', 'cosavet', 'insulf'],
    chemicalEn: 'Sulphur 80% WDG',
    chemicalTe: 'గంధకం 80% WDG',
  },
  {
    label: 'Pendimethalin 30% EC',
    aliases: ['stomp', 'weedlock', 'pendi', 'dhanutop'],
    chemicalEn: 'Pendimethalin 30% EC',
    chemicalTe: 'పెండిమెథాలిన్ 30% EC',
  },
  {
    label: 'Azadirachtin 0.15% EC (Neem Oil 1500 PPM)',
    aliases: ['neemveda', 'neemazal', 'nimbicidine', 'azadirachtin'],
    chemicalEn: 'Azadirachtin 0.15% EC',
    chemicalTe: 'అజాడిరాక్టిన్ 0.15% (వేప నూనె)',
  },
];

const LOCAL_AGRO_REPLACEMENTS: [RegExp, string][] = [
  [/\bSystemic Insecticide\b/gi, 'అంతర్వాహిక కీటకనాశని'],
  [/\bContact Fungicide\b/gi, 'స్పర్శ శిలీంధ్రనాశిని'],
  [/\bSystemic Fungicide\b/gi, 'అంతర్వాహిక శిలీంధ్రనాశిని'],
  [/\bInsecticide\b/gi, 'కీటకనాశని'],
  [/\bFungicide\b/gi, 'శిలీంధ్రనాశిని'],
  [/\bHerbicide\b/gi, 'కలుపు మందు'],
  [/\bMicronutrients\b/gi, 'సూక్ష్మపోషకాలు'],
  [/\bNeem Oil\b/gi, 'వేప నూనె'],
  [/\bwater per acre\b/gi, 'నీటిలో ఎకరానికి'],
  [/\bper acre\b/gi, 'ఎకరానికి'],
  [/\bwater\b/gi, 'నీటిలో'],
  [/\bml\b/g, 'మి.లీ'],
  [/\bg\b/g, 'గ్రా'],
];

function applyLocalGlossary(text: string): string {
  let out = text;
  for (const [pattern, replacement] of LOCAL_AGRO_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Translates English text to Telugu using Google Translate's free public client=gtx endpoint,
 * with local agro-glossary enrichment and graceful offline fallback.
 */
export async function translateEnToTe(
  text: string,
  signal?: AbortSignal
): Promise<string> {
  const clean = text.trim();
  if (!clean) return '';

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=te&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as unknown;
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const translated = (data[0] as unknown[])
        .map((chunk) => (Array.isArray(chunk) && typeof chunk[0] === 'string' ? chunk[0] : ''))
        .join('')
        .trim();
      if (translated) return translated;
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  return applyLocalGlossary(clean);
}

/**
 * Fetches live Google Search Autocomplete suggestions via JSONP (no CORS restrictions).
 */
function fetchGoogleSuggestJsonp(query: string, timeoutMs = 2200): Promise<string[]> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve([]);
  }

  return new Promise((resolve) => {
    const cbName = `__agroGs_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      try {
        delete (window as unknown as Record<string, unknown>)[cbName];
      } catch {
        // ignore
      }
      if (script.parentNode) script.parentNode.removeChild(script);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve([]);
    }, timeoutMs);

    (window as unknown as Record<string, unknown>)[cbName] = (payload: unknown) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      if (Array.isArray(payload) && Array.isArray(payload[1])) {
        resolve((payload[1] as unknown[]).filter((s): s is string => typeof s === 'string'));
      } else {
        resolve([]);
      }
    };

    script.src = `https://suggestqueries.google.com/complete/search?client=firefox&q=${encodeURIComponent(query)}&callback=${cbName}`;
    script.async = true;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve([]);
    };

    document.head.appendChild(script);
  });
}

/**
 * Fetches phonetic Telugu suggestions from Google Input Tools for Romanized Telugu typing.
 */
export async function fetchTeluguInputSuggestions(
  text: string,
  signal?: AbortSignal
): Promise<string[]> {
  const clean = text.trim();
  if (!clean || clean.length < 2) return [];
  if (!/[a-zA-Z]/.test(clean)) return [];

  const lastWord = clean.split(/\s+/).pop() || clean;
  if (lastWord.length < 2) return [];

  try {
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(lastWord)}&itc=te-t-i0-und&num=5&cp=0&cs=1&ie=utf-8&oe=utf-8`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    if (
      Array.isArray(json) &&
      json[0] === 'SUCCESS' &&
      Array.isArray(json[1]) &&
      Array.isArray(json[1][0]) &&
      Array.isArray(json[1][0][1])
    ) {
      return (json[1][0][1] as unknown[]).filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // Graceful fallback when offline
  }
  return [];
}

/**
 * Provides typing autocomplete for product/chemical spelling only (never fills agronomic fields).
 */
export async function getAgriAutocomplete(query: string): Promise<AgroSuggestionItem[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const localMatches = CIBRC_NAME_SUGGESTIONS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      (item.chemicalEn && item.chemicalEn.toLowerCase().includes(q)) ||
      (item.aliases && item.aliases.some((a) => a.toLowerCase().includes(q) || q.includes(a.toLowerCase())))
  )
    .slice(0, 4)
    .map((entry) => ({
      label: entry.label,
      chemicalEn: entry.chemicalEn,
      chemicalTe: entry.chemicalTe,
      source: 'cibrc' as const,
    }));

  const googleRaw = await fetchGoogleSuggestJsonp(`${query.trim()} pesticide`);
  const seen = new Set(localMatches.map((m) => m.label.toLowerCase()));
  const googleMatches: AgroSuggestionItem[] = [];

  for (const raw of googleRaw) {
    const cleaned = raw.replace(/\s+pesticide$/i, '').trim();
    if (!cleaned || seen.has(cleaned.toLowerCase())) continue;
    seen.add(cleaned.toLowerCase());
    googleMatches.push({
      label: cleaned,
      source: 'google',
    });
    if (googleMatches.length >= 4) break;
  }

  return [...localMatches, ...googleMatches];
}
