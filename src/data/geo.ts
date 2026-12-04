import type { Aircraft } from './types';

const EARTH_RADIUS_NM = 3440.065;
const FT_PER_NM = 6076.12;

export interface LatLon {
  lat: number;
  lon: number;
}

export type SeparationSeverity = 'red' | 'amber' | 'green' | 'unknown';

export interface SeparationMetrics {
  distanceNm: number;
  bearingAB: number;
  trackDiffA: number;
  trackDiffB: number;
  headingDiff: number;
  crossTrackNm: number;
  alongTrackNm: number;
  deltaAltFt: number | null;
  slantNm: number | null;
  closureKt: number | null;
  sameTrack: boolean;
  severity: SeparationSeverity;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDegrees(rad: number): number {
  return (rad * 180) / Math.PI;
}

/** Signed smallest difference a - b, in (-180, 180]. */
export function angleDiff(a: number, b: number): number {
  let diff = (a - b) % 360;
  if (diff > 180) diff -= 360;
  if (diff <= -180) diff += 360;
  return diff;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + angleDiff(b, a) * t;
}

export function haversineNm(a: LatLon, b: LatLon): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLat = lat2 - lat1;
  const dLon = toRadians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial great-circle bearing from a to b, degrees clockwise from north. */
export function initialBearingDeg(a: LatLon, b: LatLon): number {
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);
  const dLon = toRadians(b.lon - a.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDegrees(Math.atan2(y, x)) + 360) % 360;
}

export function flightLevel(altFt: number | null): string {
  if (altFt == null) return '—';
  return `FL${Math.round(altFt / 100)}`;
}

/**
 * Projects B onto A's track. Positive along-track means B is ahead of A;
 * positive cross-track means B is right of A's track.
 */
export function projectOntoTrack(a: Aircraft, b: Aircraft): {
  distanceNm: number;
  bearingAB: number;
  alongTrackNm: number;
  crossTrackNm: number;
  trackDiffA: number;
} {
  const distanceNm = haversineNm(a, b);
  const bearingAB = initialBearingDeg(a, b);
  const trackDiffA = angleDiff(bearingAB, a.track ?? 0);
  return {
    distanceNm,
    bearingAB,
    alongTrackNm: distanceNm * Math.cos(toRadians(trackDiffA)),
    crossTrackNm: distanceNm * Math.sin(toRadians(trackDiffA)),
    trackDiffA,
  };
}

/**
 * Positive range rate means opening; negative means closing, in knots.
 * Uses a local east/north tangent plane, which is accurate at the ranges
 * shown by this app.
 */
export function closureRateKt(a: Aircraft, b: Aircraft): number | null {
  if (a.gsKt == null || b.gsKt == null) return null;
  const distanceNm = haversineNm(a, b);
  if (distanceNm < 0.05) return null;

  const meanLat = toRadians((a.lat + b.lat) / 2);
  const northNm = (b.lat - a.lat) * 60;
  const eastNm = (b.lon - a.lon) * 60 * Math.cos(meanLat);

  const trackA = toRadians(a.track ?? 0);
  const trackB = toRadians(b.track ?? 0);
  const aEast = a.gsKt * Math.sin(trackA);
  const aNorth = a.gsKt * Math.cos(trackA);
  const bEast = b.gsKt * Math.sin(trackB);
  const bNorth = b.gsKt * Math.cos(trackB);

  return (eastNm * (bEast - aEast) + northNm * (bNorth - aNorth)) / distanceNm;
}

export function separationMetrics(a: Aircraft, b: Aircraft): SeparationMetrics {
  const projection = projectOntoTrack(a, b);
  const trackDiffB = angleDiff(projection.bearingAB + 180, b.track ?? 0);
  const headingDiff = Math.abs(angleDiff(a.track ?? 0, b.track ?? 0));
  const deltaAltFt =
    a.altFt == null || b.altFt == null ? null : Math.abs(a.altFt - b.altFt);
  const slantNm =
    deltaAltFt == null
      ? null
      : Math.sqrt(projection.distanceNm ** 2 + (deltaAltFt / FT_PER_NM) ** 2);

  let severity: SeparationSeverity = 'unknown';
  if (deltaAltFt != null) {
    if (deltaAltFt < 1000) severity = 'red';
    else if (deltaAltFt < 2000) severity = 'amber';
    else severity = 'green';
  }

  const sameTrack =
    projection.distanceNm < 40 &&
    headingDiff < 15 &&
    Math.abs(projection.crossTrackNm) < 3;

  return {
    ...projection,
    trackDiffB,
    headingDiff,
    deltaAltFt,
    slantNm,
    closureKt: closureRateKt(a, b),
    sameTrack,
    severity,
  };
}

export function formatAltFt(altFt: number | null, onGround = false): string {
  if (onGround) return 'GND';
  if (altFt == null) return '—';
  return `${Math.round(altFt).toLocaleString('en-US')} ft`;
}

export function formatAltCompact(altFt: number | null, onGround = false): string {
  if (onGround) return 'GND';
  if (altFt == null) return '—';
  return `FL${Math.round(altFt / 100)}`;
}

export function formatSpeed(gsKt: number | null): string {
  if (gsKt == null) return '—';
  return `${Math.round(gsKt)} kt`;
}

export function formatVs(vsFpm: number | null): string {
  if (vsFpm == null) return '—';
  const rounded = Math.round(vsFpm);
  if (rounded === 0) return '0 ft/min';
  return `${rounded > 0 ? '+' : ''}${rounded.toLocaleString('en-US')} ft/min`;
}

export function formatNm(nm: number | null, digits = 1): string {
  if (nm == null || !Number.isFinite(nm)) return '—';
  return `${nm.toFixed(digits)} nm`;
}

export function formatKmFromNm(nm: number | null): string {
  if (nm == null || !Number.isFinite(nm)) return '—';
  return `${(nm * 1.852).toFixed(1)} km`;
}

export function formatCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${ns} ${Math.abs(lon).toFixed(4)}°${ew}`;
}
