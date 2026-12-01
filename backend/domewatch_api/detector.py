"""Load-once YOLOv8 detector serving the UAV research checkpoint.

Adapted from the UAV research project's application wrapper
(uav-detection-research: app/backend/inference/detector.py). Inference is the
same call with the same arguments (``YOLO.predict`` with ``imgsz``, ``conf``,
``iou`` and ``device`` on a BGR image), so detections match the research
wrapper. Changes from the reference:

- the checkpoint's SHA-256 is verified before loading;
- calls to the model are serialised with a lock, because one Ultralytics model
  instance must not run predictions from several threads at once;
- torch and ultralytics are imported only when a model is actually loaded.
"""
import hashlib
import os
import threading
import time
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from .config import Settings


class ModelUnavailableError(RuntimeError):
    """The checkpoint cannot be served (missing, wrong hash, or failed to load)."""


@dataclass
class Detection:
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: float
    class_id: int
    class_name: str


@dataclass
class InferenceResult:
    detections: list[Detection]
    inference_ms: float
    image_width: int
    image_height: int


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def resolve_device(preference: tuple[str, ...]) -> str:
    """First available device in preference order; CPU if none is available."""
    import torch

    for device in preference:
        if device == "mps" and torch.backends.mps.is_available():
            return "mps"
        if device == "cuda" and torch.cuda.is_available():
            return "cuda"
        if device == "cpu":
            return "cpu"
    return "cpu"


class Detector:
    """Wraps one loaded Ultralytics model; safe to call from multiple threads."""

    def __init__(self, model, *, device: str, imgsz: int, checkpoint_sha256: str = "",
                 parameter_count: int = 0, ultralytics_version: str = "",
                 checkpoint_ultralytics_version: str | None = None):
        self.model = model
        self.device = device
        self.imgsz = imgsz
        self.class_names: dict[int, str] = dict(model.names)
        self.checkpoint_sha256 = checkpoint_sha256
        self.parameter_count = parameter_count
        self.ultralytics_version = ultralytics_version
        self.checkpoint_ultralytics_version = checkpoint_ultralytics_version
        self._lock = threading.Lock()

    def predict(self, image: np.ndarray, conf: float, iou: float) -> InferenceResult:
        """Run detection on one BGR image (H x W x 3, uint8)."""
        with self._lock:
            start = time.perf_counter()
            results = self.model.predict(
                source=image,
                imgsz=self.imgsz,
                conf=conf,
                iou=iou,
                device=self.device,
                verbose=False,
            )
            inference_ms = (time.perf_counter() - start) * 1000.0

        r = results[0]
        h, w = r.orig_shape
        detections = []
        for box in r.boxes:
            x1, y1, x2, y2 = box.xyxy[0].tolist()
            class_id = int(box.cls[0])
            detections.append(Detection(
                x1=x1, y1=y1, x2=x2, y2=y2,
                confidence=float(box.conf[0]),
                class_id=class_id,
                class_name=self.class_names.get(class_id, str(class_id)),
            ))
        return InferenceResult(
            detections=detections, inference_ms=inference_ms,
            image_width=int(w), image_height=int(h),
        )


def load_detector(settings: Settings) -> Detector:
    """Verify and load the checkpoint, then run one warm-up inference.

    Raises ModelUnavailableError with a user-facing reason on any failure.
    """
    path = settings.model_path
    if not path.is_file():
        raise ModelUnavailableError(
            f"Checkpoint not found at {path}. See backend/models/PROVENANCE.md to restore it."
        )

    digest = sha256_file(path)
    if digest != settings.expected_sha256:
        raise ModelUnavailableError(
            f"Checkpoint at {path} has SHA-256 {digest}, expected {settings.expected_sha256}. "
            "Refusing to serve an unverified model; see backend/models/PROVENANCE.md."
        )

    # The checkpoint is local and nothing needs downloading. Offline mode also
    # turns off Ultralytics' anonymous usage analytics for this process.
    os.environ.setdefault("YOLO_OFFLINE", "1")
    try:
        import ultralytics
        from ultralytics import YOLO

        device = resolve_device(settings.device_preference)
        model = YOLO(str(path))
        detector = Detector(
            model,
            device=device,
            imgsz=settings.imgsz,
            checkpoint_sha256=digest,
            parameter_count=sum(p.numel() for p in model.model.parameters()),
            ultralytics_version=ultralytics.__version__,
            checkpoint_ultralytics_version=(getattr(model, "ckpt", None) or {}).get("version"),
        )
        # Fail at startup rather than on the first request if the device cannot run the model.
        detector.predict(
            np.zeros((settings.imgsz, settings.imgsz, 3), dtype=np.uint8),
            conf=settings.default_conf, iou=settings.default_iou,
        )
    except Exception as exc:  # noqa: BLE001 - any load failure means degraded mode
        raise ModelUnavailableError(f"Failed to load checkpoint {path}: {exc}") from exc

    return detector
