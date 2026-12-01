"""Image decoding and video frame sampling.

Images are decoded with OpenCV, as in the research wrapper, so the model sees
the same BGR pixels. Pillow is only a fallback for formats OpenCV cannot read
(e.g. GIF, first frame).
"""
import io
import math
from collections.abc import Iterator

import cv2
import numpy as np
from PIL import Image

# Used when a container reports no frame rate (same fallback as the research wrapper).
FALLBACK_FPS = 30.0


def decode_image(raw: bytes) -> np.ndarray | None:
    """Decode encoded image bytes to a BGR uint8 array, or None if unreadable."""
    if not raw:
        return None
    img = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    if img is not None:
        return img
    try:
        with Image.open(io.BytesIO(raw)) as pil:
            rgb = np.asarray(pil.convert("RGB"))
    except Exception:  # noqa: BLE001 - any Pillow failure means "not an image we can read"
        return None
    return np.ascontiguousarray(rgb[:, :, ::-1])


class VideoSampler:
    """Opens a video file and yields at most ``max_frames`` evenly strided frames.

    Use as a context manager so the capture is always released.
    """

    def __init__(self, path: str, max_frames: int):
        self.max_frames = max_frames
        self._cap = cv2.VideoCapture(path)
        self.opened = self._cap.isOpened()
        fps = self._cap.get(cv2.CAP_PROP_FPS) if self.opened else 0.0
        self.fps = fps if fps and math.isfinite(fps) and fps > 0 else FALLBACK_FPS
        self.total_frames = max(0, int(self._cap.get(cv2.CAP_PROP_FRAME_COUNT))) if self.opened else 0
        self.stride = max(1, math.ceil(self.total_frames / max_frames)) if self.total_frames else 1

    def __enter__(self) -> "VideoSampler":
        return self

    def __exit__(self, *exc) -> None:
        self._cap.release()

    def __iter__(self) -> Iterator[tuple[int, float, np.ndarray]]:
        """Yield (original frame index, timestamp in seconds, BGR frame)."""
        sampled = 0
        index = 0
        while sampled < self.max_frames and self._cap.grab():
            if index % self.stride == 0:
                ok, frame = self._cap.retrieve()
                if ok:
                    # Prefer the container's presentation time (correct for
                    # variable frame rate); fall back to index / fps.
                    pos_ms = self._cap.get(cv2.CAP_PROP_POS_MSEC)
                    timestamp = pos_ms / 1000.0 if pos_ms > 0 or index == 0 else index / self.fps
                    yield index, timestamp, frame
                    sampled += 1
            index += 1
