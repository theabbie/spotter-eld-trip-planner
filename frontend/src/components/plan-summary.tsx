import { CalendarDays, Clock3, Gauge, Route } from "lucide-react"

import { formatDuration } from "@/lib/format"
import type { TripPlan } from "@/lib/trip-schema"

type PlanSummaryProps = {
  summary: TripPlan["summary"]
}

export function PlanSummary({ summary }: PlanSummaryProps) {
  const metrics = [
    {
      label: "Route distance",
      value: `${summary.total_distance_miles.toLocaleString()} mi`,
      detail: "Road distance",
      icon: Route,
    },
    {
      label: "Wheel time",
      value: formatDuration(summary.estimated_driving_hours),
      detail: "Routing estimate",
      icon: Clock3,
    },
    {
      label: "Total trip",
      value: formatDuration(summary.planned_trip_hours),
      detail: "Including HOS stops",
      icon: CalendarDays,
    },
    {
      label: "Cycle at finish",
      value: `${summary.cycle_hours_at_finish.toFixed(1)}h`,
      detail: `${summary.on_duty_hours_added.toFixed(1)}h added`,
      icon: Gauge,
    },
  ]

  return (
    <div className="grid gap-px overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map((metric) => {
        const Icon = metric.icon
        return (
          <div key={metric.label} className="bg-white p-5">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-xs font-medium text-zinc-500">{metric.label}</p>
              <Icon className="size-4 text-zinc-400" />
            </div>
            <p className="text-2xl font-semibold tracking-tight text-zinc-950">{metric.value}</p>
            <p className="mt-1 text-xs text-zinc-400">{metric.detail}</p>
          </div>
        )
      })}
    </div>
  )
}
