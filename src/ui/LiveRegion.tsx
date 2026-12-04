import { formatAltFt } from '../data/geo';
import { useStore } from '../data/store';

export function LiveRegion() {
  const aircraft = useStore((state) => state.aircraft);
  const selectedHex = useStore((state) => state.selectedHex);
  const compareHex = useStore((state) => state.compareHex);

  const selected = selectedHex ? aircraft.get(selectedHex) : null;
  const compare = compareHex ? aircraft.get(compareHex) : null;

  let message = '';
  if (selected) {
    message = `Selected ${selected.callsign ?? selected.hex}, ${formatAltFt(
      selected.altFt,
      selected.onGround,
    )}.`;
    if (compare) {
      message += ` Comparing with ${compare.callsign ?? compare.hex}, ${formatAltFt(
        compare.altFt,
        compare.onGround,
      )}.`;
    }
  }

  return (
    <div className="sr-only" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
