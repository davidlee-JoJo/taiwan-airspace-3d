import { useEffect, useRef } from 'react';
import { formatAge, formatClock } from '../data/format';
import { useStore } from '../data/store';
import { useNow } from '../data/useNow';
import { refreshAircraft } from '../data/useAircraftPolling';
import { flyHome } from '../cesium/camera';
import { useViewer } from '../cesium/ViewerContext';
import {
  ListIcon,
  PlaneIcon,
  RefreshIcon,
  SearchIcon,
  TargetIcon,
} from './icons';

function statusFor(
  status: string,
  ageSeconds: number | null,
  source: string | null,
): { label: string; className: string; title: string } {
  if (status === 'connecting') {
    return { label: 'CONNECTING', className: 'is-connecting', title: 'Connecting to the ADS-B feed' };
  }
  if (source === 'mock' || status === 'mock') {
    return {
      label: 'DEMO DATA',
      className: 'is-demo',
      title: 'Live ADS-B is unavailable; showing the built-in demo scenario',
    };
  }
  if (status === 'offline' || (ageSeconds != null && ageSeconds > 30)) {
    return {
      label: 'OFFLINE',
      className: 'is-offline',
      title: 'The live feed is unavailable; showing the last known positions',
    };
  }
  if (ageSeconds != null && ageSeconds > 12) {
    return {
      label: 'STALE',
      className: 'is-stale',
      title: `Last update ${formatAge(ageSeconds)}`,
    };
  }
  return {
    label: 'LIVE',
    className: 'is-live',
    title: `Updated ${formatAge(ageSeconds)}`,
  };
}

export function TopBar() {
  const viewer = useViewer();
  const now = useNow(1000);
  const aircraft = useStore((state) => state.aircraft);
  const connection = useStore((state) => state.connection);
  const query = useStore((state) => state.filters.query);
  const setFilters = useStore((state) => state.setFilters);
  const mobilePanel = useStore((state) => state.mobilePanel);
  const setMobilePanel = useStore((state) => state.setMobilePanel);
  const searchRef = useRef<HTMLInputElement>(null);

  const ageSeconds = connection.lastUpdate
    ? (now - connection.lastUpdate) / 1000
    : null;
  const status = statusFor(connection.status, ageSeconds, connection.source);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand__mark" aria-hidden="true">
          <PlaneIcon width={20} height={20} />
        </span>
        <span className="brand__text">
          <strong>Taiwan Airspace 3D</strong>
          <span className="brand__subtitle">Live ADS-B · vertical separation</span>
        </span>
      </div>

      <label className="search">
        <SearchIcon width={16} height={16} />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(event) => setFilters({ query: event.target.value })}
          placeholder="Search callsign, hex, type…"
          aria-label="Search aircraft by callsign, hex, registration, or type"
          spellCheck={false}
        />
        <kbd aria-hidden="true">/</kbd>
      </label>

      <div className="topbar__meta">
        <span className={`status ${status.className}`} title={status.title}>
          <span className="status__dot" aria-hidden="true" />
          {status.label}
        </span>

        <span className="topbar__count" title="Aircraft currently loaded">
          <strong>{aircraft.size}</strong>
          <span>aircraft</span>
        </span>

        <span className="topbar__clock" title="UTC and Taipei time">
          <span>UTC {formatClock(new Date(now), 'UTC')}</span>
          <span>TPE {formatClock(new Date(now), 'Asia/Taipei')}</span>
        </span>

        <button
          type="button"
          className="icon-button topbar__refresh"
          onClick={refreshAircraft}
          aria-label="Refresh aircraft data now"
          title="Refresh now"
        >
          <RefreshIcon />
        </button>

        <button
          type="button"
          className="icon-button"
          onClick={() => flyHome(viewer)}
          aria-label="Fly to the Taiwan overview"
          title="Home view"
        >
          <TargetIcon />
        </button>

        <button
          type="button"
          className="icon-button topbar__mobile"
          onClick={() => setMobilePanel('browse')}
          aria-label="Open aircraft browser"
          aria-expanded={mobilePanel === 'browse'}
          aria-controls="browse-panel"
        >
          <ListIcon />
        </button>
      </div>
    </header>
  );
}
