"""Keeps the Supabase Storage project from auto-pausing due to inactivity
(confirmed: free Supabase projects pause after a period of idle time, which
hit this project directly after a few weeks with no deployed traffic). The
Celery worker's own continuous Redis use already keeps Upstash active, so
no equivalent task is needed there.
"""

import logging

from cip.celery_app import celery_app
from cip.services.ingestion.storage import get_object, put_object
from cip.settings import get_settings

logger = logging.getLogger(__name__)

KEEPALIVE_KEY = "_keepalive/ping.txt"


@celery_app.task(name="cip.ping_storage_keepalive")
def ping_storage_keepalive() -> None:
    settings = get_settings()
    if settings.storage_backend != "s3":
        return
    try:
        put_object(KEEPALIVE_KEY, b"keepalive", "text/plain")
        get_object(KEEPALIVE_KEY)
    except Exception:
        logger.exception("Storage keepalive ping failed")
