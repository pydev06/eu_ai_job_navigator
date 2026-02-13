from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # App
    app_name: str = "EU-AI Job Navigator"
    debug: bool = False
    api_prefix: str = "/api/v1"

    # Supabase
    supabase_url: str = ""
    supabase_key: str = ""

    # OpenAI
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"

    # ChromaDB
    chroma_persist_dir: str = "./data/chroma"

    # Redis (for Celery)
    redis_url: str = "redis://localhost:6379/0"

    # Job Sources
    arbeitnow_api_url: str = "https://www.arbeitnow.com/api/job-board-api"

    # Rate Limits
    llm_requests_per_minute: int = 30
    ingestion_interval_minutes: int = 60

    # Phase 2 — User data
    upload_dir: str = "./data/uploads"
    github_api_url: str = "https://api.github.com"
    github_token: str = ""
    openai_embedding_model: str = "text-embedding-3-small"
    rag_top_k: int = 5
    rag_similarity_threshold: float = 0.3

    model_config = {
        "env_file": ".env",
        "env_file_encoding": "utf-8",
    }


@lru_cache()
def get_settings() -> Settings:
    return Settings()
