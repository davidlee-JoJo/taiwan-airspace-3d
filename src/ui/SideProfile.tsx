import type { Aircraft } from '../data/types';
import type { SeparationMetrics } from '../data/geo';
import { formatAltFt, formatNm } from '../data/geo';

const W = 360;
const H = 176;
const PAD = { left: 46, right: 14, top: 20, bottom: 28 };

function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = [];
  const start = Math.ceil(min / step) * step;
  for (let value = start; value <= max + 0.001; value += step) {
    out.push(value);
  }
  return out;
}

export function SideProfile({
  a,
  b,
  metrics,
}: {
  a: Aircraft;
  b: Aircraft;
  metrics: SeparationMetrics;
}) {
  const xMin = Math.min(-5, metrics.alongTrackNm - 5);
  const xMax = Math.max(5, metrics.alongTrackNm + 5);
  const xSpan = xMax - xMin;
  const yMax = Math.max(
    45000,
    (a.altFt ?? 0) + 2000,
    (b.altFt ?? 0) + 2000,
  );

  const x = (nm: number) =>
    PAD.left + ((nm - xMin) / xSpan) * (W - PAD.left - PAD.right);
  const y = (ft: number) =>
    H - PAD.bottom - (ft / yMax) * (H - PAD.top - PAD.bottom);

  const xStep = xSpan > 30 ? 10 : 5;
  const xTicks = ticks(xMin, xMax, xStep);
  const yTicks = ticks(0, yMax, 10000);

  const aAlt = a.altFt ?? 0;
  const bAlt = b.altFt ?? 0;
  const delta = metrics.deltaAltFt;
  const severityColor =
    metrics.severity === 'red'
      ? '#fb7185'
      : metrics.severity === 'amber'
        ? '#fbbf24'
        : metrics.severity === 'green'
          ? '#34d399'
          : '#94a3b8';

  const aX = x(0);
  const bX = x(metrics.alongTrackNm);
  const aY = y(aAlt);
  const bY = y(bAlt);
  const bracketX = bX;

  const summary =
    delta == null
      ? 'Altitude data is unavailable for one or both aircraft.'
      : `${a.callsign ?? a.hex} and ${b.callsign ?? b.hex} are ${formatNm(
          metrics.distanceNm,
        )} apart horizontally, with ${Math.round(delta).toLocaleString(
          'en-US',
        )} ft vertical separation.`;

  return (
    <div className="side-profile">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Vertical profile. ${summary}`}
      >
        <title>Vertical separation profile</title>
        <desc>{summary}</desc>

        {yTicks.map((tick) => (
          <g key={`y-${tick}`}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="1"
            />
            <text
              x={PAD.left - 8}
              y={y(tick) + 3}
              textAnchor="end"
              className="profile-axis"
            >
              {tick === 0 ? '0' : `${tick / 1000}k`}
            </text>
          </g>
        ))}

        {xTicks.map((tick) => (
          <g key={`x-${tick}`}>
            <line
              x1={x(tick)}
              x2={x(tick)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="rgba(148, 163, 184, 0.08)"
              strokeWidth="1"
            />
            <text
              x={x(tick)}
              y={H - PAD.bottom + 15}
              textAnchor="middle"
              className="profile-axis"
            >
              {tick === 0 ? '0' : `${tick}`}
            </text>
          </g>
        ))}

        <text x={PAD.left - 8} y={PAD.top - 6} textAnchor="end" className="profile-axis">
          ft
        </text>
        <text
          x={W - PAD.right}
          y={H - 4}
          textAnchor="end"
          className="profile-axis"
        >
          nm along {a.callsign ?? a.hex}'s track
        </text>

        <line
          x1={aX}
          y1={aY}
          x2={bX}
          y2={bY}
          stroke="rgba(226, 232, 240, 0.45)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {delta != null && delta > 0 ? (
          <g>
            <line
              x1={bracketX}
              y1={aY}
              x2={bracketX}
              y2={bY}
              stroke={severityColor}
              strokeWidth="2"
            />
            <line
              x1={bracketX - 4}
              y1={aY}
              x2={bracketX + 4}
              y2={aY}
              stroke={severityColor}
              strokeWidth="2"
            />
            <line
              x1={bracketX - 4}
              y1={bY}
              x2={bracketX + 4}
              y2={bY}
              stroke={severityColor}
              strokeWidth="2"
            />
            <text
              x={bracketX + 8}
              y={(aY + bY) / 2 + 3}
              className="profile-delta"
              fill={severityColor}
            >
              Δ {Math.round(delta).toLocaleString('en-US')} ft
            </text>
          </g>
        ) : null}

        <g>
          <polygon
            points={`${aX - 5},${aY - 5} ${aX + 6},${aY} ${aX - 5},${aY + 5}`}
            fill="#67e8f9"
            stroke="#05080f"
            strokeWidth="1.5"
          />
          <text
            x={aX}
            y={aY - 11}
            textAnchor="middle"
            className="profile-callsign"
          >
            {a.callsign ?? a.hex}
          </text>
          <text
            x={aX}
            y={aY + 17}
            textAnchor="middle"
            className="profile-alt"
          >
            {formatAltFt(a.altFt, a.onGround)}
          </text>
        </g>

        <g>
          <polygon
            points={`${bX - 5},${bY - 5} ${bX + 6},${bY} ${bX - 5},${bY + 5}`}
            fill="#a78bfa"
            stroke="#05080f"
            strokeWidth="1.5"
          />
          <text
            x={bX}
            y={bY - 11}
            textAnchor="middle"
            className="profile-callsign"
          >
            {b.callsign ?? b.hex}
          </text>
          <text
            x={bX}
            y={bY + 17}
            textAnchor="middle"
            className="profile-alt"
          >
            {formatAltFt(b.altFt, b.onGround)}
          </text>
        </g>
      </svg>
      <p className="side-profile__summary">
        {summary}
        {metrics.sameTrack
          ? ' The tracks are closely aligned.'
          : ` The tracks differ by ${metrics.headingDiff.toFixed(0)}°.`}
      </p>
    </div>
  );
}
