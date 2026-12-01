"""Detector, configuration and media tests that need no model weights."""
import threading
import time
from pathlib import Path

import numpy as np
import pytest
from conftest import encode_image

from domewatch_api.config import (
    DEFAULT_MODEL_PATH,
    EXPECTED_MODEL_SHA256,
    VALID_DEVICES,
    Settings,
    load_settings,
)
from domewatch_api.detector import Detector, ModelUnavailableError, load_detector, resolve_device, sha256_file
from domewatch_api.media import decode_image

# --- configuration ---------------------------------------------------------


def test_default_settings():
    s = load_settings({})
    assert s.model_path == DEFAULT_MODEL_PATH
    assert s.expected_sha256 == EXPECTED_MODEL_SHA256
    assert s.device_preference == ("mps", "cuda", "cpu")
    assert s.cors_origins == ("http://localhost:8080", "http://127.0.0.1:8080")
    assert (s.imgsz, s.default_conf, s.default_iou) == (640, 0.25, 0.7)


def test_settings_from_environment(tmp_path):
    s = load_settings({
        "DOMEWATCH_MODEL_PATH": str(tmp_path / "m.pt"),
        "DOMEWATCH_DEVICE": "CPU",
        "DOMEWATCH_CORS_ORIGINS": "http://a.test, http://b.test",
    })
    assert s.model_path == tmp_path / "m.pt"
    assert s.device_preference == ("cpu",)
    assert s.cors_origins == ("http://a.test", "http://b.test")


@pytest.mark.parametrize("value", ["gpu", "cpu,tpu", ","])
def test_invalid_device_is_rejected(value):
    with pytest.raises(ValueError, match="DOMEWATCH_DEVICE"):
        load_settings({"DOMEWATCH_DEVICE": value})


# --- checkpoint verification -----------------------------------------------

def test_missing_checkpoint_is_unavailable(tmp_path):
    with pytest.raises(ModelUnavailableError, match="Checkpoint not found"):
        load_detector(Settings(model_path=tmp_path / "best.pt"))


def test_wrong_hash_is_unavailable(tmp_path):
    fake = tmp_path / "best.pt"
    fake.write_bytes(b"not the trained checkpoint")
    with pytest.raises(ModelUnavailableError, match="Refusing to serve an unverified model") as exc:
        load_detector(Settings(model_path=fake))
    assert sha256_file(fake) in str(exc.value)
    assert EXPECTED_MODEL_SHA256 in str(exc.value)


def test_sha256_file(tmp_path):
    f = tmp_path / "x"
    f.write_bytes(b"abc")
    assert sha256_file(f) == "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"


def test_resolve_device():
    assert resolve_device(("cpu",)) == "cpu"
    assert resolve_device(VALID_DEVICES) in VALID_DEVICES
    # Research behaviour: CPU is the last resort even if not listed.
    assert resolve_device(("cuda",)) in ("cuda", "cpu")


# --- Detector wrapper with an Ultralytics-shaped fake model -------------------

class _Box:
    def __init__(self, xyxy, conf, cls):
        self.xyxy = np.array([xyxy], dtype=np.float32)
        self.conf = np.array([conf], dtype=np.float32)
        self.cls = np.array([cls], dtype=np.float32)


class _Result:
    def __init__(self, shape, boxes):
        self.orig_shape = shape
        self.boxes = boxes


class FakeYOLO:
    names = {0: "UAV"}

    def __init__(self, delay=0.0):
        self.delay = delay
        self.kwargs = []
        self.active = 0
        self.max_active = 0
        self._count_lock = threading.Lock()

    def predict(self, **kwargs):
        with self._count_lock:
            self.active += 1
            self.max_active = max(self.max_active, self.active)
        time.sleep(self.delay)
        with self._count_lock:
            self.active -= 1
        self.kwargs.append(kwargs)
        h, w = kwargs["source"].shape[:2]
        return [_Result((h, w), [_Box([1.5, 2.5, 30.0, 20.0], 0.875, 0), _Box([0, 0, 5, 5], 0.3, 7)])]


def test_detector_calls_model_like_research_wrapper():
    model = FakeYOLO()
    det = Detector(model, device="cpu", imgsz=640)
    image = np.zeros((48, 64, 3), dtype=np.uint8)
    result = det.predict(image, conf=0.25, iou=0.7)

    [kwargs] = model.kwargs
    assert kwargs["source"] is image
    assert {k: v for k, v in kwargs.items() if k != "source"} == {
        "imgsz": 640, "conf": 0.25, "iou": 0.7, "device": "cpu", "verbose": False,
    }
    assert (result.image_width, result.image_height) == (64, 48)
    assert result.inference_ms >= 0
    first, unknown = result.detections
    assert (first.x1, first.y1, first.x2, first.y2) == (1.5, 2.5, 30.0, 20.0)
    assert first.confidence == pytest.approx(0.875)
    assert (first.class_id, first.class_name) == (0, "UAV")
    assert (unknown.class_id, unknown.class_name) == (7, "7")


def test_detector_serialises_concurrent_predictions():
    model = FakeYOLO(delay=0.05)
    det = Detector(model, device="cpu", imgsz=640)
    image = np.zeros((8, 8, 3), dtype=np.uint8)
    threads = [threading.Thread(target=det.predict, args=(image, 0.25, 0.7)) for _ in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(model.kwargs) == 6
    assert model.max_active == 1


# --- image decoding ----------------------------------------------------------

@pytest.mark.parametrize("fmt", ["PNG", "GIF"])
def test_decode_image_returns_bgr(fmt):
    img = decode_image(encode_image(fmt, size=(5, 4), color=(255, 0, 0)))
    assert img.shape == (4, 5, 3) and img.dtype == np.uint8
    assert img[0, 0].tolist() == [0, 0, 255]  # red in BGR order


def test_decode_jpeg():
    img = decode_image(encode_image("JPEG", size=(16, 16), color=(0, 0, 255)))
    assert img.shape == (16, 16, 3)
    b, g, r = img[8, 8].tolist()
    assert b > 200 and g < 50 and r < 50


@pytest.mark.parametrize("data", [b"", b"\x00" * 100, b"GIF89a broken"])
def test_decode_image_rejects_garbage(data):
    assert decode_image(data) is None


def test_default_model_path_is_inside_backend():
    assert DEFAULT_MODEL_PATH == Path(__file__).resolve().parents[1] / "models" / "best.pt"
