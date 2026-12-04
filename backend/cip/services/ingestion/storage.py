"""Object storage, behind one small interface with two backends:

- "local": plain filesystem under `settings.local_storage_dir`, served back
  to the browser via a FastAPI static mount (see cip.main). Zero signup,
  zero cost, used by default for local dev.
- "s3": any S3-compatible provider (Cloudflare R2, Supabase Storage, MinIO,
  ...) via boto3 — only the endpoint/credentials differ. Used once deployed.

Callers (ingestion pipeline, API routes) never branch on backend — they just
call put_object/get_object/get_presigned_url.
"""

from functools import lru_cache
from io import BytesIO
from pathlib import Path

import boto3
from botocore.client import Config

from cip.settings import get_settings


@lru_cache
def get_storage_client():
    settings = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=settings.storage_endpoint_url,
        aws_access_key_id=settings.storage_access_key,
        aws_secret_access_key=settings.storage_secret_key,
        region_name=settings.storage_region,
        # Supabase Storage's S3-compatible layer returns opaque 540 errors
        # without this explicit signature version (confirmed by direct
        # testing — the boto3 default wasn't enough for this provider).
        config=Config(signature_version="s3v4"),
    )


def _local_path(object_key: str) -> Path:
    settings = get_settings()
    path = Path(settings.local_storage_dir) / object_key
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def ensure_bucket() -> None:
    settings = get_settings()
    if settings.storage_backend == "local":
        Path(settings.local_storage_dir).mkdir(parents=True, exist_ok=True)
        return

    # s3 backend: no-op. Not every S3-compatible provider supports the
    # account-level ListBuckets/CreateBucket operations this used to call
    # (confirmed: Supabase Storage's S3 layer rejects ListBuckets with a 540
    # error — it's scoped to a single project's bucket, not a full S3
    # account). The bucket is provisioned once, manually, out of band.


def put_object(object_key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
    settings = get_settings()
    if settings.storage_backend == "local":
        _local_path(object_key).write_bytes(data)
        return object_key

    # Plain put_object, not the managed upload_fileobj()/s3transfer path --
    # confirmed the latter's extra behavior (automatic checksum headers,
    # multipart decisions) trips opaque 540 errors against Supabase's S3
    # layer even with the explicit signature version set above.
    get_storage_client().put_object(
        Bucket=settings.storage_bucket,
        Key=object_key,
        Body=data,
        ContentType=content_type,
    )
    return object_key


def get_object(object_key: str) -> bytes:
    settings = get_settings()
    if settings.storage_backend == "local":
        return _local_path(object_key).read_bytes()

    buffer = BytesIO()
    get_storage_client().download_fileobj(settings.storage_bucket, object_key, buffer)
    return buffer.getvalue()


def get_presigned_url(object_key: str, expires_in: int = 3600) -> str:
    settings = get_settings()
    if settings.storage_backend == "local":
        return f"{settings.backend_public_url}/media/{object_key}"

    return get_storage_client().generate_presigned_url(
        "get_object",
        Params={"Bucket": settings.storage_bucket, "Key": object_key},
        ExpiresIn=expires_in,
    )


def get_presigned_upload_url(
    object_key: str, content_type: str, expires_in: int = 3600
) -> str:
    """For large uploads (videos) the browser PUTs directly to storage with
    this URL, bypassing our own backend and -- critically -- Vercel's BFF
    proxy, which hard-caps request bodies at 4.5MB regardless of backend
    capacity. Only meaningful for the s3 backend; local dev's small test
    files go through the regular multipart upload endpoint instead.
    """
    settings = get_settings()
    if settings.storage_backend == "local":
        raise NotImplementedError("Presigned uploads require the s3 storage backend")

    return get_storage_client().generate_presigned_url(
        "put_object",
        Params={"Bucket": settings.storage_bucket, "Key": object_key, "ContentType": content_type},
        ExpiresIn=expires_in,
    )
