import { z } from "zod"

export const tripInputSchema = z.object({
  current_location: z.string().trim().min(2, "Enter the driver's current location").max(180),
  pickup_location: z.string().trim().min(2, "Enter a pickup location").max(180),
  dropoff_location: z.string().trim().min(2, "Enter a drop-off location").max(180),
  current_cycle_used: z.coerce
    .number<number>()
    .min(0, "Cycle usage cannot be negative")
    .max(70, "Cycle usage cannot exceed 70 hours"),
})

const coordinateSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
})

const locationSchema = z.object({
  query: z.string(),
  display_name: z.string(),
  locality: z.string(),
  coordinate: coordinateSchema,
})

const routeLegSchema = z.object({
  start: locationSchema,
  end: locationSchema,
  distance_miles: z.number(),
  duration_minutes: z.number(),
})

const dutyStatusSchema = z.enum(["off_duty", "sleeper_berth", "driving", "on_duty"])

const dutyEventSchema = z.object({
  status: dutyStatusSchema,
  start: z.string(),
  end: z.string(),
  location: z.string(),
  annotation: z.string(),
  coordinate: coordinateSchema,
  miles: z.number(),
})

const routeStopSchema = z.object({
  kind: z.enum(["current", "pickup", "dropoff", "break", "fuel", "rest", "restart"]),
  arrival_at: z.string(),
  departure_at: z.string(),
  location: z.string(),
  reason: z.string(),
  coordinate: coordinateSchema,
})

const dailyLogSchema = z.object({
  header: z.object({
    date: z.string(),
    total_miles: z.number(),
    truck_number: z.string(),
    trailer_number: z.string(),
    carrier_name: z.string(),
    main_office_address: z.string(),
    driver_name: z.string(),
    co_driver_name: z.string(),
    shipping_document: z.string(),
    shipper_and_commodity: z.string(),
    period_start: z.string(),
  }),
  segments: z.array(dutyEventSchema),
  totals: z.object({
    off_duty: z.number(),
    sleeper_berth: z.number(),
    driving: z.number(),
    on_duty: z.number(),
  }),
})

export const tripPlanSchema = z.object({
  route: z.object({
    locations: z.array(locationSchema).length(3),
    legs: z.array(routeLegSchema).length(2),
    geometry: z.array(coordinateSchema),
    distance_miles: z.number(),
    estimated_driving_minutes: z.number(),
  }),
  stops: z.array(routeStopSchema),
  events: z.array(dutyEventSchema),
  daily_logs: z.array(dailyLogSchema),
  summary: z.object({
    total_distance_miles: z.number(),
    estimated_driving_hours: z.number(),
    planned_trip_hours: z.number(),
    cycle_hours_at_start: z.number(),
    on_duty_hours_added: z.number(),
    cycle_hours_at_finish: z.number(),
    number_of_logs: z.number(),
    warnings: z.array(z.string()),
  }),
})

export type TripInput = z.infer<typeof tripInputSchema>
export type TripPlan = z.infer<typeof tripPlanSchema>
export type DailyLog = z.infer<typeof dailyLogSchema>
export type DutyEvent = z.infer<typeof dutyEventSchema>
export type DutyStatus = z.infer<typeof dutyStatusSchema>
export type RouteStop = z.infer<typeof routeStopSchema>
