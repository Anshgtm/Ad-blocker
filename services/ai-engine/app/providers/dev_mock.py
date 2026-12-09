from __future__ import annotations

import json
import math
import struct
from app.core.config import get_settings
from app.providers.base import BaseModelProvider, InferenceContext, RawInferenceOutput
from app.schemas.jobs import ProviderCapabilities


def _build_minimal_glb_bytes() -> bytes:
    """Pure-Python glTF 2.0 binary cube fixture fallback if trimesh is absent."""
    positions = [
        (-0.5, -0.5, 0.5), (0.5, -0.5, 0.5), (0.5, 0.5, 0.5), (-0.5, 0.5, 0.5),
        (-0.5, -0.5, -0.5), (0.5, -0.5, -0.5), (0.5, 0.5, -0.5), (-0.5, 0.5, -0.5),
    ]
    normals = [(0.0, 0.0, 1.0)] * 4 + [(0.0, 0.0, -1.0)] * 4
    indices = [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6]

    pos_bytes = b"".join(struct.pack("<3f", *p) for p in positions)
    norm_bytes = b"".join(struct.pack("<3f", *n) for n in normals)
    idx_bytes = b"".join(struct.pack("<I", i) for i in indices)

    bin_chunk = bytearray()
    pos_off = 0
    bin_chunk.extend(pos_bytes)
    norm_off = len(bin_chunk)
    bin_chunk.extend(norm_bytes)
    idx_off = len(bin_chunk)
    bin_chunk.extend(idx_bytes)
    while len(bin_chunk) % 4 != 0:
        bin_chunk.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "MeshForge Dev Fixture"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}],
        "meshes": [
            {
                "primitives": [
                    {
                        "attributes": {"POSITION": 0, "NORMAL": 1},
                        "indices": 2,
                        "material": 0,
                    }
                ]
            }
        ],
        "materials": [
            {
                "pbrMetallicRoughness": {
                    "baseColorFactor": [0.09, 0.72, 0.51, 1.0],
                    "metallicFactor": 0.4,
                    "roughnessFactor": 0.35,
                }
            }
        ],
        "accessors": [
            {
                "bufferView": 0,
                "componentType": 5126,
                "count": len(positions),
                "type": "VEC3",
                "min": [-0.5, -0.5, -0.5],
                "max": [0.5, 0.5, 0.5],
            },
            {"bufferView": 1, "componentType": 5126, "count": len(normals), "type": "VEC3"},
            {"bufferView": 2, "componentType": 5125, "count": len(indices), "type": "SCALAR"},
        ],
        "bufferViews": [
            {"buffer": 0, "byteOffset": pos_off, "byteLength": len(pos_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": norm_off, "byteLength": len(norm_bytes), "target": 34962},
            {"buffer": 0, "byteOffset": idx_off, "byteLength": len(idx_bytes), "target": 34963},
        ],
        "buffers": [{"byteLength": len(bin_chunk)}],
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunk)
    return (
        struct.pack("<III", 0x46546C67, 2, total_len)
        + struct.pack("<II", len(json_bytes), 0x4E4F534A)
        + json_bytes
        + struct.pack("<II", len(bin_chunk), 0x004E4942)
        + bytes(bin_chunk)
    )


class LocalDevMockProvider(BaseModelProvider):
    """
    Strictly isolated local development fixture adapter.
    Active ONLY when AI_ENABLE_MOCK_PROVIDER=true so non-GPU dev machines can test
    BullMQ, Socket.IO, post-processing, storage, and the Three.js viewer end-to-end.
    """

    provider_id = "dev-mock"

    def describe(self) -> ProviderCapabilities:
        settings = get_settings()
        enabled = bool(settings.ai_enable_mock_provider)
        return ProviderCapabilities(
            id=self.provider_id,
            name="Local Dev Fixture Adapter (Mock)",
            description="Development-only synthetic mesh fixture for pipeline integration testing (not real AI inference)",
            modes=["text-to-3d", "image-to-3d"],
            strategy="native",
            available=enabled,
            unavailableReason=None if enabled else "Disabled (set AI_ENABLE_MOCK_PROVIDER=true for local dev testing)",
            minVramGb=0,
            license="Internal Dev Fixture",
            licenseNotice="Synthetic test geometry only; never enabled in production.",
            supportsMultiView=False,
            supportedFormats=["glb", "gltf", "obj"],
            isMock=True,
        )

    def infer(self, ctx: InferenceContext) -> RawInferenceOutput:
        self.validate_input(ctx)
        ctx.report_progress("generating_dev_fixture_geometry", None)
        raw_path = ctx.work_dir / "dev_mock_raw.glb"

        try:
            import trimesh  # type: ignore

            base = trimesh.creation.icosphere(subdivisions=2, radius=0.8)
            ring = trimesh.creation.annulus(r_min=0.95, r_max=1.12, height=0.14, sections=32)
            ring.apply_transform(
                trimesh.transformations.rotation_matrix(math.radians(35), [1, 0, 0])
            )
            base.visual.face_colors = [24, 185, 130, 255]
            ring.visual.face_colors = [180, 185, 195, 255]
            scene = trimesh.Scene([base, ring])
            raw_path.write_bytes(scene.export(file_type="glb"))
        except ImportError:
            raw_path.write_bytes(_build_minimal_glb_bytes())

        return RawInferenceOutput(
            raw_mesh_path=raw_path,
            is_mock=True,
            texture_maps=["vertexColor"],
            texture_resolution=None,
        )
