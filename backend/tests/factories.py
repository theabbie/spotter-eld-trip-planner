from trips.schemas import Coordinate, Location, RouteData, RouteLeg


def make_location(name: str, longitude: float) -> Location:
    return Location(
        query=name,
        display_name=f"{name}, Test State, United States",
        locality=f"{name}, Test State, United States",
        coordinate=Coordinate(latitude=35, longitude=longitude),
    )


def make_route(distance_miles: float = 500, duration_minutes: int = 600) -> RouteData:
    locations = [
        make_location("Current", -100),
        make_location("Pickup", -95),
        make_location("Drop-off", -90),
    ]
    first_distance = distance_miles * 0.2
    first_duration = round(duration_minutes * 0.2)
    geometry = [Coordinate(latitude=35, longitude=-100 + index / 10) for index in range(101)]
    return RouteData(
        locations=locations,
        legs=[
            RouteLeg(
                start=locations[0],
                end=locations[1],
                distance_miles=first_distance,
                duration_minutes=first_duration,
            ),
            RouteLeg(
                start=locations[1],
                end=locations[2],
                distance_miles=distance_miles - first_distance,
                duration_minutes=duration_minutes - first_duration,
            ),
        ],
        geometry=geometry,
        distance_miles=distance_miles,
        estimated_driving_minutes=duration_minutes,
    )
