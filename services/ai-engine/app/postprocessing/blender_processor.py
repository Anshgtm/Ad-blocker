from __future__ import annotations

from pathlib import Path
from typing import Optional


def process_with_blender_bpy(
    glb_path: Path,
    work_dir: Path,
    polygon_count: int,
    export_gltf: bool = False,
    export_obj: bool = False,
    render_thumbnail: bool = True,
    max_target_polygons: int = 150_000,
) -> dict:
    """
    Optional Blender Python API (bpy) post-processor.
    Preserves UV maps & PBR shader nodes during decimation, exports glTF/OBJ,
    and renders a headless studio thumbnail when `bpy` is installed.
    """
    result: dict = {
        "used_bpy": False,
        "glb_path": glb_path,
        "gltf_path": None,
        "obj_path": None,
        "thumbnail_path": None,
    }

    try:
        import bpy  # type: ignore
    except ImportError:
        return result

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))

    mesh_objects = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not mesh_objects:
        return result

    if polygon_count > max_target_polygons:
        ratio = max(0.15, min(1.0, max_target_polygons / float(polygon_count)))
        for obj in mesh_objects:
            bpy.context.view_layer.objects.active = obj
            dec = obj.modifiers.new(name="MeshForgeDecimate", type="DECIMATE")
            dec.ratio = ratio
            bpy.ops.object.modifier_apply(modifier=dec.name)

    opt_glb = work_dir / "blender_optimized.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(opt_glb),
        export_format="GLB",
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    if opt_glb.exists() and opt_glb.stat().st_size > 0:
        result["glb_path"] = opt_glb

    if export_gltf:
        out_gltf = work_dir / "model.gltf"
        bpy.ops.export_scene.gltf(
            filepath=str(out_gltf),
            export_format="GLTF_EMBEDDED",
            export_apply=True,
        )
        if out_gltf.exists() and out_gltf.stat().st_size > 0:
            result["gltf_path"] = out_gltf

    if export_obj:
        out_obj = work_dir / "model.obj"
        bpy.ops.wm.obj_export(filepath=str(out_obj))
        if out_obj.exists() and out_obj.stat().st_size > 0:
            result["obj_path"] = out_obj

    if render_thumbnail:
        thumb_path: Optional[Path] = work_dir / "thumbnail.png"
        try:
            scene = bpy.context.scene
            scene.render.engine = "BLENDER_EEVEE_NEXT" if hasattr(bpy.types, "ShaderNode") else "CYCLES"
            scene.render.resolution_x = 512
            scene.render.resolution_y = 512
            scene.render.image_settings.file_format = "PNG"
            scene.render.filepath = str(thumb_path)

            cam_data = bpy.data.cameras.new("ThumbCam")
            cam_obj = bpy.data.objects.new("ThumbCam", cam_data)
            scene.collection.objects.link(cam_obj)
            cam_obj.location = (3.0, -3.0, 2.2)
            cam_obj.rotation_euler = (1.1, 0.0, 0.78)
            scene.camera = cam_obj

            light_data = bpy.data.lights.new("ThumbKey", type="SUN")
            light_data.energy = 3.0
            light_obj = bpy.data.objects.new("ThumbKey", light_data)
            scene.collection.objects.link(light_obj)
            light_obj.location = (4.0, -2.0, 5.0)

            bpy.ops.render.render(write_still=True)
            if thumb_path.exists() and thumb_path.stat().st_size > 0:
                result["thumbnail_path"] = thumb_path
        except Exception:
            result["thumbnail_path"] = None

    result["used_bpy"] = True
    return result
