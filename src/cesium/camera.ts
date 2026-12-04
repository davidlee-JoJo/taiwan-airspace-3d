import * as Cesium from 'cesium';
import type { Aircraft } from '../data/types';

const TAIWAN_CENTER = Cesium.Cartesian3.fromDegrees(121.0, 23.7, 0);

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function taiwanBoundingSphere(): Cesium.BoundingSphere {
  return new Cesium.BoundingSphere(TAIWAN_CENTER, 260_000);
}

export function flyHome(viewer: Cesium.Viewer): void {
  viewer.camera.flyToBoundingSphere(taiwanBoundingSphere(), {
    offset: new Cesium.HeadingPitchRange(
      0,
      Cesium.Math.toRadians(-50),
      1_050_000,
    ),
    duration: prefersReducedMotion() ? 0 : 1.8,
  });
}

export function flyToAircraft(viewer: Cesium.Viewer, aircraft: Aircraft): void {
  const altitudeMeters = (aircraft.altGeomFt ?? aircraft.altFt ?? 0) * 0.3048;
  const target = Cesium.Cartesian3.fromDegrees(
    aircraft.lon,
    aircraft.lat,
    aircraft.onGround ? 0 : altitudeMeters,
  );

  viewer.camera.flyToBoundingSphere(
    new Cesium.BoundingSphere(target, aircraft.onGround ? 400 : 2_500),
    {
      offset: new Cesium.HeadingPitchRange(
        0,
        Cesium.Math.toRadians(-45),
        26_000,
      ),
      duration: prefersReducedMotion() ? 0 : 1.4,
    },
  );
}
