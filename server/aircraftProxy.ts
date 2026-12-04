import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AircraftResponse } from '../shared/types';
import { normalizeAdsbLike } from './normalize.ts';
import { mockAircraft } from './mockAircraft.ts';

const CACHE_MS = 4000;
const UPSTREAM_TIMEOUT_MS = 9000;

let cache: { at: number; payload: AircraftResponse } | null = null;

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.end(body);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readNumber(value: string | null, fallback: number): number {
  if (value == null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function fetchLive(lat: number, lon: number, radius: number): Promise<AircraftResponse> {
  const upstream = `https://api.adsb.lol/v2/point/${lat}/${lon}/${radius}`;
  const response = await fetch(upstream, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'taiwan-airspace-3d-dev/0.1',
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`adsb.lol responded ${response.status}`);
  }

  const payload = await response.json();
  const aircraft = normalizeAdsbLike(payload, 'adsb.lol');
  return {
    source: 'adsb.lol',
    fetchedAt: Date.now(),
    aircraft,
  };
}

/**
 * Vite dev middleware. It mirrors the production Cloudflare Worker contract:
 * GET /api/aircraft?lat=..&lon=..&radius=..
 */
export function aircraftProxy() {
  return async (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const url = new URL(req.url ?? '/', 'http://localhost');
    const lat = clamp(readNumber(url.searchParams.get('lat'), 23.5), -90, 90);
    const lon = clamp(readNumber(url.searchParams.get('lon'), 121), -180, 180);
    const radius = clamp(readNumber(url.searchParams.get('radius'), 250), 10, 250);
    const forcedSource = url.searchParams.get('source');

    if (forcedSource === 'mock') {
      sendJson(res, 200, {
        source: 'mock',
        fetchedAt: Date.now(),
        aircraft: mockAircraft(),
      } satisfies AircraftResponse);
      return;
    }

    if (cache && Date.now() - cache.at < CACHE_MS) {
      sendJson(res, 200, cache.payload);
      return;
    }

    try {
      const payload = await fetchLive(lat, lon, radius);
      cache = { at: Date.now(), payload };
      sendJson(res, 200, payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[aircraft-proxy] live source unavailable: ${message}`);
      const payload: AircraftResponse = {
        source: 'mock',
        fetchedAt: Date.now(),
        degraded: true,
        error: message,
        aircraft: mockAircraft(),
      };
      sendJson(res, 200, payload);
    }
  };
}
