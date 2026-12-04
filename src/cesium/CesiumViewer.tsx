import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as Cesium from 'cesium';
import { ViewerContext } from './ViewerContext';
import { prefersReducedMotion, taiwanBoundingSphere } from './camera';

const ESRI_IMAGERY =
  'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer';
const ESRI_TERRAIN =
  'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer';

export function CesiumViewer({ children }: { children: ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<Cesium.Viewer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let flyTimer: number | undefined;
    let created: Cesium.Viewer;

    const credit = document.createElement('div');
    credit.className = 'cesium-credit';
    host.appendChild(credit);

    try {
      created = new Cesium.Viewer(host, {
        baseLayer: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        animation: false,
        timeline: false,
        fullscreenButton: false,
        infoBox: false,
        selectionIndicator: false,
        scene3DOnly: true,
        requestRenderMode: false,
        creditContainer: credit,
        shouldAnimate: true,
      });
    } catch (err) {
      credit.remove();
      setError(err instanceof Error ? err.message : String(err));
      return;
    }

    const v = created;
    v.scene.backgroundColor = Cesium.Color.fromCssColorString('#05080f');
    v.scene.globe.baseColor = Cesium.Color.fromCssColorString('#0b1420');
    v.scene.globe.enableLighting = false;
    v.scene.globe.depthTestAgainstTerrain = true;
    v.scene.globe.showGroundAtmosphere = true;
    v.scene.globe.maximumScreenSpaceError = 2.0;
    if (v.scene.skyAtmosphere) v.scene.skyAtmosphere.show = true;
    v.scene.fog.enabled = true;
    v.scene.fog.density = 0.00018;
    v.scene.fog.minimumBrightness = 0.03;
    v.scene.highDynamicRange = true;
    v.scene.postProcessStages.fxaa.enabled = true;
    v.scene.screenSpaceCameraController.minimumZoomDistance = 800;
    v.scene.screenSpaceCameraController.maximumZoomDistance = 20_000_000;
    if (v.scene.sun) v.scene.sun.show = true;
    if (v.scene.moon) v.scene.moon.show = true;
    if (v.scene.skyBox) v.scene.skyBox.show = true;
    v.scene.canvas.setAttribute('aria-label', 'Interactive 3D map of Taiwan airspace');
    v.scene.canvas.tabIndex = 0;
    v.clock.currentTime = Cesium.JulianDate.now();
    v.clock.shouldAnimate = true;
    v.clock.multiplier = 1;

    v.camera.flyToBoundingSphere(taiwanBoundingSphere(), {
      offset: new Cesium.HeadingPitchRange(
        0,
        Cesium.Math.toRadians(-50),
        1_250_000,
      ),
      duration: 0,
    });

    if (!prefersReducedMotion()) {
      flyTimer = window.setTimeout(() => {
        if (cancelled) return;
        v.camera.flyToBoundingSphere(taiwanBoundingSphere(), {
          offset: new Cesium.HeadingPitchRange(
            0,
            Cesium.Math.toRadians(-48),
            900_000,
          ),
          duration: 2.2,
        });
      }, 350);
    }

    void (async () => {
      try {
        const imagery = await Cesium.ArcGisMapServerImageryProvider.fromUrl(ESRI_IMAGERY, {
          enablePickFeatures: false,
        });
        if (cancelled) return;
        const layer = v.imageryLayers.addImageryProvider(imagery);
        layer.brightness = 0.9;
        layer.contrast = 1.05;
        layer.saturation = 0.9;
      } catch (err) {
        console.warn('Esri imagery unavailable; using the OSM fallback.', err);
        if (cancelled) return;
        try {
          v.imageryLayers.addImageryProvider(
            new Cesium.OpenStreetMapImageryProvider({
              url: 'https://tile.openstreetmap.org/',
            }),
          );
        } catch (fallbackError) {
          console.warn('OSM imagery fallback failed.', fallbackError);
        }
      }

      try {
        const terrain = await Cesium.ArcGISTiledElevationTerrainProvider.fromUrl(ESRI_TERRAIN);
        if (!cancelled) v.terrainProvider = terrain;
      } catch (err) {
        console.warn('Esri terrain unavailable; using the ellipsoid.', err);
      }
    })();

    const onVisibility = () => {
      v.useDefaultRenderLoop = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (import.meta.env.DEV) {
      (window as unknown as { __cesiumViewer?: Cesium.Viewer }).__cesiumViewer = v;
    }

    setViewer(v);
    setReady(true);

    return () => {
      cancelled = true;
      window.clearTimeout(flyTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      try {
        v.destroy();
      } catch {
        // The viewer may already have been destroyed during HMR.
      }
      credit.remove();
      setViewer(null);
      setReady(false);
    };
  }, []);

  return (
    <div className="app">
      <div className="map-host" ref={hostRef} />

      {error ? (
        <div className="fatal" role="alert">
          <div className="fatal__card">
            <h1>3D globe unavailable</h1>
            <p>{error}</p>
            <p className="muted">
              This app needs WebGL 2. Try a recent Chrome, Edge, Firefox, or Safari.
            </p>
          </div>
        </div>
      ) : null}

      {!ready && !error ? (
        <div className="loading" role="status" aria-live="polite">
          <div className="spinner" aria-hidden="true" />
          <p>Initializing 3D globe…</p>
        </div>
      ) : null}

      {ready && viewer ? (
        <ViewerContext.Provider value={viewer}>{children}</ViewerContext.Provider>
      ) : null}
    </div>
  );
}
