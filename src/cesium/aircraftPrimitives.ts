import * as Cesium from 'cesium';
import type { Aircraft, TrackPoint } from '../../shared/types';
import { clamp, lerp, lerpAngle, separationMetrics, toRadians } from '../data/geo';
import { altitudeColor, separationColor } from './colors';
import { PLANE_ICON } from './planeIcon';

const INTERP_MS = 5000;
const STALE_MS = 25000;
const REMOVE_MS = 90000;
const MODEL_URI = `${import.meta.env.BASE_URL}models/aircraft.glb`;

interface Snapshot {
  lat: number;
  lon: number;
  altFt: number;
  track: number;
  at: number;
}

interface FlightState {
  data: Aircraft;
  billboard: Cesium.Billboard;
  label: Cesium.Label;
  shadow: Cesium.PointPrimitive;
  trail: Cesium.Polyline;
  trailMaterial: Cesium.Material;
  from: Snapshot;
  to: Snapshot;
  current: Snapshot;
  groundAlt: number;
  lastSeenAt: number;
  stale: boolean;
  baseColor: Cesium.Color;
}

function labelText(data: Aircraft): string {
  const name = data.callsign ?? data.hex.toUpperCase();
  if (data.onGround) return `${name}\nGND`;
  if (data.altFt == null) return name;
  return `${name}\nFL${Math.round(data.altFt / 100)}`;
}

function snapshotFrom(data: Aircraft, at: number): Snapshot {
  return {
    lat: data.lat,
    lon: data.lon,
    altFt: data.onGround ? 0 : data.altGeomFt ?? data.altFt ?? 0,
    track: data.track ?? 0,
    at,
  };
}

/**
 * Owns all Cesium primitives for aircraft. React only calls the small public
 * methods below; the per-frame interpolation loop lives here so a 5-second
 * data update does not re-render the UI tree.
 */
export class AircraftLayer {
  private readonly viewer: Cesium.Viewer;
  private readonly billboards: Cesium.BillboardCollection;
  private readonly labels: Cesium.LabelCollection;
  private readonly shadows: Cesium.PointPrimitiveCollection;
  private readonly trails: Cesium.PolylineCollection;
  private readonly states = new Map<string, FlightState>();
  private readonly visible = new Set<string>();
  private readonly onSelect: (hex: string) => void;
  private readonly handler: Cesium.ScreenSpaceEventHandler;
  private readonly removePreRender: () => void;
  private readonly labelDistance = new Cesium.DistanceDisplayCondition(0, 2_200_000);
  private readonly labelDistanceFar = new Cesium.DistanceDisplayCondition(0, 1.0e9);

  private selectedHex: string | null = null;
  private compareHex: string | null = null;
  private layers = { labels: true, allTrails: false, lighting: false };

  private modelEntity: Cesium.Entity | null = null;
  private stemEntities: Cesium.Entity[] = [];
  private separationEntities: Cesium.Entity[] = [];

  constructor(viewer: Cesium.Viewer, onSelect: (hex: string) => void) {
    this.viewer = viewer;
    this.onSelect = onSelect;

    this.billboards = viewer.scene.primitives.add(new Cesium.BillboardCollection());
    this.labels = viewer.scene.primitives.add(new Cesium.LabelCollection());
    this.shadows = viewer.scene.primitives.add(new Cesium.PointPrimitiveCollection());
    this.trails = viewer.scene.primitives.add(new Cesium.PolylineCollection());

    this.handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    this.handler.setInputAction(
      (movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        const hex = this.pickHex(movement.position);
        if (hex) this.onSelect(hex);
      },
      Cesium.ScreenSpaceEventType.LEFT_CLICK,
    );
    this.handler.setInputAction(
      (movement: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
        viewer.scene.canvas.style.cursor = this.pickHex(movement.endPosition) ? 'pointer' : '';
      },
      Cesium.ScreenSpaceEventType.MOUSE_MOVE,
    );

    this.removePreRender = viewer.scene.preRender.addEventListener(() => this.tick());
  }

  ingest(aircraft: Map<string, Aircraft>, history: Map<string, TrackPoint[]>): void {
    if (this.viewer.isDestroyed()) return;
    const now = Date.now();

    for (const [hex, data] of aircraft) {
      const target = snapshotFrom(data, now + INTERP_MS);
      const groundAlt = this.groundHeight(data.lat, data.lon);
      const existing = this.states.get(hex);

      if (existing) {
        const current = this.interpolate(existing, now);
        existing.data = data;
        existing.from = { ...current, at: now };
        existing.to = target;
        existing.current = current;
        existing.groundAlt = groundAlt;
        existing.lastSeenAt = now;
        this.styleState(existing);
      } else {
        const from = { ...target, at: now };
        const state = this.createState(data, from, target, groundAlt, now);
        this.states.set(hex, state);
      }

      const state = this.states.get(hex);
      const points = history.get(hex);
      if (state && points) this.updateTrail(state, points);
    }

    this.applyVisibility();
    this.updateSelectionEntities();
  }

  setVisible(hexes: Set<string>): void {
    this.visible.clear();
    for (const hex of hexes) this.visible.add(hex);
    this.applyVisibility();
  }

  setSelection(selectedHex: string | null, compareHex: string | null): void {
    this.selectedHex = selectedHex;
    this.compareHex = compareHex;
    this.ensureModel();
    this.ensureStems();
    this.ensureSeparation();
    this.updateSelectionEntities();
    this.applyVisibility();
  }

  setLayers(layers: { labels: boolean; allTrails: boolean; lighting: boolean }): void {
    this.layers = { ...layers };
    this.viewer.scene.globe.enableLighting = layers.lighting;
    this.viewer.scene.globe.dynamicAtmosphereLighting = layers.lighting;
    this.applyVisibility();
  }

  destroy(): void {
    if (this.viewer.isDestroyed()) return;
    this.removePreRender();
    this.handler.destroy();
    this.viewer.scene.canvas.style.cursor = '';

    for (const entity of [this.modelEntity, ...this.stemEntities, ...this.separationEntities]) {
      if (entity) this.viewer.entities.remove(entity);
    }
    this.viewer.scene.primitives.remove(this.trails);
    this.viewer.scene.primitives.remove(this.shadows);
    this.viewer.scene.primitives.remove(this.labels);
    this.viewer.scene.primitives.remove(this.billboards);

    this.states.clear();
    this.visible.clear();
  }

  private createState(
    data: Aircraft,
    from: Snapshot,
    to: Snapshot,
    groundAlt: number,
    now: number,
  ): FlightState {
    const baseColor = altitudeColor(data.altFt, data.onGround);

    const billboard = this.billboards.add({
      image: PLANE_ICON,
      width: 32,
      height: 32,
      position: Cesium.Cartesian3.fromDegrees(
        from.lon,
        from.lat,
        data.onGround ? groundAlt + 3 : Math.max(0, from.altFt) * 0.3048,
      ),
      color: baseColor,
      rotation: -toRadians(from.track),
      alignedAxis: Cesium.Cartesian3.ZERO,
      verticalOrigin: Cesium.VerticalOrigin.CENTER,
      scaleByDistance: new Cesium.NearFarScalar(1.0e5, 1.15, 3.0e6, 0.55),
      id: data.hex,
      show: false,
    });

    const label = this.labels.add({
      text: labelText(data),
      position: Cesium.Cartesian3.fromDegrees(
        from.lon,
        from.lat,
        data.onGround ? groundAlt + 3 : Math.max(0, from.altFt) * 0.3048,
      ),
      font: '600 12px Inter, Segoe UI, system-ui, sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.fromCssColorString('#05080f'),
      outlineWidth: 3,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      showBackground: true,
      backgroundColor: new Cesium.Color(0.02, 0.05, 0.1, 0.55),
      backgroundPadding: new Cesium.Cartesian2(6, 3),
      pixelOffset: new Cesium.Cartesian2(0, -26),
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
      scaleByDistance: new Cesium.NearFarScalar(1.0e5, 1.0, 2.5e6, 0.6),
      distanceDisplayCondition: this.labelDistance,
      id: data.hex,
      show: false,
    });

    const shadow = this.shadows.add({
      position: Cesium.Cartesian3.fromDegrees(data.lon, data.lat, groundAlt + 2),
      pixelSize: 5,
      color: baseColor.withAlpha(0.7),
      outlineColor: Cesium.Color.fromCssColorString('#05080f').withAlpha(0.9),
      outlineWidth: 1,
      id: data.hex,
      show: false,
    });

    const trailMaterial = Cesium.Material.fromType('Color', {
      color: Cesium.Color.fromCssColorString('#67e8f9').withAlpha(0.22),
    });
    const trail = this.trails.add({
      positions: [],
      width: 1.2,
      material: trailMaterial,
      show: false,
    });

    return {
      data,
      billboard,
      label,
      shadow,
      trail,
      trailMaterial,
      from,
      to,
      current: from,
      groundAlt,
      lastSeenAt: now,
      stale: false,
      baseColor,
    };
  }

  private styleState(state: FlightState): void {
    state.baseColor = altitudeColor(state.data.altFt, state.data.onGround);
    state.billboard.color = state.baseColor;
    state.billboard.rotation = -toRadians(state.current.track);
    state.label.text = labelText(state.data);
    state.label.fillColor = Cesium.Color.WHITE;
    state.shadow.color = state.baseColor.withAlpha(0.7);
  }

  private interpolate(state: FlightState, now: number): Snapshot {
    const span = state.to.at - state.from.at;
    const t = span <= 0 ? 1 : clamp((now - state.from.at) / span, 0, 1);
    return {
      lat: lerp(state.from.lat, state.to.lat, t),
      lon: lerp(state.from.lon, state.to.lon, t),
      altFt: lerp(state.from.altFt, state.to.altFt, t),
      track: lerpAngle(state.from.track, state.to.track, t),
      at: now,
    };
  }

  private positionOf(state: FlightState, snapshot: Snapshot): Cesium.Cartesian3 {
    const altitude = state.data.onGround
      ? state.groundAlt + 3
      : Math.max(0, snapshot.altFt) * 0.3048;
    return Cesium.Cartesian3.fromDegrees(snapshot.lon, snapshot.lat, altitude);
  }

  private groundHeight(lat: number, lon: number): number {
    const height = this.viewer.scene.globe.getHeight(
      Cesium.Cartographic.fromDegrees(lon, lat),
    );
    return height ?? 0;
  }

  private updateTrail(state: FlightState, points: TrackPoint[]): void {
    if (points.length < 2) {
      state.trail.positions = [];
      state.trail.show = false;
      return;
    }

    state.trail.positions = points.map((point) =>
      Cesium.Cartesian3.fromDegrees(
        point.lon,
        point.lat,
        state.data.onGround
          ? state.groundAlt + 3
          : Math.max(0, point.altFt ?? 0) * 0.3048,
      ),
    );
  }

  private applyVisibility(): void {
    for (const [hex, state] of this.states) {
      const focus = hex === this.selectedHex || hex === this.compareHex;
      const show = this.visible.has(hex) || focus;

      state.billboard.show = show;
      state.shadow.show = show;
      state.label.show = show && (this.layers.labels || focus);
      state.label.distanceDisplayCondition = focus ? this.labelDistanceFar : this.labelDistance;
      state.billboard.scale = focus ? 1.3 : 1;
      state.shadow.pixelSize = focus ? 7 : 5;

      const showTrail =
        show &&
        (focus || this.layers.allTrails) &&
        state.trail.positions.length > 1;
      state.trail.show = showTrail;
      state.trail.width = focus ? 2.5 : 1.2;
      state.trailMaterial.uniforms.color = focus
        ? Cesium.Color.fromCssColorString('#a5f3fc').withAlpha(0.85)
        : Cesium.Color.fromCssColorString('#67e8f9').withAlpha(0.22);
    }
  }

  private tick(): void {
    if (this.viewer.isDestroyed()) return;
    const now = Date.now();
    const toRemove: string[] = [];

    for (const [hex, state] of this.states) {
      state.current = this.interpolate(state, now);
      const position = this.positionOf(state, state.current);
      state.billboard.position = position;
      state.label.position = position;
      state.billboard.rotation = -toRadians(state.current.track);
      state.shadow.position = Cesium.Cartesian3.fromDegrees(
        state.current.lon,
        state.current.lat,
        state.groundAlt + 2,
      );

      const stale = now - state.lastSeenAt > STALE_MS;
      if (stale !== state.stale) {
        state.stale = stale;
        state.billboard.color = state.baseColor.withAlpha(stale ? 0.35 : 1);
        state.label.fillColor = Cesium.Color.WHITE.withAlpha(stale ? 0.4 : 1);
        state.shadow.color = state.baseColor.withAlpha(stale ? 0.25 : 0.7);
      }

      if (now - state.lastSeenAt > REMOVE_MS) toRemove.push(hex);
    }

    for (const hex of toRemove) this.removeState(hex);
  }

  private removeState(hex: string): void {
    const state = this.states.get(hex);
    if (!state) return;
    this.billboards.remove(state.billboard);
    this.labels.remove(state.label);
    this.shadows.remove(state.shadow);
    this.trails.remove(state.trail);
    this.states.delete(hex);
    this.visible.delete(hex);
  }

  private pickHex(position: Cesium.Cartesian2): string | null {
    const picked = this.viewer.scene.pick(position) as { id?: unknown } | undefined;
    if (!picked || picked.id == null) return null;

    const id = picked.id;
    if (typeof id === 'string') {
      if (id === 'selected-aircraft-model') return this.selectedHex;
      if (this.states.has(id)) return id;
    }
    if (typeof id === 'object' && id !== null && 'id' in id) {
      const inner = (id as { id?: unknown }).id;
      if (typeof inner === 'string' && this.states.has(inner)) return inner;
    }
    return null;
  }

  private ensureModel(): void {
    if (this.modelEntity) return;
    this.modelEntity = this.viewer.entities.add({
      id: 'selected-aircraft-model',
      show: false,
      position: new Cesium.CallbackPositionProperty(() => this.selectedPosition(), false),
      orientation: new Cesium.CallbackProperty(() => this.selectedOrientation(), false),
      model: {
        uri: MODEL_URI,
        minimumPixelSize: 56,
        maximumScale: 110,
        color: Cesium.Color.WHITE,
        colorBlendMode: Cesium.ColorBlendMode.MIX,
        silhouetteColor: Cesium.Color.fromCssColorString('#67e8f9'),
        silhouetteSize: 1.5,
      },
    });
  }

  private selectedState(): FlightState | null {
    return this.selectedHex ? this.states.get(this.selectedHex) ?? null : null;
  }

  private compareState(): FlightState | null {
    return this.compareHex ? this.states.get(this.compareHex) ?? null : null;
  }

  private selectedPosition(): Cesium.Cartesian3 {
    const state = this.selectedState();
    if (!state) return Cesium.Cartesian3.ZERO;
    return this.positionOf(state, state.current);
  }

  private selectedOrientation(): Cesium.Quaternion {
    const state = this.selectedState();
    if (!state) return Cesium.Quaternion.IDENTITY;

    const position = this.positionOf(state, state.current);
    const heading = toRadians(state.current.track);
    const verticalSpeed = state.data.baroRateFpm ?? state.data.geomRateFpm ?? 0;
    const groundSpeed = state.data.gsKt ?? 0;
    const pitch =
      groundSpeed > 30
        ? clamp(Math.atan2(verticalSpeed * 0.00508, groundSpeed * 0.514444), -0.22, 0.22)
        : 0;

    return Cesium.Transforms.headingPitchRollQuaternion(
      position,
      new Cesium.HeadingPitchRoll(heading, pitch, 0),
    );
  }

  private ensureStems(): void {
    if (this.stemEntities.length > 0) return;

    const makeStem = (id: string, getHex: () => string | null): Cesium.Entity =>
      this.viewer.entities.add({
        id,
        show: false,
        polyline: {
          positions: new Cesium.CallbackProperty(() => {
            const hex = getHex();
            const state = hex ? this.states.get(hex) : null;
            if (!state) return [];
            return [
              Cesium.Cartesian3.fromDegrees(
                state.current.lon,
                state.current.lat,
                state.groundAlt + 2,
              ),
              this.positionOf(state, state.current),
            ];
          }, false),
          width: 2,
          material: new Cesium.ColorMaterialProperty(
            Cesium.Color.fromCssColorString('#e2e8f0').withAlpha(0.55),
          ),
          arcType: Cesium.ArcType.NONE,
        },
      });

    this.stemEntities = [
      makeStem('selected-aircraft-stem', () => this.selectedHex),
      makeStem('compare-aircraft-stem', () => this.compareHex),
    ];
  }

  private separationColorNow(): Cesium.Color {
    const a = this.selectedState();
    const b = this.compareState();
    if (!a || !b) return separationColor('unknown');
    return separationColor(separationMetrics(a.data, b.data).severity);
  }

  private ensureSeparation(): void {
    if (this.separationEntities.length > 0) return;

    const line = this.viewer.entities.add({
      id: 'separation-connector',
      show: false,
      polyline: {
        positions: new Cesium.CallbackProperty(() => {
          const a = this.selectedState();
          const b = this.compareState();
          if (!a || !b) return [];
          return [this.positionOf(a, a.current), this.positionOf(b, b.current)];
        }, false),
        width: 2,
        material: new Cesium.PolylineDashMaterialProperty({
          color: new Cesium.CallbackProperty(() => this.separationColorNow(), false),
          dashLength: 18,
        }),
        arcType: Cesium.ArcType.NONE,
      },
    });

    const gap = this.viewer.entities.add({
      id: 'separation-vertical-gap',
      show: false,
      polyline: {
        positions: new Cesium.CallbackProperty(() => {
          const a = this.selectedState();
          const b = this.compareState();
          if (!a || !b) return [];
          const aAlt = a.data.onGround ? a.groundAlt + 3 : a.current.altFt * 0.3048;
          const bAlt = b.data.onGround ? b.groundAlt + 3 : b.current.altFt * 0.3048;
          return [
            Cesium.Cartesian3.fromDegrees(b.current.lon, b.current.lat, aAlt),
            Cesium.Cartesian3.fromDegrees(b.current.lon, b.current.lat, bAlt),
          ];
        }, false),
        width: 2,
        material: new Cesium.PolylineDashMaterialProperty({
          color: new Cesium.CallbackProperty(() => this.separationColorNow(), false),
          dashLength: 10,
        }),
        arcType: Cesium.ArcType.NONE,
      },
    });

    const label = this.viewer.entities.add({
      id: 'separation-label',
      show: false,
      position: new Cesium.CallbackPositionProperty(() => {
        const a = this.selectedState();
        const b = this.compareState();
        if (!a || !b) return Cesium.Cartesian3.ZERO;
        return Cesium.Cartesian3.midpoint(
          this.positionOf(a, a.current),
          this.positionOf(b, b.current),
          new Cesium.Cartesian3(),
        );
      }, false),
      label: {
        text: new Cesium.CallbackProperty(() => {
          const a = this.selectedState();
          const b = this.compareState();
          if (!a || !b) return '';
          const delta = Math.abs((a.data.altFt ?? 0) - (b.data.altFt ?? 0));
          return `Δ ${Math.round(delta).toLocaleString('en-US')} ft`;
        }, false),
        font: '700 12px Inter, Segoe UI, system-ui, sans-serif',
        fillColor: new Cesium.CallbackProperty(() => this.separationColorNow(), false),
        outlineColor: Cesium.Color.fromCssColorString('#05080f'),
        outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        showBackground: true,
        backgroundColor: new Cesium.Color(0.02, 0.05, 0.1, 0.82),
        backgroundPadding: new Cesium.Cartesian2(8, 4),
        pixelOffset: new Cesium.Cartesian2(0, -12),
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
      },
    });

    this.separationEntities = [line, gap, label];
  }

  private updateSelectionEntities(): void {
    const a = this.selectedState();
    const b = this.compareState();

    if (this.modelEntity) this.modelEntity.show = Boolean(a);
    if (this.stemEntities[0]) this.stemEntities[0].show = Boolean(a);
    if (this.stemEntities[1]) this.stemEntities[1].show = Boolean(b);

    for (const entity of this.separationEntities) {
      entity.show = Boolean(a && b);
    }
  }
}
