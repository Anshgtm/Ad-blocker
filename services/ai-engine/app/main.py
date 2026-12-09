from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.api.internal_routes import router as internal_router
from app.core.config import get_settings
from app.core.gpu import release_gpu_memory


def assert_production_safety() -> None:
    settings = get_settings()
    if settings.ai_env.lower() == "production":
        if settings.ai_enable_mock_provider:
            raise RuntimeError("AI_ENABLE_MOCK_PROVIDER must not be enabled in production")
        if (
            settings.internal_ai_service_secret == "dev-internal-secret"
            or len(settings.internal_ai_service_secret) < 16
        ):
            raise RuntimeError("Unsafe INTERNAL_AI_SERVICE_SECRET configured for production")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    assert_production_safety()
    yield
    release_gpu_memory()


app = FastAPI(
    title="MeshForge AI Engine",
    version="0.2.0",
    docs_url=None,
    redoc_url=None,
    lifespan=lifespan,
)

app.include_router(internal_router)
