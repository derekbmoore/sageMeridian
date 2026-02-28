"""Application configuration via environment / .env file."""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # LLM provider keys
    ANTHROPIC_API_KEY: str | None = None
    OPENAI_API_KEY: str | None = None
    GEMINI_API_KEY: str | None = None
    GOOGLE_CLOUD_PROJECT: str | None = None
    GOOGLE_CLOUD_LOCATION: str = "us-central1"
    AZURE_FOUNDRY_ENDPOINT: str | None = None
    AZURE_FOUNDRY_API_KEY: str | None = None

    # Temporal
    TEMPORAL_HOST: str = "localhost:7233"
    TEMPORAL_NAMESPACE: str = "default"
    TEMPORAL_TASK_QUEUE: str = "sage-stories"

    # Azure Storage (File Shares)
    AZURE_STORAGE_CONNECTION_STRING: str | None = None
    AZURE_STORAGE_SHARE_NAME: str = "sage-stories"
    AZURE_STORAGE_ACCOUNT_URL: str | None = None

    # Auth
    ADMIN_SECRET_KEY: str = "change-me-in-production"
    JWT_SECRET: str = "jwt-change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 480

    # Application
    API_URL: str = "http://localhost:8000"
    LOCAL_ASSETS_DIR: str = "assets"
    DEFAULT_LLM_PROVIDER: str = "anthropic"


settings = Settings()
