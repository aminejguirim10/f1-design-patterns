// Proxy contrôle l'accès à un service et peut réutiliser ses résultats.

// Calcule les données de télémétrie et évite les recalculs fréquents avec un cache.
export interface TelemetryData {
  speed: number;
  rpm: number;
  gear: number | string;
  gForce: number;
  calculatedPace: number;
  timestamp: number;
}

export interface ITelemetryService {
  getTelemetry(speedKmh: number, pace: number): TelemetryData;
}

export class RealTelemetryService implements ITelemetryService {
  getTelemetry(speedKmh: number, pace: number): TelemetryData {
    const gear =
      speedKmh < 20 ? "N" : Math.min(8, Math.floor(speedKmh / 43) + 1);
    const rpm = speedKmh < 10 ? 4200 : 7000 + (speedKmh % 45) * 180;
    const gForce = Math.min(4.8, 0.4 + (speedKmh / 320) * 3.8);
    return {
      speed: Math.round(speedKmh),
      rpm: Math.round(rpm),
      gear,
      gForce: Number(gForce.toFixed(2)),
      calculatedPace: pace,
      timestamp: Date.now(),
    };
  }
}

// Réutilise les données récentes pour limiter les calculs de télémétrie.
export class TelemetryCacheProxy implements ITelemetryService {
  private static instance: TelemetryCacheProxy | null = null;
  private realService = new RealTelemetryService();
  private cache: { [key: string]: { data: TelemetryData; cachedAt: number } } =
    {};
  private cacheHits = 0;
  private cacheMisses = 0;

  public static getInstance(): TelemetryCacheProxy {
    return (this.instance ??= new TelemetryCacheProxy());
  }

  getTelemetry(speedKmh: number, pace: number): TelemetryData {
    const roundedSpeed = Math.round(speedKmh);
    const key = `${roundedSpeed}:${pace.toFixed(1)}`;
    const now = Date.now();

    if (this.cache[key] && now - this.cache[key].cachedAt < 200) {
      this.cacheHits++;
      return this.cache[key].data;
    }

    this.cacheMisses++;
    const fresh = this.realService.getTelemetry(speedKmh, pace);
    this.cache[key] = { data: fresh, cachedAt: now };
    return fresh;
  }

  getCacheStats() {
    return { hits: this.cacheHits, misses: this.cacheMisses };
  }
}
