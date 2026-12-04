import { useEffect, useMemo, useRef } from 'react';
import { filterAircraft } from '../data/filters';
import { useStore } from '../data/store';
import { useViewer } from './ViewerContext';
import { AircraftLayer as AircraftLayerImpl } from './aircraftPrimitives';

export function AircraftLayer() {
  const viewer = useViewer();
  const layerRef = useRef<AircraftLayerImpl | null>(null);

  const aircraft = useStore((state) => state.aircraft);
  const history = useStore((state) => state.history);
  const filters = useStore((state) => state.filters);
  const selectedHex = useStore((state) => state.selectedHex);
  const compareHex = useStore((state) => state.compareHex);
  const layers = useStore((state) => state.layers);

  const visible = useMemo(
    () => new Set(filterAircraft(aircraft, filters).map((item) => item.hex)),
    [aircraft, filters],
  );

  useEffect(() => {
    const layer = new AircraftLayerImpl(viewer, (hex) => {
      useStore.getState().select(hex);
    });
    layerRef.current = layer;
    return () => {
      layer.destroy();
      layerRef.current = null;
    };
  }, [viewer]);

  useEffect(() => {
    layerRef.current?.ingest(aircraft, history);
  }, [aircraft, history]);

  useEffect(() => {
    layerRef.current?.setVisible(visible);
  }, [visible]);

  useEffect(() => {
    layerRef.current?.setSelection(selectedHex, compareHex);
  }, [selectedHex, compareHex]);

  useEffect(() => {
    layerRef.current?.setLayers(layers);
  }, [layers]);

  return null;
}
