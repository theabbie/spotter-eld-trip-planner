import os
import time
from collections.abc import Callable

import httpx
from pydantic import BaseModel, Field, ValidationError

from trips.planner import round_to_quarter
from trips.schemas import Coordinate, Location, RouteData, RouteLeg

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
OSRM_URL = "https://router.project-osrm.org/route/v1/driving"
METERS_PER_MILE = 1609.344


class MapServiceError(RuntimeError):
    pass


class NominatimResult(BaseModel):
    display_name: str
    latitude: float = Field(alias="lat")
    longitude: float = Field(alias="lon")


class OsrmGeometry(BaseModel):
    coordinates: list[tuple[float, float]]


class OsrmLeg(BaseModel):
    distance: float
    duration: float


class OsrmRoute(BaseModel):
    distance: float
    duration: float
    geometry: OsrmGeometry
    legs: list[OsrmLeg]


class OsrmResponse(BaseModel):
    code: str
    routes: list[OsrmRoute]


class MapClient:
    def __init__(
        self,
        client: httpx.Client | None = None,
        pause: Callable[[float], None] = time.sleep,
    ) -> None:
        user_agent = os.getenv(
            "MAP_USER_AGENT",
            "spotter-eld-trip-planner/1.0 (https://github.com/theabbie/spotter-eld-trip-planner)",
        )
        self.client = client or httpx.Client(
            timeout=httpx.Timeout(15),
            headers={"User-Agent": user_agent},
        )
        self.pause = pause

    def plan_route(self, queries: list[str]) -> RouteData:
        if len(queries) != 3:
            raise ValueError("A route requires current, pickup, and drop-off locations")
        locations: list[Location] = []
        for index, query in enumerate(queries):
            if index:
                self.pause(1.05)
            locations.append(self.geocode(query))
        coordinate_path = ";".join(
            f"{location.coordinate.longitude},{location.coordinate.latitude}"
            for location in locations
        )
        try:
            response = self.client.get(
                f"{OSRM_URL}/{coordinate_path}",
                params={"overview": "simplified", "geometries": "geojson", "steps": "false"},
            )
            response.raise_for_status()
            payload = OsrmResponse.model_validate(response.json())
        except (httpx.HTTPError, ValidationError, ValueError) as exc:
            raise MapServiceError("The routing service could not calculate this trip") from exc
        if payload.code != "Ok" or not payload.routes:
            raise MapServiceError("No drivable route was found for these locations")
        selected = payload.routes[0]
        if len(selected.legs) != 2:
            raise MapServiceError("The routing service returned an incomplete trip")
        legs = [
            RouteLeg(
                start=locations[index],
                end=locations[index + 1],
                distance_miles=leg.distance / METERS_PER_MILE,
                duration_minutes=round_to_quarter(leg.duration / 60),
            )
            for index, leg in enumerate(selected.legs)
        ]
        return RouteData(
            locations=locations,
            legs=legs,
            geometry=[
                Coordinate(latitude=latitude, longitude=longitude)
                for longitude, latitude in selected.geometry.coordinates
            ],
            distance_miles=selected.distance / METERS_PER_MILE,
            estimated_driving_minutes=round_to_quarter(selected.duration / 60),
        )

    def geocode(self, query: str) -> Location:
        try:
            response = self.client.get(
                NOMINATIM_URL,
                params={"q": query, "format": "jsonv2", "limit": "1"},
            )
            response.raise_for_status()
            payload = response.json()
            if not isinstance(payload, list) or not payload:
                raise MapServiceError(f"No location matched “{query}”")
            result = NominatimResult.model_validate(payload[0])
        except MapServiceError:
            raise
        except (httpx.HTTPError, ValidationError, ValueError, TypeError) as exc:
            raise MapServiceError(f"The geocoding service could not resolve “{query}”") from exc
        return Location(
            query=query,
            display_name=result.display_name,
            locality=compact_locality(result.display_name),
            coordinate=Coordinate(
                latitude=result.latitude,
                longitude=result.longitude,
            ),
        )


def compact_locality(display_name: str) -> str:
    parts = [part.strip() for part in display_name.split(",") if part.strip()]
    return ", ".join(parts[:3]) if parts else display_name
