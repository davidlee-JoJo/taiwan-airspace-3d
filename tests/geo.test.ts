import { describe, expect, it } from 'vitest';
import type { Aircraft } from '../shared/types';
import {
  angleDiff,
  closureRateKt,
  haversineNm,
  initialBearingDeg,
  separationMetrics,
} from '../src/data/geo';

function ac(partial: Partial<Aircraft> & Pick<Aircraft, 'lat' | 'lon'>): Aircraft {
  const defaults = {
    hex: 'abc123',
    callsign: 'TEST1',
    registration: null,
    type: 'A320',
    altFt: 35000,
    altGeomFt: 35100,
    onGround: false,
    gsKt: 450,
    track: 0,
    baroRateFpm: 0,
    geomRateFpm: 0,
    squawk: '2000',
    category: 'A5',
    seenPosSec: 0,
    source: 'test',
    updatedAt: Date.now(),
  };
  return {
    ...defaults,
    ...partial,
    lat: partial.lat,
    lon: partial.lon,
  };
}

describe('great-circle helpers', () => {
  it('measures Taipei to Kaohsiung at roughly 160 nm', () => {
    const distance = haversineNm(
      { lat: 25.033, lon: 121.565 },
      { lat: 22.627, lon: 120.301 },
    );
    expect(distance).toBeGreaterThan(155);
    expect(distance).toBeLessThan(165);
  });

  it('computes a south-westerly initial bearing', () => {
    const bearing = initialBearingDeg(
      { lat: 25.033, lon: 121.565 },
      { lat: 22.627, lon: 120.301 },
    );
    expect(bearing).toBeGreaterThan(200);
    expect(bearing).toBeLessThan(212);
  });

  it('wraps angle differences around north', () => {
    expect(angleDiff(10, 350)).toBe(20);
    expect(angleDiff(350, 10)).toBe(-20);
    expect(angleDiff(0, 180)).toBe(180);
  });
});

describe('separation metrics', () => {
  it('projects a trailing aircraft onto the leader track', () => {
    const leader = ac({ lat: 23.1, lon: 120, track: 0, gsKt: 400 });
    const trailing = ac({ lat: 23.0, lon: 120, track: 0, gsKt: 500 });
    const metrics = separationMetrics(leader, trailing);
    expect(metrics.alongTrackNm).toBeLessThan(0);
    expect(Math.abs(metrics.crossTrackNm)).toBeLessThan(0.2);
    expect(metrics.sameTrack).toBe(true);
  });

  it('reports a closing rate when the trailing aircraft is faster', () => {
    const leader = ac({ lat: 23.1, lon: 120, track: 0, gsKt: 400 });
    const trailing = ac({ lat: 23.0, lon: 120, track: 0, gsKt: 500 });
    expect(closureRateKt(leader, trailing)).toBeCloseTo(-100, 0);
  });

  it('classifies vertical separation thresholds', () => {
    const a = ac({ lat: 23, lon: 120, altFt: 35000 });
    const red = ac({ lat: 23.1, lon: 120, altFt: 34500 });
    const amber = ac({ lat: 23.1, lon: 120, altFt: 33500 });
    const green = ac({ lat: 23.1, lon: 120, altFt: 31000 });
    expect(separationMetrics(a, red).severity).toBe('red');
    expect(separationMetrics(a, amber).severity).toBe('amber');
    expect(separationMetrics(a, green).severity).toBe('green');
  });

  it('computes slant range from horizontal and vertical separation', () => {
    const a = ac({ lat: 23, lon: 120, altFt: 35000 });
    const b = ac({ lat: 23.1, lon: 120, altFt: 34000 });
    const metrics = separationMetrics(a, b);
    expect(metrics.slantNm).not.toBeNull();
    expect(metrics.slantNm!).toBeGreaterThan(metrics.distanceNm);
  });
});
