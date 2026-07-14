import { AlertTriangle, CheckCircle2, ListTree, Map, Printer, ScrollText } from "lucide-react"
import { lazy, Suspense } from "react"

import { EldLogSheet } from "@/components/eld-log-sheet"
import { Itinerary } from "@/components/itinerary"
import { PlanSummary } from "@/components/plan-summary"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { TripPlan } from "@/lib/trip-schema"

const RouteMap = lazy(() => import("@/components/route-map").then((module) => ({ default: module.RouteMap })))

type PlanViewProps = {
  plan: TripPlan
}

export function PlanView({ plan }: PlanViewProps) {
  return (
    <section aria-labelledby="trip-plan-heading" className="plan-section space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-emerald-700 uppercase">
            <CheckCircle2 className="size-4" />
            Route ready
          </div>
          <h2 id="trip-plan-heading" className="text-3xl font-semibold tracking-[-0.035em] text-zinc-950 sm:text-4xl">
            Your compliant trip plan
          </h2>
          <p className="mt-2 text-sm text-zinc-500">
            {plan.route.locations[0].locality} to {plan.route.locations[2].locality}
          </p>
        </div>
        <Button variant="outline" onClick={() => window.print()} className="print:hidden">
          <Printer />
          Print log sheets
        </Button>
      </div>

      <PlanSummary summary={plan.summary} />

      {plan.summary.warnings.map((warning) => (
        <Alert key={warning} className="border-amber-200 bg-amber-50 text-amber-950">
          <AlertTriangle />
          <AlertTitle>Cycle adjustment</AlertTitle>
          <AlertDescription className="text-amber-800">{warning}</AlertDescription>
        </Alert>
      ))}

      <Tabs defaultValue="route" className="print:hidden">
        <TabsList>
          <TabsTrigger value="route">
            <Map />
            Route & stops
          </TabsTrigger>
          <TabsTrigger value="logs">
            <ScrollText />
            Daily logs
            <span className="ml-1 rounded bg-zinc-200 px-1.5 py-0.5 text-[10px]">{plan.daily_logs.length}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="route" className="mt-4">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <Suspense fallback={<div className="h-[470px] animate-pulse rounded-xl border border-zinc-200 bg-zinc-100" />}>
              <RouteMap plan={plan} />
            </Suspense>
            <Card className="max-h-[470px] overflow-hidden">
              <CardHeader className="border-b border-zinc-100">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ListTree className="size-4 text-zinc-500" />
                  Duty-aware itinerary
                </CardTitle>
              </CardHeader>
              <CardContent className="max-h-[396px] overflow-y-auto pt-5">
                <Itinerary stops={plan.stops} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="logs" className="mt-4 space-y-5">
          {plan.daily_logs.map((log, index) => (
            <EldLogSheet key={log.header.date} log={log} index={index} total={plan.daily_logs.length} />
          ))}
        </TabsContent>
      </Tabs>

      <div className="print-logs hidden space-y-5 print:block">
        {plan.daily_logs.map((log, index) => (
          <EldLogSheet key={log.header.date} log={log} index={index} total={plan.daily_logs.length} />
        ))}
      </div>
    </section>
  )
}
