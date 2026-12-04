import { useEffect } from 'react';
import { CesiumViewer } from './cesium/CesiumViewer';
import { AircraftLayer } from './cesium/AircraftLayer';
import { useAircraftPolling } from './data/useAircraftPolling';
import { useStore } from './data/store';
import { TopBar } from './ui/TopBar';
import { FilterPanel } from './ui/FilterPanel';
import { AircraftList } from './ui/AircraftList';
import { DetailPanel } from './ui/DetailPanel';
import { SeparationPanel } from './ui/SeparationPanel';
import { Legend } from './ui/Legend';
import { Attribution } from './ui/Attribution';
import { ErrorBanner } from './ui/ErrorBanner';
import { LiveRegion } from './ui/LiveRegion';
import { CloseIcon } from './ui/icons';

export function App() {
  useAircraftPolling();
  const mobilePanel = useStore((state) => state.mobilePanel);
  const setMobilePanel = useStore((state) => state.setMobilePanel);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const state = useStore.getState();
      if (state.compareMode || state.compareHex) {
        state.clearCompare();
      } else if (state.selectedHex) {
        state.clearSelection();
        state.setMobilePanel(null);
      } else {
        state.setMobilePanel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <CesiumViewer>
      <TopBar />
      <ErrorBanner />

      <aside
        id="browse-panel"
        className="side-panel side-panel--left"
        data-open={mobilePanel === 'browse'}
        aria-label="Filters and aircraft list"
      >
        <button
          type="button"
          className="panel-close-mobile"
          onClick={() => setMobilePanel(null)}
          aria-label="Close browse panel"
        >
          <CloseIcon />
        </button>
        <FilterPanel />
        <AircraftList />
      </aside>

      <aside
        className="side-panel side-panel--right"
        data-open={mobilePanel === 'detail'}
        aria-label="Aircraft details and separation"
      >
        <button
          type="button"
          className="panel-close-mobile"
          onClick={() => setMobilePanel(null)}
          aria-label="Close details panel"
        >
          <CloseIcon />
        </button>
        <DetailPanel />
        <SeparationPanel />
      </aside>

      <Legend />
      <Attribution />
      <LiveRegion />
      <AircraftLayer />
    </CesiumViewer>
  );
}
