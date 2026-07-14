import { latLngBounds } from "leaflet"
import { useEffect } from "react"
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet"

import type { TripPlan } from "@/lib/trip-schema"

import "leaflet/dist/leaflet.css"

type RouteMapProps = {
  plan: TripPlan
}

const stopColors: Record<TripPlan["stops"][number]["kind"], string> = {
  current: "#18181b",
  pickup: "#2563eb",
  dropoff: "#059669",
  break: "#d97706",
  fuel: "#7c3aed",
  rest: "#e11d48",
  restart: "#e11d48",
}

function FitRoute({ plan }: RouteMapProps) {
  const map = useMap()

  useEffect(() => {
    const coordinates = plan.route.geometry.map(
      ({ latitude, longitude }): [number, number] => [latitude, longitude],
    )
    if (coordinates.length > 1) map.fitBounds(latLngBounds(coordinates), { padding: [36, 36] })
  }, [map, plan])

  return null
}

export function RouteMap({ plan }: RouteMapProps) {
  const current = plan.route.locations[0].coordinate
  const route = plan.route.geometry.map(
    ({ latitude, longitude }): [number, number] => [latitude, longitude],
  )

  return (
    <div className="relative h-[470px] overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
      <MapContainer
        center={[current.latitude, current.longitude]}
        zoom={5}
        scrollWheelZoom
        className="h-full w-full"
        aria-label="Trip route map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline positions={route} pathOptions={{ color: "#18181b", weight: 5, opacity: 0.9 }} />
        <Polyline positions={route} pathOptions={{ color: "#ffffff", weight: 1.5, opacity: 0.85 }} />
        {plan.stops.map((stop, index) => (
          <CircleMarker
            key={`${stop.kind}-${stop.arrival_at}-${index}`}
            center={[stop.coordinate.latitude, stop.coordinate.longitude]}
            radius={stop.kind === "current" || stop.kind === "dropoff" ? 8 : 6}
            pathOptions={{
              color: "#ffffff",
              fillColor: stopColors[stop.kind],
              fillOpacity: 1,
              weight: 3,
            }}
          >
            <Tooltip>
              <strong>{stop.reason}</strong>
              <br />
              {stop.location}
            </Tooltip>
          </CircleMarker>
        ))}
        <FitRoute plan={plan} />
      </MapContainer>
      <div className="pointer-events-none absolute top-3 left-3 z-[500] rounded-lg border border-white/80 bg-white/90 px-3 py-2 shadow-sm backdrop-blur">
        <p className="text-[10px] font-semibold tracking-[0.14em] text-zinc-500 uppercase">Live route</p>
        <p className="text-xs font-medium text-zinc-900">{plan.summary.total_distance_miles.toLocaleString()} miles</p>
      </div>
    </div>
  )
}
