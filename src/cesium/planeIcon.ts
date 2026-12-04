const SIZE = 64;

function createPlaneIcon(): string {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const path = new Path2D(
    'M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z',
  );

  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale(2.35, 2.35);
  ctx.translate(-12, -12);

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(5, 8, 15, 0.95)';
  ctx.lineWidth = 1.3;
  ctx.lineJoin = 'round';
  ctx.fill(path);
  ctx.stroke(path);

  return canvas.toDataURL('image/png');
}

/** A north-pointing white aircraft silhouette, tinted per altitude by Cesium. */
export const PLANE_ICON = createPlaneIcon();
