import type { TripPlan } from "@/lib/trip-schema"

const current = {
  query: "Birmingham, AL",
  display_name: "Birmingham, Jefferson County, Alabama, United States",
  locality: "Birmingham, Jefferson County, Alabama",
  coordinate: { latitude: 33.52, longitude: -86.8 },
}

const pickup = {
  query: "Nashville, TN",
  display_name: "Nashville, Davidson County, Tennessee, United States",
  locality: "Nashville, Davidson County, Tennessee",
  coordinate: { latitude: 36.16, longitude: -86.78 },
}

const dropoff = {
  query: "Chicago, IL",
  display_name: "Chicago, Cook County, Illinois, United States",
  locality: "Chicago, Cook County, Illinois",
  coordinate: { latitude: 41.88, longitude: -87.63 },
}

const segments: TripPlan["daily_logs"][number]["segments"] = [
  {
    status: "off_duty",
    start: "2026-07-14T00:00:00Z",
    end: "2026-07-14T06:00:00Z",
    location: current.locality,
    annotation: "Off duty",
    coordinate: current.coordinate,
    miles: 0,
  },
  {
    status: "driving",
    start: "2026-07-14T06:00:00Z",
    end: "2026-07-14T08:00:00Z",
    location: pickup.locality,
    annotation: "Driving toward pickup",
    coordinate: pickup.coordinate,
    miles: 190,
  },
  {
    status: "on_duty",
    start: "2026-07-14T08:00:00Z",
    end: "2026-07-14T09:00:00Z",
    location: pickup.locality,
    annotation: "Pickup and loading",
    coordinate: pickup.coordinate,
    miles: 0,
  },
  {
    status: "driving",
    start: "2026-07-14T09:00:00Z",
    end: "2026-07-14T17:00:00Z",
    location: dropoff.locality,
    annotation: "Driving toward drop-off",
    coordinate: dropoff.coordinate,
    miles: 470,
  },
  {
    status: "on_duty",
    start: "2026-07-14T17:00:00Z",
    end: "2026-07-14T18:00:00Z",
    location: dropoff.locality,
    annotation: "Drop-off and unloading",
    coordinate: dropoff.coordinate,
    miles: 0,
  },
  {
    status: "off_duty",
    start: "2026-07-14T18:00:00Z",
    end: "2026-07-15T00:00:00Z",
    location: dropoff.locality,
    annotation: "Off duty",
    coordinate: dropoff.coordinate,
    miles: 0,
  },
]

export const tripPlanFixture: TripPlan = {
  route: {
    locations: [current, pickup, dropoff],
    legs: [
      { start: current, end: pickup, distance_miles: 190, duration_minutes: 120 },
      { start: pickup, end: dropoff, distance_miles: 470, duration_minutes: 480 },
    ],
    geometry: [current.coordinate, pickup.coordinate, dropoff.coordinate],
    distance_miles: 660,
    estimated_driving_minutes: 600,
  },
  stops: [
    {
      kind: "current",
      arrival_at: "2026-07-14T06:00:00Z",
      departure_at: "2026-07-14T06:00:00Z",
      location: current.locality,
      reason: "Trip starts",
      coordinate: current.coordinate,
    },
    {
      kind: "pickup",
      arrival_at: "2026-07-14T08:00:00Z",
      departure_at: "2026-07-14T09:00:00Z",
      location: pickup.locality,
      reason: "Pickup and loading",
      coordinate: pickup.coordinate,
    },
    {
      kind: "dropoff",
      arrival_at: "2026-07-14T17:00:00Z",
      departure_at: "2026-07-14T18:00:00Z",
      location: dropoff.locality,
      reason: "Drop-off and unloading",
      coordinate: dropoff.coordinate,
    },
  ],
  events: segments.slice(1, 5),
  daily_logs: [
    {
      header: {
        date: "2026-07-14",
        total_miles: 660,
        truck_number: "SPT-2048",
        trailer_number: "TRL-7731",
        carrier_name: "Spotter Logistics",
        main_office_address: "Birmingham, AL",
        driver_name: "Assessment Driver",
        co_driver_name: "N/A",
        shipping_document: "SPT-20260714",
        shipper_and_commodity: "Spotter Freight — General freight",
        period_start: "Midnight",
      },
      segments,
      totals: {
        off_duty: 12,
        sleeper_berth: 0,
        driving: 10,
        on_duty: 2,
      },
    },
  ],
  summary: {
    total_distance_miles: 660,
    estimated_driving_hours: 10,
    planned_trip_hours: 12,
    cycle_hours_at_start: 18.5,
    on_duty_hours_added: 12,
    cycle_hours_at_finish: 30.5,
    number_of_logs: 1,
    warnings: [],
  },
}
