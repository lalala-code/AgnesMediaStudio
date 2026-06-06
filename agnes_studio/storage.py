from __future__ import annotations

from pathlib import Path
from typing import BinaryIO
from urllib.parse import quote
import mimetypes
import uuid

from .settings import Settings


class StorageError(RuntimeError):
    pass


def clean_prefix(prefix: str) -> str:
    return prefix.strip().strip("/")


def object_key(prefix: str, filename: str) -> str:
    suffix = Path(filename or "").suffix
    name = f"{uuid.uuid4().hex}{suffix}"
    cleaned = clean_prefix(prefix)
    return f"{cleaned}/{name}" if cleaned else name


def public_url(settings: Settings, key: str) -> str:
    base_url = settings.storage_public_base_url.strip().rstrip("/")
    if not base_url:
        raise StorageError("请先在设置中填写对象存储公开访问 Base URL")
    return f"{base_url}/{quote(key, safe='/')}"


def upload_to_object_storage(settings: Settings, file: BinaryIO, filename: str) -> tuple[str, str, str | None]:
    if settings.storage_provider.lower() != "s3":
        raise StorageError("当前仅支持 S3 兼容对象存储")
    if not settings.storage_bucket.strip():
        raise StorageError("请先在设置中填写对象存储 Bucket")
    if not settings.storage_access_key_id.strip() or not settings.storage_secret_access_key.strip():
        raise StorageError("请先在设置中填写对象存储 Access Key 和 Secret Key")

    try:
        import boto3
        from botocore.exceptions import BotoCoreError, ClientError
    except ImportError as exc:
        raise StorageError("缺少 boto3 依赖，请先安装 requirements.txt") from exc

    key = object_key(settings.storage_key_prefix, filename)
    content_type, _ = mimetypes.guess_type(filename or "")
    client = boto3.client(
        "s3",
        endpoint_url=settings.storage_endpoint_url.strip() or None,
        region_name=settings.storage_region.strip() or None,
        aws_access_key_id=settings.storage_access_key_id.strip(),
        aws_secret_access_key=settings.storage_secret_access_key.strip(),
    )
    extra_args = {"ContentType": content_type or "application/octet-stream"}
    try:
        client.upload_fileobj(file, settings.storage_bucket.strip(), key, ExtraArgs=extra_args)
    except (BotoCoreError, ClientError) as exc:
        raise StorageError(f"对象存储上传失败：{exc}") from exc
    return public_url(settings, key), key, content_type
