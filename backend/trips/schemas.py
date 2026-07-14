from datetime import datetime
from typing import Literal

from ninja import Schema
from pydantic import Field

DutyStatus = Literal["off_duty", "sleeper_berth", "driving", "on_duty"]
StopKind = Literal["current", "pickup", "dropoff", "break", "fuel", "rest", "restart"]


class Coordinate(Schema):
    latitude: float
    longitude: float


class Location(Schema):
    query: str
    display_name: str
    locality: str
    coordinate: Coordinate


class RouteLeg(Schema):
    start: Location
    end: Location
    distance_miles: float
    duration_minutes: int


class RouteData(Schema):
    locations: list[Location]
    legs: list[RouteLeg]
    geometry: list[Coordinate]
    distance_miles: float
    estimated_driving_minutes: int


class TripPlanRequest(Schema):
    current_location: str = Field(min_length=2, max_length=180)
    pickup_location: str = Field(min_length=2, max_length=180)
    dropoff_location: str = Field(min_length=2, max_length=180)
    current_cycle_used: float = Field(ge=0, le=70)
    departure_at: datetime | None = None


class DutyEvent(Schema):
    status: DutyStatus
    start: datetime
    end: datetime
    location: str
    annotation: str
    coordinate: Coordinate
    miles: float = 0


class RouteStop(Schema):
    kind: StopKind
    arrival_at: datetime
    departure_at: datetime
    location: str
    reason: str
    coordinate: Coordinate


class LogHeader(Schema):
    date: str
    total_miles: float
    truck_number: str
    trailer_number: str
    carrier_name: str
    main_office_address: str
    driver_name: str
    co_driver_name: str
    shipping_document: str
    shipper_and_commodity: str
    period_start: str


class DailyLog(Schema):
    header: LogHeader
    segments: list[DutyEvent]
    totals: dict[DutyStatus, float]


class PlanSummary(Schema):
    total_distance_miles: float
    estimated_driving_hours: float
    planned_trip_hours: float
    cycle_hours_at_start: float
    on_duty_hours_added: float
    cycle_hours_at_finish: float
    number_of_logs: int
    warnings: list[str]


class TripPlan(Schema):
    route: RouteData
    stops: list[RouteStop]
    events: list[DutyEvent]
    daily_logs: list[DailyLog]
    summary: PlanSummary


class ApiError(Schema):
    detail: str
