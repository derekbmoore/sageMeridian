"""Artifact storage — Azure Files with local-filesystem fallback."""

from __future__ import annotations

import logging
import os
from pathlib import Path, PurePosixPath

from sage.config import settings

logger = logging.getLogger(__name__)


class AzureFilesStorage:
    """Upload / download artefacts to an Azure File Share, or local disk."""

    def __init__(self) -> None:
        self._local_root = Path(settings.LOCAL_ASSETS_DIR)
        self._share_client = self._build_share_client()

    def _build_share_client(self):
        try:
            from azure.storage.fileshare import ShareClient

            if settings.AZURE_STORAGE_CONNECTION_STRING:
                return ShareClient.from_connection_string(
                    settings.AZURE_STORAGE_CONNECTION_STRING,
                    share_name=settings.AZURE_STORAGE_SHARE_NAME,
                )
            if settings.AZURE_STORAGE_ACCOUNT_URL:
                from azure.identity import DefaultAzureCredential

                return ShareClient(
                    account_url=settings.AZURE_STORAGE_ACCOUNT_URL,
                    share_name=settings.AZURE_STORAGE_SHARE_NAME,
                    credential=DefaultAzureCredential(),
                    token_intent="backup",
                )
        except Exception:
            logger.warning("Azure Files unavailable — falling back to local storage")
        return None

    def _ensure_azure_directory(self, dir_path: str) -> None:
        """Recursively create directories in the Azure share."""
        if not self._share_client:
            return
        parts = PurePosixPath(dir_path).parts
        for i in range(len(parts)):
            sub = "/".join(parts[: i + 1])
            try:
                self._share_client.get_directory_client(sub).create_directory()
            except Exception:
                pass  # already exists

    def upload_file(self, path: str, content: bytes, content_type: str = "application/octet-stream") -> str:
        """Upload *content* to *path* and return a public permalink URL."""
        if self._share_client:
            return self._upload_azure(path, content, content_type)
        return self._upload_local(path, content)

    def _upload_azure(self, path: str, content: bytes, content_type: str) -> str:
        from azure.storage.fileshare import ContentSettings

        pp = PurePosixPath(path)
        if pp.parent != PurePosixPath("."):
            self._ensure_azure_directory(str(pp.parent))
        file_client = self._share_client.get_file_client(path)
        file_client.upload_file(
            content,
            length=len(content),
            content_settings=ContentSettings(content_type=content_type),
        )
        return self.get_file_url(path)

    def _upload_local(self, path: str, content: bytes) -> str:
        dest = self._local_root / path
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(content)
        return f"{settings.API_URL}/assets/{path}"

    def get_file_url(self, path: str) -> str:
        if self._share_client and settings.AZURE_STORAGE_ACCOUNT_URL:
            account = settings.AZURE_STORAGE_ACCOUNT_URL.rstrip("/")
            return f"{account}/{settings.AZURE_STORAGE_SHARE_NAME}/{path}"
        return f"{settings.API_URL}/assets/{path}"

    def download_file(self, path: str) -> bytes:
        if self._share_client:
            return self._download_azure(path)
        return self._download_local(path)

    def _download_azure(self, path: str) -> bytes:
        file_client = self._share_client.get_file_client(path)
        stream = file_client.download_file()
        return stream.readall()

    def _download_local(self, path: str) -> bytes:
        dest = self._local_root / path
        if not dest.exists():
            raise FileNotFoundError(f"Local asset not found: {path}")
        return dest.read_bytes()

    def file_exists(self, path: str) -> bool:
        if self._share_client:
            try:
                self._share_client.get_file_client(path).get_file_properties()
                return True
            except Exception:
                return False
        return (self._local_root / path).exists()

    def list_files(self, directory: str) -> list[str]:
        if self._share_client:
            try:
                dc = self._share_client.get_directory_client(directory)
                return [item["name"] for item in dc.list_directories_and_files()]
            except Exception:
                return []
        local = self._local_root / directory
        if local.is_dir():
            return [f.name for f in local.iterdir() if f.is_file()]
        return []


_storage: AzureFilesStorage | None = None


def get_storage() -> AzureFilesStorage:
    global _storage
    if _storage is None:
        _storage = AzureFilesStorage()
    return _storage
