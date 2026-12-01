"""Response models: the backend's API contract."""
from pydantic import BaseModel


class DetectionOut(BaseModel):
    # Box corners in pixels of the original (un-resized) image or frame.
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: float
    class_id: int
    class_name: str


class HealthResponse(BaseModel):
    status: str  # "ok" | "degraded"
    model_loaded: bool
    device: str | None
    error: str | None


class ModelInfoResponse(BaseModel):
    architecture: str
    task: str
    classes: dict[int, str]
    input_size: int
    parameter_count: int
    checkpoint_file: str
    checkpoint_sha256: str
    ultralytics_version: str
    checkpoint_ultralytics_version: str | None
    device: str
    default_confidence: float
    default_iou: float


class ImageDetectionResponse(BaseModel):
    detections: list[DetectionOut]
    image_width: int
    image_height: int
    inference_ms: float
    confidence_threshold: float
    iou_threshold: float


class VideoFrameResult(BaseModel):
    frame_index: int  # index in the original video
    timestamp_sec: float
    detections: list[DetectionOut]
    inference_ms: float


class VideoDetectionResponse(BaseModel):
    fps: float
    total_frames: int  # as reported by the container; may be 0 if unknown
    frame_width: int
    frame_height: int
    sampled_frames: int
    stride: int
    frames: list[VideoFrameResult]
    confidence_threshold: float
    iou_threshold: float
