import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import App from "@/App"
import { tripPlanFixture } from "@/test/fixtures"

vi.mock("@/components/route-map", () => ({
  RouteMap: () => <div aria-label="Mock route map" />,
}))

afterEach(() => vi.unstubAllGlobals())

describe("App", () => {
  it("plans a trip and exposes route and log views", async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(tripPlanFixture), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )
    render(<App />)

    await user.click(screen.getByRole("button", { name: "Plan my trip" }))

    expect(await screen.findByRole("heading", { name: "Your compliant trip plan" })).toBeInTheDocument()
    expect(screen.getByText("660 mi")).toBeInTheDocument()
    expect(screen.getByText("Duty-aware itinerary")).toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: /Daily logs/ }))
    expect(screen.getAllByRole("img", { name: "Duty status graph for 2026-07-14" })).toHaveLength(2)
  })

  it("shows a recoverable API error", async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "No route found" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )
    render(<App />)

    await user.click(screen.getByRole("button", { name: "Plan my trip" }))

    await waitFor(() => expect(screen.getByText(/No route found/)).toBeInTheDocument())
    expect(screen.getByRole("button", { name: "Plan my trip" })).toBeEnabled()
  })
})
