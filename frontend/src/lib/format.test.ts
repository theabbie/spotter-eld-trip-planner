import { describe, expect, it } from "vitest"

import { eventDurationHours, formatDate, formatDuration } from "@/lib/format"

describe("format helpers", () => {
  it("formats whole, partial, and sub-hour durations", () => {
    expect(formatDuration(2)).toBe("2h")
    expect(formatDuration(2.5)).toBe("2h 30m")
    expect(formatDuration(0.5)).toBe("30m")
  })

  it("formats stable dates and calculates event duration", () => {
    expect(formatDate("2026-07-14")).toContain("2026")
    expect(eventDurationHours("2026-07-14T06:00:00Z", "2026-07-14T08:30:00Z")).toBe(2.5)
  })
})
