from __future__ import annotations

import importlib.util
from pathlib import Path
from app.core.config import get_settings
from app.core.gpu import inspect_gpu
from app.providers.base import BaseModelProvider, InferenceContext, RawInferenceOutput
from app.schemas.jobs import ProviderCapabilities


class TrellisImageProvider(BaseModelProvider):
    provider_id = "trellis2"

    def describe(self) -> ProviderCapabilities:
        settings = get_settings()
        gpu = inspect_gpu()
        has_worker = bool(settings.trellis2_worker_cmd.strip())
        has_pkg = importlib.util.find_spec("trellis2") is not None

        available = False
        reason: str | None = None

        if not gpu.cuda_available:
            reason = "CUDA GPU not detected (TRELLIS.2-4B requires Linux NVIDIA GPU with >= 24 GB VRAM)"
        elif gpu.total_vram_gb < 22.0:
            reason = f"Insufficient VRAM ({gpu.total_vram_gb} GB detected; TRELLIS.2-4B requires >= 24 GB VRAM)"
        elif not has_worker and not has_pkg:
            reason = "TRELLIS.2 runtime/worker not configured (set TRELLIS2_WORKER_CMD or mount microsoft/TRELLIS.2)"
        else:
            available = True

        return ProviderCapabilities(
            id=self.provider_id,
            name="Microsoft TRELLIS.2 (4B)",
            description="Primary Image-to-3D O-Voxel PBR generator (Base Color, Roughness, Metallic, Opacity)",
            modes=["image-to-3d"],
            strategy="native",
            available=available,
            unavailableReason=reason,
            minVramGb=24,
            license="MIT (core; check nvdiffrast)",
            licenseNotice="Optional nvdiffrast/nvdiffrec dependencies use NVIDIA non-commercial terms; isolate or substitute in commercial hosting.",
            supportsMultiView=True,
            supportedFormats=["glb", "obj"],
            isMock=False,
        )

    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        self.validate_input(ctx)
        if not ctx.input_image_bytes:
            raise ValueError("Reference image bytes are required for TRELLIS.2")

        settings = get_settings()
        input_path = ctx.work_dir / "input.png"
        input_path.write_bytes(ctx.input_image_bytes)
        out_path = ctx.work_dir / "trellis2_raw.glb"

        ctx.report_progress("generating_o_voxel_geometry_and_pbr", None)

        if settings.trellis2_worker_cmd.strip():
            self.run_isolated_worker(
                settings.trellis2_worker_cmd,
                {
                    "work_dir": str(ctx.work_dir),
                    "input_image": str(input_path),
                    "output_mesh": str(out_path),
                    "quality": ctx.quality,
                    "prompt": ctx.prompt,
                },
                timeout_seconds=settings.ai_job_timeout_seconds,
            )
        else:
            # In-process execution when microsoft/TRELLIS.2 is installed in this environment
            from PIL import Image
            from trellis2.pipelines import Trellis2ImageTo3DPipeline  # type: ignore

            pipeline = Trellis2ImageTo3DPipeline.from_pretrained("microsoft/TRELLIS.2-4B")
            pipeline.cuda()
            try:
                image = Image.open(input_path)
                mesh = pipeline.run(image)[0]
                mesh.export(str(out_path))
            finally:
                del pipeline
                self.unload()

        return RawInferenceOutput(
            raw_mesh_path=out_path,
            is_mock=False,
            texture_maps=["baseColor", "roughness", "metallic"],
            texture_resolution="1024x1024",
        )
