import { createContext, useContext } from 'react';
import type { Viewer } from 'cesium';

export const ViewerContext = createContext<Viewer | null>(null);

export function useViewer(): Viewer {
  const viewer = useContext(ViewerContext);
  if (!viewer) {
    throw new Error('Cesium viewer is not ready yet.');
  }
  return viewer;
}
