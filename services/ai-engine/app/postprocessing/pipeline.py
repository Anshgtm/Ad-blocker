from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional
from app.schemas.jobs import ModelFormat


@dataclass
class PostProcessResult:
    optimized_glb_path: Path
    original_mesh_path: Path
    exports: Dict[str, Path]
    supported_formats: List[ModelFormat]
    thumbnail_path: Optional[Path]
    polygon_count: Optional[int]
    vertex_count: Optional[int]
    bounding_box: Optional[dict]
    is_watertight: Optional[bool]
    texture_maps: List[str] = field(default_factory=list)
    texture_resolution: Optional[str] = None


def run_postprocessing_pipeline(
    raw_mesh_path: Path,
    work_dir: Path,
    requested_format: ModelFormat = "glb",
    texture_maps: Optional[List[str]] = None,
    texture_resolution: Optional[str] = None,
) -> PostProcessResult:
    """
    Phase 4 baseline post-processing hook.
    Full Trimesh + Open3D + Blender (bpy) validation, decimation, GLTF/OBJ export,
    and thumbnail rendering is wired here in Phase 5.
    """
    optimized_path = work_dir / "optimized.glb"
    optimized_path.write_bytes(raw_mesh_path.read_bytes())
    return PostProcessResult(
        optimized_glb_path=optimized_path,
        original_mesh_path=raw_mesh_path,
        exports={"glb": optimized_path},
        supported_formats=["glb"],
        thumbnail_path=None,
        polygon_count=None,
        vertex_count=None,
        bounding_box=None,
        is_watertight=None,
        texture_maps=texture_maps or [],
        texture_resolution=texture_resolution,
    )
