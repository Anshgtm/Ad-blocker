import shutil
import tempfile
import time
import unittest
from pathlib import Path
from PIL import Image
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app
from app.postprocessing.pipeline import run_postprocessing_pipeline


class TestPostProcessingPhase5(unittest.TestCase):
    def test_postprocess_real_sample_glb_produces_metadata_and_thumbnail(self) -> None:
        repo_root = Path(__file__).resolve().parents[3]
        sample_glb = repo_root / "apps" / "web" / "public" / "samples" / "cyber-coupe-concept.glb"
        self.assertTrue(sample_glb.exists(), f"Sample GLB missing: {sample_glb}")

        work_dir = Path(tempfile.mkdtemp(prefix="meshforge_pp_test_"))
        try:
            res = run_postprocessing_pipeline(
                raw_mesh_path=sample_glb,
                work_dir=work_dir,
                requested_format="glb",
                texture_maps=["baseColor", "roughness"],
            )
            self.assertTrue(res.optimized_glb_path.exists())
            self.assertGreater(res.polygon_count or 0, 100)
            self.assertGreater(res.vertex_count or 0, 100)
            self.assertIsNotNone(res.bounding_box)
            self.assertIn("glb", res.supported_formats)
            self.assertIsNotNone(res.thumbnail_path)
            self.assertTrue(res.thumbnail_path.exists())
            with Image.open(res.thumbnail_path) as thumb:
                self.assertEqual(thumb.size, (512, 512))
                self.assertEqual(thumb.format, "PNG")
        finally:
            shutil.rmtree(work_dir, ignore_errors=True)

    def test_corrupted_glb_is_rejected(self) -> None:
        work_dir = Path(tempfile.mkdtemp(prefix="meshforge_pp_bad_"))
        try:
            bad_file = work_dir / "broken.glb"
            bad_file.write_bytes(b"not-a-real-glb")
            with self.assertRaises(ValueError):
                run_postprocessing_pipeline(raw_mesh_path=bad_file, work_dir=work_dir)
        finally:
            shutil.rmtree(work_dir, ignore_errors=True)

    def test_async_job_populates_postprocessed_metadata_and_thumbnail(self) -> None:
        settings = get_settings()
        prev = settings.ai_enable_mock_provider
        settings.ai_enable_mock_provider = True
        repo_root = Path(__file__).resolve().parents[3]
        try:
            with TestClient(app) as client:
                resp = client.post(
                    "/internal/generate/text",
                    headers={"X-Internal-Secret": settings.internal_ai_service_secret},
                    json={
                        "job_id": "pp-job-1",
                        "provider": "dev-mock",
                        "quality": "standard",
                        "output_format": "glb",
                        "prompt": "orbital drone core",
                    },
                )
                self.assertEqual(resp.status_code, 202)
                payload = None
                for _ in range(50):
                    poll = client.get(
                        "/internal/jobs/pp-job-1",
                        headers={"X-Internal-Secret": settings.internal_ai_service_secret},
                    )
                    payload = poll.json()
                    if payload["status"] in ("completed", "failed", "cancelled"):
                        break
                    time.sleep(0.1)

                self.assertIsNotNone(payload)
                self.assertEqual(payload["status"], "completed")
                result = payload["result"]
                self.assertGreater(result["polygon_count"], 0)
                self.assertGreater(result["vertex_count"], 0)
                self.assertIsNotNone(result["bounding_box"])
                self.assertIsNotNone(result["thumbnail_key"])
                self.assertIsNotNone(result["original_file_key"])
                self.assertIn("glb", result["exports"])
        finally:
            settings.ai_enable_mock_provider = prev
            shutil.rmtree(repo_root / ".local-storage" / "models" / "pp-job-1", ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
