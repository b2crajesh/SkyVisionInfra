import { useCallback, useEffect, useState } from "react";
import Card from "./ui/Card";
import Button from "./ui/Button";

const LOCATION_STORAGE_KEY = "svi_weather_location";

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface WeatherResponse {
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    weather_code: number;
    wind_speed_10m: number;
  };
}

interface CurrentWeather {
  time: string;
  temperature: number;
  humidity: number;
  feelsLike: number;
  code: number;
  windSpeed: number;
}

interface ReverseGeocodeResponse {
  features?: Array<{
    properties?: {
      name?: string;
      city?: string;
      county?: string;
      state?: string;
      country?: string;
    };
  }>;
}

function describeWeather(code: number): { label: string; icon: string } {
  if (code === 0) return { label: "Clear sky", icon: "☀️" };
  if ([1, 2].includes(code)) return { label: "Partly cloudy", icon: "🌤️" };
  if (code === 3) return { label: "Overcast", icon: "☁️" };
  if ([45, 48].includes(code)) return { label: "Foggy", icon: "🌫️" };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: "Drizzle", icon: "🌦️" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: "Rain", icon: "🌧️" };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: "Snow", icon: "🌨️" };
  if ([95, 96, 99].includes(code)) return { label: "Thunderstorms", icon: "⛈️" };
  return { label: "Current conditions", icon: "🌡️" };
}

function readSavedCoordinates(): Coordinates | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCATION_STORAGE_KEY) ?? "null") as Coordinates | null;
    if (parsed && Number.isFinite(parsed.latitude) && Number.isFinite(parsed.longitude)) return parsed;
  } catch { /* Ignore malformed local weather preferences. */ }
  return null;
}

export default function WeatherPanel({ name }: { name: string }) {
  const [weather, setWeather] = useState<CurrentWeather | null>(null);
  const [placeName, setPlaceName] = useState("");
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadWeather = useCallback(async (coords: Coordinates) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        latitude: String(coords.latitude),
        longitude: String(coords.longitude),
        current: "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m",
        timezone: "auto",
      });
      const reverseParams = new URLSearchParams({
        lat: String(coords.latitude),
        lon: String(coords.longitude),
        lang: "en",
      });
      const [response, placeResponse] = await Promise.all([
        fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
          signal: AbortSignal.timeout(10_000),
        }),
        fetch(`https://photon.komoot.io/reverse?${reverseParams}`, {
          signal: AbortSignal.timeout(10_000),
        }).catch(() => null),
      ]);
      if (!response.ok) throw new Error("Weather service unavailable");
      const data = (await response.json()) as WeatherResponse;
      if (!data.current) throw new Error("Weather data unavailable");
      let resolvedPlace = "";
      if (placeResponse?.ok) {
        try {
          const placeData = (await placeResponse.json()) as ReverseGeocodeResponse;
          const properties = placeData.features?.[0]?.properties;
          const primary = properties?.city ?? properties?.name ?? properties?.county;
          resolvedPlace = [primary, properties?.state, properties?.country]
            .filter((part): part is string => Boolean(part?.trim()))
            .filter((part, index, parts) => parts.indexOf(part) === index)
            .join(", ");
        } catch { /* Weather remains usable if place-name lookup fails. */ }
      }
      setPlaceName(resolvedPlace);
      setWeather({
        time: data.current.time,
        temperature: data.current.temperature_2m,
        humidity: data.current.relative_humidity_2m,
        feelsLike: data.current.apparent_temperature,
        code: data.current.weather_code,
        windSpeed: data.current.wind_speed_10m,
      });
      setCoordinates(coords);
    } catch {
      setError("Could not load weather right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = readSavedCoordinates();
    if (saved) void loadWeather(saved);
  }, [loadWeather]);

  const useCurrentLocation = () => {
    setError("");
    if (!navigator.geolocation) {
      setError("Location is not available in this browser.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const rounded = {
          latitude: Math.round(coords.latitude * 100) / 100,
          longitude: Math.round(coords.longitude * 100) / 100,
        };
        try { localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(rounded)); }
        catch { /* Weather still works when browser storage is disabled. */ }
        void loadWeather(rounded);
      },
      () => {
        setLoading(false);
        setError("Location access was unavailable. Allow location access and try again.");
      },
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 10 * 60_000 }
    );
  };

  const condition = weather ? describeWeather(weather.code) : null;

  return <Card aria-label="Welcome and local weather" className="!overflow-hidden !p-0">
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy via-[#183b60] to-[#24516d] px-5 py-5 text-white sm:px-6">
      <span aria-hidden="true" className="pointer-events-none absolute -right-8 -top-14 h-48 w-48 rounded-full border border-white/10" />
      <span aria-hidden="true" className="pointer-events-none absolute right-8 -top-10 h-32 w-32 rounded-full border border-white/10" />
      <div className="relative grid items-center gap-4 lg:grid-cols-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-light">Associate portal</p>
          <h1 className="mt-1.5 text-xl font-bold leading-tight sm:text-2xl">Welcome back, {name}!</h1>
          <p className="mt-1.5 text-sm text-white/75">Your account and local weather at a glance.</p>
        </div>
        <div className="min-w-0 lg:ml-auto lg:max-w-md">
          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <h2 id="weather-panel-title" className="text-sm font-semibold text-white lg:text-right">Weather in {placeName || "your area"}</h2>
            {weather && <Button type="button" variant="outline" className="!border-white/25 !px-3 !py-1.5 text-xs !text-white hover:!bg-white/15 hover:!text-white" onClick={useCurrentLocation} disabled={loading}>Refresh</Button>}
          </div>
          {loading ? <div className="mt-3 flex items-center gap-3 animate-pulse lg:justify-end"><div className="h-7 w-20 rounded bg-white/20" /><div className="h-4 w-28 rounded bg-white/20" /></div> : weather && condition ? <>
            <div className="mt-2.5 flex items-center gap-2.5 lg:justify-end"><span aria-hidden="true" className="text-2xl">{condition.icon}</span><p className="text-2xl font-bold tabular-nums">{Math.round(weather.temperature)}°C</p><div className="min-w-0 lg:text-right"><p className="truncate text-xs font-medium text-white/85">{condition.label}</p><p className="text-[11px] text-white/65">Feels like {Math.round(weather.feelsLike)}°C</p></div></div>
            <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/70 lg:justify-end"><p>Humidity <span className="font-semibold text-white">{Math.round(weather.humidity)}%</span></p><p>Wind <span className="font-semibold text-white">{Math.round(weather.windSpeed)} km/h</span></p><span>Approximate · Map data © OpenStreetMap</span></div>
          </> : <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 lg:flex-row-reverse lg:justify-end"><p className="max-w-xs text-xs leading-relaxed text-white/75 lg:text-right">Allow location access to see weather for your area. Rounded coordinates stay in this browser.</p><Button type="button" variant="secondary" className="!px-3 !py-2 text-xs" onClick={useCurrentLocation}>Use my location</Button></div>}
          {weather && error && <p role="alert" className="mt-2 text-xs text-amber-100">{error}</p>}
        </div>
      </div>
      {coordinates && <p className="sr-only">Weather loaded for {coordinates.latitude}, {coordinates.longitude}</p>}
    </div>
  </Card>;
}
