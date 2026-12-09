from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.api.internal_routes import router as internal_router
from app.core.gpu import release_gpu_memory


@asynccontextmanager
async def lifespan(_app: FastAPI):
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
