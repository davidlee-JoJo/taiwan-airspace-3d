export interface Aircraft {
  hex: string;
  callsign: string | null;
  registration: string | null;
  type: string | null;
  lat: number;
  lon: number;
  /** Barometric altitude in feet. 0 when on the ground. */
  altFt: number | null;
  /** Geometric altitude in feet, when the source provides it. */
  altGeomFt: number | null;
  onGround: boolean;
  /** Ground speed in knots. */
  gsKt: number | null;
  /** True track over the ground in degrees clockwise from north. */
  track: number | null;
  /** Barometric vertical rate in feet per minute. */
  baroRateFpm: number | null;
  /** Geometric vertical rate in feet per minute. */
  geomRateFpm: number | null;
  squawk: string | null;
  category: string | null;
  seenPosSec: number | null;
  source: string;
  updatedAt: number;
}

export interface AircraftResponse {
  source: string;
  fetchedAt: number;
  aircraft: Aircraft[];
  degraded?: boolean;
  error?: string;
}

export interface TrackPoint {
  t: number;
  lat: number;
  lon: number;
  altFt: number | null;
}
