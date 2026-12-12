"""PostHog helper tests. These never call the PostHog network."""

import sys
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from analytics import (
    capture_event,
    distinct_id_from_request,
    reset_posthog_client_for_tests,
    shutdown_posthog,
)


def test_capture_is_a_noop_when_unconfigured(monkeypatch):
    monkeypatch.delenv("POSTHOG_API_KEY", raising=False)
    reset_posthog_client_for_tests()
    constructed: list[object] = []

    class FakePosthog:
        def __init__(self, *args, **kwargs):
            constructed.append((args, kwargs))

    monkeypatch.setattr("posthog.Posthog", FakePosthog)

    capture_event("statement_processed", distinct_id="user-1", properties={"file_count": 1})
    shutdown_posthog()

    assert constructed == []


def test_capture_uses_the_same_distinct_id(monkeypatch):
    events: list[tuple[str, dict]] = []

    class FakePosthog:
        def __init__(self, project_api_key, host=None, **kwargs):
            events.append(("init", {"project_api_key": project_api_key, "host": host}))

        def capture(self, event, **kwargs):
            events.append((event, kwargs))

        def flush(self):
            events.append(("flush", {}))

        def shutdown(self):
            events.append(("shutdown", {}))

    monkeypatch.setenv("POSTHOG_API_KEY", "phc_test")
    monkeypatch.setenv("POSTHOG_HOST", "https://us.i.posthog.com")
    monkeypatch.setattr("posthog.Posthog", FakePosthog)
    reset_posthog_client_for_tests()

    capture_event(
        "statement_processed",
        distinct_id="cognito-sub-1",
        properties={"file_count": 2, "transaction_count": 10},
    )
    shutdown_posthog()

    assert ("init", {"project_api_key": "phc_test", "host": "https://us.i.posthog.com"}) in events
    assert (
        "statement_processed",
        {
            "distinct_id": "cognito-sub-1",
            "properties": {"file_count": 2, "transaction_count": 10},
        },
    ) in events
    assert ("flush", {}) in events
    assert ("shutdown", {}) in events


def test_disabled_sdk_accepts_keyword_capture():
    """Lock the server SDK call shape without sending a request."""
    from posthog import Posthog

    client = Posthog(
        "phc_test",
        host="https://us.i.posthog.com",
        disabled=True,
        sync_mode=True,
    )
    client.capture(
        "budget_saved",
        distinct_id="local-dev-user",
        properties={"category_count": 3},
    )
    client.shutdown()


def test_distinct_id_prefers_the_authenticated_user(monkeypatch):
    monkeypatch.setenv("DEV_USER_ID", "local-dev-user")
    request = SimpleNamespace(state=SimpleNamespace(current_user=SimpleNamespace(user_id="sub-9")))
    assert distinct_id_from_request(request) == "sub-9"

    anonymous = SimpleNamespace(state=SimpleNamespace())
    assert distinct_id_from_request(anonymous) == "local-dev-user"
