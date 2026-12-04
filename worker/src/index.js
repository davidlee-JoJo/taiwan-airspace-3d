const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const CACHE_SECONDS = 5;
const MAX_AIRCRAFT = 500;

function json(payload, status = 200, cacheSeconds = 0) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheSeconds
        ? `public, max-age=${cacheSeconds}`
        : 'no-store',
    },
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function number(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function text(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function dedupe(aircraft) {
  const byHex = new Map();
  for (const item of aircraft) {
    const existing = byHex.get(item.hex);
    if (!existing) {
      byHex.set(item.hex, item);
      continue;
    }
    if ((item.seenPosSec ?? Infinity) < (existing.seenPosSec ?? Infinity)) {
      byHex.set(item.hex, item);
    }
  }
  return [...byHex.values()].slice(0, MAX_AIRCRAFT);
}

/** ADSBExchange-compatible payload from adsb.lol / airplanes.live. */
function normalizeAdsbLike(payload, source) {
  const records =
    payload && typeof payload === 'object' && Array.isArray(payload.ac)
      ? payload.ac
      : [];
  const now = Date.now();
  const out = [];

  for (const raw of records) {
    if (!raw || typeof raw !== 'object') continue;
    const hex = text(raw.hex);
    const lat = number(raw.lat);
    const lon = number(raw.lon);
    if (!hex || lat == null || lon == null) continue;

    const onGround = raw.alt_baro === 'ground';
    out.push({
      hex: hex.toLowerCase(),
      callsign: text(raw.flight)?.toUpperCase() ?? null,
      registration: text(raw.r),
      type: text(raw.t),
      lat,
      lon,
      altFt: onGround ? 0 : number(raw.alt_baro),
      altGeomFt: number(raw.alt_geom),
      onGround,
      gsKt: number(raw.gs),
      track: number(raw.track),
      baroRateFpm: number(raw.baro_rate),
      geomRateFpm: number(raw.geom_rate),
      squawk: text(raw.squawk),
      category: text(raw.category),
      seenPosSec: number(raw.seen_pos),
      source,
      updatedAt: now,
    });
  }

  return dedupe(out);
}

function normalizeOpenSky(payload) {
  const states =
    payload && typeof payload === 'object' && Array.isArray(payload.states)
      ? payload.states
      : [];
  const now = Date.now();
  const out = [];

  for (const raw of states) {
    if (!Array.isArray(raw)) continue;
    const hex = typeof raw[0] === 'string' ? raw[0].toLowerCase() : null;
    const lon = number(raw[5]);
    const lat = number(raw[6]);
    if (!hex || lat == null || lon == null) continue;

    const altMeters = number(raw[7]);
    const geoMeters = number(raw[13]);
    const velocityMps = number(raw[9]);
    const verticalMps = number(raw[11]);

    out.push({
      hex,
      callsign: typeof raw[1] === 'string' ? raw[1].trim().toUpperCase() || null : null,
      registration: null,
      type: null,
      lat,
      lon,
      altFt: altMeters == null ? null : Math.round(altMeters * 3.28084),
      altGeomFt: geoMeters == null ? null : Math.round(geoMeters * 3.28084),
      onGround: raw[8] === true,
      gsKt: velocityMps == null ? null : Math.round(velocityMps * 1.943844),
      track: number(raw[10]),
      baroRateFpm:
        verticalMps == null ? null : Math.round(verticalMps * 196.8504),
      geomRateFpm: null,
      squawk: typeof raw[14] === 'string' ? raw[14] : null,
      category: null,
      seenPosSec: 0,
      source: 'opensky',
      updatedAt: now,
    });
  }

  return dedupe(out);
}

async function fetchAdsbLike(source, url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`${source} ${response.status}`);
  const payload = await response.json();
  const aircraft = normalizeAdsbLike(payload, source);
  if (aircraft.length === 0) throw new Error(`${source} returned no aircraft`);
  return { source, aircraft };
}

async function fetchOpenSky(lat, lon, radius) {
  const latDelta = radius / 60;
  const lonDelta = radius / (60 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const url =
    'https://opensky-network.org/api/states/all' +
    `?lamin=${lat - latDelta}&lomin=${lon - lonDelta}` +
    `&lamax=${lat + latDelta}&lomax=${lon + lonDelta}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`opensky ${response.status}`);
  const payload = await response.json();
  const aircraft = normalizeOpenSky(payload);
  if (aircraft.length === 0) throw new Error('opensky returned no aircraft');
  return { source: 'opensky', aircraft };
}

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'GET') {
      return json({ error: 'Method not allowed' }, 405);
    }

    const url = new URL(request.url);
    const lat = clamp(number(url.searchParams.get('lat')) ?? 23.5, -90, 90);
    const lon = clamp(number(url.searchParams.get('lon')) ?? 121, -180, 180);
    const radius = clamp(
      number(url.searchParams.get('radius')) ?? 250,
      10,
      250,
    );

    const cache = caches.default;
    const cacheKey = new Request(
      `${url.origin}/api/aircraft?lat=${lat}&lon=${lon}&radius=${radius}`,
      { method: 'GET' },
    );
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    const errors = [];
    const adsbSources = [
      ['adsb.lol', `https://api.adsb.lol/v2/point/${lat}/${lon}/${radius}`],
      [
        'airplanes.live',
        `https://api.airplanes.live/v2/point/${lat}/${lon}/${radius}`,
      ],
    ];

    for (const [name, upstream] of adsbSources) {
      try {
        const result = await fetchAdsbLike(name, upstream);
        const response = json(
          { ...result, fetchedAt: Date.now() },
          200,
          CACHE_SECONDS,
        );
        await cache.put(cacheKey, response.clone());
        return response;
      } catch (error) {
        errors.push(String(error));
      }
    }

    try {
      const result = await fetchOpenSky(lat, lon, radius);
      const response = json(
        { ...result, fetchedAt: Date.now() },
        200,
        CACHE_SECONDS,
      );
      await cache.put(cacheKey, response.clone());
      return response;
    } catch (error) {
      errors.push(String(error));
    }

    return json(
      {
        error: 'All aircraft sources are unavailable',
        details: errors,
        fetchedAt: Date.now(),
      },
      502,
    );
  },
};
