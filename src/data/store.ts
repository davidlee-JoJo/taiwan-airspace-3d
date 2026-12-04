import { create } from 'zustand';
import type { Aircraft, AircraftResponse, TrackPoint } from './types';
import { DEFAULT_FILTERS, type Filters } from './filters';

export type ConnectionStatus = 'connecting' | 'live' | 'mock' | 'stale' | 'offline';

export interface Layers {
  labels: boolean;
  allTrails: boolean;
  lighting: boolean;
}

export type MobilePanel = 'browse' | 'detail' | null;

interface Connection {
  status: ConnectionStatus;
  lastUpdate: number | null;
  fetchedAt: number | null;
  source: string | null;
  error: string | null;
}

interface StoreState {
  aircraft: Map<string, Aircraft>;
  history: Map<string, TrackPoint[]>;
  selectedHex: string | null;
  compareHex: string | null;
  compareMode: boolean;
  filters: Filters;
  layers: Layers;
  connection: Connection;
  mobilePanel: MobilePanel;
  demoMode: boolean;
  ingest: (response: AircraftResponse) => void;
  setConnectionError: (message: string) => void;
  select: (hex: string) => void;
  clearSelection: () => void;
  startCompare: () => void;
  clearCompare: () => void;
  setFilters: (patch: Partial<Filters>) => void;
  toggleType: (type: string) => void;
  resetFilters: () => void;
  toggleLayer: (key: keyof Layers) => void;
  setMobilePanel: (panel: MobilePanel) => void;
  setDemoMode: (enabled: boolean) => void;
}

const MAX_HISTORY_POINTS = 90;
const HISTORY_WINDOW_MS = 10 * 60 * 1000;

function appendHistory(
  history: Map<string, TrackPoint[]>,
  aircraft: Map<string, Aircraft>,
  now: number,
): Map<string, TrackPoint[]> {
  const next = new Map<string, TrackPoint[]>();

  for (const [hex, item] of aircraft) {
    const points = history.get(hex) ?? [];
    const last = points[points.length - 1];
    const moved =
      !last ||
      Math.abs(last.lat - item.lat) > 0.00025 ||
      Math.abs(last.lon - item.lon) > 0.00025;
    const aged = !last || now - last.t > 8000;

    let updated = points;
    if (moved || aged) {
      updated = [
        ...points,
        {
          t: now,
          lat: item.lat,
          lon: item.lon,
          altFt: item.onGround ? 0 : item.altGeomFt ?? item.altFt,
        },
      ];
      if (updated.length > MAX_HISTORY_POINTS) {
        updated = updated.slice(updated.length - MAX_HISTORY_POINTS);
      }
    }
    next.set(hex, updated);
  }

  // Keep recently-lost aircraft trails for a little while.
  for (const [hex, points] of history) {
    if (next.has(hex)) continue;
    const last = points[points.length - 1];
    if (last && now - last.t < HISTORY_WINDOW_MS) {
      next.set(hex, points);
    }
  }

  return next;
}

export const useStore = create<StoreState>((set, get) => ({
  aircraft: new Map(),
  history: new Map(),
  selectedHex: null,
  compareHex: null,
  compareMode: false,
  filters: DEFAULT_FILTERS,
  layers: {
    labels: true,
    allTrails: false,
    lighting: false,
  },
  connection: {
    status: 'connecting',
    lastUpdate: null,
    fetchedAt: null,
    source: null,
    error: null,
  },
  mobilePanel: null,
  demoMode: false,

  ingest: (response) => {
    const now = Date.now();
    const aircraft = new Map<string, Aircraft>();
    for (const item of response.aircraft) {
      aircraft.set(item.hex, item);
    }

    const state = get();
    const history = appendHistory(state.history, aircraft, now);
    const selectedHex = state.selectedHex && aircraft.has(state.selectedHex)
      ? state.selectedHex
      : null;
    const compareHex = state.compareHex && aircraft.has(state.compareHex)
      ? state.compareHex
      : null;

    set({
      aircraft,
      history,
      selectedHex,
      compareHex,
      compareMode: compareHex ? false : state.compareMode,
      connection: {
        status: response.source === 'mock' ? 'mock' : 'live',
        lastUpdate: now,
        fetchedAt: response.fetchedAt,
        source: response.source,
        error: response.error ?? null,
      },
    });
  },

  setConnectionError: (message) => {
    set((state) => ({
      connection: {
        ...state.connection,
        status: 'offline',
        error: message,
      },
    }));
  },

  select: (hex) => {
    const state = get();
    if (!state.aircraft.has(hex)) return;

    if (state.compareMode && state.selectedHex && state.selectedHex !== hex) {
      set({
        compareHex: hex,
        compareMode: false,
        mobilePanel: 'detail',
      });
      return;
    }

    set({
      selectedHex: hex,
      compareHex: null,
      compareMode: false,
      mobilePanel: 'detail',
    });
  },

  clearSelection: () => {
    set({
      selectedHex: null,
      compareHex: null,
      compareMode: false,
    });
  },

  startCompare: () => {
    if (!get().selectedHex) return;
    set({
      compareMode: true,
      compareHex: null,
      mobilePanel: 'detail',
    });
  },

  clearCompare: () => {
    set({
      compareHex: null,
      compareMode: false,
    });
  },

  setFilters: (patch) => {
    set((state) => ({
      filters: {
        ...state.filters,
        ...patch,
      },
    }));
  },

  toggleType: (type) => {
    set((state) => {
      const has = state.filters.types.includes(type);
      return {
        filters: {
          ...state.filters,
          types: has
            ? state.filters.types.filter((item) => item !== type)
            : [...state.filters.types, type],
        },
      };
    });
  },

  resetFilters: () => {
    set({ filters: DEFAULT_FILTERS });
  },

  toggleLayer: (key) => {
    set((state) => ({
      layers: {
        ...state.layers,
        [key]: !state.layers[key],
      },
    }));
  },

  setMobilePanel: (panel) => {
    set((state) => ({
      mobilePanel: state.mobilePanel === panel ? null : panel,
    }));
  },

  setDemoMode: (enabled) => {
    set({ demoMode: enabled });
  },
}));
