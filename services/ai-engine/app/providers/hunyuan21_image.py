from __future__ import annotations

import importlib.util
from app.core.config import get_settings
from app.core.gpu import inspect_gpu
from app.providers.base import BaseModelProvider, InferenceContext, RawInferenceOutput
from app.schemas.jobs import ProviderCapabilities


class HunyuanImageProvider(BaseModelProvider):
    provider_id = "hunyuan21"

    def describe(self) -> ProviderCapabilities:
        settings = get_settings()
        gpu = inspect_gpu()
        has_worker = bool(settings.hunyuan21_worker_cmd.strip())
        has_pkg = importlib.util.find_spec("hy3dgen") is not None

        available = False
        reason: str | None = None

        if not gpu.cuda_available:
            reason = "CUDA GPU not detected (Hunyuan3D 2.1 requires >= 16-24 GB VRAM)"
        elif gpu.total_vram_gb < 15.0:
            reason = f"Insufficient VRAM ({gpu.total_vram_gb} GB detected; Hunyuan3D 2.1 full PBR requires >= 16-24 GB VRAM)"
        elif not has_worker and not has_pkg:
            reason = "Hunyuan3D-2.1 runtime/worker not configured (set HUNYUAN21_WORKER_CMD or mount Tencent-Hunyuan/Hunyuan3D-2.1)"
        else:
            available = True

        return ProviderCapabilities(
            id=self.provider_id,
            name="Tencent Hunyuan3D 2.1",
            description="Two-stage DiT shape + PBR texture synthesis (albedo, normal, metallic, roughness)",
            modes=["image-to-3d"],
            strategy="native",
            available=available,
            unavailableReason=reason,
            minVramGb=16,
            license="Tencent Hunyuan 3D 2.1 Community License",
            licenseNotice="Community license includes territorial restrictions (e.g., EU/UK/South Korea clauses) and MAU limits; verify before commercial use.",
            supportsMultiView=True,
            supportedFormats=["glb", "obj"],
            isMock=False,
        )

    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        self.validate_input(ctx)
        if not ctx.input_image_bytes:
            raise ValueError("Reference image bytes are required for Hunyuan3D 2.1")

        settings = get_settings()
        input_path = ctx.work_dir / "input.png"
        input_path.write_bytes(ctx.input_image_bytes)
        out_path = ctx.work_dir / "hunyuan21_raw.glb"

        ctx.report_progress("generating_hunyuan_dit_shape_and_pbr", None)

        if settings.hunyuan21_worker_cmd.strip():
            self.run_isolated_worker(
                settings.hunyuan21_worker_cmd,
                {
                    "work_dir": str(ctx.work_dir),
                    "input_image": str(input_path),
                    "output_mesh": str(out_path),
                    "quality": ctx.quality,
                },
                timeout_seconds=settings.ai_job_timeout_seconds,
            )
        else:
            from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline  # type: ignore
            from hy3dgen.texgen import Hunyuan3DPaintPipeline  # type: ignore

            shape_pipe = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained("tencent/Hunyuan3D-2.1")
            paint_pipe = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2.1")
            try:
                mesh = shape_pipe(image=str(input_path))[0]
                ctx.report_progress("painting_pbr_textures", None)
                textured_mesh = paint_pipe(mesh, image=str(input_path))
                textured_mesh.export(str(out_path))
            finally:
                del shape_pipe, paint_pipe
                self.unload()

        return RawInferenceOutput(
            raw_mesh_path=out_path,
            is_mock=False,
            texture_maps=["albedo", "normal", "roughness", "metallic"],
            texture_resolution="1024x1024",
        )
