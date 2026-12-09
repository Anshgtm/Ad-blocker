from __future__ import annotations

from pathlib import Path
from app.core.config import get_settings


def _sanitize_key(object_key: str) -> str:
    cleaned = object_key.replace("\\", "/").lstrip("/")
    if not cleaned or ".." in cleaned or "\x00" in cleaned:
        raise ValueError(f"Unsafe object key: {object_key}")
    return cleaned


def _local_root() -> Path:
    settings = get_settings()
    configured = Path(settings.local_storage_dir)
    if configured.is_absolute():
        return configured.resolve()
    repo_root = Path(__file__).resolve().parents[4]
    return (repo_root / configured).resolve()


def _resolve_local_path(object_key: str) -> Path:
    safe_key = _sanitize_key(object_key)
    root = _local_root()
    target = (root / safe_key).resolve()
    if root != target and root not in target.parents:
        raise ValueError("Path traversal outside local storage root")
    return target


def _s3_client():
    import boto3

    settings = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint,
        region_name=settings.s3_region,
        aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key,
    )


def download_object_bytes(object_key: str) -> bytes:
    settings = get_settings()
    safe_key = _sanitize_key(object_key)
    if settings.s3_storage_mode == "s3":
        resp = _s3_client().get_object(Bucket=settings.s3_bucket, Key=safe_key)
        return resp["Body"].read()

    path = _resolve_local_path(safe_key)
    if not path.exists():
        raise FileNotFoundError(f"Object not found in local storage: {safe_key}")
    return path.read_bytes()


def upload_object_bytes(object_key: str, data: bytes, content_type: str = "application/octet-stream") -> str:
    settings = get_settings()
    safe_key = _sanitize_key(object_key)
    if settings.s3_storage_mode == "s3":
        _s3_client().put_object(
            Bucket=settings.s3_bucket,
            Key=safe_key,
            Body=data,
            ContentType=content_type,
        )
        return safe_key

    path = _resolve_local_path(safe_key)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return safe_key
