from io import BytesIO
from typing import Any
from unittest.mock import Mock

import pytest
from config import wsgi


def test_vercel_wsgi_entrypoint_forwards_api_path() -> None:
    status: list[str] = []
    headers: list[list[tuple[str, str]]] = []

    def start_response(
        response_status: str,
        response_headers: list[tuple[str, str]],
        exc_info: Any = None,
    ) -> None:
        status.append(response_status)
        headers.append(response_headers)

    environ: dict[str, Any] = {
        "REQUEST_METHOD": "GET",
        "PATH_INFO": "/api/index",
        "QUERY_STRING": "api_path=health",
        "SERVER_NAME": "testserver",
        "SERVER_PORT": "80",
        "SERVER_PROTOCOL": "HTTP/1.1",
        "wsgi.version": (1, 0),
        "wsgi.url_scheme": "http",
        "wsgi.input": BytesIO(),
        "wsgi.errors": BytesIO(),
        "wsgi.multithread": False,
        "wsgi.multiprocess": False,
        "wsgi.run_once": False,
    }

    body = b"".join(wsgi.application(environ, start_response))

    assert status == ["200 OK"]
    assert ("Content-Type", "application/json; charset=utf-8") in headers[0]
    assert body == b'{"status": "ok"}'


@pytest.mark.parametrize(
    ("query_string", "expected_path"),
    [
        ("frontend_path=", "/"),
        ("frontend_path=assets%2Fapp.js", "/assets/app.js"),
    ],
)
def test_vercel_wsgi_entrypoint_forwards_frontend_path(
    monkeypatch: pytest.MonkeyPatch,
    query_string: str,
    expected_path: str,
) -> None:
    captured: list[dict[str, Any]] = []

    def capture(environ: dict[str, Any], start_response: Mock) -> list[bytes]:
        captured.append(environ)
        return []

    downstream = Mock(side_effect=capture)
    monkeypatch.setattr(wsgi, "django_application", downstream)

    list(
        wsgi.application(
            {"PATH_INFO": "/index", "QUERY_STRING": query_string},
            Mock(),
        )
    )

    assert captured[0]["PATH_INFO"] == expected_path
    assert captured[0]["QUERY_STRING"] == ""
