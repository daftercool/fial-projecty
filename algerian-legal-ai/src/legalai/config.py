"""Central configuration (env vars / .env), validated with pydantic-settings."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"
    database_url: str = ""
    qdrant_url: str = ""
    qdrant_api_key: str = ""
    qdrant_collection: str = "algerian_legal"
    embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    reranker_model: str = ""
    enable_rag: bool = True
    enable_gemini: bool = False
    enable_dense: bool = False
    enable_reranker: bool = False
    qdrant_path: str = "data/qdrant"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    abstain_threshold: float = 0.15
    data_dir: str = "data"
    models_dir: str = "models"
    mlflow_tracking_uri: str = "sqlite:///mlflow.db"
    log_level: str = "INFO"

    @property
    def data_path(self) -> Path:
        p = Path(self.data_dir)
        return p if p.is_absolute() else PROJECT_ROOT / p

    @property
    def models_path(self) -> Path:
        p = Path(self.models_dir)
        return p if p.is_absolute() else PROJECT_ROOT / p

    @property
    def gemini_available(self) -> bool:
        return bool(self.gemini_api_key)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
