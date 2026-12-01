"""DomeWatch detection backend.

Serves the UAV research YOLOv8s checkpoint to the DomeWatch web console.
The model is loaded once at startup. If it cannot be loaded (missing file,
wrong hash, unusable device) the service still starts in degraded mode:
/api/health reports the reason and detection endpoints return 503.

Run from backend/:  uvicorn domewatch_api.main:app --host 127.0.0.1 --port 8000
"""
import logging
import re
import tempfile
from collections.abc import Callable
from contextlib import asynccontextmanager
from dataclasses import asdict
from pathlib import Path

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .config import MODEL_ARCHITECTURE, Settings, load_settings
from .detector import Detector, InferenceResult, load_detector
from .media import VideoSampler, decode_image
from .schemas import (
    DetectionOut,
    HealthResponse,
    ImageDetectionResponse,
    ModelInfoResponse,
    VideoDetectionResponse,
    VideoFrameResult,
)

logger = logging.getLogger("uvicorn.error")

COPY_CHUNK_BYTES = 1024 * 1024

# Inference endpoints are plain `def` functions: FastAPI runs them in its
# thread pool, so the blocking model call never stalls the event loop. The
# Detector's lock ensures only one prediction runs on the model at a time.


def create_app(settings: Settings | None = None,
               loader: Callable[[Settings], Detector] = load_detector) -> FastAPI:
    settings = settings or load_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.settings = settings
        app.state.detector = None
        app.state.model_error = None
        try:
            app.state.detector = loader(settings)
            logger.info("Detection model loaded on %s (%s)", app.state.detector.device, settings.model_path)
        except Exception as exc:  # noqa: BLE001 - any failure means degraded mode, not a crash
            app.state.model_error = str(exc)
            logger.error("Starting in degraded mode: %s", exc)
        yield

    app = FastAPI(
        title="DomeWatch Detection API",
        description="YOLOv8s UAV detection for the DomeWatch console.",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
    )

    @app.get("/api/health", response_model=HealthResponse)
    def health(request: Request) -> HealthResponse:
        detector: Detector | None = request.app.state.detector
        return HealthResponse(
            status="ok" if detector else "degraded",
            model_loaded=detector is not None,
            device=detector.device if detector else None,
            error=request.app.state.model_error,
        )

    @app.get("/api/model", response_model=ModelInfoResponse)
    def model_info(detector: Detector = Depends(require_detector)) -> ModelInfoResponse:
        return ModelInfoResponse(
            architecture=MODEL_ARCHITECTURE,
            task="detect",
            classes=detector.class_names,
            input_size=detector.imgsz,
            parameter_count=detector.parameter_count,
            checkpoint_file=settings.model_path.name,
            checkpoint_sha256=detector.checkpoint_sha256,
            ultralytics_version=detector.ultralytics_version,
            checkpoint_ultralytics_version=detector.checkpoint_ultralytics_version,
            device=detector.device,
            default_confidence=settings.default_conf,
            default_iou=settings.default_iou,
        )

    @app.post("/api/detect/image", response_model=ImageDetectionResponse)
    def detect_image(
        file: UploadFile = File(...),
        conf: float | None = Query(default=None, ge=0.0, le=1.0),
        iou: float | None = Query(default=None, ge=0.0, le=1.0),
        detector: Detector = Depends(require_detector),
    ) -> ImageDetectionResponse:
        conf = settings.default_conf if conf is None else conf
        iou = settings.default_iou if iou is None else iou

        raw = file.file.read(settings.max_image_bytes + 1)
        if len(raw) > settings.max_image_bytes:
            raise HTTPException(413, f"Image exceeds the {_mb(settings.max_image_bytes)} MB limit.")
        image = decode_image(raw)
        if image is None:
            raise HTTPException(400, "Could not decode the uploaded file as an image (JPEG, PNG or GIF).")

        result = detector.predict(image, conf=conf, iou=iou)
        return ImageDetectionResponse(
            detections=_detections_out(result),
            image_width=result.image_width,
            image_height=result.image_height,
            inference_ms=result.inference_ms,
            confidence_threshold=conf,
            iou_threshold=iou,
        )

    @app.post("/api/detect/video", response_model=VideoDetectionResponse)
    def detect_video(
        file: UploadFile = File(...),
        conf: float | None = Query(default=None, ge=0.0, le=1.0),
        iou: float | None = Query(default=None, ge=0.0, le=1.0),
        detector: Detector = Depends(require_detector),
    ) -> VideoDetectionResponse:
        conf = settings.default_conf if conf is None else conf
        iou = settings.default_iou if iou is None else iou

        # OpenCV reads videos from a path, so stream the upload to a temporary
        # file (never fully into memory) and always delete it afterwards.
        with tempfile.TemporaryDirectory(prefix="domewatch-video-") as tmp_dir:
            path = Path(tmp_dir) / f"upload{_safe_suffix(file.filename)}"
            _copy_limited(file, path, settings.max_video_bytes)

            frames: list[VideoFrameResult] = []
            width = height = 0
            with VideoSampler(str(path), settings.max_video_frames) as sampler:
                if not sampler.opened:
                    raise HTTPException(400, "Could not open the uploaded file as a video (MP4 or MOV).")
                for index, timestamp, frame in sampler:
                    result = detector.predict(frame, conf=conf, iou=iou)
                    width, height = result.image_width, result.image_height
                    frames.append(VideoFrameResult(
                        frame_index=index,
                        timestamp_sec=timestamp,
                        detections=_detections_out(result),
                        inference_ms=result.inference_ms,
                    ))

        if not frames:
            raise HTTPException(400, "No decodable frames were found in the uploaded video.")

        return VideoDetectionResponse(
            fps=sampler.fps,
            total_frames=sampler.total_frames,
            frame_width=width,
            frame_height=height,
            sampled_frames=len(frames),
            stride=sampler.stride,
            frames=frames,
            confidence_threshold=conf,
            iou_threshold=iou,
        )

    return app


def require_detector(request: Request) -> Detector:
    detector: Detector | None = request.app.state.detector
    if detector is None:
        raise HTTPException(503, f"Detection model unavailable: {request.app.state.model_error}")
    return detector


def _detections_out(result: InferenceResult) -> list[DetectionOut]:
    return [DetectionOut(**asdict(d)) for d in result.detections]


def _copy_limited(upload: UploadFile, dest: Path, limit: int) -> None:
    written = 0
    with open(dest, "wb") as out:
        while chunk := upload.file.read(COPY_CHUNK_BYTES):
            written += len(chunk)
            if written > limit:
                raise HTTPException(413, f"Video exceeds the {_mb(limit)} MB limit.")
            out.write(chunk)
    if written == 0:
        raise HTTPException(400, "The uploaded video is empty.")


def _safe_suffix(filename: str | None) -> str:
    suffix = Path(filename or "").suffix.lower()
    return suffix if re.fullmatch(r"\.[a-z0-9]{1,5}", suffix) else ".mp4"


def _mb(n_bytes: int) -> int:
    return n_bytes // (1024 * 1024)


app = create_app()
