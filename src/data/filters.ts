import type { Aircraft } from './types';

export interface Filters {
  minAltFt: number;
  maxAltFt: number;
  minGsKt: number;
  maxGsKt: number;
  query: string;
  types: string[];
  includeGround: boolean;
}

export const DEFAULT_FILTERS: Filters = {
  minAltFt: 0,
  maxAltFt: 45000,
  minGsKt: 0,
  maxGsKt: 700,
  query: '',
  types: [],
  includeGround: true,
};

export function filterAircraft(
  aircraft: Map<string, Aircraft>,
  filters: Filters,
): Aircraft[] {
  const query = filters.query.trim().toUpperCase();
  const types = new Set(filters.types);
  const out: Aircraft[] = [];

  for (const item of aircraft.values()) {
    if (item.onGround && !filters.includeGround) continue;
    if (!item.onGround) {
      if (item.altFt != null && (item.altFt < filters.minAltFt || item.altFt > filters.maxAltFt)) {
        continue;
      }
      if (item.gsKt != null && (item.gsKt < filters.minGsKt || item.gsKt > filters.maxGsKt)) {
        continue;
      }
    }
    if (types.size > 0 && (!item.type || !types.has(item.type))) continue;
    if (query) {
      const haystack = [
        item.callsign ?? '',
        item.hex,
        item.registration ?? '',
        item.type ?? '',
      ]
        .join(' ')
        .toUpperCase();
      if (!haystack.includes(query)) continue;
    }
    out.push(item);
  }

  return out.sort((a, b) => (b.altFt ?? -1) - (a.altFt ?? -1));
}

export function getTypeOptions(
  aircraft: Map<string, Aircraft>,
  limit = 12,
): Array<{ type: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of aircraft.values()) {
    if (!item.type) continue;
    counts.set(item.type, (counts.get(item.type) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type))
    .slice(0, limit);
}
