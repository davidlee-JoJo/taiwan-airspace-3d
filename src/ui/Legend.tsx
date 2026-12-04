import { ALTITUDE_GRADIENT_CSS } from '../cesium/colors';

export function Legend() {
  return (
    <div className="legend" aria-label="Altitude color legend">
      <div className="legend__title">Altitude</div>
      <div className="legend__bar" style={{ background: ALTITUDE_GRADIENT_CSS }} />
      <div className="legend__ticks">
        <span>0</span>
        <span>10k</span>
        <span>20k</span>
        <span>30k</span>
        <span>40k ft</span>
      </div>
      <div className="legend__note">Color = altitude · stems show height above terrain</div>
    </div>
  );
}
