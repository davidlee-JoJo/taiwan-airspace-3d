import type { Aircraft } from '../shared/types';

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function str(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function dedupe(aircraft: Aircraft[]): Aircraft[] {
  const byHex = new Map<string, Aircraft>();
  for (const item of aircraft) {
    const existing = byHex.get(item.hex);
    if (!existing) {
      byHex.set(item.hex, item);
      continue;
    }
    const existingAge = existing.seenPosSec ?? Number.POSITIVE_INFINITY;
    const nextAge = item.seenPosSec ?? Number.POSITIVE_INFINITY;
    if (nextAge < existingAge) byHex.set(item.hex, item);
  }
  return [...byHex.values()].slice(0, 500);
}

/**
 * Normalizes the ADSBExchange-compatible JSON returned by adsb.lol and
 * airplanes.live. Altitudes stay in feet, speeds in knots, vertical rates in
 * feet per minute.
 */
export function normalizeAdsbLike(payload: unknown, source: string): Aircraft[] {
  const records =
    payload && typeof payload === 'object' && Array.isArray((payload as { ac?: unknown[] }).ac)
      ? ((payload as { ac: unknown[] }).ac)
      : [];

  const out: Aircraft[] = [];
  const now = Date.now();

  for (const raw of records) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = raw as Record<string, unknown>;

    const hex = str(rec.hex);
    const lat = num(rec.lat);
    const lon = num(rec.lon);
    if (!hex || lat == null || lon == null) continue;

    const altBaroRaw = rec.alt_baro;
    const onGround = altBaroRaw === 'ground';
    const altFt = onGround ? 0 : num(altBaroRaw);

    out.push({
      hex: hex.toLowerCase(),
      callsign: str(rec.flight)?.toUpperCase() ?? null,
      registration: str(rec.r),
      type: str(rec.t),
      lat,
      lon,
      altFt,
      altGeomFt: num(rec.alt_geom),
      onGround,
      gsKt: num(rec.gs),
      track: num(rec.track),
      baroRateFpm: num(rec.baro_rate),
      geomRateFpm: num(rec.geom_rate),
      squawk: str(rec.squawk),
      category: str(rec.category),
      seenPosSec: num(rec.seen_pos),
      source,
      updatedAt: now,
    });
  }

  return dedupe(out);
}

/**
 * OpenSky states/all fallback. OpenSky reports meters, m/s and m/s vertical
 * rate; convert everything to the app's imperial units.
 */
export function normalizeOpenSky(payload: unknown): Aircraft[] {
  const states =
    payload && typeof payload === 'object' && Array.isArray((payload as { states?: unknown[] }).states)
      ? ((payload as { states: unknown[] }).states)
      : [];

  const out: Aircraft[] = [];
  const now = Date.now();

  for (const raw of states) {
    if (!Array.isArray(raw)) continue;
    const hex = typeof raw[0] === 'string' ? raw[0].toLowerCase() : null;
    const lon = num(raw[5]);
    const lat = num(raw[6]);
    if (!hex || lat == null || lon == null) continue;

    const altMeters = num(raw[7]);
    const geoMeters = num(raw[13]);
    const velocityMps = num(raw[9]);
    const verticalMps = num(raw[11]);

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
      track: num(raw[10]),
      baroRateFpm: verticalMps == null ? null : Math.round(verticalMps * 196.8504),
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
