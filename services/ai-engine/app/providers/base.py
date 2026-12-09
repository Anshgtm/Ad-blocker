from __future__ import annotations

import asyncio
import json
import shlex
import subprocess
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, List, Optional
from app.core.gpu import release_gpu_memory
from app.schemas.jobs import GenerationQuality, ModelFormat, ProviderCapabilities


ProgressCallback = Callable[[str, Optional[int]], None]


@dataclass
class InferenceContext:
    job_id: str
    mode: str
    quality: GenerationQuality
    output_format: ModelFormat
    work_dir: Path
    prompt: Optional[str] = None
    input_image_bytes: Optional[bytes] = None
    progress_callback: Optional[ProgressCallback] = None
    cancel_event: Optional[asyncio.Event] = None

    def report_progress(self, stage: str, progress: Optional[int] = None) -> None:
        if self.progress_callback:
            self.progress_callback(stage, progress)


@dataclass
class RawInferenceOutput:
    raw_mesh_path: Path
    intermediate_image_bytes: Optional[bytes] = None
    is_mock: bool = False
    texture_maps: List[str] = field(default_factory=list)
    texture_resolution: Optional[str] = None


class BaseModelProvider(ABC):
    """Common interface implemented by every open-source 3D model adapter."""

    provider_id: str

    @abstractmethod
    def describe(self) -> ProviderCapabilities:
        ...

    def load(self) -> None:
        """Load weights into memory if running in-process."""
        return None

    def unload(self) -> None:
        """Release weights and clear GPU VRAM."""
        release_gpu_memory()

    def validate_input(self, ctx: InferenceContext) -> None:
        caps = self.describe()
        if not caps.available:
            raise RuntimeError(caps.unavailableReason or f"Provider {self.provider_id} unavailable")
        if ctx.mode not in caps.modes:
            raise ValueError(f"Provider {self.provider_id} does not support mode {ctx.mode}")

    @abstractmethod
    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        ...

    def health_check(self) -> dict:
        caps = self.describe()
        return {
            "id": caps.id,
            "available": caps.available,
            "reason": caps.unavailableReason,
        }

    def run_isolated_worker(
        self,
        worker_cmd: str,
        payload: dict,
        timeout_seconds: int = 600,
    ) -> Path:
        """
        Execute an isolated model-specific worker container or virtual environment.
        The worker reads `--payload <json_path>` and writes output path to `output_mesh`.
        """
        payload_file = Path(payload["work_dir"]) / "worker_payload.json"
        payload_file.write_text(json.dumps(payload), encoding="utf-8")

        args = shlex.split(worker_cmd) + ["--payload", str(payload_file)]
        proc = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout_seconds,
            check=False,
        )
        if proc.returncode != 0:
            raise RuntimeError(
                f"Isolated worker for {self.provider_id} failed ({proc.returncode}): {proc.stderr.strip()}"
            )

        out_mesh = Path(payload["output_mesh"])
        if not out_mesh.exists():
            raise RuntimeError(
                f"Isolated worker for {self.provider_id} exited 0 but produced no mesh at {out_mesh}"
            )
        return out_mesh
