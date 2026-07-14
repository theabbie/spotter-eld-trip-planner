from io import BytesIO
from typing import Any

from config.wsgi import application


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
        "QUERY_STRING": "path=health",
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

    body = b"".join(application(environ, start_response))

    assert status == ["200 OK"]
    assert ("Content-Type", "application/json; charset=utf-8") in headers[0]
    assert body == b'{"status": "ok"}'
