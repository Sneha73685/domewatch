"""Backend settings, read once from environment variables at startup."""
import os
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]

# Identity of the only checkpoint this service will serve. The hash pins the
# exact file trained and evaluated in the UAV research project; see
# backend/models/PROVENANCE.md.
DEFAULT_MODEL_PATH = BACKEND_DIR / "models" / "best.pt"
EXPECTED_MODEL_SHA256 = "01d36669adb95292453253905c34632a5619b42a4f6730beefb3460b5ea7705e"
MODEL_ARCHITECTURE = "YOLOv8s"

VALID_DEVICES = ("mps", "cuda", "cpu")
DEFAULT_CORS_ORIGINS = ("http://localhost:8080", "http://127.0.0.1:8080")

MB = 1024 * 1024


@dataclass(frozen=True)
class Settings:
    model_path: Path = DEFAULT_MODEL_PATH
    expected_sha256: str = EXPECTED_MODEL_SHA256
    device_preference: tuple[str, ...] = VALID_DEVICES
    cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS
    # Inference defaults: the values used by the research project's inference
    # wrapper (untuned Ultralytics defaults at the training image size).
    imgsz: int = 640
    default_conf: float = 0.25
    default_iou: float = 0.7
    max_image_bytes: int = 20 * MB
    max_video_bytes: int = 200 * MB
    max_video_frames: int = 300


def _csv(value: str) -> tuple[str, ...]:
    return tuple(item.strip() for item in value.split(",") if item.strip())


def load_settings(env: os._Environ | dict = os.environ) -> Settings:
    """Build settings from DOMEWATCH_* environment variables (all optional)."""
    overrides: dict = {}

    if model_path := env.get("DOMEWATCH_MODEL_PATH"):
        overrides["model_path"] = Path(model_path).expanduser().resolve()

    if device := env.get("DOMEWATCH_DEVICE"):
        preference = _csv(device.lower())
        invalid = [d for d in preference if d not in VALID_DEVICES]
        if invalid or not preference:
            raise ValueError(
                f"DOMEWATCH_DEVICE must be a comma-separated list of {', '.join(VALID_DEVICES)}; "
                f"got {device!r}"
            )
        overrides["device_preference"] = preference

    if origins := env.get("DOMEWATCH_CORS_ORIGINS"):
        overrides["cors_origins"] = _csv(origins)

    return Settings(**overrides)
