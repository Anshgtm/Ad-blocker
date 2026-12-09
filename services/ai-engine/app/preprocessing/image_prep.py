from __future__ import annotations

import io
from typing import Any, Dict, Tuple
from PIL import Image, ImageOps


def preprocess_reference_image(
    raw_bytes: bytes,
    remove_background: bool = True,
    target_size: int = 1024,
) -> Tuple[bytes, Dict[str, Any]]:
    """
    Validate, orient, optionally strip background via rembg, and square-pad
    an input reference image into a clean PNG buffer for 3D reconstruction.
    """
    with Image.open(io.BytesIO(raw_bytes)) as opened:
        img = ImageOps.exif_transpose(opened).convert("RGBA")

    width, height = img.size
    if width < 128 or height < 128 or width > 4096 or height > 4096:
        raise ValueError(
            f"Image dimensions ({width}x{height}) must be between 128px and 4096px"
        )

    bg_removed = False
    rembg_note: str | None = None

    if remove_background:
        try:
            from rembg import remove  # type: ignore

            img_bytes_in = io.BytesIO()
            img.save(img_bytes_in, format="PNG")
            removed_bytes = remove(img_bytes_in.getvalue())
            img = Image.open(io.BytesIO(removed_bytes)).convert("RGBA")
            bg_removed = True
        except ImportError:
            rembg_note = "rembg not installed in current Python runtime; skipping segmentation"
        except Exception as exc:
            rembg_note = f"rembg segmentation skipped: {exc}"

    # Crop tight around non-transparent foreground if alpha exists, then center on square canvas
    alpha_bbox = img.getchannel("A").getbbox()
    if alpha_bbox:
        cropped = img.crop(alpha_bbox)
    else:
        cropped = img

    cw, ch = cropped.size
    max_side = max(cw, ch, 1)
    padded_side = int(max_side * 1.15)
    canvas = Image.new("RGBA", (padded_side, padded_side), (255, 255, 255, 0))
    offset_x = (padded_side - cw) // 2
    offset_y = (padded_side - ch) // 2
    canvas.paste(cropped, (offset_x, offset_y), cropped)

    resized = canvas.resize((target_size, target_size), Image.Resampling.LANCZOS)

    out_buf = io.BytesIO()
    resized.save(out_buf, format="PNG")

    meta: Dict[str, Any] = {
        "original_width": width,
        "original_height": height,
        "processed_size": target_size,
        "background_removed": bg_removed,
        "note": rembg_note,
    }
    return out_buf.getvalue(), meta
