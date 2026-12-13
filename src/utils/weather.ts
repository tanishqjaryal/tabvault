// Open-Meteo Weather Service (Free, zero API key required)
// Caches results in localStorage for 30 minutes with manual city fallback.

export interface WeatherData {
  temperatureC: number;
  weatherCode: number;
  isDay: boolean;
  city: string;
  fetchedAt: number;
  cacheKey: string;
}

const CACHE_KEY = 'tabvault_weather_cache_v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export function readCachedWeather(expectedKey?: string): WeatherData | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    if (!parsed || typeof parsed.fetchedAt !== 'number') return null;
    if (Date.now() - parsed.fetchedAt > CACHE_TTL_MS) return null;
    if (expectedKey && parsed.cacheKey !== expectedKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearWeatherCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

function writeCachedWeather(data: WeatherData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

interface GeoCoords {
  lat: number;
  lon: number;
  city: string;
}

async function geocodeCityName(cityName: string): Promise<GeoCoords> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    cityName.trim()
  )}&count=1&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('City lookup failed');
  const data = await res.json();
  const match = data?.results?.[0];
  if (!match) throw new Error(`City "${cityName}" not found`);
  return {
    lat: match.latitude,
    lon: match.longitude,
    city: match.name
  };
}

function getBrowserLocation(timeoutMs = 3500): Promise<{ lat: number; lon: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { timeout: timeoutMs, maximumAge: 15 * 60 * 1000 }
    );
  });
}

export async function fetchWeather(manualCity: string, forceRefresh = false): Promise<WeatherData> {
  const trimmedCity = manualCity.trim();
  const cacheKey = trimmedCity ? `city:${trimmedCity.toLowerCase()}` : 'auto';

  if (!forceRefresh) {
    const cached = readCachedWeather(cacheKey);
    if (cached) return cached;
  }

  let coords: GeoCoords;
  if (trimmedCity) {
    coords = await geocodeCityName(trimmedCity);
  } else {
    const geo = await getBrowserLocation();
    if (geo) {
      coords = { lat: geo.lat, lon: geo.lon, city: 'Local' };
    } else {
      // Fallback when browser geolocation is blocked/unavailable and no manual city is set
      coords = await geocodeCityName('New Delhi');
    }
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
    `&current=temperature_2m,weather_code,is_day&timezone=auto`;

  const res = await fetch(forecastUrl);
  if (!res.ok) throw new Error('Weather service unavailable');
  const json = await res.json();
  const current = json?.current;

  if (!current || typeof current.temperature_2m !== 'number') {
    throw new Error('Unexpected Open-Meteo response');
  }

  const result: WeatherData = {
    temperatureC: Math.round(current.temperature_2m),
    weatherCode: Number(current.weather_code ?? 0),
    isDay: Boolean(current.is_day ?? 1),
    city: coords.city,
    fetchedAt: Date.now(),
    cacheKey
  };

  writeCachedWeather(result);
  return result;
}

export function formatTemperature(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

export type WeatherConditionKind =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunder';

export function describeWeatherCode(code: number): { label: string; kind: WeatherConditionKind } {
  if (code === 0) return { label: 'Clear', kind: 'clear' };
  if (code === 1 || code === 2) return { label: 'Partly Cloudy', kind: 'partly-cloudy' };
  if (code === 3) return { label: 'Overcast', kind: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Foggy', kind: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', kind: 'drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Rain', kind: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Snow', kind: 'snow' };
  }
  if (code >= 95) return { label: 'Thunderstorm', kind: 'thunder' };
  return { label: 'Clear', kind: 'clear' };
}
