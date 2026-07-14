import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { TripForm } from "@/components/trip-form"

describe("TripForm", () => {
  it("submits the four required typed values", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<TripForm isLoading={false} onSubmit={onSubmit} />)

    await user.click(screen.getByRole("button", { name: "Plan my trip" }))

    expect(onSubmit).toHaveBeenCalledWith(
      {
        current_location: "Birmingham, AL",
        pickup_location: "Nashville, TN",
        dropoff_location: "Chicago, IL",
        current_cycle_used: 18.5,
      },
      expect.anything(),
    )
  })

  it("shows field errors and blocks an invalid cycle value", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<TripForm isLoading={false} onSubmit={onSubmit} />)
    const cycleInput = screen.getByLabelText("Current cycle used")

    await user.clear(cycleInput)
    await user.type(cycleInput, "71")
    await user.click(screen.getByRole("button", { name: "Plan my trip" }))

    expect(await screen.findByText("Cycle usage cannot exceed 70 hours")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("disables submission while a plan is being built", () => {
    render(<TripForm isLoading onSubmit={vi.fn()} />)

    expect(screen.getByRole("button", { name: "Building route and logs" })).toBeDisabled()
  })
})
