import type { Aircraft } from '../shared/types';

interface MockSpec {
  hex: string;
  callsign: string;
  registration: string;
  type: string;
  start: [number, number];
  end: [number, number];
  altFt: number;
  gsKt: number;
  track: number;
  vsFpm: number;
  squawk: string;
  onGround?: boolean;
}

const CYCLE_MS = 10 * 60 * 1000;

/**
 * A hand-built Taiwan-area scenario. It includes three pairs on nearly
 * identical tracks at different altitudes so the separation tool is easy to
 * demo without live data.
 */
const SPECS: MockSpec[] = [
  // Same-track pair: northbound along the west coast.
  {
    hex: '899101',
    callsign: 'CAL101',
    registration: 'B-18901',
    type: 'A359',
    start: [23.55, 120.12],
    end: [25.35, 121.58],
    altFt: 35000,
    gsKt: 462,
    track: 42,
    vsFpm: 0,
    squawk: '2101',
  },
  {
    hex: '899102',
    callsign: 'EVA102',
    registration: 'B-17802',
    type: 'B77W',
    start: [23.48, 120.08],
    end: [25.28, 121.54],
    altFt: 36000,
    gsKt: 455,
    track: 42,
    vsFpm: 0,
    squawk: '2102',
  },
  // Same-track pair: southbound over the east coast.
  {
    hex: '899201',
    callsign: 'SJX301',
    registration: 'B-58301',
    type: 'A339',
    start: [25.18, 121.92],
    end: [22.55, 120.32],
    altFt: 33000,
    gsKt: 448,
    track: 218,
    vsFpm: 0,
    squawk: '2201',
  },
  {
    hex: '899202',
    callsign: 'ANA302',
    registration: 'JA9302',
    type: 'B789',
    start: [25.25, 121.98],
    end: [22.62, 120.38],
    altFt: 34000,
    gsKt: 442,
    track: 218,
    vsFpm: 0,
    squawk: '2202',
  },
  // Crossing pair at the same altitude: useful for the red separation state.
  {
    hex: '899301',
    callsign: 'CPA501',
    registration: 'B-KQ501',
    type: 'A35K',
    start: [22.85, 118.85],
    end: [24.65, 122.15],
    altFt: 37000,
    gsKt: 486,
    track: 62,
    vsFpm: 0,
    squawk: '2301',
  },
  {
    hex: '899302',
    callsign: 'JAL502',
    registration: 'JA502J',
    type: 'B77W',
    start: [24.65, 118.85],
    end: [22.85, 122.15],
    altFt: 37000,
    gsKt: 482,
    track: 118,
    vsFpm: 0,
    squawk: '2302',
  },
  // A few climbing/descending departures and arrivals.
  {
    hex: '899401',
    callsign: 'CAL201',
    registration: 'B-18201',
    type: 'A333',
    start: [25.08, 121.23],
    end: [25.95, 121.9],
    altFt: 12500,
    gsKt: 310,
    track: 48,
    vsFpm: 1760,
    squawk: '2401',
  },
  {
    hex: '899402',
    callsign: 'EVA202',
    registration: 'B-16202',
    type: 'A321',
    start: [24.95, 121.35],
    end: [24.2, 120.55],
    altFt: 8600,
    gsKt: 265,
    track: 232,
    vsFpm: -1280,
    squawk: '2402',
  },
  {
    hex: '899403',
    callsign: 'KAL401',
    registration: 'HL8401',
    type: 'B738',
    start: [24.8, 121.1],
    end: [25.6, 122.1],
    altFt: 21000,
    gsKt: 380,
    track: 55,
    vsFpm: 960,
    squawk: '2403',
  },
  {
    hex: '899404',
    callsign: 'CSN402',
    registration: 'B-5402',
    type: 'A320',
    start: [24.2, 119.7],
    end: [23.0, 121.2],
    altFt: 18000,
    gsKt: 365,
    track: 145,
    vsFpm: -640,
    squawk: '2404',
  },
  // Over-water and cross-strait traffic.
  {
    hex: '899501',
    callsign: 'HKE501',
    registration: 'B-LC501',
    type: 'A320',
    start: [22.2, 119.2],
    end: [24.4, 120.4],
    altFt: 29000,
    gsKt: 430,
    track: 28,
    vsFpm: 0,
    squawk: '2501',
  },
  {
    hex: '899502',
    callsign: 'TGW502',
    registration: '9V-T502',
    type: 'A21N',
    start: [23.2, 122.4],
    end: [22.0, 120.8],
    altFt: 31000,
    gsKt: 438,
    track: 218,
    vsFpm: 0,
    squawk: '2502',
  },
  {
    hex: '899503',
    callsign: 'PAL503',
    registration: 'RP-C503',
    type: 'A333',
    start: [21.9, 121.0],
    end: [24.6, 121.9],
    altFt: 39000,
    gsKt: 470,
    track: 18,
    vsFpm: 0,
    squawk: '2503',
  },
  {
    hex: '899504',
    callsign: 'VJC504',
    registration: 'VN-A504',
    type: 'A321',
    start: [22.6, 118.9],
    end: [25.0, 120.6],
    altFt: 27000,
    gsKt: 425,
    track: 32,
    vsFpm: 0,
    squawk: '2504',
  },
  {
    hex: '899505',
    callsign: 'CES505',
    registration: 'B-6505',
    type: 'A330',
    start: [25.6, 119.2],
    end: [23.2, 121.6],
    altFt: 34000,
    gsKt: 455,
    track: 150,
    vsFpm: 0,
    squawk: '2505',
  },
  {
    hex: '899506',
    callsign: 'CHH506',
    registration: 'B-6506',
    type: 'B738',
    start: [24.8, 118.8],
    end: [22.8, 120.0],
    altFt: 26000,
    gsKt: 410,
    track: 158,
    vsFpm: 0,
    squawk: '2506',
  },
  {
    hex: '899507',
    callsign: 'JJP507',
    registration: 'JA507J',
    type: 'A320',
    start: [25.5, 122.4],
    end: [23.4, 120.9],
    altFt: 32000,
    gsKt: 440,
    track: 208,
    vsFpm: 0,
    squawk: '2507',
  },
  {
    hex: '899508',
    callsign: 'TTW508',
    registration: 'B-5008',
    type: 'A320',
    start: [22.4, 120.0],
    end: [24.9, 121.5],
    altFt: 30000,
    gsKt: 435,
    track: 34,
    vsFpm: 0,
    squawk: '2508',
  },
  {
    hex: '899509',
    callsign: 'EVA509',
    registration: 'B-16509',
    type: 'A321',
    start: [23.8, 122.2],
    end: [25.4, 121.0],
    altFt: 16000,
    gsKt: 340,
    track: 320,
    vsFpm: 0,
    squawk: '2509',
  },
  {
    hex: '899510',
    callsign: 'CAL510',
    registration: 'B-18510',
    type: 'A333',
    start: [22.1, 120.5],
    end: [24.0, 121.9],
    altFt: 24000,
    gsKt: 405,
    track: 38,
    vsFpm: 0,
    squawk: '2510',
  },
  // Ground traffic at Taoyuan and Songshan.
  {
    hex: '899601',
    callsign: 'CAL601',
    registration: 'B-18601',
    type: 'A333',
    start: [25.077, 121.232],
    end: [25.077, 121.232],
    altFt: 0,
    gsKt: 12,
    track: 230,
    vsFpm: 0,
    squawk: '2601',
    onGround: true,
  },
  {
    hex: '899602',
    callsign: 'EVA602',
    registration: 'B-16602',
    type: 'A321',
    start: [25.069, 121.552],
    end: [25.069, 121.552],
    altFt: 0,
    gsKt: 8,
    track: 100,
    vsFpm: 0,
    squawk: '2602',
    onGround: true,
  },
  // A handful of additional en-route aircraft to make the map feel alive.
  ...Array.from({ length: 16 }, (_, i): MockSpec => {
    const angle = (i / 16) * Math.PI * 2;
    const radiusLat = 1.1 + (i % 4) * 0.28;
    const radiusLon = 1.0 + (i % 5) * 0.22;
    const startLat = 23.7 + Math.cos(angle) * radiusLat;
    const startLon = 120.9 + Math.sin(angle) * radiusLon;
    const endLat = 23.7 - Math.cos(angle) * radiusLat;
    const endLon = 120.9 - Math.sin(angle) * radiusLon;
    const airlines = ['CAL', 'EVA', 'SJX', 'CPA', 'JAL', 'ANA', 'KAL', 'HKE'];
    const types = ['A320', 'A321', 'B738', 'A333', 'B77W', 'A359', 'B789', 'A339'];
    const airline = airlines[i % airlines.length];
    return {
      hex: `8997${String(i).padStart(2, '0')}`,
      callsign: `${airline}7${String(i).padStart(2, '0')}`,
      registration: `B-17${String(i).padStart(3, '0')}`,
      type: types[i % types.length],
      start: [startLat, startLon],
      end: [endLat, endLon],
      altFt: 14000 + (i % 7) * 3800,
      gsKt: 360 + (i % 6) * 22,
      track: (Math.atan2(endLon - startLon, endLat - startLat) * 180) / Math.PI,
      vsFpm: i % 3 === 0 ? 640 : 0,
      squawk: String(2700 + i),
    };
  }),
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function mockAircraft(now = Date.now()): Aircraft[] {
  const phase = (now % CYCLE_MS) / CYCLE_MS;
  // Ping-pong so the same scenario stays in view instead of flying away.
  const t = phase < 0.5 ? phase * 2 : (1 - phase) * 2;

  return SPECS.map((spec) => {
    const lat = lerp(spec.start[0], spec.end[0], t);
    const lon = lerp(spec.start[1], spec.end[1], t);
    return {
      hex: spec.hex,
      callsign: spec.callsign,
      registration: spec.registration,
      type: spec.type,
      lat,
      lon,
      altFt: spec.altFt,
      altGeomFt: spec.altFt + 120,
      onGround: spec.onGround ?? false,
      gsKt: spec.gsKt,
      track: spec.track,
      baroRateFpm: spec.vsFpm,
      geomRateFpm: spec.vsFpm,
      squawk: spec.squawk,
      category: 'A5',
      seenPosSec: 0,
      source: 'mock',
      updatedAt: now,
    };
  });
}
