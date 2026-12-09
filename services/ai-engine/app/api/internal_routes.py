from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from app.core.config import get_settings
from app.core.gpu import inspect_gpu
from app.core.security import verify_internal_secret
from app.models.job_store import job_store
from app.providers.registry import list_provider_capabilities
from app.schemas.jobs import (
    GenerateImageRequest,
    GenerateTextRequest,
    JobAcceptedResponse,
    JobStatusResponse,
)
from app.workers.job_runner import schedule_generation_task

router = APIRouter()


@router.get("/health")
async def health() -> dict:
    settings = get_settings()
    gpu = inspect_gpu()
    providers = [p.model_dump() for p in list_provider_capabilities()]
    return {
        "success": True,
        "service": "ai-engine",
        "status": "ok",
        "mock_enabled": settings.ai_enable_mock_provider,
        "active_jobs": job_store.count_active(),
        "max_concurrent_jobs": settings.ai_max_concurrent_jobs,
        "gpu": {
            "cuda_available": gpu.cuda_available,
            "device_name": gpu.device_name,
            "total_vram_gb": gpu.total_vram_gb,
            "free_vram_gb": gpu.free_vram_gb,
            "backend": gpu.backend,
        },
        "providers": providers,
    }


@router.post(
    "/internal/generate/image",
    response_model=JobAcceptedResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_secret)],
)
async def generate_image(payload: GenerateImageRequest) -> JobAcceptedResponse:
    if job_store.count_active() >= 10:
        raise HTTPException(status_code=429, detail="AI worker queue limit reached")
    try:
        record = schedule_generation_task(payload, mode="image-to-3d")
    except KeyError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except (RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return JobAcceptedResponse(job_id=record.job_id, status=record.status)


@router.post(
    "/internal/generate/text",
    response_model=JobAcceptedResponse,
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(verify_internal_secret)],
)
async def generate_text(payload: GenerateTextRequest) -> JobAcceptedResponse:
    if job_store.count_active() >= 10:
        raise HTTPException(status_code=429, detail="AI worker queue limit reached")
    try:
        record = schedule_generation_task(payload, mode="text-to-3d")
    except KeyError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except (RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return JobAcceptedResponse(job_id=record.job_id, status=record.status)


@router.get(
    "/internal/jobs/{job_id}",
    response_model=JobStatusResponse,
    dependencies=[Depends(verify_internal_secret)],
)
async def get_job_status(job_id: str) -> JobStatusResponse:
    record = job_store.get(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="AI job not found")

    return JobStatusResponse(
        job_id=record.job_id,
        status=record.status,
        stage=record.stage,
        progress=record.progress,
        is_mock=record.is_mock,
        intermediate_image_key=record.intermediate_image_key,
        result=record.result,
        error=record.error,
    )


@router.post(
    "/internal/jobs/{job_id}/cancel",
    dependencies=[Depends(verify_internal_secret)],
)
async def cancel_job(job_id: str) -> dict:
    record = job_store.cancel(job_id)
    if not record:
        raise HTTPException(status_code=404, detail="AI job not found")
    return {"success": True, "job_id": record.job_id, "status": record.status}
