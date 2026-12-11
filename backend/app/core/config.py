"""Application settings loaded from environment variables."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for the SkillGraph API."""

    app_name: str = "SkillGraph API"
    environment: str = "development"
    database_url: str = "sqlite:///./skillgraph.db"
    embedding_backend: str = "auto"  # auto | sbert | tfidf
    sbert_model_name: str = "all-MiniLM-L6-v2"
    cors_origins: str = "http://localhost:5173,http://localhost:3000"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_prefix="SKILLGRAPH_",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
