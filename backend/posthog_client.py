"""PostHog client — built once per process, reused by every request."""

import atexit
import logging
import os
import re

import anthropic
from posthog import Posthog
from posthog.ai.anthropic import Anthropic as PostHogAnthropic
from posthog.contexts import get_context_distinct_id

logger = logging.getLogger(__name__)

# $ai_session_id only accepts letters, numbers and - _ ~ . @ ( ) ! ' : |
_SESSION_ID_RE = re.compile(r"[A-Za-z0-9_~.@()!':|-]+")

_token = (os.getenv("POSTHOG_PROJECT_TOKEN") or "").strip()
_host = (os.getenv("POSTHOG_HOST") or "").strip() or "https://us.i.posthog.com"
_app_env = os.getenv("APP_ENV", "development").strip().lower()

# Only construct the client when a real token is configured, so a missing token
# never breaks boot (call sites guard on `if posthog_client:`).
posthog_client: Posthog | None
if _token:
    posthog_client = Posthog(
        _token,
        host=_host,
        enable_exception_autocapture=True,
        # Capture LLM prompt/completion content in $ai_generation events.
        # Set to True to exclude $ai_input / $ai_output_choices.
        privacy_mode=False,
    )
    atexit.register(posthog_client.shutdown)
else:
    posthog_client = None
    if _app_env != "production":
        logger.warning(
            "POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, "
            "this causes events to be silently missed. "
            "This error stops appearing once POSTHOG_PROJECT_TOKEN is configured"
        )


def llm_client(api_key: str):
    """Anthropic client; PostHog-wrapped (AI Observability) when PostHog is configured."""
    if posthog_client is None:
        return anthropic.Anthropic(api_key=api_key)
    return PostHogAnthropic(api_key=api_key, posthog_client=posthog_client)


def llm_trace_kwargs(trace_id: str, session_id: str | None = None) -> dict:
    """Per-call PostHog kwargs for the wrapped client: user, turn (trace) and conversation (session)."""
    kwargs: dict = {"posthog_trace_id": trace_id}
    distinct_id = get_context_distinct_id()
    if distinct_id:
        kwargs["posthog_distinct_id"] = distinct_id
    if session_id and _SESSION_ID_RE.fullmatch(session_id):
        kwargs["posthog_properties"] = {"$ai_session_id": session_id}
    return kwargs
