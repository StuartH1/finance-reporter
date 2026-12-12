"""PostHog server-side capture.

No-ops when POSTHOG_API_KEY is unset so local runs and tests keep working.
The distinct id must match the frontend: Cognito `sub` when auth is on, or
DEV_USER_ID (default `local-dev-user`) when auth is disabled.
"""

from __future__ import annotations

import atexit
import logging
import os
from typing import Any

logger = logging.getLogger(__name__)

_client: Any | None = None


def _api_key() -> str:
    return os.getenv("POSTHOG_API_KEY", "").strip()


def _host() -> str:
    return (
        os.getenv("POSTHOG_HOST", "https://us.i.posthog.com").strip() or "https://us.i.posthog.com"
    )


def _on_error(error: object, _batch: object = None) -> None:
    logger.warning("PostHog capture failed: %s", error)


def get_posthog_client() -> Any | None:
    """Return the shared client, or None when PostHog is not configured."""
    global _client
    if _client is not None:
        return _client

    api_key = _api_key()
    if not api_key:
        return None

    from posthog import Posthog

    _client = Posthog(
        project_api_key=api_key,
        host=_host(),
        enable_exception_autocapture=False,
        on_error=_on_error,
    )
    return _client


def capture_event(
    event: str,
    *,
    distinct_id: str,
    properties: dict[str, Any] | None = None,
) -> None:
    """Capture one event. Failures are logged and never raised to callers."""
    if not distinct_id:
        return
    client = get_posthog_client()
    if client is None:
        return
    try:
        client.capture(event, distinct_id=distinct_id, properties=properties or {})
    except Exception:
        logger.warning("PostHog capture failed for %s", event, exc_info=True)


def distinct_id_from_request(request: object) -> str:
    """Use the authenticated user id so server events join the browser person."""
    state = getattr(request, "state", None)
    current_user = getattr(state, "current_user", None)
    user_id = getattr(current_user, "user_id", None)
    if user_id:
        return str(user_id)
    return os.getenv("DEV_USER_ID", "local-dev-user")


def shutdown_posthog() -> None:
    """Flush the queue and stop the background consumer."""
    global _client
    client = _client
    _client = None
    if client is None:
        return
    try:
        client.flush()
    except Exception:
        logger.warning("PostHog flush failed", exc_info=True)
    try:
        client.shutdown()
    except Exception:
        logger.warning("PostHog shutdown failed", exc_info=True)


def reset_posthog_client_for_tests() -> None:
    shutdown_posthog()


atexit.register(shutdown_posthog)
