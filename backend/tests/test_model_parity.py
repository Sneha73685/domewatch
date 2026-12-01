"""Parity with the UAV research project's own inference wrapper.

Runs the real checkpoint through DomeWatch and through the research project's
app/backend/inference/detector.py on the same test-set images and requires
identical detections. Skipped unless the checkpoint copy, the research
checkpoint, the research wrapper and the research test images are all present.

The research project is only read: its wrapper is imported from file without
writing bytecode, and nothing in that project is changed.
Override its location with DOMEWATCH_RESEARCH_ROOT.
"""
import importlib.util
import os
import sys
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from domewatch_api.config import BACKEND_DIR, DEFAULT_MODEL_PATH, EXPECTED_MODEL_SHA256, Settings
from domewatch_api.detector import load_detector, sha256_file
from domewatch_api.main import create_app
from domewatch_api.media import decode_image

pytestmark = pytest.mark.model

RESEARCH_ROOT = Path(os.environ.get(
    "DOMEWATCH_RESEARCH_ROOT", BACKEND_DIR.parent.parent / "uav-detection-research"
))
RESEARCH_CHECKPOINT = RESEARCH_ROOT / "runs/detect/yolov8s_baseline/weights/best.pt"
RESEARCH_WRAPPER = RESEARCH_ROOT / "app/backend/inference/detector.py"
RESEARCH_TEST_IMAGES = RESEARCH_ROOT / "data/processed/test/images"
N_IMAGES = 8

_missing = [p for p in (DEFAULT_MODEL_PATH, RESEARCH_CHECKPOINT, RESEARCH_WRAPPER, RESEARCH_TEST_IMAGES)
            if not p.exists()]
if _missing:
    pytest.skip(f"parity inputs unavailable: {', '.join(map(str, _missing))}", allow_module_level=True)


def _import_research_wrapper():
    spec = importlib.util.spec_from_file_location("research_detector", RESEARCH_WRAPPER)
    module = importlib.util.module_from_spec(spec)
    previous = sys.dont_write_bytecode
    sys.dont_write_bytecode = True  # do not create __pycache__ inside the research project
    try:
        spec.loader.exec_module(module)
    finally:
        sys.dont_write_bytecode = previous
    return module


@pytest.fixture(scope="module")
def domewatch_detector():
    return load_detector(Settings(device_preference=("cpu",)))


@pytest.fixture(scope="module")
def research_detector():
    module = _import_research_wrapper()
    return module.Detector(checkpoint_path=RESEARCH_CHECKPOINT, device_preference=["cpu"], imgsz=640)


@pytest.fixture(scope="module")
def test_images():
    images = sorted(RESEARCH_TEST_IMAGES.glob("*.jpg"))[:N_IMAGES]
    if not images:
        pytest.skip("no research test images found")
    return images


def test_copied_checkpoint_matches_research_checkpoint():
    assert sha256_file(DEFAULT_MODEL_PATH) == EXPECTED_MODEL_SHA256
    assert sha256_file(RESEARCH_CHECKPOINT) == EXPECTED_MODEL_SHA256


def test_loaded_model_identity(domewatch_detector):
    assert domewatch_detector.checkpoint_sha256 == EXPECTED_MODEL_SHA256
    assert domewatch_detector.class_names == {0: "UAV"}
    assert domewatch_detector.imgsz == 640
    assert domewatch_detector.checkpoint_ultralytics_version == "8.4.120"
    assert domewatch_detector.ultralytics_version == "8.4.120"
    assert domewatch_detector.parameter_count > 0


def _as_rows(detections, conf_attr, cls_attr):
    return np.array([[d.x1, d.y1, d.x2, d.y2, getattr(d, conf_attr), getattr(d, cls_attr)]
                     for d in detections]).reshape(-1, 6)


def test_detections_match_research_wrapper(domewatch_detector, research_detector, test_images):
    total = 0
    for path in test_images:
        raw = path.read_bytes()
        # Research path: cv2.imdecode, exactly as its image endpoint does.
        research_img = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
        ours_img = decode_image(raw)
        assert np.array_equal(ours_img, research_img), path.name

        expected = research_detector.predict(research_img, conf=0.25, iou=0.7)
        actual = domewatch_detector.predict(ours_img, conf=0.25, iou=0.7)

        assert (actual.image_width, actual.image_height) == (expected.image_width, expected.image_height)
        assert [d.class_name for d in actual.detections] == [d.class_name for d in expected.detections]
        np.testing.assert_allclose(
            _as_rows(actual.detections, "confidence", "class_id"),
            _as_rows(expected.detections, "conf", "cls"),
            rtol=0, atol=1e-4, err_msg=path.name,
        )
        total += len(actual.detections)
    assert total > 0, "parity sample contained no detections; choose images with UAVs"


def test_image_endpoint_matches_research_wrapper(domewatch_detector, research_detector, test_images):
    path = test_images[0]
    raw = path.read_bytes()
    expected = research_detector.predict(
        cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR), conf=0.25, iou=0.7
    )
    app = create_app(Settings(device_preference=("cpu",)), loader=lambda _s: domewatch_detector)
    with TestClient(app) as client:
        res = client.post("/api/detect/image", files={"file": (path.name, raw, "image/jpeg")})
    assert res.status_code == 200
    body = res.json()
    assert (body["image_width"], body["image_height"]) == (expected.image_width, expected.image_height)
    got = [[d["x1"], d["y1"], d["x2"], d["y2"], d["confidence"]] for d in body["detections"]]
    want = [[d.x1, d.y1, d.x2, d.y2, d.conf] for d in expected.detections]
    np.testing.assert_allclose(np.array(got).reshape(-1, 5), np.array(want).reshape(-1, 5), atol=1e-4)
