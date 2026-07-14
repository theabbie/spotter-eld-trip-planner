# Spotter ELD Trip Planner

A full-stack route and hours-of-service planner for the Spotter full-stack developer assessment. The app turns a current location, pickup, drop-off, and current 70-hour cycle usage into a routed trip plan and complete daily ELD log data.

## Status

The typed Django planning API is complete and covered by automated tests. The React route planner, map, and rendered ELD sheets are the next milestone. The repository remains runnable and verifiable at this point.

## Stack

- Python 3.14 and Django 6.0
- Django Ninja and Pydantic for the typed JSON boundary
- HTTPX for bounded external map requests
- React 19, TypeScript 6, and Vite 8
- Tailwind CSS 4 and shadcn/ui using Radix primitives
- pytest, pytest-django, coverage, mypy, and Ruff
- Vitest and Testing Library

Dependencies are pinned in `requirements.txt`, `requirements-dev.txt`, and `frontend/package-lock.json`.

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

The integrated Vite proxy will be added with the frontend milestone. Until then, the generated frontend runs independently and the API can be exercised through its OpenAPI page.

## Quality checks

Run all backend gates:

```bash
.venv/bin/ruff format --check backend
.venv/bin/ruff check backend
.venv/bin/mypy backend
.venv/bin/pytest
```

The backend suite currently contains 21 tests and enforces at least 90% branch-aware coverage. It covers route-service parsing and failures, input validation, API responses, 8-hour breaks, 11-hour driving limits, 14-hour windows, 10-hour rests, the 70-hour cycle, 34-hour restarts, fuel stops, multi-day logs, 15-minute rounding, and 24-hour log totals.

Run the current frontend gates:

```bash
cd frontend
npm run lint
npm run build
```

Frontend behavior tests will be introduced with the first application components.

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

## Architecture

- `backend/trips/maps.py` isolates external geocoding and routing.
- `backend/trips/planner.py` is a deterministic domain service with no network or framework dependency.
- `backend/trips/api.py` is the thin HTTP boundary.
- `backend/trips/schemas.py` defines validated request and response contracts.
- `backend/tests` tests the domain, adapters, and HTTP API independently.
- `frontend` contains the generated React, TypeScript, Vite, and shadcn foundation.

The planner is stateless and does not need a database, making local behavior and serverless deployment equivalent.

## Privacy and security

Trip inputs are sent only to the Django API and the configured public geocoding and routing providers. No trip data is persisted. `.env`, local databases, virtual environments, build output, test artifacts, and Vercel metadata are ignored. All non-README Markdown source material is also ignored by wildcard as required for this assessment workspace.

## Delivery

The final milestone will add the Vercel configuration, run local automated and Playwright acceptance checks, deploy once through the Vercel CLI, and verify the hosted application. Recording the requested three-to-five-minute Loom walkthrough remains a human handoff step.

## License

Released under the [MIT License](LICENSE).
