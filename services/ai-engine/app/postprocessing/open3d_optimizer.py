from __future__ import annotations

from pathlib import Path


def optimize_with_open3d_if_needed(
    mesh_path: Path,
    work_dir: Path,
    polygon_count: int,
    has_uv_textures: bool,
    max_target_polygons: int = 150_000,
) -> Path:
    """
    Use Open3D quadric decimation only when polygon count exceeds interactive limits
    and no UV texture atlas would be damaged by topology decimation.
    """
    if polygon_count <= max_target_polygons or has_uv_textures:
        return mesh_path

    try:
        import open3d as o3d  # type: ignore
    except ImportError:
        return mesh_path

    o3d_mesh = o3d.io.read_triangle_mesh(str(mesh_path))
    if o3d_mesh.is_empty() or len(o3d_mesh.triangles) <= max_target_polygons:
        return mesh_path

    simplified = o3d_mesh.simplify_quadric_decimation(target_number_of_triangles=max_target_polygons)
    simplified.remove_degenerate_triangles()
    simplified.remove_duplicated_triangles()
    simplified.remove_unreferenced_vertices()
    simplified.compute_vertex_normals()

    out_path = work_dir / "open3d_optimized.glb"
    ok = o3d.io.write_triangle_mesh(str(out_path), simplified)
    if ok and out_path.exists() and out_path.stat().st_size > 0:
        return out_path
    return mesh_path
