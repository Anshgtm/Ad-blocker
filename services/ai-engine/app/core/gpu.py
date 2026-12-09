from __future__ import annotations

import gc
import subprocess
from dataclasses import dataclass
from typing import Optional


@dataclass(frozen=True)
class GpuStatus:
    cuda_available: bool
    device_name: Optional[str]
    total_vram_gb: float
    free_vram_gb: float
    backend: str


def inspect_gpu() -> GpuStatus:
    """Detect CUDA GPU and VRAM using PyTorch when installed, falling back to nvidia-smi."""
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            idx = torch.cuda.current_device()
            props = torch.cuda.get_device_properties(idx)
            free_bytes, total_bytes = torch.cuda.mem_get_info(idx)
            return GpuStatus(
                cuda_available=True,
                device_name=props.name,
                total_vram_gb=round(total_bytes / (1024**3), 2),
                free_vram_gb=round(free_bytes / (1024**3), 2),
                backend="torch",
            )
    except Exception:
        pass

    # Fallback probe via nvidia-smi when torch isn't installed in the API gateway venv
    try:
        out = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total,memory.free",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.DEVNULL,
            timeout=3,
            text=True,
        ).strip()
        if out:
            first_line = out.splitlines()[0]
            parts = [p.strip() for p in first_line.split(",")]
            if len(parts) == 3:
                name = parts[0]
                total_mib = float(parts[1])
                free_mib = float(parts[2])
                return GpuStatus(
                    cuda_available=True,
                    device_name=name,
                    total_vram_gb=round(total_mib / 1024.0, 2),
                    free_vram_gb=round(free_mib / 1024.0, 2),
                    backend="nvidia-smi",
                )
    except Exception:
        pass

    return GpuStatus(
        cuda_available=False,
        device_name=None,
        total_vram_gb=0.0,
        free_vram_gb=0.0,
        backend="cpu",
    )


def release_gpu_memory() -> None:
    """Clean up Python references and CUDA allocator cache after inference or failure."""
    gc.collect()
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass
