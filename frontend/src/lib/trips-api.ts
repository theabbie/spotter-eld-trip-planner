import { tripPlanSchema, type TripInput, type TripPlan } from "@/lib/trip-schema"
import { z } from "zod"

const errorSchema = z.object({ detail: z.string() })

export class TripApiError extends Error {}

export async function planTrip(input: TripInput, signal?: AbortSignal): Promise<TripPlan> {
  const response = await fetch("/api/trips/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, departure_at: localDateTimeWithOffset(new Date()) }),
    signal,
  })
  const payload: unknown = await response.json()
  if (!response.ok) {
    const parsedError = errorSchema.safeParse(payload)
    throw new TripApiError(parsedError.success ? parsedError.data.detail : "The trip could not be planned")
  }
  const parsedPlan = tripPlanSchema.safeParse(payload)
  if (!parsedPlan.success) {
    throw new TripApiError("The planning service returned an unexpected response")
  }
  return parsedPlan.data
}

export function localDateTimeWithOffset(value: Date): string {
  const offsetMinutes = -value.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? "+" : "-"
  const absoluteOffset = Math.abs(offsetMinutes)
  const offsetHours = String(Math.floor(absoluteOffset / 60)).padStart(2, "0")
  const offsetRemainder = String(absoluteOffset % 60).padStart(2, "0")
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 19)
  return `${local}${sign}${offsetHours}:${offsetRemainder}`
}
