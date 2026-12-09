from __future__ import annotations

from typing import Dict, List
from app.core.config import get_settings
from app.providers.base import BaseModelProvider
from app.providers.dev_mock import LocalDevMockProvider
from app.providers.hunyuan21_image import HunyuanImageProvider
from app.providers.trellis2_image import TrellisImageProvider
from app.providers.trellis_text import TrellisTextProvider
from app.providers.triposr_image import TripoSRProvider
from app.providers.txt2img_3d import Txt2ImgTo3DProvider
from app.schemas.jobs import ProviderCapabilities


def build_provider_registry() -> Dict[str, BaseModelProvider]:
    trellis2 = TrellisImageProvider()
    hunyuan21 = HunyuanImageProvider()
    triposr = TripoSRProvider()
    trellis_text = TrellisTextProvider()

    registry: Dict[str, BaseModelProvider] = {
        trellis2.provider_id: trellis2,
        hunyuan21.provider_id: hunyuan21,
        triposr.provider_id: triposr,
        trellis_text.provider_id: trellis_text,
        "txt2img-flux-trellis2": Txt2ImgTo3DProvider(
            "txt2img-flux-trellis2",
            "FLUX.1 [schnell] → TRELLIS.2",
            trellis2,
        ),
        "txt2img-flux-triposr": Txt2ImgTo3DProvider(
            "txt2img-flux-triposr",
            "FLUX.1 [schnell] → TripoSR",
            triposr,
        ),
        "hunyuan21-text": Txt2ImgTo3DProvider(
            "hunyuan21-text",
            "Text-to-Image → Hunyuan3D 2.1",
            hunyuan21,
        ),
    }

    settings = get_settings()
    if settings.ai_enable_mock_provider:
        mock = LocalDevMockProvider()
        registry[mock.provider_id] = mock

    return registry


def list_provider_capabilities() -> List[ProviderCapabilities]:
    registry = build_provider_registry()
    return [provider.describe() for provider in registry.values()]


def get_provider(provider_id: str) -> BaseModelProvider:
    registry = build_provider_registry()
    provider = registry.get(provider_id)
    if not provider:
        raise KeyError(f"Unknown AI provider: {provider_id}")
    return provider
