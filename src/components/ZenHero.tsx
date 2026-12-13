import React, { useEffect, useState } from 'react';
import {
  Sun,
  Moon,
  Cloud,
  CloudSun,
  CloudFog,
  CloudDrizzle,
  CloudRain,
  CloudSnow,
  CloudLightning,
  MapPin
} from 'lucide-react';
import type { ClockFormat, WeatherUnit } from '../types/models';
import {
  describeWeatherCode,
  fetchWeather,
  formatTemperature,
  readCachedWeather,
  type WeatherConditionKind,
  type WeatherData
} from '../utils/weather';

interface ZenHeroProps {
  visible: boolean;
  clockFormat: ClockFormat;
  weatherCity: string;
  weatherUnit: WeatherUnit;
  onToggleClockFormat: () => void;
  onOpenWeatherSettings: () => void;
}

function WeatherIcon({ kind, isDay }: { kind: WeatherConditionKind; isDay: boolean }) {
  const cls = 'h-4 w-4 text-indigo-300';
  switch (kind) {
    case 'clear':
      return isDay ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className={cls} />;
    case 'partly-cloudy':
      return <CloudSun className="h-4 w-4 text-amber-200" />;
    case 'cloudy':
      return <Cloud className="h-4 w-4 text-slate-300" />;
    case 'fog':
      return <CloudFog className="h-4 w-4 text-slate-300" />;
    case 'drizzle':
      return <CloudDrizzle className="h-4 w-4 text-sky-300" />;
    case 'rain':
      return <CloudRain className="h-4 w-4 text-sky-400" />;
    case 'snow':
      return <CloudSnow className="h-4 w-4 text-cyan-200" />;
    case 'thunder':
      return <CloudLightning className="h-4 w-4 text-amber-400" />;
    default:
      return <Sun className="h-4 w-4 text-amber-300" />;
  }
}

export const ZenHero: React.FC<ZenHeroProps> = React.memo(
  ({
    visible,
    clockFormat,
    weatherCity,
    weatherUnit,
    onToggleClockFormat,
    onOpenWeatherSettings
  }) => {
    const [now, setNow] = useState<Date>(() => new Date());
    const [weather, setWeather] = useState<WeatherData | null>(() => {
      const key = weatherCity.trim() ? `city:${weatherCity.trim().toLowerCase()}` : 'auto';
      return readCachedWeather(key);
    });
    const [weatherError, setWeatherError] = useState(false);

    // Pause clock interval when tab is hidden or Zen Mode is not visible
    useEffect(() => {
      if (!visible) return;

      let timerId: number | null = null;

      const startTimer = () => {
        if (timerId !== null || document.hidden) return;
        setNow(new Date());
        timerId = window.setInterval(() => {
          if (!document.hidden) {
            setNow(new Date());
          }
        }, 1000);
      };

      const stopTimer = () => {
        if (timerId !== null) {
          window.clearInterval(timerId);
          timerId = null;
        }
      };

      const handleVisibilityChange = () => {
        if (document.hidden) {
          stopTimer();
        } else {
          startTimer();
        }
      };

      startTimer();
      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        stopTimer();
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }, [visible]);

    useEffect(() => {
      let cancelled = false;
      setWeatherError(false);
      fetchWeather(weatherCity)
        .then((data) => {
          if (!cancelled) setWeather(data);
        })
        .catch(() => {
          if (!cancelled) setWeatherError(true);
        });
      return () => {
        cancelled = true;
      };
    }, [weatherCity]);

    const hours24 = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const displayHours =
      clockFormat === '12h'
        ? String(hours24 % 12 || 12).padStart(2, '0')
        : String(hours24).padStart(2, '0');
    const meridiem = clockFormat === '12h' ? (hours24 >= 12 ? 'PM' : 'AM') : '';

    const formattedDate = now.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });

    const condition = weather ? describeWeatherCode(weather.weatherCode) : null;

    return (
      <section
        aria-label="Zen Mode Clock and Weather"
        aria-hidden={!visible}
        className={`zen-hero-layer fixed inset-0 z-20 flex flex-col items-center justify-center px-6 pb-20 text-center ${
          visible ? 'zen-hero-visible' : 'zen-hero-hidden'
        }`}
      >
        <div className="flex w-full max-w-xl flex-col items-center">
          {/* Compact Glassmorphic Weather Badge */}
          <button
            type="button"
            onClick={onOpenWeatherSettings}
            title="Click to configure city or temperature unit"
            className="glass-panel mb-6 inline-flex items-center gap-2.5 rounded-full border-white/10 px-4 py-1.5 text-xs font-medium text-primary shadow-card transition-transform duration-200 hover:scale-[1.02] hover:border-strong"
          >
            {weather && condition ? (
              <>
                <WeatherIcon kind={condition.kind} isDay={weather.isDay} />
                <span className="font-semibold tracking-tight">
                  {formatTemperature(weather.temperatureC, weatherUnit)}
                </span>
                <span className="opacity-35">•</span>
                <span className="text-secondary">{condition.label}</span>
                <span className="opacity-35">•</span>
                <span className="inline-flex items-center gap-1 text-secondary">
                  <MapPin className="h-3 w-3 opacity-75" />
                  {weather.city}
                </span>
              </>
            ) : weatherError ? (
              <span className="inline-flex items-center gap-1.5 text-secondary">
                <MapPin className="h-3.5 w-3.5 text-indigo-400" />
                Set city for weather
              </span>
            ) : (
              <span className="text-muted">Loading weather…</span>
            )}
          </button>

          {/* Large Crisp Digital Clock with Tabular Numbers + 12h/24h Toggle */}
          <div className="group relative flex items-baseline justify-center gap-3">
            <time
              dateTime={now.toISOString()}
              className="zen-clock-digits select-none text-7xl font-semibold text-primary sm:text-8xl md:text-9xl"
            >
              {displayHours}:{minutes}
            </time>
            {meridiem && (
              <span className="text-2xl font-medium tracking-wide text-secondary sm:text-3xl">
                {meridiem}
              </span>
            )}
            <button
              type="button"
              onClick={onToggleClockFormat}
              title="Switch between 12-hour and 24-hour clock"
              className="glass-panel absolute -right-14 top-1/2 -translate-y-1/2 rounded-full border-white/10 px-2.5 py-1 text-[11px] font-semibold text-secondary opacity-0 transition-opacity duration-200 hover:border-strong hover:text-primary group-hover:opacity-100 focus:opacity-100"
            >
              {clockFormat.toUpperCase()}
            </button>
          </div>

          {/* Today's Date */}
          <p className="mt-3 text-base font-medium tracking-wide text-secondary sm:text-lg">
            {formattedDate}
          </p>
        </div>
      </section>
    );
  }
);

ZenHero.displayName = 'ZenHero';
