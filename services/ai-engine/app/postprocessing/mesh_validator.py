from __future__ import annotations

import json
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


@dataclass
class MeshValidationSummary:
    polygon_count: int
    vertex_count: int
    bounding_box: Dict[str, List[float]]
    is_watertight: Optional[bool]
    has_textures: bool
    has_pbr: bool
    texture_maps: List[str]


def _inspect_glb_bytes_fallback(glb_path: Path) -> MeshValidationSummary:
    """Parse glTF 2.0 binary JSON chunk directly when trimesh is not installed."""
    data = glb_path.read_bytes()
    if len(data) < 20:
        raise ValueError("GLB file is too small to be valid")
    magic, version, _total_len = struct.unpack("<III", data[:12])
    if magic != 0x46546C67 or version != 2:
        raise ValueError("Invalid GLB magic header or unsupported glTF version")

    json_len, chunk_type = struct.unpack("<II", data[12:20])
    if chunk_type != 0x4E4F534A:
        raise ValueError("Missing GLB JSON chunk")

    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    accessors = gltf.get("accessors", [])
    meshes = gltf.get("meshes", [])
    materials = gltf.get("materials", [])

    if not meshes:
        raise ValueError("GLB contains no meshes")

    total_tris = 0
    total_verts = 0
    mins = [float("inf"), float("inf"), float("inf")]
    maxs = [float("-inf"), float("-inf"), float("-inf")]

    for mesh in meshes:
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            pos_idx = attrs.get("POSITION")
            if pos_idx is not None and pos_idx < len(accessors):
                pos_acc = accessors[pos_idx]
                v_count = int(pos_acc.get("count", 0))
                total_verts += v_count
                if "min" in pos_acc and "max" in pos_acc:
                    for i in range(3):
                        mins[i] = min(mins[i], float(pos_acc["min"][i]))
                        maxs[i] = max(maxs[i], float(pos_acc["max"][i]))
                idx_acc_id = prim.get("indices")
                if idx_acc_id is not None and idx_acc_id < len(accessors):
                    total_tris += int(accessors[idx_acc_id].get("count", 0)) // 3
                else:
                    total_tris += v_count // 3

    if mins[0] == float("inf"):
        mins = [0.0, 0.0, 0.0]
        maxs = [0.0, 0.0, 0.0]

    dims = [round(maxs[i] - mins[i], 4) for i in range(3)]
    maps: List[str] = []
    has_textures = False
    has_pbr = False
    for mat in materials:
        pbr = mat.get("pbrMetallicRoughness", {})
        if pbr:
            has_pbr = True
            if "baseColorTexture" in pbr and "baseColor" not in maps:
                maps.append("baseColor")
                has_textures = True
            if "metallicRoughnessTexture" in pbr and "metallicRoughness" not in maps:
                maps.extend(["metallic", "roughness"])
                has_textures = True
        if "normalTexture" in mat and "normal" not in maps:
            maps.append("normal")
            has_textures = True

    return MeshValidationSummary(
        polygon_count=total_tris,
        vertex_count=total_verts,
        bounding_box={
            "min": [round(x, 4) for x in mins],
            "max": [round(x, 4) for x in maxs],
            "dimensions": dims,
        },
        is_watertight=None,
        has_textures=has_textures,
        has_pbr=has_pbr,
        texture_maps=list(dict.fromkeys(maps)),
    )


def validate_clean_and_normalize_mesh(
    raw_mesh_path: Path,
    work_dir: Path,
    target_extent: float = 2.0,
) -> Tuple[Path, MeshValidationSummary]:
    """
    Validate geometry, remove degenerate/duplicate faces safely, fix normals,
    center X/Z at origin with base on Y=0, normalize scale, and preserve materials.
    """
    if not raw_mesh_path.exists() or raw_mesh_path.stat().st_size == 0:
        raise ValueError("Generated raw mesh file is missing or empty")

    try:
        import numpy as np
        import trimesh  # type: ignore
    except ImportError:
        # Lightweight runtime without trimesh: validate GLB structure cleanly
        if raw_mesh_path.suffix.lower() != ".glb":
            raise RuntimeError("trimesh is required to convert non-GLB meshes")
        summary = _inspect_glb_bytes_fallback(raw_mesh_path)
        out_path = work_dir / "normalized.glb"
        out_path.write_bytes(raw_mesh_path.read_bytes())
        return out_path, summary

    loaded = trimesh.load(str(raw_mesh_path), force=None)
    if isinstance(loaded, trimesh.Scene):
        geometries = list(loaded.geometry.values())
        if not geometries:
            raise ValueError("Loaded 3D scene contains no geometry")
        scene = loaded
    elif isinstance(loaded, trimesh.Trimesh):
        scene = trimesh.Scene([loaded])
    else:
        raise ValueError(f"Unsupported mesh object type: {type(loaded)}")

    total_tris = 0
    total_verts = 0
    all_watertight = True
    detected_maps: List[str] = []
    has_textures = False
    has_pbr = False

    # Compute combined scene bounds before normalization
    bounds = scene.bounds
    if bounds is None:
        raise ValueError("Mesh has invalid empty bounds")
    bmin, bmax = bounds[0], bounds[1]
    size = bmax - bmin
    max_dim = float(max(size[0], size[1], size[2], 1e-5))
    scale = target_extent / max_dim
    cx = float((bmin[0] + bmax[0]) / 2.0)
    cz = float((bmin[2] + bmax[2]) / 2.0)
    min_y = float(bmin[1])

    transform = np.eye(4, dtype=float)
    transform[0, 0] = scale
    transform[1, 1] = scale
    transform[2, 2] = scale
    transform[0, 3] = -cx * scale
    transform[1, 3] = -min_y * scale
    transform[2, 3] = -cz * scale

    for geom_name, geom in scene.geometry.items():
        if not isinstance(geom, trimesh.Trimesh):
            continue
        if len(geom.faces) == 0 or len(geom.vertices) == 0:
            raise ValueError(f"Geometry '{geom_name}' has zero vertices or faces")

        # Remove degenerate/duplicate faces and unreferenced vertices safely
        geom.update_faces(geom.nondegenerate_faces())
        geom.update_faces(geom.unique_faces())
        geom.remove_unreferenced_vertices()
        if np.isnan(geom.vertices).any() or np.isinf(geom.vertices).any():
            raise ValueError(f"Geometry '{geom_name}' contains NaN or Inf vertices")

        geom.apply_transform(transform)
        geom.fix_normals()

        total_tris += int(len(geom.faces))
        total_verts += int(len(geom.vertices))
        if not geom.is_watertight:
            all_watertight = False

        visual = getattr(geom, "visual", None)
        material = getattr(visual, "material", None)
        if material is not None:
            has_pbr = True
            if getattr(material, "baseColorTexture", None) is not None:
                has_textures = True
                detected_maps.append("baseColor")
            if getattr(material, "metallicRoughnessTexture", None) is not None:
                has_textures = True
                detected_maps.extend(["metallic", "roughness"])
            if getattr(material, "normalTexture", None) is not None:
                has_textures = True
                detected_maps.append("normal")

    norm_bounds = scene.bounds
    nb_min = [round(float(v), 4) for v in norm_bounds[0]]
    nb_max = [round(float(v), 4) for v in norm_bounds[1]]
    nb_dims = [round(nb_max[i] - nb_min[i], 4) for i in range(3)]

    out_path = work_dir / "normalized.glb"
    out_path.write_bytes(scene.export(file_type="glb"))

    summary = MeshValidationSummary(
        polygon_count=total_tris,
        vertex_count=total_verts,
        bounding_box={"min": nb_min, "max": nb_max, "dimensions": nb_dims},
        is_watertight=all_watertight,
        has_textures=has_textures,
        has_pbr=has_pbr,
        texture_maps=list(dict.fromkeys(detected_maps)),
    )
    return out_path, summary
