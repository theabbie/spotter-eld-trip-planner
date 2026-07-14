import os
from collections.abc import Callable, Iterable
from typing import Any
from urllib.parse import parse_qs

from django.core.wsgi import get_wsgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django_application = get_wsgi_application()


def application(
    environ: dict[str, Any],
    start_response: Callable[..., Any],
) -> Iterable[bytes]:
    query = parse_qs(str(environ.get("QUERY_STRING", "")))
    routed_path = query.get("path")
    if not routed_path:
        return django_application(environ, start_response)
    forwarded = environ.copy()
    forwarded["PATH_INFO"] = f"/api/{routed_path[0].strip('/')}"
    forwarded["QUERY_STRING"] = ""
    return django_application(forwarded, start_response)
