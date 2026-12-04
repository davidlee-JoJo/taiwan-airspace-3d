import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'node_modules/cesium/Build/Cesium');
const destination = resolve(root, 'public/cesium');

if (!existsSync(source)) {
  console.warn('[copy-cesium] node_modules/cesium is not installed; skipping.');
  process.exit(0);
}

rmSync(destination, { recursive: true, force: true });
mkdirSync(destination, { recursive: true });

for (const folder of ['Assets', 'ThirdParty', 'Widgets', 'Workers']) {
  cpSync(resolve(source, folder), resolve(destination, folder), { recursive: true });
}

console.log('[copy-cesium] Copied Cesium static assets to public/cesium.');
