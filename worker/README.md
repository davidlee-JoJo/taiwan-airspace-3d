# Taiwan Airspace API (Cloudflare Worker)

This tiny Worker exists because GitHub Pages is static-only and the free ADS-B
APIs do not send CORS headers. It adds CORS, caches responses for 5 seconds, and
falls back between data sources.

## Deploy

```bash
cd worker
npx wrangler login
npx wrangler deploy
```

Wrangler prints a URL like:

```
https://taiwan-airspace-api.<your-subdomain>.workers.dev
```

Set that URL as a GitHub Actions repository variable named `VITE_API_BASE`:

1. GitHub repo → Settings → Secrets and variables → Actions → Variables.
2. New repository variable: `VITE_API_BASE`
   value: `https://taiwan-airspace-api.<your-subdomain>.workers.dev`
3. Re-run the "Deploy to GitHub Pages" workflow.

Until the variable is set, the site runs the built-in demo scenario and shows a
`DEMO DATA` badge.

## Test

```bash
curl "https://taiwan-airspace-api.<your-subdomain>.workers.dev/api/aircraft?lat=23.5&lon=121&radius=250"
```

The response is:

```json
{ "source": "adsb.lol", "fetchedAt": 0, "aircraft": [] }
```

## Notes

- Free Workers plan: 100,000 requests/day. The app polls every 5 seconds.
- The Worker is public; it contains no secrets.
- Data sources: adsb.lol, airplanes.live, OpenSky Network.
- Not for flight safety.
