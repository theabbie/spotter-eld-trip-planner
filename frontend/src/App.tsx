import { AlertCircle, Clock3, Route, ShieldCheck, Sparkles } from "lucide-react"
import { useRef, useState } from "react"

import { PlanLoading } from "@/components/plan-loading"
import { PlanView } from "@/components/plan-view"
import { TripForm } from "@/components/trip-form"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { TooltipProvider } from "@/components/ui/tooltip"
import { planTrip } from "@/lib/trips-api"
import type { TripInput, TripPlan } from "@/lib/trip-schema"

function App() {
  const [plan, setPlan] = useState<TripPlan | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const activeRequest = useRef<AbortController | null>(null)

  async function handlePlan(input: TripInput) {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    setError(null)
    setIsLoading(true)
    try {
      const nextPlan = await planTrip(input, controller.signal)
      setPlan(nextPlan)
      requestAnimationFrame(() => document.querySelector("#results")?.scrollIntoView({ behavior: "smooth" }))
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return
      setError(caught instanceof Error ? caught.message : "The trip could not be planned")
    } finally {
      if (activeRequest.current === controller) setIsLoading(false)
    }
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-white text-zinc-950">
        <header className="border-b border-zinc-200/80 bg-white/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-5 sm:px-8">
            <a href="#top" className="flex items-center gap-2.5 font-semibold tracking-tight" aria-label="Spotter Trip Planner home">
              <span className="flex size-8 items-center justify-center rounded-lg bg-zinc-950 text-white shadow-sm">
                <Route className="size-4" />
              </span>
              <span>Spotter</span>
              <span className="hidden font-normal text-zinc-400 sm:inline">/ ELD planner</span>
            </a>
            <Badge variant="outline" className="gap-1.5 rounded-full border-emerald-200 bg-emerald-50 text-emerald-700">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              HOS rules active
            </Badge>
          </div>
        </header>

        <main id="top">
          <section className="hero-grid border-b border-zinc-200/80">
            <div className="mx-auto grid max-w-[1400px] gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,0.72fr)] lg:items-center lg:py-24">
              <div className="max-w-3xl">
                <Badge variant="outline" className="mb-6 gap-2 rounded-full bg-white/80 px-3 py-1 shadow-sm">
                  <Sparkles className="size-3.5" />
                  Route planning meets compliance
                </Badge>
                <h1 className="text-5xl leading-[0.98] font-semibold tracking-[-0.055em] text-balance text-zinc-950 sm:text-6xl lg:text-7xl">
                  Drive the route.
                  <br />
                  <span className="text-zinc-400">Log every hour.</span>
                </h1>
                <p className="mt-7 max-w-xl text-base leading-7 text-zinc-600 sm:text-lg">
                  Turn three locations and current cycle usage into a road-ready route, compliant rest plan, and daily driver logs in one pass.
                </p>
                <div className="mt-9 grid max-w-2xl gap-3 sm:grid-cols-3">
                  <HeroFeature icon={Route} title="Road routing" detail="Distance and geometry" />
                  <HeroFeature icon={Clock3} title="HOS scheduling" detail="Breaks, rests, restart" />
                  <HeroFeature icon={ShieldCheck} title="Daily logs" detail="24-hour ELD sheets" />
                </div>
              </div>
              <TripForm isLoading={isLoading} onSubmit={handlePlan} />
            </div>
          </section>

          <div id="results" className="scroll-mt-6">
            {(isLoading || error || plan) && (
              <div className="mx-auto max-w-[1400px] px-5 py-14 sm:px-8 sm:py-20">
                {error && (
                  <Alert variant="destructive" className="mb-6">
                    <AlertCircle />
                    <AlertTitle>We couldn&apos;t build that route</AlertTitle>
                    <AlertDescription>{error}. Check the locations and try again.</AlertDescription>
                  </Alert>
                )}
                {isLoading ? <PlanLoading /> : plan ? <PlanView plan={plan} /> : null}
              </div>
            )}
          </div>
        </main>

        <footer className="border-t border-zinc-200 bg-zinc-50 print:hidden">
          <div className="mx-auto flex max-w-[1400px] flex-col gap-2 px-5 py-7 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p>Spotter ELD Trip Planner · Property-carrying 70-hour / 8-day rules</p>
            <p>Routing data © OpenStreetMap contributors</p>
          </div>
        </footer>
      </div>
    </TooltipProvider>
  )
}

function HeroFeature({
  icon: Icon,
  title,
  detail,
}: {
  icon: typeof Route
  title: string
  detail: string
}) {
  return (
    <div className="rounded-xl border border-zinc-200/80 bg-white/70 p-4 backdrop-blur">
      <Icon className="mb-4 size-4 text-zinc-700" />
      <p className="text-sm font-medium text-zinc-900">{title}</p>
      <p className="mt-0.5 text-xs text-zinc-500">{detail}</p>
    </div>
  )
}

export default App
