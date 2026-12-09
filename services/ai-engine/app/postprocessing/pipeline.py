from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional
from app.postprocessing.blender_processor import process_with_blender_bpy
from app.postprocessing.mesh_validator import validate_clean_and_normalize_mesh
from app.postprocessing.open3d_optimizer import optimize_with_open3d_if_needed
from app.postprocessing.thumbnailer import render_software_thumbnail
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


def _try_export_obj_or_gltf_with_trimesh(
    glb_path: Path,
    work_dir: Path,
    want_obj: bool,
    want_gltf: bool,
) -> Dict[str, Path]:
    extra: Dict[str, Path] = {}
    if not want_obj and not want_gltf:
        return extra

    try:
        import trimesh  # type: ignore

        loaded = trimesh.load(str(glb_path), force=None)
        if want_obj:
            obj_path = work_dir / "model.obj"
            obj_data = loaded.export(file_type="obj")
            if isinstance(obj_data, bytes):
                obj_path.write_bytes(obj_data)
            else:
                obj_path.write_text(str(obj_data), encoding="utf-8")
            if obj_path.exists() and obj_path.stat().st_size > 0:
                extra["obj"] = obj_path
    except Exception:
        pass
    return extra


def run_postprocessing_pipeline(
    raw_mesh_path: Path,
    work_dir: Path,
    requested_format: ModelFormat = "glb",
    texture_maps: Optional[List[str]] = None,
    texture_resolution: Optional[str] = None,
) -> PostProcessResult:
    """
    Full 3D post-processing pipeline:
    1. Validate mesh & remove invalid geometry safely
    2. Fix normals, center at origin, normalize scale
    3. Optimize mesh (Open3D / Blender bpy when available & high-poly)
    4. Preserve PBR textures and export GLB (+ verified OBJ/GLTF if supported)
    5. Render studio PNG thumbnail and extract mesh metadata
    """
    normalized_glb, summary = validate_clean_and_normalize_mesh(raw_mesh_path, work_dir)

    combined_maps = list(dict.fromkeys((texture_maps or []) + summary.texture_maps))

    opt_glb = optimize_with_open3d_if_needed(
        normalized_glb,
        work_dir,
        polygon_count=summary.polygon_count,
        has_uv_textures=summary.has_textures,
    )

    bpy_res = process_with_blender_bpy(
        opt_glb,
        work_dir,
        polygon_count=summary.polygon_count,
        export_gltf=(requested_format == "gltf"),
        export_obj=(requested_format == "obj"),
        render_thumbnail=True,
    )

    final_glb: Path = bpy_res["glb_path"]
    exports: Dict[str, Path] = {"glb": final_glb}

    if bpy_res["gltf_path"]:
        exports["gltf"] = bpy_res["gltf_path"]
    if bpy_res["obj_path"]:
        exports["obj"] = bpy_res["obj_path"]
    elif requested_format == "obj":
        extra = _try_export_obj_or_gltf_with_trimesh(
            final_glb, work_dir, want_obj=True, want_gltf=False
        )
        exports.update(extra)

    supported_formats: List[ModelFormat] = [
        fmt for fmt in ("glb", "gltf", "obj") if fmt in exports
    ]  # type: ignore[misc]

    thumbnail_path: Optional[Path] = bpy_res["thumbnail_path"]
    if thumbnail_path is None:
        thumbnail_path = render_software_thumbnail(final_glb, work_dir / "thumbnail.png")

    return PostProcessResult(
        optimized_glb_path=final_glb,
        original_mesh_path=raw_mesh_path,
        exports=exports,
        supported_formats=supported_formats,
        thumbnail_path=thumbnail_path,
        polygon_count=summary.polygon_count,
        vertex_count=summary.vertex_count,
        bounding_box=summary.bounding_box,
        is_watertight=summary.is_watertight,
        texture_maps=combined_maps,
        texture_resolution=texture_resolution,
    )
