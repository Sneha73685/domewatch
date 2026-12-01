# DomeWatch detection backend

FastAPI service that runs the YOLOv8s UAV detector for the DomeWatch web console. The model is an existing checkpoint from the UAV research project; see [models/PROVENANCE.md](models/PROVENANCE.md).

## Setup

Requires Python 3.12. All commands run from `backend/`.

```bash
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt        # runtime only
.venv/bin/pip install -r requirements-dev.txt    # runtime + pytest and httpx, for the tests
.venv/bin/pip check
```

Restore the checkpoint to `models/best.pt` and verify its SHA-256 as described in [PROVENANCE.md](models/PROVENANCE.md#restoring-the-checkpoint). The file is git-ignored and must not be committed. The full walkthrough, including the frontend, is [docs/setup-and-installation.md](../docs/setup-and-installation.md).

## Run

```bash
.venv/bin/uvicorn domewatch_api.main:app --host 127.0.0.1 --port 8000
```

The model is loaded once at startup, its SHA-256 is verified, and one warm-up inference runs. If any of this fails, the service still starts in **degraded mode**: `GET /api/health` reports `"status": "degraded"` with the reason, and detection endpoints return `503`.

Check it:

```bash
curl http://127.0.0.1:8000/api/health
# {"status":"ok","model_loaded":true,"device":"mps","error":null}
```

Interactive API docs: <http://127.0.0.1:8000/docs>. The service has no authentication; keep it bound to `127.0.0.1`.

### Configuration (environment variables, all optional)

| Variable | Default | Meaning |
|---|---|---|
| `DOMEWATCH_MODEL_PATH` | `backend/models/best.pt` | Checkpoint location. Must match the pinned SHA-256 |
| `DOMEWATCH_DEVICE` | `mps,cuda,cpu` | Device preference; the first available one is used, with CPU as the last resort |
| `DOMEWATCH_CORS_ORIGINS` | `http://localhost:8080,http://127.0.0.1:8080` | Origins allowed to call the API (the Vite dev server runs on 8080) |

Limits: images up to 20 MB; videos up to 200 MB, with at most 300 frames sampled evenly across the video. Ultralytics runs with `YOLO_OFFLINE=1`, so the backend makes no network calls.

## API

All box coordinates are pixels in the original image or video frame.

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/api/health` | | `{status: "ok"\|"degraded", model_loaded, device, error}` |
| GET | `/api/model` | | `{architecture, task, classes, input_size, parameter_count, checkpoint_file, checkpoint_sha256, ultralytics_version, checkpoint_ultralytics_version, device, default_confidence, default_iou}` |
| POST | `/api/detect/image` | multipart `file` (JPEG, PNG, GIF); query `conf`, `iou` in [0, 1] | `{detections, image_width, image_height, inference_ms, confidence_threshold, iou_threshold}` |
| POST | `/api/detect/video` | multipart `file` (MP4, MOV); query `conf`, `iou` | `{fps, total_frames, frame_width, frame_height, sampled_frames, stride, frames: [{frame_index, timestamp_sec, detections, inference_ms}], confidence_threshold, iou_threshold}` |

Each detection is `{x1, y1, x2, y2, confidence, class_id, class_name}`.

Errors are `{detail}` with status `400` (file cannot be decoded), `413` (over the size limit), `422` (missing file or invalid query) or `503` (model unavailable). Video detection returns per-frame results only; the original video is not re-encoded.

## Tests

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest                 # everything
.venv/bin/python -m pytest -m "not model"  # no checkpoint or research project needed
```

CI runs `pytest -m "not model"` on Python 3.12 (`.github/workflows/ci.yml`); it never downloads or trains a model.

Tests marked `model` load the real checkpoint and compare detections against the research project's own inference wrapper. They are skipped when the checkpoint, or the research project at `../../uav-detection-research` (override with `DOMEWATCH_RESEARCH_ROOT`), is unavailable. They only read the research project.
