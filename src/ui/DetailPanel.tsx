import { useEffect, useState } from 'react';
import { fetchPhoto, fetchRoute, type PhotoInfo, type RouteInfo } from '../data/enrichment';
import { formatAge } from '../data/format';
import {
  flightLevel,
  formatAltFt,
  formatCoord,
  formatSpeed,
  formatVs,
} from '../data/geo';
import { useStore } from '../data/store';
import { flyToAircraft } from '../cesium/camera';
import { useViewer } from '../cesium/ViewerContext';
import { CloseIcon, CrosshairIcon, InfoIcon, PlaneIcon } from './icons';

export function DetailPanel() {
  const viewer = useViewer();
  const aircraft = useStore((state) => state.aircraft);
  const selectedHex = useStore((state) => state.selectedHex);
  const compareHex = useStore((state) => state.compareHex);
  const compareMode = useStore((state) => state.compareMode);
  const clearSelection = useStore((state) => state.clearSelection);
  const startCompare = useStore((state) => state.startCompare);
  const clearCompare = useStore((state) => state.clearCompare);

  const selected = selectedHex ? aircraft.get(selectedHex) ?? null : null;

  const [route, setRoute] = useState<RouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [photo, setPhoto] = useState<PhotoInfo | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  useEffect(() => {
    if (!selected?.callsign) {
      setRoute(null);
      setRouteLoading(false);
      return;
    }
    let cancelled = false;
    setRouteLoading(true);
    void fetchRoute(selected.callsign).then((result) => {
      if (cancelled) return;
      setRoute(result);
      setRouteLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selected?.callsign]);

  useEffect(() => {
    if (!selected?.hex) {
      setPhoto(null);
      setPhotoLoading(false);
      return;
    }
    let cancelled = false;
    setPhotoLoading(true);
    void fetchPhoto(selected.hex).then((result) => {
      if (cancelled) return;
      setPhoto(result);
      setPhotoLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selected?.hex]);

  if (!selected) {
    return (
      <section className="panel-section detail-empty" aria-labelledby="detail-heading">
        <div className="panel-section__header">
          <h2 id="detail-heading">
            <PlaneIcon width={15} height={15} />
            Aircraft
          </h2>
        </div>
        <div className="detail-empty__body">
          <CrosshairIcon width={28} height={28} />
          <p>Select an aircraft on the map or in the list to inspect its parameters.</p>
          <p className="muted">
            Tip: press <kbd>/</kbd> to search, then choose an aircraft to compare
            vertical separation.
          </p>
        </div>
      </section>
    );
  }

  const vs = selected.baroRateFpm ?? selected.geomRateFpm;
  const vsClass = vs == null ? '' : vs > 0 ? 'vs-up' : vs < 0 ? 'vs-down' : '';

  return (
    <section className="panel-section detail" aria-labelledby="detail-heading">
      <div className="detail__header">
        <div>
          <h2 id="detail-heading" className="detail__callsign">
            {selected.callsign ?? selected.hex.toUpperCase()}
          </h2>
          <p className="detail__sub">
            {[selected.type, selected.registration].filter(Boolean).join(' · ') ||
              'Unknown type'}
          </p>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={clearSelection}
          aria-label="Close aircraft details"
          title="Close"
        >
          <CloseIcon />
        </button>
      </div>

      {compareMode ? (
        <div className="compare-banner" role="status">
          <InfoIcon width={15} height={15} />
          <span>Select a second aircraft on the map or in the list.</span>
          <button type="button" className="text-button" onClick={clearCompare}>
            Cancel
          </button>
        </div>
      ) : null}

      <div className="stat-grid">
        <div className="stat">
          <span className="stat__label">Altitude</span>
          <span className="stat__value">{formatAltFt(selected.altFt, selected.onGround)}</span>
          <span className="stat__hint">{flightLevel(selected.altFt)}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Ground speed</span>
          <span className="stat__value">{formatSpeed(selected.gsKt)}</span>
          <span className="stat__hint">{selected.onGround ? 'On the ground' : 'Over ground'}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Vertical rate</span>
          <span className={`stat__value ${vsClass}`}>{formatVs(vs)}</span>
          <span className="stat__hint">{vs == null ? 'No data' : vs > 0 ? 'Climbing' : vs < 0 ? 'Descending' : 'Level'}</span>
        </div>
        <div className="stat">
          <span className="stat__label">Track</span>
          <span className="stat__value">
            {selected.track == null ? '—' : `${Math.round(selected.track)}°`}
          </span>
          <span className="stat__hint">True track</span>
        </div>
        <div className="stat">
          <span className="stat__label">Squawk</span>
          <span className="stat__value mono">{selected.squawk ?? '—'}</span>
          <span className="stat__hint">Transponder code</span>
        </div>
        <div className="stat">
          <span className="stat__label">Position age</span>
          <span className="stat__value">{formatAge(selected.seenPosSec)}</span>
          <span className="stat__hint">ADS-B message</span>
        </div>
      </div>

      <div className="detail__coords mono">
        {formatCoord(selected.lat, selected.lon)}
      </div>

      <div className="route-card">
        {routeLoading ? (
          <span className="muted">Looking up route…</span>
        ) : route?.origin || route?.destination ? (
          <>
            <div className="route-card__codes">
              <strong>{route.origin ?? '???'}</strong>
              <span aria-hidden="true">→</span>
              <strong>{route.destination ?? '???'}</strong>
            </div>
            <p className="route-card__names">
              {[route.originName, route.destinationName].filter(Boolean).join(' → ') ||
                'Route information'}
            </p>
            <p className="route-card__airline">{route.airline ?? 'Unknown airline'}</p>
          </>
        ) : (
          <span className="muted">Route not available for this callsign.</span>
        )}
      </div>

      {photoLoading ? (
        <div className="detail-photo detail-photo--loading" aria-label="Loading aircraft photo" />
      ) : photo ? (
        <figure className="detail-photo">
          <img
            src={photo.thumbnail}
            alt={`${selected.callsign ?? selected.hex} aircraft`}
            referrerPolicy="no-referrer"
            loading="lazy"
          />
          <figcaption>
            Photo:{' '}
            <a href={photo.link} target="_blank" rel="noopener noreferrer">
              {photo.photographer ?? 'Planespotters.net'}
            </a>
          </figcaption>
        </figure>
      ) : null}

      <div className="detail__actions">
        <button
          type="button"
          className="primary-button"
          onClick={startCompare}
          disabled={compareMode}
        >
          {compareMode ? 'Select second aircraft…' : 'Compare separation'}
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={() => flyToAircraft(viewer, selected)}
        >
          Fly to aircraft
        </button>
        {compareHex ? (
          <button type="button" className="text-button" onClick={clearCompare}>
            Clear comparison
          </button>
        ) : null}
      </div>
    </section>
  );
}
