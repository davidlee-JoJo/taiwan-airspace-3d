# Taiwan Airspace 3D

A 3D live ADS-B airspace viewer for Taiwan. Watch aircraft move over a satellite
globe, inspect flight parameters, and compare the vertical separation of two
aircraft on similar tracks.

![Taiwan Airspace 3D screenshot](docs/screenshot.jpg)

**Live demo:** <https://davidlee-JoJo.github.io/taiwan-airspace-3d/>

> The public demo uses a free Cloudflare Worker proxy for live ADS-B. GitHub
> Pages is static-only and the free ADS-B APIs do not send CORS headers, so the
> Worker adds CORS, caches responses, and falls back between data sources. If
> the feed is unavailable, the app automatically shows the built-in demo
> scenario.

---

## Features

- **3D globe** — CesiumJS with Esri satellite imagery, Esri 3D terrain,
  atmosphere, and optional sun lighting. No API keys or tokens.
- **Live aircraft** — 5-second ADS-B updates, smooth interpolation between
  positions, callsign and flight-level labels.
- **Flight details** — altitude, vertical rate, ground speed, track, squawk,
  registration, route lookup, and aircraft photo.
- **Filters and search** — altitude, speed, aircraft type, ground traffic, and
  callsign/hex/registration search.
- **Trails** — recent track history for the selected aircraft or all aircraft.
- **Vertical separation tool** — select two aircraft to see:
  - vertical separation in feet and flight levels
  - horizontal and slant range
  - heading difference, cross-track and along-track distance
  - closure/opening rate
  - a 3D connector, vertical gap line, and ground shadows
  - a side-profile chart of altitude versus along-track distance
- **Demo scenario** — a curated set of same-track and crossing pairs for
  demonstrating the separation tool without a live feed.
- **Responsive UI** — desktop side panels and mobile bottom sheets.
- **Honest status** — `LIVE`, `STALE`, `OFFLINE`, and `DEMO DATA` states.

---

## How it works

```
GitHub Pages (React + CesiumJS)
        │  GET /api/aircraft
        ▼
Cloudflare Worker (free)
        │  CORS + 5s cache + source fallback
        ├── adsb.lol
        ├── airplanes.live
        └── OpenSky Network
```

### Local development

The Vite dev server exposes `/api/aircraft` as a small Node middleware, so local
development can fetch adsb.lol directly without CORS problems. If the upstream
feed fails, it serves the built-in demo scenario.

```bash
npm install
npm run dev
# http://127.0.0.1:5173
```

### Production

GitHub Pages cannot run server-side code. Deploy the included Worker:

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Then add a GitHub Actions repository variable:

- **Name:** `VITE_API_BASE`
- **Value:** `https://taiwan-airspace-api.<your-subdomain>.workers.dev`

Re-run the `Deploy to GitHub Pages` workflow. Until then, the site stays usable
with the demo scenario.

See [`worker/README.md`](worker/README.md) for details.

---

## Project structure

```
src/
  cesium/          Cesium viewer, aircraft primitives, camera helpers
  data/            types, store, polling, geo math, enrichment
  ui/              top bar, filters, table, details, separation panel
server/            Vite dev proxy + demo aircraft
worker/            Cloudflare Worker production proxy
shared/            shared TypeScript types
tests/             geo/separation unit tests
```

---

## Commands

```bash
npm run dev      # local dev server
npm test         # Vitest unit tests
npm run build    # type-check + production build
npm run preview  # preview the production build
```

Cesium's static assets are copied from `node_modules/cesium` into
`public/cesium` by `scripts/copy-cesium.mjs` on `postinstall`.

---

## Data sources and attribution

- **ADS-B:** [adsb.lol](https://adsb.lol/),
  [airplanes.live](https://airplanes.live/),
  [OpenSky Network](https://opensky-network.org/)
- **Route lookup:** [adsbdb](https://www.adsbdb.com/)
- **Photos:** [Planespotters.net](https://www.planespotters.net/)
- **Imagery:** Esri, Maxar, Earthstar Geographics
- **Terrain:** Esri World Elevation 3D
- **3D engine:** [CesiumJS](https://cesium.com/cesiumjs/)
- **Aircraft model:** CesiumJS sample data (`Cesium_Air.glb`)

Please keep the attribution visible when you reuse this project. Esri imagery
and terrain are used here for a non-commercial personal project; review Esri's
terms before commercial use.

---

## Limitations and disclaimer

- ADS-B coverage over the sea and at low altitude can be incomplete.
- Community feeds can be delayed, inaccurate, or unavailable.
- Vertical separation colors are informational only. This is **not** a flight
  safety, navigation, or separation-planning tool.
- The public site uses a free Cloudflare Worker. If it is abused or exceeds the
  free tier, the data feed stops; the demo scenario remains available.
- The CSP allows `unsafe-eval` and `wasm-unsafe-eval` because CesiumJS and its
  mesh decoders require them. There is no user-generated script in the app.

---

## Roadmap

- Optional ATC radio panel (external LiveATC links plus a user-supplied stream
  URL; no public rebroadcast).
- Historical playback.
- Airport and runway layers.
- More detailed aircraft type/airline metadata.
- Optional 3D buildings with a domain-restricted Cesium Ion token.

---

## License

MIT for the application code. Third-party data, imagery, terrain, photos, and
the CesiumJS sample model remain under their respective licenses and terms.
