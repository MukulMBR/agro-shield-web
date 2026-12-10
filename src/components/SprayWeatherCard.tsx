import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CloudRain, Droplets, Moon, Sun, Thermometer, Wind, AlertTriangle, XCircle } from 'lucide-react';
import { SHOP_CONFIG } from '../config/shop';
import { getIndiaTodayYmd } from '../utils/batchExpiry';

interface WeatherState {
  temp: number;
  rh: number;
  wind: number;
  precip: number;
  nextRainProb: number;
  deltaT: number;
  hourlySlots: { time: string; temp: number; wind: number; rainProb: number }[];
}

function estimateDeltaT(tempC: number, rh: number): number {
  // Practical Stull wet-bulb approximation for agricultural Delta-T (Dry Bulb - Wet Bulb)
  const wetBulb =
    tempC * Math.atan(0.151977 * Math.sqrt(rh + 8.313659)) +
    Math.atan(tempC + rh) -
    Math.atan(rh - 1.676331) +
    0.00391838 * Math.pow(rh, 1.5) * Math.atan(0.023101 * rh) -
    4.686035;
  return Number(Math.max(0, tempC - wetBulb).toFixed(1));
}

export function evaluateSprayCondition(temp: number, rh: number, wind: number, precip: number, rainProb: number, deltaT: number) {
  if (precip > 0.1 || rainProb >= 55) {
    return { status: 'unsuitable' as const, reasonKey: 'rainRisk' };
  }
  if (wind > 20) {
    return { status: 'unsuitable' as const, reasonKey: 'highWind' };
  }
  if (temp > 34) {
    return { status: 'unsuitable' as const, reasonKey: 'highTemp' };
  }
  if (deltaT < 2.0) {
    return { status: 'caution' as const, reasonKey: 'deltaTLow' };
  }
  if (deltaT > 10.0) {
    return { status: 'caution' as const, reasonKey: 'deltaTHigh' };
  }
  if (wind >= 15 || wind < 3 || rh < 38 || temp > 31 || rainProb >= 30) {
    return { status: 'caution' as const, reasonKey: 'marginal' };
  }
  return { status: 'good' as const, reasonKey: 'optimal' };
}

export function isIndiaNightSprayWindow(nowMs: number = Date.now()): boolean {
  // IST = UTC + 05:30 (19,800,000 ms)
  const istHour = new Date(nowMs + 19_800_000).getUTCHours();
  return istHour >= 18 || istHour < 6;
}

export function resolveSprayVerdictWithClock(
  base: ReturnType<typeof evaluateSprayCondition>,
  nowMs: number = Date.now()
) {
  if (isIndiaNightSprayWindow(nowMs) && base.status === 'good') {
    return {
      status: 'caution' as const,
      verdictKey: 'nightHold' as const,
      reasonKey: 'nightHold' as const,
    };
  }
  return {
    status: base.status,
    verdictKey: base.status,
    reasonKey: base.reasonKey,
  };
}

export function selectDaylightSpraySlots(
  times: string[],
  temps: number[],
  winds: number[],
  probs: number[],
  fallbackTemp: number,
  fallbackWind: number,
  nowMs: number = Date.now(),
  todayYmd: string = getIndiaTodayYmd(new Date(nowMs))
) {
  return times
    .map((iso, idx) => {
      const datePart = iso.slice(0, 10);
      const timePart = iso.slice(11, 16);
      const hour = Number(iso.slice(11, 13));
      const slotMs = new Date(`${iso}:00+05:30`).getTime();
      const label = datePart === todayYmd ? timePart : `${iso.slice(5, 10)} ${timePart}`;
      return {
        slotMs,
        hour,
        time: label,
        temp: Math.round(temps[idx] ?? fallbackTemp),
        wind: Math.round(winds[idx] ?? fallbackWind),
        rainProb: probs[idx] ?? 0,
      };
    })
    .filter((s) => s.slotMs > nowMs && s.hour >= 6 && s.hour <= 18)
    .slice(0, 4)
    .map(({ time, temp, wind, rainProb }) => ({ time, temp, wind, rainProb }));
}

export function SprayWeatherCard() {
  const { t, i18n } = useTranslation();
  const isTe = i18n.language === 'te';
  const [weather, setWeather] = useState<WeatherState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { lat, lng } = SHOP_CONFIG.coordinates;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&hourly=precipitation_probability,wind_speed_10m,temperature_2m&forecast_days=2&timezone=Asia%2FKolkata`;

    fetch(url, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.current) {
          setFailed(true);
          return;
        }
        const temp = Number(json.current.temperature_2m ?? 28);
        const rh = Number(json.current.relative_humidity_2m ?? 55);
        const wind = Number(json.current.wind_speed_10m ?? 8);
        const precip = Number(json.current.precipitation ?? 0);

        const times: string[] = json.hourly?.time || [];
        const probs: number[] = json.hourly?.precipitation_probability || [];
        const temps: number[] = json.hourly?.temperature_2m || [];
        const winds: number[] = json.hourly?.wind_speed_10m || [];

        const upcoming = selectDaylightSpraySlots(
          times,
          temps,
          winds,
          probs,
          temp,
          wind,
          Date.now()
        );

        const maxNextRain = upcoming.reduce((acc, s) => Math.max(acc, s.rainProb), 0);

        setWeather({
          temp,
          rh,
          wind,
          precip,
          nextRainProb: maxNextRain,
          deltaT: estimateDeltaT(temp, rh),
          hourlySlots: upcoming,
        });
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') setFailed(true);
      });

    return () => controller.abort();
  }, []);

  if (failed) return null;

  if (!weather) {
    return (
      <div
        aria-label={t('weather.loading')}
        className="agro-card rounded-3xl p-4 sm:p-5 space-y-4 animate-pulse"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2 flex-1">
            <div className="h-3 w-32 rounded bg-slate-200" />
            <div className="h-5 w-48 rounded bg-slate-200" />
          </div>
          <div className="h-9 w-36 rounded-xl bg-slate-200" />
        </div>
        <div className="h-3 w-4/5 rounded bg-slate-200" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-16 rounded-xl bg-slate-200/80" />
          ))}
        </div>
      </div>
    );
  }

  const baseVerdict = evaluateSprayCondition(
    weather.temp,
    weather.rh,
    weather.wind,
    weather.precip,
    weather.nextRainProb,
    weather.deltaT
  );
  const verdict = resolveSprayVerdictWithClock(baseVerdict, Date.now());

  const badgeStyle =
    verdict.status === 'good'
      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
      : verdict.status === 'caution'
      ? 'border-amber-300 bg-amber-50 text-amber-950'
      : 'border-rose-300 bg-rose-50 text-rose-900';

  const VerdictIcon =
    verdict.verdictKey === 'nightHold'
      ? Moon
      : verdict.status === 'good'
      ? Sun
      : verdict.status === 'caution'
      ? AlertTriangle
      : XCircle;

  return (
    <div className="agro-card agro-card-holo rounded-3xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
            </span>
            <span>{t('weather.eyebrow')}</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900">{t('weather.title')}</h3>
        </div>

        <div className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-2xs ${badgeStyle}`}>
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              verdict.status === 'good'
                ? 'bg-emerald-500 animate-pulse'
                : verdict.status === 'caution'
                ? 'bg-amber-500 animate-pulse'
                : 'bg-red-500 animate-pulse'
            }`}
          />
          <VerdictIcon className="h-4 w-4 shrink-0" />
          <span>{t(`weather.verdict.${verdict.verdictKey}`)}</span>
        </div>
      </div>

      <p className="text-xs font-medium text-slate-700">
        {t(`weather.reasons.${verdict.reasonKey}`)}
      </p>

      {verdict.status !== 'good' && (
        <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 text-[11px] font-semibold text-amber-950">
          {isTe
            ? 'హెచ్చరిక: ఇప్పుడు పిచికారీ చేయవద్దు — వాతావరణం అనుకూలంగా ఉన్న పగటి సమయం వరకు ఆగండి.'
            : 'Advisory Hold: Do not spray during Caution or Avoid conditions — wait for the next suitable daylight window.'}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-[#F4F8F4] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Thermometer className="h-3.5 w-3.5 text-orange-600" />
            <span>{t('weather.temp')}</span>
          </div>
          <div className="mt-1 font-mono-tech text-lg font-bold text-slate-900">{weather.temp}°C</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#F4F8F4] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Wind className="h-3.5 w-3.5 text-sky-600" />
            <span>{t('weather.wind')}</span>
          </div>
          <div className="mt-1 font-mono-tech text-lg font-bold text-slate-900">{weather.wind} km/h</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#F4F8F4] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <Droplets className="h-3.5 w-3.5 text-emerald-700" />
            <span>{t('weather.humidity')}</span>
          </div>
          <div className="mt-1 whitespace-nowrap font-mono-tech text-base sm:text-[17px] font-bold text-slate-900">
            {weather.rh}% <span className="text-[11px] font-semibold text-slate-500">(ΔT {weather.deltaT}°)</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#F4F8F4] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
            <CloudRain className="h-3.5 w-3.5 text-blue-600" />
            <span>{t('weather.rainRisk')}</span>
          </div>
          <div className="mt-1 font-mono-tech text-lg font-bold text-slate-900">{weather.nextRainProb}%</div>
        </div>
      </div>

      {weather.hourlySlots.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
            <span>
              {isTe ? 'రాబోయే పగటి గంటలు (ఉ. 6:00 – సా. 6:00):' : 'Best Time to Spray (6 AM – 6 PM):'}
            </span>
            <span className="flex items-center gap-2 text-[10px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {isTe ? 'మంచిది' : 'Best'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                {isTe ? 'జాగ్రత్త' : 'Caution'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                {isTe ? 'వద్దు' : 'Avoid'}
              </span>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {weather.hourlySlots.map((slot) => {
              const slotEval = evaluateSprayCondition(
                slot.temp,
                weather.rh,
                slot.wind,
                0,
                slot.rainProb,
                weather.deltaT
              );
              const slotTheme =
                slotEval.status === 'good'
                  ? 'border-emerald-300 bg-emerald-50/60'
                  : slotEval.status === 'caution'
                  ? 'border-amber-300 bg-amber-50/70'
                  : 'border-rose-300 bg-rose-50/70';
              const dotColor =
                slotEval.status === 'good'
                  ? 'bg-emerald-500'
                  : slotEval.status === 'caution'
                  ? 'bg-amber-500'
                  : 'bg-rose-500';
              return (
                <div
                  key={slot.time}
                  className={`flex-1 min-w-[96px] rounded-xl border px-3 py-2 text-center text-[11px] ${slotTheme}`}
                >
                  <div className="inline-flex items-center justify-center gap-1.5 font-mono-tech font-bold text-slate-800">
                    <span className={`h-2 w-2 rounded-full ${dotColor}`} aria-hidden="true" />
                    <span>{slot.time}</span>
                  </div>
                  <div className="text-slate-600 mt-0.5">
                    {slot.temp}°C • {slot.wind} km/h • {slot.rainProb}%
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
