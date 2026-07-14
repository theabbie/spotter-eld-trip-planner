from django.http import HttpRequest
from ninja import NinjaAPI, Status

from trips.maps import MapClient, MapServiceError
from trips.planner import build_trip_plan
from trips.schemas import ApiError, TripPlan, TripPlanRequest

api = NinjaAPI(title="Spotter ELD Trip Planner API", version="1.0.0", urls_namespace="spotter")
map_client = MapClient()


@api.get("health", response=dict[str, str])
def health(request: HttpRequest) -> dict[str, str]:
    return {"status": "ok"}


@api.post("trips/plan", response={200: TripPlan, 502: ApiError})
def plan_trip(request: HttpRequest, payload: TripPlanRequest) -> TripPlan | Status[ApiError]:
    try:
        route = map_client.plan_route(
            [payload.current_location, payload.pickup_location, payload.dropoff_location]
        )
    except MapServiceError as exc:
        return Status(502, ApiError(detail=str(exc)))
    return build_trip_plan(route, payload)
