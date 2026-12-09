from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    ai_env: str = "development"
    ai_engine_host: str = "0.0.0.0"
    ai_engine_port: int = 8000
    internal_ai_service_secret: str = "dev-internal-secret"
    ai_device: str = "cuda"
    ai_max_concurrent_jobs: int = 1
    ai_job_timeout_seconds: int = 600
    ai_model_cache_dir: str = "/models"
    ai_enable_mock_provider: bool = False
    hf_token: str = ""

    # Storage
    s3_storage_mode: str = "local"
    local_storage_dir: str = ".local-storage"
    s3_endpoint: str = "http://localhost:9000"
    s3_region: str = "us-east-1"
    s3_bucket: str = "meshforge-3d-assets"
    s3_access_key_id: str = "minioadmin"
    s3_secret_access_key: str = "minioadmin"

    # Optional isolated model worker commands (executed in model-specific venv/containers)
    trellis2_worker_cmd: str = ""
    hunyuan21_worker_cmd: str = ""
    triposr_worker_cmd: str = ""
    trellis_text_worker_cmd: str = ""
    flux_schnell_model_id: str = "black-forest-labs/FLUX.1-schnell"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
