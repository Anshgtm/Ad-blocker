from __future__ import annotations

import asyncio
import shutil
import tempfile
import time
from pathlib import Path
from typing import Optional
from app.core.config import get_settings
from app.core.gpu import release_gpu_memory
from app.models.job_store import AiJobRecord, job_store
from app.postprocessing.pipeline import run_postprocessing_pipeline
from app.preprocessing.image_prep import preprocess_reference_image
from app.providers.base import InferenceContext
from app.providers.registry import get_provider
from app.schemas.jobs import (
    BoundingBoxSchema,
    GenerateImageRequest,
    GenerateTextRequest,
    JobErrorSchema,
    JobResultSchema,
    TextureInfoSchema,
)
from app.utils.storage import download_object_bytes, upload_object_bytes


_semaphores_by_loop: dict[int, asyncio.Semaphore] = {}


def _get_semaphore() -> asyncio.Semaphore:
    loop = asyncio.get_running_loop()
    loop_id = id(loop)
    sem = _semaphores_by_loop.get(loop_id)
    if sem is None:
        settings = get_settings()
        sem = asyncio.Semaphore(max(1, settings.ai_max_concurrent_jobs))
        _semaphores_by_loop[loop_id] = sem
    return sem


async def execute_generation_job(
    record: AiJobRecord,
    request_payload: GenerateImageRequest | GenerateTextRequest,
) -> None:
    settings = get_settings()
    start_ms = time.monotonic()
    work_dir = Path(tempfile.mkdtemp(prefix=f"meshforge_{record.job_id}_"))

    try:
        async with _get_semaphore():
            if record.cancel_event.is_set():
                return

            provider = get_provider(record.provider)
            record.status = "started"
            record.stage = "initializing_provider"

            input_bytes: Optional[bytes] = None
            if isinstance(request_payload, GenerateImageRequest):
                record.status = "preprocessing"
                record.stage = "downloading_and_preprocessing_image"
                raw_img = await asyncio.to_thread(download_object_bytes, request_payload.image_key)
                input_bytes, _prep_meta = await asyncio.to_thread(
                    preprocess_reference_image,
                    raw_img,
                    request_payload.remove_background,
                )

            if record.cancel_event.is_set():
                return

            def on_progress(stage: str, pct: Optional[int]) -> None:
                record.stage = stage
                record.progress = pct

            record.status = "generating"
            record.stage = f"running_{provider.provider_id}"

            ctx = InferenceContext(
                job_id=record.job_id,
                mode=record.mode,
                quality=request_payload.quality,
                output_format=request_payload.output_format,
                work_dir=work_dir,
                prompt=request_payload.prompt,
                input_image_bytes=input_bytes,
                progress_callback=on_progress,
                cancel_event=record.cancel_event,
            )

            raw_output = await asyncio.wait_for(
                asyncio.to_thread(provider.infer, ctx),
                timeout=settings.ai_job_timeout_seconds,
            )

            if record.cancel_event.is_set():
                return

            if raw_output.intermediate_image_bytes:
                inter_key = f"generations/{record.job_id}/intermediate_reference.png"
                await asyncio.to_thread(
                    upload_object_bytes,
                    inter_key,
                    raw_output.intermediate_image_bytes,
                    "image/png",
                )
                record.intermediate_image_key = inter_key

            record.status = "postprocessing"
            record.stage = "validating_and_exporting_mesh"

            post_res = await asyncio.to_thread(
                run_postprocessing_pipeline,
                raw_output.raw_mesh_path,
                work_dir,
                request_payload.output_format,
                raw_output.texture_maps,
                raw_output.texture_resolution,
            )

            # Upload raw and optimized artifacts separately
            raw_key = f"models/{record.job_id}/raw{post_res.original_mesh_path.suffix}"
            await asyncio.to_thread(
                upload_object_bytes,
                raw_key,
                post_res.original_mesh_path.read_bytes(),
                "application/octet-stream",
            )

            uploaded_exports: dict[str, str] = {}
            mime_map = {
                "glb": "model/gltf-binary",
                "gltf": "model/gltf+json",
                "obj": "text/plain",
            }
            for fmt, local_path in post_res.exports.items():
                export_key = f"models/{record.job_id}/model.{fmt}"
                await asyncio.to_thread(
                    upload_object_bytes,
                    export_key,
                    local_path.read_bytes(),
                    mime_map.get(fmt, "application/octet-stream"),
                )
                uploaded_exports[fmt] = export_key

            thumb_key: Optional[str] = None
            if post_res.thumbnail_path and post_res.thumbnail_path.exists():
                thumb_key = f"models/{record.job_id}/thumbnail.png"
                await asyncio.to_thread(
                    upload_object_bytes,
                    thumb_key,
                    post_res.thumbnail_path.read_bytes(),
                    "image/png",
                )

            primary_key = uploaded_exports.get("glb") or next(iter(uploaded_exports.values()))
            file_size = post_res.optimized_glb_path.stat().st_size
            elapsed_ms = int((time.monotonic() - start_ms) * 1000)

            record.is_mock = raw_output.is_mock
            record.result = JobResultSchema(
                file_key=primary_key,
                original_file_key=raw_key,
                exports=uploaded_exports,
                supported_formats=post_res.supported_formats,
                thumbnail_key=thumb_key,
                file_size=file_size,
                polygon_count=post_res.polygon_count,
                vertex_count=post_res.vertex_count,
                bounding_box=BoundingBoxSchema(**post_res.bounding_box)
                if post_res.bounding_box
                else None,
                is_watertight=post_res.is_watertight,
                texture_information=TextureInfoSchema(
                    hasTextures=len(post_res.texture_maps) > 0,
                    hasPBR=any(
                        ch in post_res.texture_maps
                        for ch in ("roughness", "metallic", "normal", "baseColor", "albedo")
                    ),
                    maps=post_res.texture_maps,
                    resolution=post_res.texture_resolution,
                ),
                processing_time_ms=elapsed_ms,
            )
            record.status = "completed"
            record.stage = "completed"
    except asyncio.CancelledError:
        record.status = "cancelled"
        record.stage = "cancelled"
        record.error = JobErrorSchema(code="CANCELLED", message="Job cancelled")
    except asyncio.TimeoutError:
        record.status = "failed"
        record.stage = "timeout"
        record.error = JobErrorSchema(
            code="GENERATION_TIMEOUT",
            message=f"Inference exceeded timeout ({settings.ai_job_timeout_seconds}s)",
        )
    except Exception as exc:
        record.status = "failed"
        record.stage = "failed"
        record.error = JobErrorSchema(code="INFERENCE_ERROR", message=str(exc))
    finally:
        release_gpu_memory()
        shutil.rmtree(work_dir, ignore_errors=True)


def schedule_generation_task(
    request_payload: GenerateImageRequest | GenerateTextRequest,
    mode: str,
) -> AiJobRecord:
    provider = get_provider(request_payload.provider)
    caps = provider.describe()
    if not caps.available:
        raise RuntimeError(caps.unavailableReason or f"Provider {provider.provider_id} unavailable")
    if mode not in caps.modes:
        raise ValueError(f"Provider {provider.provider_id} does not support {mode}")

    record = job_store.create(
        job_id=request_payload.job_id,
        mode=mode,
        provider=request_payload.provider,
        is_mock=caps.isMock,
    )
    record.task = asyncio.create_task(execute_generation_job(record, request_payload))
    return record
