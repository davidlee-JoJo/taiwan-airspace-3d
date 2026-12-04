import {
  flightLevel,
  formatAltFt,
  formatKmFromNm,
  formatNm,
  separationMetrics,
} from '../data/geo';
import { useStore } from '../data/store';
import { CloseIcon } from './icons';
import { SideProfile } from './SideProfile';

export function SeparationPanel() {
  const aircraft = useStore((state) => state.aircraft);
  const selectedHex = useStore((state) => state.selectedHex);
  const compareHex = useStore((state) => state.compareHex);
  const compareMode = useStore((state) => state.compareMode);
  const clearCompare = useStore((state) => state.clearCompare);

  const a = selectedHex ? aircraft.get(selectedHex) ?? null : null;
  const b = compareHex ? aircraft.get(compareHex) ?? null : null;

  if (!a) return null;

  if (!b) {
    if (!compareMode) return null;
    return (
      <section className="panel-section separation" aria-labelledby="separation-heading">
        <div className="panel-section__header">
          <h2 id="separation-heading">Separation</h2>
          <button
            type="button"
            className="icon-button"
            onClick={clearCompare}
            aria-label="Cancel comparison"
          >
            <CloseIcon />
          </button>
        </div>
        <p className="empty-state">
          Pick a second aircraft to compare altitude, horizontal distance, and
          closure rate with {a.callsign ?? a.hex}.
        </p>
      </section>
    );
  }

  const metrics = separationMetrics(a, b);
  const delta = metrics.deltaAltFt;
  const closure = metrics.closureKt;
  const closureText =
    closure == null
      ? '—'
      : Math.abs(closure) < 5
        ? 'Stable'
        : closure < 0
          ? `Closing ${Math.abs(closure).toFixed(0)} kt`
          : `Opening ${closure.toFixed(0)} kt`;

  return (
    <section className={`panel-section separation severity-${metrics.severity}`} aria-labelledby="separation-heading">
      <div className="panel-section__header">
        <h2 id="separation-heading">Separation</h2>
        <button
          type="button"
          className="icon-button"
          onClick={clearCompare}
          aria-label="Clear comparison"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="separation__pair">
        <div>
          <span className="separation__pair-name">{a.callsign ?? a.hex}</span>
          <span className="separation__pair-alt">
            {formatAltFt(a.altFt, a.onGround)} · {flightLevel(a.altFt)}
          </span>
        </div>
        <span className="separation__vs" aria-hidden="true">
          vs
        </span>
        <div>
          <span className="separation__pair-name">{b.callsign ?? b.hex}</span>
          <span className="separation__pair-alt">
            {formatAltFt(b.altFt, b.onGround)} · {flightLevel(b.altFt)}
          </span>
        </div>
      </div>

      <div className="separation__delta">
        <span className="separation__delta-label">Vertical separation</span>
        <strong>
          {delta == null ? '—' : `${Math.round(delta).toLocaleString('en-US')} ft`}
        </strong>
        <span className="separation__delta-sub">
          {delta == null ? 'Altitude unavailable' : `${(delta / 100).toFixed(0)} flight levels`}
        </span>
      </div>

      <div className="metric-grid">
        <div className="metric">
          <span>Horizontal</span>
          <strong>{formatNm(metrics.distanceNm)}</strong>
          <small>{formatKmFromNm(metrics.distanceNm)}</small>
        </div>
        <div className="metric">
          <span>Slant range</span>
          <strong>{formatNm(metrics.slantNm)}</strong>
          <small>3D distance</small>
        </div>
        <div className="metric">
          <span>Track difference</span>
          <strong>{metrics.headingDiff.toFixed(0)}°</strong>
          <small>{metrics.sameTrack ? 'Aligned' : 'Crossing'}</small>
        </div>
        <div className="metric">
          <span>Closure</span>
          <strong>{closureText}</strong>
          <small>{metrics.distanceNm < 1 ? 'Very close' : 'Range rate'}</small>
        </div>
        <div className="metric">
          <span>Cross-track</span>
          <strong>{formatNm(Math.abs(metrics.crossTrackNm))}</strong>
          <small>Offset from A's track</small>
        </div>
        <div className="metric">
          <span>Along-track</span>
          <strong>{formatNm(metrics.alongTrackNm)}</strong>
          <small>B ahead of A</small>
        </div>
      </div>

      <div className={`sep-badge ${metrics.sameTrack ? 'is-same' : 'is-crossing'}`}>
        {metrics.sameTrack ? 'Possible same track' : 'Crossing tracks'}
      </div>

      <SideProfile a={a} b={b} metrics={metrics} />

      <p className="disclaimer">
        Informational only. ADS-B positions can be delayed or incomplete. Not for
        flight safety, navigation, or separation planning.
      </p>
    </section>
  );
}
