import json

import httpx
import pytest
from trips.maps import MapClient, MapServiceError, compact_locality


def response(status: int, payload: object) -> httpx.Response:
    return httpx.Response(
        status, content=json.dumps(payload).encode(), headers={"content-type": "application/json"}
    )


def successful_transport(request: httpx.Request) -> httpx.Response:
    if request.url.host == "nominatim.openstreetmap.org":
        query = request.url.params["q"]
        index = {"Current": 0, "Pickup": 1, "Drop-off": 2}[query]
        return response(
            200,
            [
                {
                    "display_name": f"{query}, Alabama, United States",
                    "lat": str(35 + index),
                    "lon": str(-90 + index),
                }
            ],
        )
    return response(
        200,
        {
            "code": "Ok",
            "routes": [
                {
                    "distance": 160934.4,
                    "duration": 7200,
                    "geometry": {"coordinates": [[-90, 35], [-89, 36], [-88, 37]]},
                    "legs": [
                        {"distance": 64373.76, "duration": 2700},
                        {"distance": 96560.64, "duration": 4500},
                    ],
                }
            ],
        },
    )


def test_map_client_geocodes_and_routes_three_locations() -> None:
    pauses: list[float] = []
    client = MapClient(
        httpx.Client(transport=httpx.MockTransport(successful_transport)),
        pause=pauses.append,
    )

    route = client.plan_route(["Current", "Pickup", "Drop-off"])

    assert route.distance_miles == pytest.approx(100)
    assert route.estimated_driving_minutes == 120
    assert [leg.duration_minutes for leg in route.legs] == [45, 75]
    assert route.locations[1].locality == "Pickup, Alabama, United States"
    assert route.geometry[2].latitude == 37
    assert pauses == [1.05, 1.05]


def test_map_client_requires_exactly_three_locations() -> None:
    client = MapClient(httpx.Client(transport=httpx.MockTransport(successful_transport)))

    with pytest.raises(ValueError, match="requires current"):
        client.plan_route(["Current"])


def test_geocode_reports_no_match() -> None:
    transport = httpx.MockTransport(lambda request: response(200, []))
    client = MapClient(httpx.Client(transport=transport), pause=lambda _: None)

    with pytest.raises(MapServiceError, match="No location matched"):
        client.geocode("Missing")


def test_geocode_wraps_invalid_service_payload() -> None:
    transport = httpx.MockTransport(lambda request: response(200, [{"bad": "shape"}]))
    client = MapClient(httpx.Client(transport=transport), pause=lambda _: None)

    with pytest.raises(MapServiceError, match="could not resolve"):
        client.geocode("Broken")


def test_route_reports_service_and_no_route_errors() -> None:
    def no_route(request: httpx.Request) -> httpx.Response:
        if request.url.host == "nominatim.openstreetmap.org":
            return response(200, [{"display_name": "A, B", "lat": "1", "lon": "2"}])
        return response(200, {"code": "NoRoute", "routes": []})

    client = MapClient(httpx.Client(transport=httpx.MockTransport(no_route)), pause=lambda _: None)
    with pytest.raises(MapServiceError, match="No drivable route"):
        client.plan_route(["A", "B", "C"])

    failing = httpx.MockTransport(lambda request: response(500, {}))
    client = MapClient(httpx.Client(transport=failing), pause=lambda _: None)
    with pytest.raises(MapServiceError, match="geocoding service"):
        client.plan_route(["A", "B", "C"])


def test_compact_locality_handles_empty_and_long_names() -> None:
    assert compact_locality("A, B, C, D") == "A, B, C"
    assert compact_locality("") == ""
