import { afterEach, describe, expect, it, vi } from "vitest"

import { localDateTimeWithOffset, planTrip, TripApiError } from "@/lib/trips-api"
import { tripPlanFixture } from "@/test/fixtures"

const input = {
  current_location: "Birmingham, AL",
  pickup_location: "Nashville, TN",
  dropoff_location: "Chicago, IL",
  current_cycle_used: 18.5,
}

afterEach(() => vi.unstubAllGlobals())

describe("planTrip", () => {
  it("posts the input and parses a complete plan", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(tripPlanFixture), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    )
    vi.stubGlobal("fetch", fetchMock)

    const plan = await planTrip(input)

    expect(plan.summary.total_distance_miles).toBe(660)
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/trips/plan",
      expect.objectContaining({ method: "POST" }),
    )
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toMatchObject(input)
    expect(body.departure_at).toMatch(/T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/)
  })

  it("uses typed service errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "No drivable route was found" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )

    await expect(planTrip(input)).rejects.toEqual(
      new TripApiError("No drivable route was found"),
    )
  })

  it("rejects malformed success and error responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ nope: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ nope: true }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      )
    vi.stubGlobal("fetch", fetchMock)

    await expect(planTrip(input)).rejects.toThrow("unexpected response")
    await expect(planTrip(input)).rejects.toThrow("trip could not be planned")
  })
})

describe("localDateTimeWithOffset", () => {
  it("serializes a local timestamp with an explicit offset", () => {
    const value = localDateTimeWithOffset(new Date("2026-07-14T12:34:56Z"))

    expect(value).toMatch(/^2026-07-14T\d{2}:\d{2}:56[+-]\d{2}:\d{2}$/)
    expect(new Date(value).getTime()).toBe(new Date("2026-07-14T12:34:56Z").getTime())
  })
})
