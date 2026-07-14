import json

import pytest
from django.test import Client
from trips.maps import MapServiceError
from trips.schemas import RouteData

from .factories import make_route


class FakeMapClient:
    def __init__(self, result: RouteData | Exception) -> None:
        self.result = result

    def plan_route(self, queries: list[str]) -> RouteData:
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


@pytest.fixture
def client() -> Client:
    return Client()


def test_health_endpoint(client: Client) -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_plan_endpoint_returns_full_plan(
    client: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr("trips.api.map_client", FakeMapClient(make_route()))

    response = client.post(
        "/api/trips/plan",
        data=json.dumps(
            {
                "current_location": "Current",
                "pickup_location": "Pickup",
                "dropoff_location": "Drop-off",
                "current_cycle_used": 12.5,
                "departure_at": "2026-07-14T06:00:00Z",
            }
        ),
        content_type="application/json",
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["summary"]["total_distance_miles"] == 500
    assert payload["summary"]["number_of_logs"] == 1
    assert len(payload["daily_logs"]) == 1


def test_plan_endpoint_returns_typed_map_error(
    client: Client,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(
        "trips.api.map_client",
        FakeMapClient(MapServiceError("Routing is unavailable")),
    )

    response = client.post(
        "/api/trips/plan",
        data=json.dumps(
            {
                "current_location": "Current",
                "pickup_location": "Pickup",
                "dropoff_location": "Drop-off",
                "current_cycle_used": 0,
            }
        ),
        content_type="application/json",
    )

    assert response.status_code == 502
    assert response.json() == {"detail": "Routing is unavailable"}


def test_plan_endpoint_validates_input(client: Client) -> None:
    response = client.post(
        "/api/trips/plan",
        data=json.dumps(
            {
                "current_location": "A",
                "pickup_location": "B",
                "dropoff_location": "C",
                "current_cycle_used": 71,
            }
        ),
        content_type="application/json",
    )

    assert response.status_code == 422
