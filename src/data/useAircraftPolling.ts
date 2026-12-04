import { useEffect } from 'react';
import { mockAircraft } from '../../server/mockAircraft';
import { useStore } from './store';
import type { AircraftResponse } from './types';

const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
const IS_LOCAL =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1');
const CAN_FETCH_LIVE = Boolean(API_BASE) || IS_LOCAL;
const LIVE_INTERVAL_MS = 5000;
const HIDDEN_INTERVAL_MS = 30000;

export function refreshAircraft(): void {
  window.dispatchEvent(new Event('aircraft:refresh'));
}

export function useAircraftPolling(): void {
  const ingest = useStore((state) => state.ingest);
  const setConnectionError = useStore((state) => state.setConnectionError);
  const demoMode = useStore((state) => state.demoMode);
  const endpoint = `${API_BASE}/api/aircraft?lat=23.5&lon=121&radius=250`;

  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;
    let inFlight = false;
    let hasLiveData = false;

    const fetchOnce = async () => {
      if (inFlight || stopped) return;

      if (demoMode || !CAN_FETCH_LIVE) {
        ingest({
          source: 'mock',
          fetchedAt: Date.now(),
          degraded: true,
          error: demoMode
            ? undefined
            : 'No live ADS-B proxy is configured. Showing the demo scenario.',
          aircraft: mockAircraft(),
        });
        return;
      }

      inFlight = true;
      controller = new AbortController();

      try {
        const response = await fetch(endpoint, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) {
          throw new Error(`Aircraft API responded ${response.status}`);
        }
        const payload = (await response.json()) as AircraftResponse;
        if (!stopped) {
          if (payload.source !== 'mock') hasLiveData = true;
          ingest(payload);
        }
      } catch (error) {
        if (!stopped && (error as Error).name !== 'AbortError') {
          const message = (error as Error).message;
          if (!hasLiveData) {
            // GitHub Pages has no backend. Until the Cloudflare Worker is
            // configured, keep the demo scenario alive instead of showing an
            // empty map.
            ingest({
              source: 'mock',
              fetchedAt: Date.now(),
              degraded: true,
              error: message,
              aircraft: mockAircraft(),
            });
          } else {
            setConnectionError(message);
          }
        }
      } finally {
        inFlight = false;
      }
    };

    const schedule = () => {
      if (stopped) return;
      const delay = document.hidden ? HIDDEN_INTERVAL_MS : LIVE_INTERVAL_MS;
      timer = window.setTimeout(async () => {
        await fetchOnce();
        schedule();
      }, delay);
    };

    const onRefresh = () => {
      void fetchOnce();
    };
    const onVisibility = () => {
      if (!document.hidden) void fetchOnce();
    };

    window.addEventListener('aircraft:refresh', onRefresh);
    document.addEventListener('visibilitychange', onVisibility);

    void fetchOnce().then(schedule);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      controller?.abort();
      window.removeEventListener('aircraft:refresh', onRefresh);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ingest, setConnectionError, demoMode, endpoint]);
}
