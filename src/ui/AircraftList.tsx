import { useMemo, useState } from 'react';
import { filterAircraft } from '../data/filters';
import { useStore } from '../data/store';
import { formatAltCompact, formatSpeed, formatVs } from '../data/geo';
import { ChevronDownIcon } from './icons';

type SortKey = 'callsign' | 'type' | 'altFt' | 'gsKt' | 'baroRateFpm';
type SortDir = 'asc' | 'desc';

const MAX_ROWS = 250;

function valueFor(aircraft: ReturnType<typeof filterAircraft>[number], key: SortKey): string | number {
  switch (key) {
    case 'callsign':
      return (aircraft.callsign ?? aircraft.hex).toUpperCase();
    case 'type':
      return aircraft.type ?? '';
    case 'altFt':
      return aircraft.onGround ? -1 : aircraft.altFt ?? -1;
    case 'gsKt':
      return aircraft.gsKt ?? -1;
    case 'baroRateFpm':
      return aircraft.baroRateFpm ?? -1;
  }
}

export function AircraftList() {
  const aircraft = useStore((state) => state.aircraft);
  const filters = useStore((state) => state.filters);
  const selectedHex = useStore((state) => state.selectedHex);
  const compareHex = useStore((state) => state.compareHex);
  const compareMode = useStore((state) => state.compareMode);
  const select = useStore((state) => state.select);

  const [sortKey, setSortKey] = useState<SortKey>('altFt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const filtered = useMemo(() => filterAircraft(aircraft, filters), [aircraft, filters]);

  const rows = useMemo(() => {
    const sorted = [...filtered].sort((a, b) => {
      const left = valueFor(a, sortKey);
      const right = valueFor(b, sortKey);
      const result =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left).localeCompare(String(right));
      return sortDir === 'asc' ? result : -result;
    });
    return sorted.slice(0, MAX_ROWS);
  }, [filtered, sortKey, sortDir]);

  const onSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((dir) => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'callsign' || key === 'type' ? 'asc' : 'desc');
    }
  };

  const ariaSort = (key: SortKey): 'ascending' | 'descending' | 'none' =>
    key === sortKey ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

  const header = (key: SortKey, label: string, className?: string) => (
    <th className={className} aria-sort={ariaSort(key)} scope="col">
      <button type="button" onClick={() => onSort(key)}>
        {label}
        <ChevronDownIcon
          width={12}
          height={12}
          className={key === sortKey ? `sort-icon is-${sortDir}` : 'sort-icon'}
        />
      </button>
    </th>
  );

  return (
    <section className="panel-section panel-section--list" aria-labelledby="aircraft-heading">
      <div className="panel-section__header">
        <h2 id="aircraft-heading">Aircraft</h2>
        <span className="pill-count">{filtered.length}</span>
      </div>

      {compareMode ? (
        <p className="inline-hint" role="status">
          Select the second aircraft for the separation comparison.
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="empty-state">
          No aircraft match the current filters. Try widening the altitude range or
          clearing the search.
        </p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="aircraft-table">
              <caption className="sr-only">
                Aircraft in range, sortable by callsign, type, altitude, speed, or
                vertical rate.
              </caption>
              <thead>
                <tr>
                  {header('callsign', 'Callsign')}
                  {header('type', 'Type', 'col-type')}
                  {header('altFt', 'Alt')}
                  {header('gsKt', 'GS')}
                  {header('baroRateFpm', 'VS', 'col-vs')}
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const isSelected = item.hex === selectedHex;
                  const isCompare = item.hex === compareHex;
                  const vs = item.baroRateFpm ?? item.geomRateFpm;
                  return (
                    <tr
                      key={item.hex}
                      className={[
                        isSelected ? 'is-selected' : '',
                        isCompare ? 'is-compare' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => select(item.hex)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          select(item.hex);
                        }
                      }}
                      tabIndex={0}
                    >
                      <td>
                        <button
                          type="button"
                          className="row-callsign"
                          onClick={(event) => {
                            event.stopPropagation();
                            select(item.hex);
                          }}
                        >
                          {item.callsign ?? item.hex.toUpperCase()}
                        </button>
                        <span className="row-sub">{item.registration ?? item.hex}</span>
                      </td>
                      <td className="col-type mono">{item.type ?? '—'}</td>
                      <td className="mono">{formatAltCompact(item.altFt, item.onGround)}</td>
                      <td className="mono">{formatSpeed(item.gsKt)}</td>
                      <td className={`mono col-vs ${vs == null ? '' : vs > 0 ? 'vs-up' : vs < 0 ? 'vs-down' : ''}`}>
                        {vs == null ? '—' : `${vs > 0 ? '+' : ''}${Math.round(vs)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length > MAX_ROWS ? (
            <p className="table-footnote">
              Showing the first {MAX_ROWS} of {filtered.length} aircraft. Narrow the
              filters to see more.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
