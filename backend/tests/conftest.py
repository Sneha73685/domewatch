import io
import os
import threading
import time
from contextlib import contextmanager
from pathlib import Path

# Never let Ultralytics make network calls during tests.
os.environ.setdefault("YOLO_OFFLINE", "1")

import cv2  # noqa: E402
import numpy as np  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from PIL import Image  # noqa: E402

from domewatch_api.config import EXPECTED_MODEL_SHA256, Settings  # noqa: E402
from domewatch_api.detector import Detection, InferenceResult  # noqa: E402
from domewatch_api.main import create_app  # noqa: E402


class FakeDetector:
    """Stands in for the YOLO detector: one UAV box in the image centre."""

    device = "cpu"
    imgsz = 640
    class_names = {0: "UAV"}
    checkpoint_sha256 = EXPECTED_MODEL_SHA256
    parameter_count = 11_126_745
    ultralytics_version = "8.4.120"
    checkpoint_ultralytics_version = "8.4.120"

    def __init__(self, delay: float = 0.0):
        self.delay = delay
        self.calls: list[dict] = []
        self._lock = threading.Lock()

    def predict(self, image: np.ndarray, conf: float, iou: float) -> InferenceResult:
        with self._lock:
            self.calls.append({"shape": image.shape, "conf": conf, "iou": iou})
            if self.delay:
                time.sleep(self.delay)
        h, w = image.shape[:2]
        return InferenceResult(
            detections=[Detection(x1=w * 0.25, y1=h * 0.25, x2=w * 0.75, y2=h * 0.75,
                                  confidence=0.9, class_id=0, class_name="UAV")],
            inference_ms=12.5,
            image_width=w,
            image_height=h,
        )


@contextmanager
def make_client(detector=None, error: Exception | None = None, **settings_overrides):
    settings = Settings(**settings_overrides)

    def loader(_settings):
        if error is not None:
            raise error
        return detector

    with TestClient(create_app(settings, loader=loader)) as client:
        yield client


@pytest.fixture
def fake_detector():
    return FakeDetector()


@pytest.fixture
def client(fake_detector):
    with make_client(fake_detector) as c:
        yield c


def encode_image(fmt: str, size=(64, 48), color=(255, 0, 0)) -> bytes:
    """Solid-colour image (RGB colour) encoded as PNG, JPEG or GIF."""
    buf = io.BytesIO()
    Image.new("RGB", size, color).save(buf, format=fmt)
    return buf.getvalue()


def write_video(path: Path, n_frames: int, fps: float = 10.0, size=(64, 48)) -> Path:
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"mp4v"), fps, size)
    assert writer.isOpened(), "OpenCV could not create a test video"
    for i in range(n_frames):
        frame = np.full((size[1], size[0], 3), (i * 10) % 256, dtype=np.uint8)
        writer.write(frame)
    writer.release()
    return path
