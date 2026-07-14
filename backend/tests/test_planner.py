from datetime import UTC, datetime, timedelta

import pytest
from trips.planner import (
    BREAK_DURATION,
    CYCLE_RESTART,
    DAILY_REST,
    ServiceTask,
    build_daily_logs,
    build_tasks,
    build_trip_plan,
    coordinate_at_mile,
    date_range,
    event_duration_minutes,
    location_at_mile,
    merge_events,
    round_to_quarter,
    round_up_quarter_hour,
)
from trips.schemas import Coordinate, DutyEvent, TripPlanRequest

from .factories import make_route

DEPARTURE = datetime(2026, 7, 14, 6, tzinfo=UTC)


def make_request(cycle_used: float = 0) -> TripPlanRequest:
    return TripPlanRequest(
        current_location="Current",
        pickup_location="Pickup",
        dropoff_location="Drop-off",
        current_cycle_used=cycle_used,
        departure_at=DEPARTURE,
    )


def test_short_trip_builds_compliant_schedule_and_complete_log() -> None:
    plan = build_trip_plan(make_route(), make_request())

    assert [event.status for event in plan.events] == ["driving", "on_duty", "driving", "on_duty"]
    assert plan.summary.total_distance_miles == 500
    assert plan.summary.estimated_driving_hours == 10
    assert plan.summary.planned_trip_hours == 12
    assert plan.summary.on_duty_hours_added == 12
    assert plan.summary.cycle_hours_at_finish == 12
    assert plan.summary.number_of_logs == 1
    assert plan.summary.warnings == []
    assert sum(plan.daily_logs[0].totals.values()) == 24
    assert plan.daily_logs[0].totals == {
        "off_duty": 12,
        "sleeper_berth": 0,
        "driving": 10,
        "on_duty": 2,
    }
    assert plan.daily_logs[0].header.total_miles == 500
    assert plan.events[0].location == "Current, Test State, United States"
    assert plan.daily_logs[0].segments[0].location == "Current, Test State, United States"


def test_eight_hours_of_driving_triggers_thirty_minute_break() -> None:
    plan = build_trip_plan(make_route(700, 720), make_request())
    break_events = [event for event in plan.events if event.annotation == "30-minute driving break"]

    assert len(break_events) == 1
    assert event_duration_minutes(break_events[0]) == BREAK_DURATION
    assert any(stop.kind == "break" for stop in plan.stops)


def test_eleven_hour_limit_triggers_ten_hour_rest() -> None:
    plan = build_trip_plan(make_route(900, 1080), make_request())
    rest_events = [event for event in plan.events if event.annotation == "10-hour off-duty period"]

    assert rest_events
    assert all(event_duration_minutes(event) == DAILY_REST for event in rest_events)
    driving_blocks: list[int] = []
    block = 0
    for event in plan.events:
        if event.status == "driving":
            block += event_duration_minutes(event)
        elif event.status == "off_duty" and event_duration_minutes(event) >= DAILY_REST:
            driving_blocks.append(block)
            block = 0
    driving_blocks.append(block)
    assert max(driving_blocks) <= 11 * 60


def test_cycle_limit_inserts_restart_and_resets_cycle() -> None:
    plan = build_trip_plan(make_route(500, 600), make_request(69))
    restart_events = [event for event in plan.events if event.annotation == "34-hour cycle restart"]

    assert len(restart_events) == 1
    assert event_duration_minutes(restart_events[0]) == CYCLE_RESTART
    assert plan.summary.cycle_hours_at_finish == 11
    assert "34-hour restart" in plan.summary.warnings[0]
    assert any(stop.kind == "restart" for stop in plan.stops)


def test_low_cycle_warning_is_shown_without_restart() -> None:
    plan = build_trip_plan(make_route(100, 60), make_request(60))

    assert plan.summary.warnings == [
        "Cycle availability is low; added on-duty work may require an earlier restart."
    ]


def test_fuel_tasks_are_added_at_each_thousand_miles() -> None:
    tasks = build_tasks(make_route(2500, 3000))
    fuel_tasks = [task for task in tasks if isinstance(task, ServiceTask) and task.kind == "fuel"]

    assert len(fuel_tasks) == 2
    assert [task.mile for task in fuel_tasks] == [1000, 2000]


def test_daily_logs_cover_each_calendar_day_and_total_twenty_four_hours() -> None:
    plan = build_trip_plan(make_route(900, 1080), make_request())

    assert len(plan.daily_logs) >= 2
    assert all(sum(log.totals.values()) == 24 for log in plan.daily_logs)
    assert sum(log.header.total_miles for log in plan.daily_logs) == pytest.approx(900, abs=0.2)


def test_empty_daily_log_input_returns_no_logs() -> None:
    assert build_daily_logs([], DEPARTURE) == []


def test_adjacent_equal_status_events_are_merged() -> None:
    coordinate = Coordinate(latitude=1, longitude=2)
    first = DutyEvent(
        status="driving",
        start=DEPARTURE,
        end=DEPARTURE + timedelta(hours=1),
        location="A",
        annotation="First",
        coordinate=coordinate,
        miles=50,
    )
    second = first.model_copy(
        update={
            "start": first.end,
            "end": first.end + timedelta(hours=1),
            "location": "B",
            "miles": 60,
        }
    )

    merged = merge_events([first, second])

    assert len(merged) == 1
    assert merged[0].miles == 110
    assert merged[0].location == "B"


def test_time_and_coordinate_helpers_handle_boundaries() -> None:
    route = make_route()

    assert round_to_quarter(1) == 15
    assert round_to_quarter(16) == 30
    assert round_up_quarter_hour(datetime(2026, 1, 1, 6, 0, 1)).minute == 15
    assert round_up_quarter_hour(datetime(2026, 1, 1, 6, 15)).tzinfo == UTC
    assert coordinate_at_mile(route, -10) == route.geometry[0]
    assert coordinate_at_mile(route, 10000) == route.geometry[-1]
    assert location_at_mile(route, 0) == route.locations[0].locality
    assert location_at_mile(route, 100) == route.locations[1].locality
    assert location_at_mile(route, 500) == route.locations[2].locality
    assert (
        location_at_mile(route, 250) == "Route mile 250 toward Drop-off, Test State, United States"
    )
    assert date_range(DEPARTURE.date(), (DEPARTURE + timedelta(days=2)).date()) == [
        DEPARTURE.date(),
        (DEPARTURE + timedelta(days=1)).date(),
        (DEPARTURE + timedelta(days=2)).date(),
    ]


def test_coordinate_helper_uses_location_when_geometry_is_empty() -> None:
    route = make_route().model_copy(update={"geometry": []})

    assert coordinate_at_mile(route, 5) == route.locations[0].coordinate
