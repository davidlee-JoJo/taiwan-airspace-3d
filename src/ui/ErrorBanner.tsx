import { useStore } from '../data/store';
import { refreshAircraft } from '../data/useAircraftPolling';
import { InfoIcon } from './icons';

export function ErrorBanner() {
  const connection = useStore((state) => state.connection);

  const show = connection.status === 'offline' || (connection.status === 'mock' && Boolean(connection.error));
  if (!show) return null;

  const isDemo = connection.status === 'mock';
  const message = isDemo
    ? 'Live ADS-B is unavailable. Showing the built-in demo scenario.'
    : 'Live data is unavailable. Showing the last known positions.';

  return (
    <div className="error-banner" role="status" title={connection.error ?? undefined}>
      <InfoIcon width={15} height={15} />
      <span>{message}</span>
      <button type="button" className="text-button" onClick={refreshAircraft}>
        Retry
      </button>
    </div>
  );
}
