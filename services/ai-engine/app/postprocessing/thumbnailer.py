from __future__ import annotations

import json
import math
import struct
from pathlib import Path
from typing import List, Optional, Tuple
from PIL import Image, ImageDraw


def _extract_triangles_for_preview(glb_path: Path) -> List[Tuple[Tuple[float, float, float], ...]]:
    try:
        import trimesh  # type: ignore

        loaded = trimesh.load(str(glb_path), force="mesh")
        if hasattr(loaded, "triangles"):
            tris = loaded.triangles
            step = max(1, len(tris) // 2500)
            return [tuple(tuple(float(c) for c in v) for v in tri) for tri in tris[::step]]
    except Exception:
        pass

    # Pure-Python GLB fallback reader
    data = glb_path.read_bytes()
    if len(data) < 20:
        return []
    json_len, _ = struct.unpack("<II", data[12:20])
    gltf = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    bin_offset = 20 + json_len + 8
    bin_data = data[bin_offset:]
    accessors = gltf.get("accessors", [])
    views = gltf.get("bufferViews", [])
    meshes = gltf.get("meshes", [])
    if not meshes:
        return []

    tris: List[Tuple[Tuple[float, float, float], ...]] = []
    for mesh in meshes:
        for prim in mesh.get("primitives", []):
            pos_id = prim.get("attributes", {}).get("POSITION")
            idx_id = prim.get("indices")
            if pos_id is None or idx_id is None:
                continue
            pos_acc = accessors[pos_id]
            idx_acc = accessors[idx_id]
            pos_bv = views[pos_acc["bufferView"]]
            idx_bv = views[idx_acc["bufferView"]]

            pos_start = pos_bv.get("byteOffset", 0) + pos_acc.get("byteOffset", 0)
            verts = [
                struct.unpack_from("<3f", bin_data, pos_start + i * 12)
                for i in range(pos_acc["count"])
            ]

            idx_start = idx_bv.get("byteOffset", 0) + idx_acc.get("byteOffset", 0)
            fmt = "<H" if idx_acc["componentType"] == 5123 else "<I"
            stride = 2 if idx_acc["componentType"] == 5123 else 4
            indices = [
                struct.unpack_from(fmt, bin_data, idx_start + i * stride)[0]
                for i in range(idx_acc["count"])
            ]

            for i in range(0, len(indices) - 2, 3):
                tris.append((verts[indices[i]], verts[indices[i + 1]], verts[indices[i + 2]]))
    return tris


def render_software_thumbnail(glb_path: Path, out_path: Path, size: int = 512) -> Optional[Path]:
    """
    Render a clean isometric shaded PNG thumbnail using pure Python + Pillow
    when headless OpenGL/Blender rendering is unavailable.
    """
    tris = _extract_triangles_for_preview(glb_path)
    if not tris:
        return None

    img = Image.new("RGBA", (size, size), (12, 12, 15, 255))
    draw = ImageDraw.Draw(img)

    yaw = math.radians(35.0)
    pitch = math.radians(24.0)
    cy, sy = math.cos(yaw), math.sin(yaw)
    cp, sp = math.cos(pitch), math.sin(pitch)

    def project(pt: Tuple[float, float, float]) -> Tuple[float, float, float]:
        x, y, z = pt
        rx = x * cy - z * sy
        rz = x * sy + z * cy
        ry = y * cp - rz * sp
        depth = y * sp + rz * cp
        return rx, ry, depth

    projected = []
    min_x = float("inf")
    max_x = float("-inf")
    min_y = float("inf")
    max_y = float("-inf")

    for a, b, c in tris:
        pa, pb, pc = project(a), project(b), project(c)
        for px, py, _ in (pa, pb, pc):
            min_x = min(min_x, px)
            max_x = max(max_x, px)
            min_y = min(min_y, py)
            max_y = max(max_y, py)
        avg_depth = (pa[2] + pb[2] + pc[2]) / 3.0
        # Compute simple directional shade from projected face normal
        ux, uy, uz = pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]
        vx, vy, vz = pc[0] - pa[0], pc[1] - pa[1], pc[2] - pa[2]
        nx = uy * vz - uz * vy
        ny = uz * vx - ux * vz
        nz = ux * vy - uy * vx
        n_len = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        shade = max(0.25, min(1.0, 0.45 + 0.55 * abs(nz / n_len)))
        projected.append((avg_depth, pa, pb, pc, shade))

    span = max(max_x - min_x, max_y - min_y, 1e-4)
    scale = (size * 0.72) / span
    cx = (min_x + max_x) / 2.0
    cy_mid = (min_y + max_y) / 2.0

    projected.sort(key=lambda item: item[0])
    for _, pa, pb, pc, shade in projected:
        pts = [
            (size / 2.0 + (p[0] - cx) * scale, size / 2.0 - (p[1] - cy_mid) * scale)
            for p in (pa, pb, pc)
        ]
        r = int(32 * shade)
        g = int(190 * shade)
        b_col = int(140 * shade)
        draw.polygon(pts, fill=(r, g, b_col, 255), outline=(18, 85, 65, 255))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, format="PNG")
    return out_path
