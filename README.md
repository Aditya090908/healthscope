# HealthScope
### Global Health Analytics Platform

[Open HealthScope](https://aditya090908.github.io/healthscope/) · [API documentation](https://pulse-19.onrender.com/docs) · [Deployment history](https://github.com/Aditya090908/healthscope/actions)

[![HealthScope and Earth viewed from orbit](public/healthscope-social.png)](https://aditya090908.github.io/healthscope/)

HealthScope lets readers explore where public health reports apply, follow links to the original publications and compare provisional surveillance data. An interactive globe connects places to a limited sample of WHO reports. A separate dashboard uses **Demo data** to illustrate epidemiological analysis.

## Objectives

- Help readers move from a global overview to a geographic question and then to the original source.
- Keep publication counts, reported cases and simulated estimates visibly separate.
- Show the limits of each source, including missing data, geographic scope and the reporting period.

## Explore the Earth

Choose **Explore Earth**. Drag the planet to rotate it, use the zoom controls or pinch on a touchscreen. Select a country outline, choose a report marker or search for a continent, country or city.

The selected destination determines the scroll path. Scroll through the continent, country and suggested city, or choose a different city from the country panel. Scrolling backward retraces the route. **Global view** clears the selection.

Animations start automatically on the main link. Choose **Pause animations** to move between chapters with the navigation buttons, or open [HealthScope with motion off](https://aditya090908.github.io/healthscope/?motion=off). **Play animations** returns to the standard link.

The globe uses a WebGL 2 sphere with daylight, cloud and night textures. Its geographic projection also positions the borders, markers and labels. The Canvas fallback works without WebGL 2. A single GSAP ScrollTrigger controls the camera, and Lenis smooths desktop scrolling. The site loads regional river, urban and administrative detail as needed.

## Features and data

| View | What you can do | Source |
| --- | --- | --- |
| [Earth](https://aditya090908.github.io/healthscope/) | Explore geography, filter reports, inspect publication history and compare U.S. year-to-date figures | WHO, CDC and Natural Earth |
| [Alerts](https://aditya090908.github.io/healthscope/#/alerts) | Read WHO summaries, follow the original source and manage the separate demonstration notifications | WHO publications and separately labelled **Demo data** |
| [Surveillance](https://aditya090908.github.io/healthscope/#/surveillance) | Filter diseases and reporting areas, compare weekly and cumulative values, inspect flags and export records | Provisional CDC NNDSS records |
| [Overview](https://aditya090908.github.io/healthscope/#/overview) and [map](https://aditya090908.github.io/healthscope/#/map) | Inspect indicators and drill into country briefings on a Leaflet map | **Demo data** |
| [Analytics](https://aditya090908.github.io/healthscope/#/analytics), [countries](https://aditya090908.github.io/healthscope/#/countries) and [diseases](https://aditya090908.github.io/healthscope/#/diseases) | Compare periods, inspect trends, sort and filter tables, export CSV files and print a situation report | **Demo data** |

The explorer refreshes both feeds every five minutes while visible. A failed refresh retains the last successful in-memory result with its check time and a cached label. A first-load failure shows an unavailable state. The Render service can take time to wake after inactivity.

### Reading the data

- **WHO** — The explorer requests the latest 20 [Disease Outbreak News](https://www.who.int/emergencies/disease-outbreak-news) publications. It matches recognized geographic names in titles. Amber markers locate the named countries approximately. Unmatched titles remain available in the global reader. The monthly chart counts publications within this sample. Partial months and missing matches are possible.
- **CDC** — The [NNDSS weekly dataset](https://data.cdc.gov/d/x9gk-5huc) contains provisional U.S. records. The explorer compares the two published year-to-date fields for U.S. Residents at the same reporting week. Reporting areas can overlap, so sums of rows can count the same cases more than once. Flags and unavailable values have distinct meanings from zero.
- **Cities** — Hollow circles show geographic locations. Any related WHO publication shown in a city view has country-level scope. The current feeds do not supply a city health series. A missing match cannot establish the absence of disease.
- **Dashboard** — The local generator creates a seeded demonstration covering 40 countries and eight diseases. Counts, trends, risk levels and local notifications from this generator are simulated. The data notice appears throughout the dashboard.

HealthScope is an educational exploration tool. Consult the original public health authorities for current guidance. Do not use the demonstration metrics for medical, policy or operational decisions.

## Architecture

| Layer | Implementation |
| --- | --- |
| Application | React 18, Vite 6, Tailwind CSS 3 and hash routing in `src/main.jsx` and `src/hooks/useHashRoute.js` |
| Explorer | `src/explore/` contains camera interpolation, route selection, WebGL and Canvas rendering, D3 geographic projection, search and report matching |
| Dashboard | `src/pages/`, `src/components/` and `src/context/` contain the map, Recharts plots, filters, exports, preferences and print views |
| Data | `src/services/` contains the WHO and CDC clients. `src/data/generateSnapshot.js` creates the demonstration dataset independently |
| API | FastAPI and HTTPX in `backend/app/`, deployed separately on Render |
| Hosting | GitHub Pages serves the static files from `dist/`. The API runs on its own origin |

### Public API

| Endpoint | Purpose |
| --- | --- |
| [Health check](https://pulse-19.onrender.com/health) | Service availability |
| [Outbreak reports](https://pulse-19.onrender.com/api/v1/outbreaks?limit=20) | WHO publications with dates, summaries and source links |
| [Latest CDC surveillance](https://pulse-19.onrender.com/api/v1/surveillance/cdc/latest) | Latest reporting week, returned records, reporting flags and pagination information |

## Local installation

Use Node.js 22 and npm. Python is only needed when running the API locally.

```sh
git clone https://github.com/Aditya090908/healthscope.git
cd healthscope
npm ci
```

To use the hosted API, create a file named `.env.local` in the project root with this line.

```dotenv
VITE_API_BASE_URL=https://pulse-19.onrender.com
```

Run `npm run dev` and open [the local explorer](http://localhost:3000/healthscope/). Without an API override the clients use `http://127.0.0.1:8000`. Client environment variables are public. Never put secrets in them.

### Optional local API

From the repository root, create a virtual environment and install the pinned requirements.

```sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

In Windows PowerShell, replace the activation line with `.\.venv\Scripts\Activate.ps1`. Remove the hosted API override or point it to the local server and restart Vite. Visit [the local API docs](http://127.0.0.1:8000/docs) to inspect the routes.

### Development and verification

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite on port 3000 |
| `npm run check` | Check imports, exports and declared dependencies |
| `npm test` | Verify geographic anchors, boundary selection, camera transitions and city associations |
| `npm run build` | Produce the static site in `dist/` |
| `npm run preview -- --host 127.0.0.1 --port 3001` | Serve the production build on a local origin allowed by the API |

For a production-equivalent build, set the hosted API URL before running the build. Check [the preview](http://127.0.0.1:3001/healthscope/) and reload a nested hash route such as `#/diseases/cholera`. Check both animation modes and verify the source labels when a feed is unavailable.

## Deployment

The Vite base is `/healthscope/`. GitHub Pages uses GitHub Actions as the publishing source. A push to `main` or a manual run of [the deployment workflow](.github/workflows/deploy.yml) installs dependencies with `npm ci`, passes the hosted API address to Vite, builds the site and publishes the `dist/` artifact. Verify the run in [Actions](https://github.com/Aditya090908/healthscope/actions) and open the [published site](https://aditya090908.github.io/healthscope/).

The Pages workflow only deploys the frontend. API changes require a separate Render deployment. The browser uses the same GitHub Pages origin for every hash route.

## Geography and attribution

The explorer indexes 242 country and territory shapes and 7,340 populated-place entries from [Natural Earth](https://www.naturalearthdata.com/). Suggested cities prioritize capitals and then the source dataset’s population ordering. Areas with no matching city end at the country or territory view. The outlines, anchor coordinates and local detail are generalized. They are unsuitable for street navigation or adjudicating borders.

The generated geography is included in the repository. To regenerate it, place the following [Natural Earth GeoJSON files](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) in one directory under their local names. From the project root, run `node scripts/prepare-geography.mjs <directory>` followed by `npm test`.

| Natural Earth file | Local name |
| --- | --- |
| ne_50m_admin_0_countries.geojson | countries50.geojson |
| ne_10m_populated_places_simple.geojson | cities.geojson |
| ne_10m_admin_1_states_provinces_lines.geojson | states.geojson |
| ne_10m_urban_areas.geojson | urban.geojson |
| ne_10m_rivers_lake_centerlines.geojson | rivers.geojson |

The dashboard map uses Natural Earth via [world-atlas](https://github.com/topojson/world-atlas). The Earth textures use NASA Earth Observatory’s [Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/) and [Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), plus the [Three.js cloud texture](https://github.com/mrdoob/three.js/blob/dev/examples/textures/planets/earth_clouds_1024.png) under its [license](public/clouds-license.txt). The imagery is historical. Lighting and clouds are illustrative. [Newsreader](public/newsreader-license.txt) and [Inter](public/inter-license.txt) are bundled under the SIL Open Font License.

## License

[MIT](LICENSE) · Built by Aditya Kumar · [Aditya090908/healthscope](https://github.com/Aditya090908/healthscope)
