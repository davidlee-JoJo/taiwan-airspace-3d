import { useMemo } from 'react';
import { filterAircraft, getTypeOptions } from '../data/filters';
import { useStore } from '../data/store';
import { LayersToggleIcon, RefreshIcon } from './icons';

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="toggle-row">
      <span>
        <span className="toggle-row__label">{label}</span>
        {hint ? <span className="toggle-row__hint">{hint}</span> : null}
      </span>
      <input
        type="checkbox"
        className="switch"
        checked={checked}
        onChange={onChange}
      />
    </label>
  );
}

export function FilterPanel() {
  const aircraft = useStore((state) => state.aircraft);
  const filters = useStore((state) => state.filters);
  const layers = useStore((state) => state.layers);
  const setFilters = useStore((state) => state.setFilters);
  const toggleType = useStore((state) => state.toggleType);
  const resetFilters = useStore((state) => state.resetFilters);
  const toggleLayer = useStore((state) => state.toggleLayer);
  const demoMode = useStore((state) => state.demoMode);
  const setDemoMode = useStore((state) => state.setDemoMode);

  const types = useMemo(() => getTypeOptions(aircraft), [aircraft]);
  const filteredCount = useMemo(
    () => filterAircraft(aircraft, filters).length,
    [aircraft, filters],
  );

  return (
    <section className="panel-section" aria-labelledby="filters-heading">
      <div className="panel-section__header">
        <h2 id="filters-heading">
          <LayersToggleIcon width={15} height={15} />
          Filters
        </h2>
        <button type="button" className="text-button" onClick={resetFilters}>
          Reset
        </button>
      </div>

      <p className="panel-count">
        Showing <strong>{filteredCount}</strong> of {aircraft.size} aircraft
      </p>

      <div className="range-group">
        <div className="range-group__label">
          <span>Altitude</span>
          <span className="mono">
            {filters.minAltFt.toLocaleString()}–{filters.maxAltFt.toLocaleString()} ft
          </span>
        </div>
        <label className="sr-only" htmlFor="min-alt">
          Minimum altitude in feet
        </label>
        <input
          id="min-alt"
          type="range"
          min={0}
          max={45000}
          step={1000}
          value={filters.minAltFt}
          onChange={(event) =>
            setFilters({
              minAltFt: Math.min(Number(event.target.value), filters.maxAltFt - 1000),
            })
          }
        />
        <label className="sr-only" htmlFor="max-alt">
          Maximum altitude in feet
        </label>
        <input
          id="max-alt"
          type="range"
          min={0}
          max={45000}
          step={1000}
          value={filters.maxAltFt}
          onChange={(event) =>
            setFilters({
              maxAltFt: Math.max(Number(event.target.value), filters.minAltFt + 1000),
            })
          }
        />
      </div>

      <div className="range-group">
        <div className="range-group__label">
          <span>Ground speed</span>
          <span className="mono">
            {filters.minGsKt}–{filters.maxGsKt} kt
          </span>
        </div>
        <label className="sr-only" htmlFor="min-speed">
          Minimum ground speed in knots
        </label>
        <input
          id="min-speed"
          type="range"
          min={0}
          max={700}
          step={10}
          value={filters.minGsKt}
          onChange={(event) =>
            setFilters({
              minGsKt: Math.min(Number(event.target.value), filters.maxGsKt - 10),
            })
          }
        />
        <label className="sr-only" htmlFor="max-speed">
          Maximum ground speed in knots
        </label>
        <input
          id="max-speed"
          type="range"
          min={0}
          max={700}
          step={10}
          value={filters.maxGsKt}
          onChange={(event) =>
            setFilters({
              maxGsKt: Math.max(Number(event.target.value), filters.minGsKt + 10),
            })
          }
        />
      </div>

      {types.length > 0 ? (
        <div className="chip-group">
          <span className="chip-group__label">Aircraft type</span>
          <div className="chips">
            {types.map(({ type, count }) => {
              const active = filters.types.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  className={`chip ${active ? 'is-active' : ''}`}
                  onClick={() => toggleType(type)}
                  aria-pressed={active}
                >
                  {type}
                  <span>{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="toggle-list">
        <Toggle
          checked={filters.includeGround}
          onChange={() => setFilters({ includeGround: !filters.includeGround })}
          label="Include ground traffic"
          hint="Aircraft with no altitude"
        />
        <Toggle
          checked={layers.labels}
          onChange={() => toggleLayer('labels')}
          label="Callsign labels"
          hint="Hide labels to reduce clutter"
        />
        <Toggle
          checked={layers.allTrails}
          onChange={() => toggleLayer('allTrails')}
          label="All trails"
          hint="Selected aircraft always keeps its trail"
        />
        <Toggle
          checked={layers.lighting}
          onChange={() => toggleLayer('lighting')}
          label="Sun lighting"
          hint="Day/night shading on the globe"
        />
        <Toggle
          checked={demoMode}
          onChange={() => setDemoMode(!demoMode)}
          label="Demo scenario"
          hint="Curated same-track pairs instead of live ADS-B"
        />
      </div>

      <button
        type="button"
        className="subtle-button"
        onClick={() => setFilters({ query: '' })}
      >
        <RefreshIcon width={14} height={14} />
        Clear search
      </button>
    </section>
  );
}
