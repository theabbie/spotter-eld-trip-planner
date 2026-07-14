import { Bed, CircleDot, Flag, Fuel, MapPin, PackageCheck, TimerReset } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { formatClock, formatDuration } from "@/lib/format"
import type { RouteStop } from "@/lib/trip-schema"

type ItineraryProps = {
  stops: RouteStop[]
}

const stopMeta = {
  current: { label: "Start", icon: MapPin },
  pickup: { label: "Pickup", icon: PackageCheck },
  dropoff: { label: "Drop-off", icon: Flag },
  break: { label: "Break", icon: CircleDot },
  fuel: { label: "Fuel", icon: Fuel },
  rest: { label: "Rest", icon: Bed },
  restart: { label: "Restart", icon: TimerReset },
} as const

export function Itinerary({ stops }: ItineraryProps) {
  return (
    <div className="space-y-0">
      {stops.map((stop, index) => {
        const meta = stopMeta[stop.kind]
        const Icon = meta.icon
        const duration =
          (new Date(stop.departure_at).getTime() - new Date(stop.arrival_at).getTime()) / 3_600_000
        return (
          <div key={`${stop.kind}-${stop.arrival_at}-${index}`} className="relative grid grid-cols-[36px_1fr] gap-3 pb-5 last:pb-0">
            {index < stops.length - 1 && (
              <span className="absolute top-8 bottom-0 left-[17px] w-px bg-zinc-200" />
            )}
            <span className="z-10 flex size-9 items-center justify-center rounded-full border border-zinc-200 bg-white shadow-sm">
              <Icon className="size-4 text-zinc-600" />
            </span>
            <div className="min-w-0 pt-0.5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <Badge variant="outline" className="h-5 rounded-md px-1.5 text-[10px] uppercase">
                  {meta.label}
                </Badge>
                <span className="font-mono text-[11px] text-zinc-400">{formatClock(stop.arrival_at)}</span>
              </div>
              <p className="truncate text-sm font-medium text-zinc-900" title={stop.location}>
                {stop.location}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {stop.reason}
                {duration > 0 ? ` · ${formatDuration(duration)}` : ""}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
