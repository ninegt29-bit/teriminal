# AETHER TERMINAL

A full-viewport global intelligence terminal built with Next.js App Router, TypeScript, Tailwind CSS, and MapLibre GL JS.

## Live data feeds

- **Map:** Esri World Dark Gray Base raster tiles and public GeoJSON country boundaries. Country styling, chokepoint locations, and trade-lane overlays are map visualization layers. Esri and OpenStreetMap attribution is retained as required; no CARTO, Stadia, or MapTiler tiles are used.
- **News:** `/api/news` queries Google News RSS, then falls back to BBC World and Al Jazeera RSS when the primary feed is unavailable or has no matching articles. Successful results are cached in-process for 120 seconds. Country and maritime searches are filtered to matching headlines/excerpts; feed outages are reported rather than shown as live data.
- **Markets:** `/api/markets` queries Yahoo Finance for WTI, Brent, Gold, S&P 500, and DXY, and CoinGecko for Bitcoin. Only quotes returned by the providers are displayed; partial responses identify missing symbols.
- **Prediction markets:** `/api/predictions` queries active markets from Polymarket's Gamma API. Probabilities are parsed from the live outcomes and outcome prices; no generated probabilities are shown when the provider is unavailable.
- **Maritime:** `/api/maritime` combines AISStream observations (when `AISSTREAM_API_KEY` is configured) with a clearly labeled modeled baseline. AIS positions are shown only when connected; observed 24-hour crossings require a complete connected observation window. Malacca, Hormuz, and Suez baseline volumes use planning estimates supplied in the product requirements; Bab el-Mandeb and Panama volumes are explicitly unverified model assumptions. Vessel mix is modeled until sufficient AIS data exists. The headline-risk signal is only a news-sentiment heuristic, not a security assessment.
- **Air traffic:** `/api/flights` queries the OpenSky Network for the Asia–Middle East corridor. If the provider is temporarily unavailable, its last successful network snapshot may be shown for up to ten minutes and is explicitly marked stale. If no cached live snapshot exists, a moving synthetic corridor is shown only with an explicit **SIMULATED // NOT LIVE** label.
- **Search:** `/api/geocode` resolves countries and cities through Open-Meteo. The five maritime chokepoint names use a fixed gazetteer because they are named map features, not telemetry.

Provider availability and partial/stale results are identified in the HUD. News, market quotes, and prediction probabilities never use synthetic fallbacks. Modeled maritime baseline values and markers are labeled as modeled, never as observed AIS. AIS vessel markers coast from their last live fix for at most two minutes between updates and are identified as live AIS telemetry.

## Requirements

- Node.js 20.9 or later
- npm

## Run locally

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

## Validate

```powershell
npm run typecheck
npm run build
```
