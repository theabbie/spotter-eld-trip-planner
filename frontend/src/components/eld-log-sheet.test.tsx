import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { buildDutyPath, EldLogSheet } from "@/components/eld-log-sheet"
import { tripPlanFixture } from "@/test/fixtures"

describe("EldLogSheet", () => {
  const log = tripPlanFixture.daily_logs[0]

  it("draws all duty changes across the complete 24-hour grid", () => {
    const path = buildDutyPath(log)

    expect(path).toContain("M 112 38")
    expect(path).toContain("V 110")
    expect(path).toContain("V 146")
    expect(path).toMatch(/H 832$/)
  })

  it("renders required header fields, remarks, and exact totals", () => {
    render(<EldLogSheet log={log} index={0} total={1} />)

    expect(screen.getByRole("img", { name: "Duty status graph for 2026-07-14" })).toBeInTheDocument()
    expect(screen.getByText("SPT-2048 / TRL-7731")).toBeInTheDocument()
    expect(screen.getByText("SPT-20260714")).toBeInTheDocument()
    expect(screen.getAllByText("24.00h")).toHaveLength(1)
    expect(screen.getByText(/Pickup and loading/)).toBeInTheDocument()
  })
})
