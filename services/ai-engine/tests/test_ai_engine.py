import io
import shutil
import time
import unittest
from pathlib import Path
from PIL import Image
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app, assert_production_safety
from app.preprocessing.image_prep import preprocess_reference_image


class TestAiEnginePhase4(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)
        self.secret = get_settings().internal_ai_service_secret

    def test_health_reports_gpu_and_real_provider_availability(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["success"])
        self.assertEqual(data["service"], "ai-engine")
        self.assertIn("gpu", data)
        providers = {p["id"]: p for p in data["providers"]}
        self.assertIn("trellis2", providers)
        self.assertIn("hunyuan21", providers)
        self.assertIn("triposr", providers)
        # TRELLIS.2 must never falsely claim availability on <24GB VRAM / unmounted runtime
        if data["gpu"]["total_vram_gb"] < 22.0:
            self.assertFalse(providers["trellis2"]["available"])
            self.assertIsNotNone(providers["trellis2"]["unavailableReason"])

    def test_internal_endpoints_reject_unauthorized_requests(self) -> None:
        r1 = self.client.post(
            "/internal/generate/text",
            json={"job_id": "j1", "provider": "trellis-text", "prompt": "futuristic sports car"},
        )
        self.assertEqual(r1.status_code, 401)

        r2 = self.client.get("/internal/jobs/j1")
        self.assertEqual(r2.status_code, 401)

    def test_unavailable_provider_cannot_be_faked(self) -> None:
        resp = self.client.post(
            "/internal/generate/image",
            headers={"X-Internal-Secret": self.secret},
            json={
                "job_id": "test-unavail",
                "provider": "trellis2",
                "image_key": "uploads/u1/sample.png",
            },
        )
        # On machines without >=24GB VRAM / mounted TRELLIS.2 worker, must reject cleanly with 400
        health_providers = {
            p["id"]: p for p in self.client.get("/health").json()["providers"]
        }
        if not health_providers["trellis2"]["available"]:
            self.assertEqual(resp.status_code, 400)

    def test_preprocessing_validates_and_square_pads_image(self) -> None:
        buf = io.BytesIO()
        Image.new("RGB", (320, 200), (40, 120, 200)).save(buf, format="PNG")
        out_bytes, meta = preprocess_reference_image(
            buf.getvalue(), remove_background=False, target_size=512
        )
        self.assertEqual(meta["original_width"], 320)
        self.assertEqual(meta["original_height"], 200)
        self.assertEqual(meta["processed_size"], 512)
        with Image.open(io.BytesIO(out_bytes)) as out_img:
            self.assertEqual(out_img.size, (512, 512))

    def test_dev_mock_provider_pipeline_when_explicitly_enabled(self) -> None:
        settings = get_settings()
        prev = settings.ai_enable_mock_provider
        settings.ai_enable_mock_provider = True
        try:
            with TestClient(app) as client:
                resp = client.post(
                    "/internal/generate/text",
                    headers={"X-Internal-Secret": self.secret},
                    json={
                        "job_id": "mock-job-1",
                        "provider": "dev-mock",
                        "quality": "draft",
                        "output_format": "glb",
                        "prompt": "futuristic sports car concept",
                    },
                )
                self.assertEqual(resp.status_code, 202)
                # Wait briefly for async task completion
                status_payload = None
                for _ in range(50):
                    poll = client.get(
                        "/internal/jobs/mock-job-1",
                        headers={"X-Internal-Secret": self.secret},
                    )
                    self.assertEqual(poll.status_code, 200)
                    status_payload = poll.json()
                    if status_payload["status"] in ("completed", "failed", "cancelled"):
                        break
                    time.sleep(0.1)

                self.assertIsNotNone(status_payload)
                self.assertEqual(status_payload["status"], "completed", msg=str(status_payload))
                self.assertTrue(status_payload["is_mock"])
                self.assertGreater(status_payload["result"]["file_size"], 100)
        finally:
            settings.ai_enable_mock_provider = prev
            repo_root = Path(__file__).resolve().parents[3]
            shutil.rmtree(repo_root / ".local-storage" / "models" / "mock-job-1", ignore_errors=True)

    def test_production_safety_rejects_mock_and_default_secret(self) -> None:
        settings = get_settings()
        prev_env = settings.ai_env
        prev_mock = settings.ai_enable_mock_provider
        try:
            settings.ai_env = "production"
            settings.ai_enable_mock_provider = True
            with self.assertRaises(RuntimeError):
                assert_production_safety()
            settings.ai_enable_mock_provider = False
            with self.assertRaises(RuntimeError):
                assert_production_safety()
        finally:
            settings.ai_env = prev_env
            settings.ai_enable_mock_provider = prev_mock


if __name__ == "__main__":
    unittest.main()
