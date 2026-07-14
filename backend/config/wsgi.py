import os
import sys
from collections.abc import Callable, Iterable
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs

from django.core.wsgi import get_wsgi_application

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django_application = get_wsgi_application()


def application(
    environ: dict[str, Any],
    start_response: Callable[..., Any],
) -> Iterable[bytes]:
    query = parse_qs(str(environ.get("QUERY_STRING", "")), keep_blank_values=True)
    api_path = query.get("api_path")
    frontend_path = query.get("frontend_path")
    if api_path is None and frontend_path is None:
        return django_application(environ, start_response)
    forwarded = environ.copy()
    if api_path is not None:
        forwarded["PATH_INFO"] = f"/api/{api_path[0].strip('/')}"
    else:
        assert frontend_path is not None
        forwarded["PATH_INFO"] = f"/{frontend_path[0].strip('/')}"
    forwarded["QUERY_STRING"] = ""
    return django_application(forwarded, start_response)
