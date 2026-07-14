import { zodResolver } from "@hookform/resolvers/zod"
import { Flag, Gauge, LoaderCircle, MapPin, PackageCheck, Route } from "lucide-react"
import { useForm } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { tripInputSchema, type TripInput } from "@/lib/trip-schema"

type TripFormProps = {
  isLoading: boolean
  onSubmit: (input: TripInput) => void
}

const fields = [
  {
    name: "current_location",
    label: "Current location",
    placeholder: "Birmingham, AL",
    icon: MapPin,
  },
  {
    name: "pickup_location",
    label: "Pickup",
    placeholder: "Nashville, TN",
    icon: PackageCheck,
  },
  {
    name: "dropoff_location",
    label: "Drop-off",
    placeholder: "Chicago, IL",
    icon: Flag,
  },
] as const

export function TripForm({ isLoading, onSubmit }: TripFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<TripInput>({
    resolver: zodResolver(tripInputSchema),
    defaultValues: {
      current_location: "Birmingham, AL",
      pickup_location: "Nashville, TN",
      dropoff_location: "Chicago, IL",
      current_cycle_used: 18.5,
    },
  })
  const cycleUsed = watch("current_cycle_used") || 0

  return (
    <Card className="border-zinc-200/80 bg-white/95 shadow-2xl shadow-zinc-950/8 backdrop-blur">
      <CardHeader className="border-b border-zinc-100 pb-5">
        <div className="mb-1 flex items-center gap-2 text-xs font-medium tracking-[0.16em] text-zinc-500 uppercase">
          <Route className="size-3.5" />
          New route
        </div>
        <CardTitle className="text-xl tracking-tight">Plan a compliant trip</CardTitle>
        <CardDescription>Enter the route and the driver&apos;s current 70-hour cycle usage.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="relative space-y-4 before:absolute before:top-7 before:bottom-7 before:left-[15px] before:w-px before:bg-zinc-200">
            {fields.map((field) => {
              const Icon = field.icon
              const error = errors[field.name]
              return (
                <div key={field.name} className="relative grid grid-cols-[32px_1fr] gap-3">
                  <div className="z-10 mt-6 flex size-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500">
                    <Icon className="size-3.5" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={field.name}>{field.label}</Label>
                    <Input
                      id={field.name}
                      placeholder={field.placeholder}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${field.name}-error` : undefined}
                      {...register(field.name)}
                    />
                    {error && (
                      <p id={`${field.name}-error`} className="text-xs text-red-600">
                        {error.message}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4">
            <div className="mb-3 flex items-center justify-between gap-4">
              <Label htmlFor="current_cycle_used" className="flex items-center gap-2">
                <Gauge className="size-4 text-zinc-500" />
                Current cycle used
              </Label>
              <span className="font-mono text-sm font-semibold text-zinc-950">
                {Number(cycleUsed).toFixed(1)} / 70h
              </span>
            </div>
            <Input
              id="current_cycle_used"
              type="number"
              min="0"
              max="70"
              step="0.25"
              aria-invalid={Boolean(errors.current_cycle_used)}
              aria-describedby={errors.current_cycle_used ? "cycle-error" : "cycle-help"}
              {...register("current_cycle_used", { valueAsNumber: true })}
            />
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-200">
              <div
                className="h-full rounded-full bg-zinc-950 transition-[width]"
                style={{ width: `${Math.min(Math.max(Number(cycleUsed), 0), 70) / 0.7}%` }}
              />
            </div>
            {errors.current_cycle_used ? (
              <p id="cycle-error" className="mt-2 text-xs text-red-600">
                {errors.current_cycle_used.message}
              </p>
            ) : (
              <p id="cycle-help" className="mt-2 text-xs text-zinc-500">
                On-duty hours used across the current rolling 8-day cycle.
              </p>
            )}
          </div>

          <Button className="h-11 w-full text-sm" size="lg" disabled={isLoading}>
            {isLoading ? (
              <>
                <LoaderCircle className="animate-spin" />
                Building route and logs
              </>
            ) : (
              <>
                Plan my trip
                <Route data-icon="inline-end" />
              </>
            )}
          </Button>
          <p className="text-center text-[11px] leading-relaxed text-zinc-400">
            Uses OpenStreetMap routing. No trip data is stored.
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
