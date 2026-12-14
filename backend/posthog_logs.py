"""PostHog log export (OpenTelemetry/OTLP) via a dedicated logger.

Only records emitted through ``posthog_logger`` are exported. The app's existing
loggers are not attached. To export them as well, add one line where this module
builds its provider:
    logging.getLogger().addHandler(_handler)
"""

import logging
import os

_app_env = os.getenv("APP_ENV", "development").strip().lower()
_token = (os.getenv("POSTHOG_PROJECT_TOKEN") or "").strip()
_host = (os.getenv("POSTHOG_HOST") or "").strip() or "https://us.i.posthog.com"

posthog_logger = logging.getLogger("pnl_reporter.posthog")
posthog_logger.setLevel(logging.INFO)
# Keep these lines out of the root logger's handlers; they go only to PostHog.
posthog_logger.propagate = False

_logger_provider = None

if _token:
    try:
        from opentelemetry.exporter.otlp.proto.http._log_exporter import OTLPLogExporter
        from opentelemetry.sdk._logs import LoggerProvider, LoggingHandler
        from opentelemetry.sdk._logs.export import BatchLogRecordProcessor
        from opentelemetry.sdk.resources import Resource

        _logger_provider = LoggerProvider(
            resource=Resource.create({"service.name": "pnl-reporter-api"})
        )
        _logger_provider.add_log_record_processor(
            BatchLogRecordProcessor(
                OTLPLogExporter(
                    endpoint=f"{_host.rstrip('/')}/i/v1/logs",
                    headers={"Authorization": f"Bearer {_token}"},
                )
            )
        )
        _handler = LoggingHandler(level=logging.INFO, logger_provider=_logger_provider)
        posthog_logger.addHandler(_handler)
    except Exception:  # never let log export break boot
        _logger_provider = None
        logging.getLogger(__name__).warning(
            "PostHog log export is disabled: OpenTelemetry packages could not be loaded"
        )
elif _app_env != "production":
    logging.getLogger(__name__).warning(
        "POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, "
        "this causes events to be silently missed. "
        "This error stops appearing once POSTHOG_PROJECT_TOKEN is configured"
    )


def shutdown_posthog_logs() -> None:
    """Flush queued log records; never raises."""
    if _logger_provider is None:
        return
    try:
        _logger_provider.shutdown()
    except Exception:
        pass
