from fastapi import FastAPI
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title="MeshForge AI Engine",
    version="0.1.0",
    docs_url=None,
    redoc_url=None,
)


@app.get("/health")
async def health() -> dict[str, object]:
    return {
        "success": True,
        "service": "ai-engine",
        "status": "ok",
        "mock_enabled": settings.ai_enable_mock_provider,
    }
