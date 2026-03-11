from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(
            str(Path(__file__).resolve().with_name(".env")),
            ".env",
        ),
        extra="ignore",
    )

    google_cloud_project: str = Field(default="leadcall-demo", alias="GOOGLE_CLOUD_PROJECT")
    google_application_credentials: str | None = Field(
        default=None, alias="GOOGLE_APPLICATION_CREDENTIALS"
    )
    google_cloud_region: str = Field(default="us-central1", alias="GOOGLE_CLOUD_REGION")
    gemini_api_key: str = Field(default="replace-me", alias="GEMINI_API_KEY")
    gemini_live_model: str = Field(
        default="gemini-2.5-flash-native-audio-preview-12-2025", alias="GEMINI_LIVE_MODEL"
    )
    gemini_pro_model: str = Field(default="gemini-2.5-flash", alias="GEMINI_PRO_MODEL")
    firestore_database: str = Field(default="(default)", alias="FIRESTORE_DATABASE")
    google_calendar_id: str | None = Field(default=None, alias="GOOGLE_CALENDAR_ID")
    app_env: str = Field(default="development", alias="APP_ENV")
    cors_origins: str = Field(default="http://localhost:5173", alias="CORS_ORIGINS")
    secret_key: str = Field(default="replace-me-with-a-long-secret", alias="SECRET_KEY")
    demo_api_key: str = Field(default="leadcall-demo-2026", alias="DEMO_API_KEY")
    call_trigger_delay_seconds: int = Field(default=60, alias="CALL_TRIGGER_DELAY_SECONDS")
    cloud_tasks_queue: str = Field(default="leadcall-queue", alias="CLOUD_TASKS_QUEUE")
    cloud_tasks_location: str = Field(default="us-central1", alias="CLOUD_TASKS_LOCATION")
    backend_url: str = Field(default="http://localhost:8000", alias="BACKEND_URL")
    mock_gemini_live: bool = Field(default=False, alias="MOCK_GEMINI_LIVE")
    mock_tasks: bool = Field(default=False, alias="MOCK_TASKS")

    @property
    def cors_origin_list(self) -> list[str]:
        origins = {origin.strip() for origin in self.cors_origins.split(",") if origin.strip()}
        if self.google_cloud_project and self.google_cloud_project != "your-project-id":
            origins.update(
                {
                    f"https://{self.google_cloud_project}.web.app",
                    f"https://{self.google_cloud_project}.firebaseapp.com",
                }
            )
        if self.app_env == "development":
            origins.update(
                {
                    "http://localhost:5173",
                    "http://127.0.0.1:5173",
                    "http://localhost:4173",
                    "http://127.0.0.1:4173",
                }
            )
        return sorted(origins)

    @property
    def gemini_mock_enabled(self) -> bool:
        return self.mock_gemini_live or self.gemini_api_key in {"", "replace-me", "your-gemini-api-key"}

    @property
    def has_valid_gemini_live_config(self) -> bool:
        return not self.gemini_mock_enabled


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
