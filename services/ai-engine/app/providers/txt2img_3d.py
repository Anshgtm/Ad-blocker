from __future__ import annotations

import importlib.util
import io
from app.core.config import get_settings
from app.core.gpu import inspect_gpu
from app.preprocessing.image_prep import preprocess_reference_image
from app.providers.base import BaseModelProvider, InferenceContext, RawInferenceOutput
from app.schemas.jobs import ProviderCapabilities


class Txt2ImgTo3DProvider(BaseModelProvider):
    """
    Separate two-stage Text-to-3D strategy:
    Text Prompt -> Open-Source Text-to-Image (FLUX.1 [schnell], Apache 2.0) -> rembg -> Image-to-3D Provider.
    """

    def __init__(self, provider_id: str, name: str, image_provider: BaseModelProvider) -> None:
        self.provider_id = provider_id
        self._name = name
        self._image_provider = image_provider

    def describe(self) -> ProviderCapabilities:
        img_caps = self._image_provider.describe()
        has_diffusers = importlib.util.find_spec("diffusers") is not None
        gpu = inspect_gpu()

        available = False
        reason: str | None = None

        if not gpu.cuda_available:
            reason = "CUDA GPU not detected for FLUX.1 [schnell] + 3D pipeline"
        elif not has_diffusers:
            reason = "diffusers not installed for Text-to-Image stage (FLUX.1 [schnell])"
        elif not img_caps.available:
            reason = f"Target 3D stage unavailable: {img_caps.unavailableReason}"
        else:
            available = True

        return ProviderCapabilities(
            id=self.provider_id,
            name=self._name,
            description=f"Two-stage Text-to-Image (FLUX.1 [schnell]) -> rembg -> {img_caps.name}",
            modes=["text-to-3d"],
            strategy="txt2img-to-3d",
            available=available,
            unavailableReason=reason,
            minVramGb=max(12, img_caps.minVramGb),
            license=f"Apache 2.0 (FLUX.1 schnell) + {img_caps.license}",
            licenseNotice=img_caps.licenseNotice,
            supportsMultiView=False,
            supportedFormats=img_caps.supportedFormats,
            isMock=False,
        )

    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        self.validate_input(ctx)
        if not ctx.prompt:
            raise ValueError("Prompt is required for Text-to-Image-to-3D")

        settings = get_settings()
        ctx.report_progress("synthesizing_reference_image_flux_schnell", None)

        import torch  # type: ignore
        from diffusers import FluxPipeline  # type: ignore

        pipe = FluxPipeline.from_pretrained(
            settings.flux_schnell_model_id,
            torch_dtype=torch.bfloat16,
        )
        pipe.enable_model_cpu_offload()
        try:
            styled_prompt = (
                f"{ctx.prompt}, single centered object, full body view, solid clean white studio "
                "background, crisp details, no text, no watermark"
            )
            image = pipe(
                styled_prompt,
                num_inference_steps=4,
                guidance_scale=0.0,
                height=1024,
                width=1024,
            ).images[0]
            raw_buf = io.BytesIO()
            image.save(raw_buf, format="PNG")
            raw_img_bytes = raw_buf.getvalue()
        finally:
            del pipe
            self.unload()

        ctx.report_progress("isolating_generated_subject_rembg", None)
        prepped_bytes, _ = preprocess_reference_image(raw_img_bytes, remove_background=True)

        child_ctx = InferenceContext(
            job_id=ctx.job_id,
            mode="image-to-3d",
            quality=ctx.quality,
            output_format=ctx.output_format,
            work_dir=ctx.work_dir,
            prompt=ctx.prompt,
            input_image_bytes=prepped_bytes,
            progress_callback=ctx.progress_callback,
            cancel_event=ctx.cancel_event,
        )
        out = self._image_provider.infer(child_ctx)
        out.intermediate_image_bytes = prepped_bytes
        return out
