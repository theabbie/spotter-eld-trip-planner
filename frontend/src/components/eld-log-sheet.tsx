import { Badge } from "@/components/ui/badge"
import { formatClock, formatDate, eventDurationHours } from "@/lib/format"
import type { DailyLog, DutyStatus } from "@/lib/trip-schema"

type EldLogSheetProps = {
  log: DailyLog
  index: number
  total: number
}

const graph = {
  left: 112,
  width: 720,
  rows: {
    off_duty: 38,
    sleeper_berth: 74,
    driving: 110,
    on_duty: 146,
  },
} as const

const statusLabels: Record<DutyStatus, string> = {
  off_duty: "Off duty",
  sleeper_berth: "Sleeper berth",
  driving: "Driving",
  on_duty: "On duty (not driving)",
}

export function buildDutyPath(log: DailyLog): string {
  let elapsedMinutes = 0
  return log.segments
    .map((segment, index) => {
      const startX = graph.left + (elapsedMinutes / 1440) * graph.width
      elapsedMinutes += eventDurationHours(segment.start, segment.end) * 60
      const endX = graph.left + (elapsedMinutes / 1440) * graph.width
      const y = graph.rows[segment.status]
      if (index === 0) return `M ${startX} ${y} H ${endX}`
      return `V ${y} H ${endX}`
    })
    .join(" ")
}

export function EldLogSheet({ log, index, total }: EldLogSheetProps) {
  const hourLines = Array.from({ length: 25 }, (_, hour) => hour)
  const quarterLines = Array.from({ length: 97 }, (_, quarter) => quarter)

  return (
    <article className="eld-sheet overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-5 py-3">
        <div className="flex items-center gap-3">
          <Badge className="rounded-md bg-zinc-950">Log {index + 1}</Badge>
          <p className="text-sm font-medium text-zinc-800">{formatDate(log.header.date)}</p>
        </div>
        <p className="font-mono text-xs text-zinc-400">
          Page {index + 1} of {total}
        </p>
      </div>

      <div className="p-5 sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-6">
          <div>
            <p className="text-[10px] font-bold tracking-[0.22em] text-zinc-400 uppercase">Driver&apos;s daily log</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-950">{log.header.date}</h3>
            <p className="mt-1 text-xs text-zinc-500">24-hour period starting at {log.header.period_start}</p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold tracking-tight text-zinc-950">{log.header.total_miles.toLocaleString()}</p>
            <p className="text-xs text-zinc-500">miles driven today</p>
          </div>
        </div>

        <dl className="mb-7 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 text-xs sm:grid-cols-4">
          <HeaderField label="Carrier" value={log.header.carrier_name} />
          <HeaderField label="Main office" value={log.header.main_office_address} />
          <HeaderField label="Truck / Trailer" value={`${log.header.truck_number} / ${log.header.trailer_number}`} />
          <HeaderField label="Co-driver" value={log.header.co_driver_name} />
          <HeaderField label="Shipping document" value={log.header.shipping_document} />
          <HeaderField label="Shipper / Commodity" value={log.header.shipper_and_commodity} />
          <HeaderField label="Driver" value={log.header.driver_name} />
          <HeaderField label="Certification" value={`${log.header.driver_name} — certified`} />
        </dl>

        <div className="overflow-x-auto pb-2">
          <svg
            viewBox="0 0 890 186"
            className="min-w-[760px]"
            role="img"
            aria-label={`Duty status graph for ${log.header.date}`}
          >
            <rect x="112" y="20" width="720" height="144" fill="#fff" stroke="#d4d4d8" />
            {quarterLines.map((quarter) => {
              const x = graph.left + (quarter / 96) * graph.width
              const isHour = quarter % 4 === 0
              return (
                <line
                  key={quarter}
                  x1={x}
                  y1="20"
                  x2={x}
                  y2="164"
                  stroke={isHour ? "#a1a1aa" : "#e4e4e7"}
                  strokeWidth={isHour ? 0.8 : 0.45}
                />
              )
            })}
            {[20, 56, 92, 128, 164].map((y) => (
              <line key={y} x1="112" y1={y} x2="832" y2={y} stroke="#a1a1aa" strokeWidth="0.8" />
            ))}
            {hourLines.map((hour) => (
              <text
                key={hour}
                x={graph.left + (hour / 24) * graph.width}
                y="13"
                textAnchor={hour === 0 ? "start" : hour === 24 ? "end" : "middle"}
                className="fill-zinc-500 text-[8px]"
              >
                {hour === 0 || hour === 24 ? "M" : hour === 12 ? "N" : hour > 12 ? hour - 12 : hour}
              </text>
            ))}
            {(Object.keys(statusLabels) as DutyStatus[]).map((status) => (
              <text key={status} x="104" y={graph.rows[status] + 3} textAnchor="end" className="fill-zinc-600 text-[9px]">
                {statusLabels[status]}
              </text>
            ))}
            <path d={buildDutyPath(log)} fill="none" stroke="#18181b" strokeWidth="3" strokeLinejoin="round" />
            {log.segments.slice(1).map((segment) => {
              const elapsed = log.segments
                .slice(0, log.segments.indexOf(segment))
                .reduce((sum, item) => sum + eventDurationHours(item.start, item.end) * 60, 0)
              const x = graph.left + (elapsed / 1440) * graph.width
              return <circle key={`${segment.start}-${segment.status}`} cx={x} cy={graph.rows[segment.status]} r="2.5" fill="#18181b" />
            })}
          </svg>
        </div>

        <div className="mt-5 grid gap-6 border-t border-zinc-200 pt-5 lg:grid-cols-[1fr_280px]">
          <div>
            <h4 className="mb-3 text-[10px] font-bold tracking-[0.18em] text-zinc-400 uppercase">Remarks and duty changes</h4>
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {log.segments.map((segment) => (
                <div key={`${segment.start}-${segment.status}`} className="flex items-baseline gap-2 text-xs">
                  <span className="w-16 shrink-0 font-mono text-zinc-400">{formatClock(segment.start)}</span>
                  <span className="truncate text-zinc-700" title={`${segment.location} — ${segment.annotation}`}>
                    {segment.location} — {segment.annotation}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h4 className="mb-3 text-[10px] font-bold tracking-[0.18em] text-zinc-400 uppercase">Daily totals</h4>
            <div className="space-y-2">
              {(Object.keys(statusLabels) as DutyStatus[]).map((status) => (
                <div key={status} className="flex items-center justify-between text-xs">
                  <span className="text-zinc-500">{statusLabels[status]}</span>
                  <span className="font-mono font-semibold text-zinc-900">{log.totals[status].toFixed(2)}h</span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-zinc-200 pt-2 text-sm font-semibold">
                <span>Total</span>
                <span className="font-mono">
                  {Object.values(log.totals).reduce((sum, value) => sum + value, 0).toFixed(2)}h
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

function HeaderField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 bg-white p-3">
      <dt className="mb-1 text-[9px] font-semibold tracking-[0.12em] text-zinc-400 uppercase">{label}</dt>
      <dd className="truncate font-medium text-zinc-800" title={value}>
        {value}
      </dd>
    </div>
  )
}
