from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta, tzinfo
from math import ceil

from trips.schemas import (
    Coordinate,
    DailyLog,
    DutyEvent,
    DutyStatus,
    LogHeader,
    PlanSummary,
    RouteData,
    RouteStop,
    StopKind,
    TripPlan,
    TripPlanRequest,
)

DRIVING_LIMIT = 11 * 60
DRIVING_BEFORE_BREAK = 8 * 60
DRIVING_WINDOW = 14 * 60
BREAK_DURATION = 30
DAILY_REST = 10 * 60
CYCLE_LIMIT = 70 * 60
CYCLE_RESTART = 34 * 60
PICKUP_DURATION = 60
DROPOFF_DURATION = 60
FUEL_DURATION = 30
FUEL_INTERVAL_MILES = 1000


@dataclass(frozen=True)
class DriveTask:
    minutes: int
    miles: float
    start_mile: float
    destination: str


@dataclass(frozen=True)
class ServiceTask:
    minutes: int
    mile: float
    location: str
    annotation: str
    kind: StopKind


class Scheduler:
    def __init__(self, route: RouteData, departure: datetime, cycle_used_minutes: int) -> None:
        self.route = route
        self.now = departure
        self.departure = departure
        self.cycle_used = cycle_used_minutes
        self.shift_started = departure
        self.shift_driving = 0
        self.driving_since_break = 0
        self.events: list[DutyEvent] = []
        self.stops: list[RouteStop] = []
        self.restart_count = 0

    def drive(self, task: DriveTask) -> None:
        remaining_minutes = task.minutes
        remaining_miles = task.miles
        completed_miles = 0.0
        while remaining_minutes > 0:
            self._prepare_to_drive()
            available = min(
                remaining_minutes,
                DRIVING_LIMIT - self.shift_driving,
                DRIVING_BEFORE_BREAK - self.driving_since_break,
                DRIVING_WINDOW - self._window_minutes(),
                CYCLE_LIMIT - self.cycle_used,
            )
            if available <= 0:
                self._prepare_to_drive()
                continue
            segment_start_mile = task.start_mile + completed_miles
            miles = (
                remaining_miles
                if available == remaining_minutes
                else task.miles * available / task.minutes
            )
            completed_miles += miles
            self._append_event(
                status="driving",
                minutes=available,
                mile=segment_start_mile,
                location=location_at_mile(self.route, segment_start_mile),
                annotation=f"Driving toward {task.destination}",
                miles=miles,
            )
            self.shift_driving += available
            self.driving_since_break += available
            self.cycle_used += available
            remaining_minutes -= available
            remaining_miles -= miles

    def service(self, task: ServiceTask) -> None:
        coordinate = coordinate_at_mile(self.route, task.mile)
        start = self.now
        self._append_event(
            status="on_duty",
            minutes=task.minutes,
            mile=task.mile,
            location=task.location,
            annotation=task.annotation,
        )
        self.cycle_used += task.minutes
        if task.minutes >= BREAK_DURATION:
            self.driving_since_break = 0
        self.stops.append(
            RouteStop(
                kind=task.kind,
                arrival_at=start,
                departure_at=self.now,
                location=task.location,
                reason=task.annotation,
                coordinate=coordinate,
            )
        )

    def _prepare_to_drive(self) -> None:
        if self.cycle_used >= CYCLE_LIMIT:
            self._rest(CYCLE_RESTART, "restart", "34-hour cycle restart")
            return
        if self.shift_driving >= DRIVING_LIMIT or self._window_minutes() >= DRIVING_WINDOW:
            self._rest(DAILY_REST, "rest", "10-hour off-duty period")
            return
        if self.driving_since_break >= DRIVING_BEFORE_BREAK:
            self._rest(BREAK_DURATION, "break", "30-minute driving break")

    def _rest(self, minutes: int, kind: StopKind, annotation: str) -> None:
        last_mile = sum(event.miles for event in self.events)
        location = location_at_mile(self.route, last_mile)
        coordinate = coordinate_at_mile(self.route, last_mile)
        start = self.now
        self._append_event(
            status="off_duty",
            minutes=minutes,
            mile=last_mile,
            location=location,
            annotation=annotation,
        )
        self.driving_since_break = 0
        if minutes >= DAILY_REST:
            self.shift_started = self.now
            self.shift_driving = 0
        if minutes >= CYCLE_RESTART:
            self.cycle_used = 0
            self.restart_count += 1
        self.stops.append(
            RouteStop(
                kind=kind,
                arrival_at=start,
                departure_at=self.now,
                location=location,
                reason=annotation,
                coordinate=coordinate,
            )
        )

    def _append_event(
        self,
        status: DutyStatus,
        minutes: int,
        mile: float,
        location: str,
        annotation: str,
        miles: float = 0,
    ) -> None:
        start = self.now
        self.now += timedelta(minutes=minutes)
        self.events.append(
            DutyEvent(
                status=status,
                start=start,
                end=self.now,
                location=location,
                annotation=annotation,
                coordinate=coordinate_at_mile(self.route, mile),
                miles=round(miles, 2),
            )
        )

    def _window_minutes(self) -> int:
        return round((self.now - self.shift_started).total_seconds() / 60)


def build_trip_plan(
    route: RouteData,
    request: TripPlanRequest,
    clock: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> TripPlan:
    departure = round_up_quarter_hour(request.departure_at or clock())
    scheduler = Scheduler(route, departure, ceil(request.current_cycle_used * 4) * 15)
    tasks = build_tasks(route)
    for task in tasks:
        if isinstance(task, DriveTask):
            scheduler.drive(task)
        else:
            scheduler.service(task)
    events = merge_events(scheduler.events)
    daily_logs = build_daily_logs(events, departure)
    on_duty_minutes = sum(
        event_duration_minutes(event) for event in events if event.status in {"driving", "on_duty"}
    )
    warnings: list[str] = []
    if scheduler.restart_count:
        warnings.append(
            f"The plan includes {scheduler.restart_count} 34-hour restart"
            f"{'s' if scheduler.restart_count != 1 else ''} to remain within the 70-hour cycle."
        )
    elif request.current_cycle_used >= 60:
        warnings.append(
            "Cycle availability is low; added on-duty work may require an earlier restart."
        )
    return TripPlan(
        route=route,
        stops=build_endpoint_stops(route, departure) + scheduler.stops,
        events=events,
        daily_logs=daily_logs,
        summary=PlanSummary(
            total_distance_miles=round(route.distance_miles, 1),
            estimated_driving_hours=round(route.estimated_driving_minutes / 60, 1),
            planned_trip_hours=round((scheduler.now - departure).total_seconds() / 3600, 2),
            cycle_hours_at_start=request.current_cycle_used,
            on_duty_hours_added=round(on_duty_minutes / 60, 2),
            cycle_hours_at_finish=round(scheduler.cycle_used / 60, 2),
            number_of_logs=len(daily_logs),
            warnings=warnings,
        ),
    )


def build_tasks(route: RouteData) -> list[DriveTask | ServiceTask]:
    tasks: list[DriveTask | ServiceTask] = []
    cumulative_miles = 0.0
    next_fuel_mile = float(FUEL_INTERVAL_MILES)
    for leg_index, leg in enumerate(route.legs):
        leg_remaining_miles = leg.distance_miles
        leg_remaining_minutes = leg.duration_minutes
        while cumulative_miles + leg_remaining_miles > next_fuel_mile:
            segment_miles = next_fuel_mile - cumulative_miles
            segment_minutes = max(
                15,
                round_to_quarter(leg.duration_minutes * segment_miles / leg.distance_miles),
            )
            tasks.append(
                DriveTask(
                    segment_minutes,
                    segment_miles,
                    cumulative_miles,
                    f"fuel stop at mile {next_fuel_mile:.0f}",
                )
            )
            cumulative_miles += segment_miles
            leg_remaining_miles -= segment_miles
            leg_remaining_minutes -= segment_minutes
            tasks.append(
                ServiceTask(
                    FUEL_DURATION,
                    cumulative_miles,
                    f"Route mile {next_fuel_mile:.0f}",
                    "Fueling",
                    "fuel",
                )
            )
            next_fuel_mile += FUEL_INTERVAL_MILES
        if leg_remaining_miles > 0:
            destination = leg.end.locality
            tasks.append(
                DriveTask(
                    max(15, leg_remaining_minutes),
                    leg_remaining_miles,
                    cumulative_miles,
                    destination,
                )
            )
            cumulative_miles += leg_remaining_miles
        if leg_index == 0:
            tasks.append(
                ServiceTask(
                    PICKUP_DURATION,
                    cumulative_miles,
                    leg.end.locality,
                    "Pickup and loading",
                    "pickup",
                )
            )
        else:
            tasks.append(
                ServiceTask(
                    DROPOFF_DURATION,
                    cumulative_miles,
                    leg.end.locality,
                    "Drop-off and unloading",
                    "dropoff",
                )
            )
    return tasks


def build_daily_logs(events: list[DutyEvent], departure: datetime) -> list[DailyLog]:
    if not events:
        return []
    final_instant = events[-1].end - timedelta(microseconds=1)
    dates = date_range(departure.date(), final_instant.date())
    return [build_daily_log(day, events, departure.tzinfo) for day in dates]


def build_daily_log(day: date, events: list[DutyEvent], timezone: tzinfo | None) -> DailyLog:
    day_start = datetime.combine(day, time.min, tzinfo=timezone)
    day_end = day_start + timedelta(days=1)
    segments: list[DutyEvent] = []
    cursor = day_start
    for event in events:
        start = max(event.start, day_start)
        end = min(event.end, day_end)
        if start >= end:
            continue
        if cursor < start:
            segments.append(off_duty_segment(cursor, start, event.coordinate, event.location))
        segment_minutes = event_duration_minutes(event)
        clipped_minutes = round((end - start).total_seconds() / 60)
        segments.append(
            event.model_copy(
                update={
                    "start": start,
                    "end": end,
                    "miles": round(event.miles * clipped_minutes / segment_minutes, 2)
                    if segment_minutes
                    else 0,
                }
            )
        )
        cursor = end
    fallback_event = segments[-1] if segments else events[0]
    if cursor < day_end:
        segments.append(
            off_duty_segment(
                cursor,
                day_end,
                fallback_event.coordinate,
                fallback_event.location,
            )
        )
    segments = merge_events(segments)
    totals: dict[DutyStatus, float] = {
        status: round(
            sum(event_duration_minutes(item) for item in segments if item.status == status) / 60,
            2,
        )
        for status in ("off_duty", "sleeper_berth", "driving", "on_duty")
    }
    total_miles = round(sum(item.miles for item in segments if item.status == "driving"), 1)
    return DailyLog(
        header=LogHeader(
            date=day.isoformat(),
            total_miles=total_miles,
            truck_number="SPT-2048",
            trailer_number="TRL-7731",
            carrier_name="Spotter Logistics",
            main_office_address="Birmingham, AL",
            driver_name="Assessment Driver",
            co_driver_name="N/A",
            shipping_document=f"SPT-{day.strftime('%Y%m%d')}",
            shipper_and_commodity="Spotter Freight — General freight",
            period_start="Midnight",
        ),
        segments=segments,
        totals=totals,
    )


def off_duty_segment(
    start: datetime,
    end: datetime,
    coordinate: Coordinate,
    location: str,
) -> DutyEvent:
    return DutyEvent(
        status="off_duty",
        start=start,
        end=end,
        location=location,
        annotation="Off duty",
        coordinate=coordinate,
    )


def merge_events(events: list[DutyEvent]) -> list[DutyEvent]:
    merged: list[DutyEvent] = []
    for event in events:
        if merged and merged[-1].status == event.status and merged[-1].end == event.start:
            previous = merged[-1]
            merged[-1] = previous.model_copy(
                update={
                    "end": event.end,
                    "location": event.location,
                    "annotation": event.annotation,
                    "coordinate": event.coordinate,
                    "miles": round(previous.miles + event.miles, 2),
                }
            )
        else:
            merged.append(event)
    return merged


def build_endpoint_stops(
    route: RouteData,
    departure: datetime,
) -> list[RouteStop]:
    current = route.locations[0]
    return [
        RouteStop(
            kind="current",
            arrival_at=departure,
            departure_at=departure,
            location=current.locality,
            reason="Trip starts",
            coordinate=current.coordinate,
        ),
    ]


def coordinate_at_mile(route: RouteData, mile: float) -> Coordinate:
    if not route.geometry:
        return route.locations[0].coordinate
    if route.distance_miles <= 0:
        return route.geometry[0]
    ratio = min(max(mile / route.distance_miles, 0), 1)
    index = min(round(ratio * (len(route.geometry) - 1)), len(route.geometry) - 1)
    return route.geometry[index]


def location_at_mile(route: RouteData, mile: float) -> str:
    first_leg_miles = route.legs[0].distance_miles
    if mile <= 0:
        return route.locations[0].locality
    if abs(mile - first_leg_miles) < 0.1:
        return route.locations[1].locality
    if mile >= route.distance_miles - 0.1:
        return route.locations[2].locality
    destination = route.locations[1] if mile < first_leg_miles else route.locations[2]
    return f"Route mile {mile:.0f} toward {destination.locality}"


def round_to_quarter(minutes: float) -> int:
    return ceil(minutes / 15) * 15


def round_up_quarter_hour(value: datetime) -> datetime:
    if value.tzinfo is None:
        value = value.replace(tzinfo=UTC)
    rounded = value.replace(second=0, microsecond=0)
    remainder = rounded.minute % 15
    if remainder or value.second or value.microsecond:
        rounded += timedelta(minutes=15 - remainder)
    return rounded


def event_duration_minutes(event: DutyEvent) -> int:
    return round((event.end - event.start).total_seconds() / 60)


def date_range(start: date, end: date) -> list[date]:
    return [start + timedelta(days=offset) for offset in range((end - start).days + 1)]
