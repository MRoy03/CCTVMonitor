import ssl

from celery import Celery

from cip.settings import get_settings

settings = get_settings()

celery_app = Celery(
    "cip",
    broker=settings.redis_url,
    include=[
        "cip.workers.tasks_ingestion",
        "cip.workers.tasks_camera_health",
        "cip.workers.tasks_rules",
        "cip.workers.tasks_keepalive",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    # No result backend configured above -- progress is tracked via
    # VideoSession.status in the DB, never via Celery's own result store, and
    # this call never reads task results back. Explicitly ignoring results
    # avoids opening a second Redis connection per task call purely to track
    # results nobody reads (confirmed to intermittently exhaust Upstash's
    # free-tier connection limit under this VM's 3-process setup).
    task_ignore_result=True,
    beat_schedule={
        "mark-stale-cameras-offline": {
            "task": "cip.mark_stale_cameras_offline",
            "schedule": 15.0,
        },
        "evaluate-all-rules": {
            "task": "cip.evaluate_all_rules",
            "schedule": 20.0,
        },
        "ping-storage-keepalive": {
            "task": "cip.ping_storage_keepalive",
            "schedule": 86400.0,  # daily -- well within Supabase's idle-pause window
        },
    },
)

if settings.redis_url.startswith("rediss://"):
    # Upstash (and other hosted Redis) require TLS; kombu needs this spelled out explicitly.
    celery_app.conf.broker_use_ssl = {"ssl_cert_reqs": ssl.CERT_REQUIRED}
