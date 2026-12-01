"""API contract tests with a fake detector (no model weights or torch needed)."""
import tempfile
import threading
import time

import pytest
from conftest import FakeDetector, encode_image, make_client, write_video

from domewatch_api.config import EXPECTED_MODEL_SHA256
from domewatch_api.detector import ModelUnavailableError

DETECTION_KEYS = {"x1", "y1", "x2", "y2", "confidence", "class_id", "class_name"}


def post_image(client, data: bytes, name="sky.png", mime="image/png", **params):
    return client.post("/api/detect/image", files={"file": (name, data, mime)}, params=params)


def post_video(client, data: bytes, name="clip.mp4", **params):
    return client.post("/api/detect/video", files={"file": (name, data, "video/mp4")}, params=params)


# --- health and model info -------------------------------------------------

def test_health_ok(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "model_loaded": True, "device": "cpu", "error": None}


def test_model_info_contract(client):
    res = client.get("/api/model")
    assert res.status_code == 200
    body = res.json()
    assert set(body) == {
        "architecture", "task", "classes", "input_size", "parameter_count", "checkpoint_file",
        "checkpoint_sha256", "ultralytics_version", "checkpoint_ultralytics_version", "device",
        "default_confidence", "default_iou",
    }
    assert body["architecture"] == "YOLOv8s"
    assert body["task"] == "detect"
    assert body["classes"] == {"0": "UAV"}
    assert body["input_size"] == 640
    assert body["checkpoint_file"] == "best.pt"
    assert body["checkpoint_sha256"] == EXPECTED_MODEL_SHA256
    assert body["default_confidence"] == 0.25
    assert body["default_iou"] == 0.7


# --- degraded mode ---------------------------------------------------------

@pytest.mark.parametrize("error", [
    ModelUnavailableError("Checkpoint not found at /x/best.pt."),
    RuntimeError("MPS backend failed"),
])
def test_degraded_mode_reports_reason_and_returns_503(error):
    with make_client(error=error) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json() == {
            "status": "degraded", "model_loaded": False, "device": None, "error": str(error),
        }

        for res in (
            client.get("/api/model"),
            post_image(client, encode_image("PNG")),
            post_video(client, b"not used"),
        ):
            assert res.status_code == 503
            assert res.json()["detail"] == f"Detection model unavailable: {error}"


# --- image detection -------------------------------------------------------

def test_image_detection_contract(client, fake_detector):
    res = post_image(client, encode_image("PNG", size=(64, 48)))
    assert res.status_code == 200
    body = res.json()
    assert set(body) == {
        "detections", "image_width", "image_height", "inference_ms",
        "confidence_threshold", "iou_threshold",
    }
    assert body["image_width"] == 64 and body["image_height"] == 48
    assert body["inference_ms"] == 12.5
    assert body["confidence_threshold"] == 0.25 and body["iou_threshold"] == 0.7
    [det] = body["detections"]
    assert set(det) == DETECTION_KEYS
    assert det == {"x1": 16.0, "y1": 12.0, "x2": 48.0, "y2": 36.0,
                   "confidence": 0.9, "class_id": 0, "class_name": "UAV"}
    assert fake_detector.calls == [{"shape": (48, 64, 3), "conf": 0.25, "iou": 0.7}]


def test_image_thresholds_are_passed_through(client, fake_detector):
    res = post_image(client, encode_image("PNG"), conf=0.5, iou=0.45)
    assert res.status_code == 200
    assert res.json()["confidence_threshold"] == 0.5
    assert fake_detector.calls[0]["conf"] == 0.5 and fake_detector.calls[0]["iou"] == 0.45


@pytest.mark.parametrize("params", [{"conf": 1.5}, {"conf": -0.1}, {"iou": 2}])
def test_image_rejects_out_of_range_thresholds(client, params):
    assert post_image(client, encode_image("PNG"), **params).status_code == 422


def test_image_requires_file(client):
    assert client.post("/api/detect/image").status_code == 422


@pytest.mark.parametrize("fmt,mime", [("PNG", "image/png"), ("JPEG", "image/jpeg"), ("GIF", "image/gif")])
def test_image_formats_decode(client, fake_detector, fmt, mime):
    res = post_image(client, encode_image(fmt, size=(40, 30)), name=f"x.{fmt.lower()}", mime=mime)
    assert res.status_code == 200
    assert fake_detector.calls[0]["shape"] == (30, 40, 3)


@pytest.mark.parametrize("data", [b"", b"definitely not an image", encode_image("PNG")[:40]])
def test_image_undecodable_returns_400(client, data):
    res = post_image(client, data)
    assert res.status_code == 400
    assert "Could not decode" in res.json()["detail"]


def test_image_over_size_limit_returns_413(fake_detector):
    with make_client(fake_detector, max_image_bytes=100) as client:
        res = post_image(client, encode_image("PNG", size=(200, 200), color=(1, 2, 3)) + b"\0" * 200)
    assert res.status_code == 413
    assert fake_detector.calls == []


def test_inference_does_not_block_event_loop():
    """A slow prediction runs in the thread pool; other requests are still served."""
    slow = FakeDetector(delay=1.0)
    with make_client(slow) as client:
        worker = threading.Thread(target=post_image, args=(client, encode_image("PNG")))
        worker.start()
        while not slow.calls:  # wait until the prediction is in progress
            time.sleep(0.01)
        start = time.perf_counter()
        assert client.get("/api/health").status_code == 200
        elapsed = time.perf_counter() - start
        worker.join()
    assert elapsed < 0.5


def test_cors_allows_console_origin_only(client):
    preflight = {"Access-Control-Request-Method": "POST"}
    ok = client.options("/api/detect/image", headers={"Origin": "http://localhost:8080", **preflight})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:8080"
    bad = client.options("/api/detect/image", headers={"Origin": "http://evil.test", **preflight})
    assert "access-control-allow-origin" not in bad.headers


# --- video detection -------------------------------------------------------

@pytest.fixture
def isolated_tmp(tmp_path, monkeypatch):
    """Route the backend's temporary files into a directory the test can inspect."""
    tmp_root = tmp_path / "tmp"
    tmp_root.mkdir()
    monkeypatch.setattr(tempfile, "tempdir", str(tmp_root))
    return tmp_root


def test_video_sampling_contract(tmp_path, isolated_tmp):
    detector = FakeDetector()
    video = write_video(tmp_path / "clip.mp4", n_frames=20, fps=10.0, size=(64, 48)).read_bytes()
    with make_client(detector, max_video_frames=5) as client:
        res = post_video(client, video)

    assert res.status_code == 200
    body = res.json()
    assert set(body) == {
        "fps", "total_frames", "frame_width", "frame_height", "sampled_frames", "stride",
        "frames", "confidence_threshold", "iou_threshold",
    }
    assert body["fps"] == pytest.approx(10.0)
    assert body["total_frames"] == 20
    assert body["stride"] == 4
    assert body["sampled_frames"] == 5
    assert (body["frame_width"], body["frame_height"]) == (64, 48)
    assert [f["frame_index"] for f in body["frames"]] == [0, 4, 8, 12, 16]
    assert [f["timestamp_sec"] for f in body["frames"]] == pytest.approx([0.0, 0.4, 0.8, 1.2, 1.6])
    frame = body["frames"][0]
    assert set(frame) == {"frame_index", "timestamp_sec", "detections", "inference_ms"}
    assert set(frame["detections"][0]) == DETECTION_KEYS
    assert len(detector.calls) == 5
    assert list(isolated_tmp.iterdir()) == []  # temporary upload removed


def test_video_shorter_than_limit_samples_every_frame(tmp_path, isolated_tmp):
    video = write_video(tmp_path / "clip.mp4", n_frames=6).read_bytes()
    with make_client(FakeDetector(), max_video_frames=300) as client:
        body = post_video(client, video).json()
    assert body["stride"] == 1
    assert [f["frame_index"] for f in body["frames"]] == [0, 1, 2, 3, 4, 5]


def test_video_thresholds_are_passed_through(tmp_path, isolated_tmp):
    detector = FakeDetector()
    video = write_video(tmp_path / "clip.mp4", n_frames=2).read_bytes()
    with make_client(detector) as client:
        body = post_video(client, video, conf=0.4, iou=0.5).json()
    assert body["confidence_threshold"] == 0.4 and body["iou_threshold"] == 0.5
    assert {(c["conf"], c["iou"]) for c in detector.calls} == {(0.4, 0.5)}


@pytest.mark.parametrize("data,status", [(b"", 400), (b"this is not a video" * 10, 400)])
def test_video_invalid_upload(isolated_tmp, data, status):
    with make_client(FakeDetector()) as client:
        res = post_video(client, data)
    assert res.status_code == status
    assert list(isolated_tmp.iterdir()) == []


def test_video_over_size_limit_returns_413_and_cleans_up(tmp_path, isolated_tmp):
    detector = FakeDetector()
    video = write_video(tmp_path / "clip.mp4", n_frames=10).read_bytes()
    with make_client(detector, max_video_bytes=len(video) - 1) as client:
        res = post_video(client, video)
    assert res.status_code == 413
    assert detector.calls == []
    assert list(isolated_tmp.iterdir()) == []
