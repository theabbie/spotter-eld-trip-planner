# Spotter ELD Trip Planner

A full-stack route and hours-of-service planner for the Spotter full-stack developer assessment. The app turns a current location, pickup, drop-off, and current 70-hour cycle usage into a routed trip plan and complete daily ELD log data.

## Status

The complete application is implemented, published, and verified: typed planning API, responsive route form, interactive map, duty-aware itinerary, multi-day ELD sheets, and one-page-per-log print output. Automated backend and frontend gates pass, and the hosted production flow has been accepted in desktop and mobile Chromium.

- Live application: [spotter-assignment-steel.vercel.app](https://spotter-assignment-steel.vercel.app)
- Source repository: [github.com/theabbie/spotter-eld-trip-planner](https://github.com/theabbie/spotter-eld-trip-planner)

[![Spotter ELD Trip Planner showing the route form and compliance-focused hero](docs/screenshots/spotter-eld-hero-homepage.png)](https://spotter-assignment-steel.vercel.app)

## Stack

- Python 3.14 and Django 6.0
- Django Ninja and Pydantic for the typed JSON boundary
- HTTPX for bounded external map requests and WhiteNoise for bundled static delivery
- React 19, TypeScript 6, and Vite 8
- Tailwind CSS 4 and shadcn/ui using Radix primitives
- pytest, pytest-django, coverage, mypy, and Ruff
- Vitest and Testing Library

Dependencies are pinned in `requirements.txt`, `requirements-dev.txt`, `uv.lock`, and `frontend/package-lock.json`.

## Requirements

- Python 3.14
- Node.js 20.19 or newer
- npm 10 or newer

Docker is not required. The backend uses a project-local virtual environment, so it does not install packages into the system Python. This project declares Python 3.14 in `.python-version`, which is also supported by Vercel's Python runtime.

## Setup

From the repository root:

```bash
python3.14 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
cd frontend
npm ci
cd ..
```

No secret is required for local use. If runtime settings need to be changed, copy `.env.example` to `.env` and export the values in the shell that starts Django. The checked-in example lists every supported variable.

## Run locally

Start the API from the repository root:

```bash
.venv/bin/python backend/manage.py runserver 8000
```

The health endpoint is available at `http://127.0.0.1:8000/api/health`, and interactive OpenAPI documentation is available at `http://127.0.0.1:8000/api/docs`.

In another terminal, start the frontend:

```bash
cd frontend
npm run dev
```

Vite proxies `/api` to Django at `127.0.0.1:8000`, so the frontend uses the same relative URLs locally and in production.

## Quality checks

Run all backend gates:

```bash
.venv/bin/ruff format --check backend
.venv/bin/ruff check backend
.venv/bin/mypy backend
.venv/bin/pytest
```

The backend suite currently contains 24 tests and enforces at least 90% branch-aware coverage. It covers route-service parsing and failures, input validation, API responses, 8-hour breaks, 11-hour driving limits, 14-hour windows, 10-hour rests, the 70-hour cycle, 34-hour restarts, fuel stops, multi-day logs, 15-minute rounding, 24-hour log totals, and the Vercel API, SPA, and asset rewrites.

Run the current frontend gates:

```bash
cd frontend
npm run lint
npm run build
```

The frontend suite contains 13 tests with enforced coverage thresholds. Current results are 95.28% line coverage and 87.5% branch coverage across application code. It covers form validation and submission, runtime API response validation, API failure states, date and duration conversion, the 24-hour ELD SVG path, required log fields and totals, route-plan rendering, tab behavior, and recovery after a map-service error.

Run the browser-oriented coverage suite with:

```bash
cd frontend
npm run test:coverage
```

## API

`POST /api/trips/plan` accepts:

```json
{
  "current_location": "Birmingham, AL",
  "pickup_location": "Nashville, TN",
  "dropoff_location": "Chicago, IL",
  "current_cycle_used": 18.5,
  "departure_at": "2026-07-14T06:00:00Z"
}
```

`departure_at` is optional and defaults to the next 15-minute boundary. The response contains geocoded locations, route geometry, route legs, ordered duty events, mapped stops, summary warnings, and one normalized 24-hour log per calendar day.

## Planning rules

The planner applies the assessment's property-carrying assumptions:

- 11 driving hours within a 14-hour driving window
- A 30-minute non-driving break after 8 cumulative driving hours
- 10 consecutive off-duty hours before a new driving window
- A 70-hour on-duty limit and automatic 34-hour restart when the trip requires it
- One hour on duty at pickup and one hour on duty at drop-off
- A 30-minute fueling stop at each 1,000-mile threshold
- 15-minute log-grid precision, rounded conservatively

Current cycle usage is treated as the driver's rolling on-duty total before this trip. The trip begins after a qualifying rest. Sleeper-berth split provisions, adverse conditions, team driving, and recaptured rolling-day hours are intentionally outside the assessment scope. A restart is inserted when the supplied aggregate cycle total would otherwise prevent further driving.

The four required trip inputs stay minimal. Log headers use clearly identifiable assessment defaults for carrier, vehicle, driver, and freight details rather than asking for fields outside the assignment.

## Map services

The backend uses OpenStreetMap Nominatim for geocoding and the public OSRM routing service for road distance, duration, and route geometry. Requests have a 15-second timeout, geocoding is rate-spaced, errors return a stable typed response, and the UI will include required OpenStreetMap attribution. These public endpoints are appropriate for assessment traffic; a production fleet system should use contracted providers with service guarantees.

![Completed compliant trip with route map, summary metrics, and duty-aware itinerary](docs/screenshots/spotter-route-plan.png)

## Architecture

- `backend/trips/maps.py` isolates external geocoding and routing.
- `backend/trips/planner.py` is a deterministic domain service with no network or framework dependency.
- `backend/trips/api.py` is the thin HTTP boundary.
- `backend/trips/schemas.py` defines validated request and response contracts.
- `backend/tests` tests the domain, adapters, and HTTP API independently.
- `frontend/src/lib` contains runtime-validated API contracts and formatting utilities.
- `frontend/src/components` contains the form, summary, code-split Leaflet map, itinerary, and SVG ELD renderer.
- `frontend/src/test` provides a complete representative plan fixture and shared browser-test setup.

The planner is stateless and does not need a database, making local behavior and serverless deployment equivalent.

## Vercel packaging

`vercel.json` builds `frontend/dist` and routes both the SPA and `/api/*` through the auto-detected Django function. WhiteNoise serves the immutable frontend bundle without a separate process, and `backend/config/wsgi.py` restores the original API or frontend path after the serverless rewrite. The function runs on Python 3.14 with a 30-second ceiling.

The current Vercel CLI requires `uv` for Python builds. It is pinned in `requirements-dev.txt`, installed only in `.venv`, and kept out of production dependencies. After setup, reproduce the exact production bundle without deploying:

```bash
PATH="$PWD/.venv/bin:$PATH" npx vercel@latest build --prod --yes
```

The build uses `uv.lock` and `npm ci`. `.vercelignore` keeps local research Markdown, tests, coverage reports, caches, and browser artifacts out of cloud uploads, while `excludeFiles` removes frontend source and the same development artifacts from the Python function without excluding `frontend/dist`.

## UI and print behavior

The interface uses a responsive zinc/slate visual system, keyboard-addressable form controls and tabs, explicit loading and error states, OpenStreetMap attribution, and a mobile layout validated at 390×844. Leaflet is loaded only after a successful plan, keeping it out of the main bundle.

Every calendar day renders as a complete 24-hour graph with 15-minute grid lines, four duty rows, status-change marks, remarks, header data, daily mileage, and totals that equal 24 hours. Print media removes the application shell and produces one US Letter landscape page per log sheet. Intermediate HOS stops are labeled with their route mileage and destination instead of claiming an unverified city; their exact coordinates appear on the map.

![Generated daily ELD log with driver details, duty graph, remarks, and 24-hour totals](docs/screenshots/spotter-eld-log.png)

## Privacy and security

Trip inputs are sent only to the Django API and the configured public geocoding and routing providers. No trip data is persisted. `.env`, local databases, virtual environments, build output, test artifacts, and Vercel metadata are ignored. All non-README Markdown source material is also ignored by wildcard as required for this assessment workspace.

## Acceptance results

The integrated app has been exercised locally and on the hosted Vercel release against the real Nominatim and OSRM services in automated Chromium sessions at desktop and mobile widths. The runs verified successful submission, map rendering, ordered itinerary stops, corrected duty-change locations, exact quarter-hour durations, multi-day tabs, 24-hour totals, zero application console errors, a 9.7 KB simplified route response for the sample trip, and a two-page PDF for two daily logs.

## Delivery

The deployment configuration is validated with Vercel CLI 56.1.0 and Python 3.14. Its exact local runtime and hosted release return the SPA, health endpoint, compiled assets, and a real two-day sample plan through the Vercel rewrites. The open-source GitHub repository and hosted production application are published. Recording the requested three-to-five-minute Loom walkthrough remains a human handoff step.

## License

Released under the [MIT License](LICENSE).
