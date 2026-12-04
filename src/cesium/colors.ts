import * as Cesium from 'cesium';
import type { SeparationSeverity } from '../data/geo';

const STOPS = [
  { alt: 0, color: '#6ee7ff' },
  { alt: 10000, color: '#5eead4' },
  { alt: 18000, color: '#a3e635' },
  { alt: 26000, color: '#facc15' },
  { alt: 34000, color: '#fb923c' },
  { alt: 42000, color: '#f472b6' },
];

const cache = new Map<string, Cesium.Color>();

function color(hex: string): Cesium.Color {
  const hit = cache.get(hex);
  if (hit) return hit;
  const parsed = Cesium.Color.fromCssColorString(hex);
  cache.set(hex, parsed);
  return parsed;
}

export function altitudeColor(altFt: number | null, onGround = false): Cesium.Color {
  if (onGround) return color('#94a3b8');
  const alt = Math.max(0, altFt ?? 0);

  if (alt <= STOPS[0].alt) return color(STOPS[0].color);
  for (let i = 1; i < STOPS.length; i += 1) {
    if (alt <= STOPS[i].alt) {
      const left = STOPS[i - 1];
      const right = STOPS[i];
      const t = (alt - left.alt) / (right.alt - left.alt);
      const a = color(left.color);
      const b = color(right.color);
      return new Cesium.Color(
        a.red + (b.red - a.red) * t,
        a.green + (b.green - a.green) * t,
        a.blue + (b.blue - a.blue) * t,
        1,
      );
    }
  }

  return color(STOPS[STOPS.length - 1].color);
}

export function separationColor(severity: SeparationSeverity): Cesium.Color {
  switch (severity) {
    case 'red':
      return color('#fb7185');
    case 'amber':
      return color('#fbbf24');
    case 'green':
      return color('#34d399');
    default:
      return color('#94a3b8');
  }
}

export function severityCss(severity: SeparationSeverity): string {
  switch (severity) {
    case 'red':
      return '#fb7185';
    case 'amber':
      return '#fbbf24';
    case 'green':
      return '#34d399';
    default:
      return '#94a3b8';
  }
}

export const ALTITUDE_GRADIENT_CSS =
  'linear-gradient(90deg, #6ee7ff 0%, #5eead4 24%, #a3e635 43%, #facc15 62%, #fb923c 81%, #f472b6 100%)';
