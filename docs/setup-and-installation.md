# Setup and Installation

This guide sets up DomeWatch locally: the **detection backend** (FastAPI + YOLOv8s), the **web console** (React + Vite) and, optionally, the **translation experiments**.

> **Verification note:** sections 3–6 were executed on macOS (Apple Silicon) with Python 3.12 and Node.js 26 / npm 11, and the console was tested in a real browser with image, camera and video detection. CI runs the frontend on Node 22 and 24 and the backend tests on Python 3.12 (Ubuntu). The translation experiments (section 7) have not been executed; those steps come from `bhasini_translate/text_translate_working.ipynb`.

Commands use macOS/Linux paths. On Windows, use `.venv\Scripts\python` (etc.) instead of `.venv/bin/python`, and `certutil -hashfile backend\models\best.pt SHA256` instead of `shasum`.

## 1. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | Cloning |
| Python | **3.12** | Detection backend (dependencies are pinned for 3.12) |
| Node.js | 22.13 or newer (22 or 24 LTS recommended) | Web console and tests |
| npm | bundled with Node.js | Web console |
| The model checkpoint `best.pt` | SHA-256 `01d36669…7705e` | Detection (see §4); not in Git |
| GPU | optional | Apple Silicon (MPS) or NVIDIA (CUDA) speeds up inference; CPU works |

## 2. Clone the repository

```bash
git clone https://github.com/Sneha73685/domewatch.git
cd domewatch
```

All later paths are relative to this repository root. The directories `Drone-Detection-YOLOv8x/`, `bhasini_translate/IndicTrans2/` and `bhasini_translate/IndicTransToolkit/` will be **empty**: they are legacy submodule pointers without a `.gitmodules` file and are not needed.

## 3. Backend environment

```bash
cd backend
python3.12 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/pip check
```

`requirements-dev.txt` includes `requirements.txt` (pinned runtime packages: Ultralytics 8.4.120, PyTorch 2.13.0, torchvision 0.28.0, OpenCV, NumPy, Pillow, FastAPI, Uvicorn, python-multipart) plus `pytest` and `httpx`. Install only `requirements.txt` if you do not need the tests. `pip check` should print `No broken requirements found.`

On Linux without a GPU, you can avoid downloading CUDA libraries by installing the CPU builds of PyTorch first:

```bash
.venv/bin/pip install torch==2.13.0 torchvision==0.28.0 --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install -r requirements-dev.txt
```

`backend/.venv/` is ignored by Git.

## 4. Restore and verify the model checkpoint

DomeWatch serves one specific YOLOv8s checkpoint (single class `UAV`) from the author's UAV detection research project. **The weights file is intentionally not committed** (`backend/models/*.pt` is in `.gitignore`) and must not be uploaded to the repository. Its identity, training provenance and the authoritative restore steps are in [backend/models/PROVENANCE.md](../backend/models/PROVENANCE.md).

**With the research project checked out next to DomeWatch** (`../uav-detection-research`), copy the file from the repository root:

```bash
cp -p ../uav-detection-research/runs/detect/yolov8s_baseline/weights/best.pt backend/models/best.pt
```

**Without the research project**, obtain `best.pt` from the project owner through a private channel and place it at `backend/models/best.pt`. Any other YOLOv8 checkpoint will be rejected.

Either way, verify it:

```bash
shasum -a 256 backend/models/best.pt
# 01d36669adb95292453253905c34632a5619b42a4f6730beefb3460b5ea7705e  backend/models/best.pt
git check-ignore backend/models/best.pt     # prints the path: the file is ignored
```

You can instead keep the file elsewhere and set `DOMEWATCH_MODEL_PATH=/path/to/best.pt` when starting the backend; the hash check still applies. The backend never downloads or trains a model.

## 5. Start the backend

From `backend/`:

```bash
.venv/bin/uvicorn domewatch_api.main:app --host 127.0.0.1 --port 8000
```

At startup the backend verifies the checkpoint hash, loads the model on the first available device (MPS, then CUDA, then CPU) and runs one warm-up inference. Keep this terminal open.

Verify it from a second terminal:

```bash
curl http://127.0.0.1:8000/api/health
# {"status":"ok","model_loaded":true,"device":"mps","error":null}

curl http://127.0.0.1:8000/api/model
# {"architecture":"YOLOv8s","task":"detect","classes":{"0":"UAV"}, ... }
```

`"status":"degraded"` means the model did not load; `error` says why (most often: checkpoint missing or hash mismatch — revisit §4). Interactive API docs: <http://127.0.0.1:8000/docs>.

Backend settings (`DOMEWATCH_MODEL_PATH`, `DOMEWATCH_DEVICE`, `DOMEWATCH_CORS_ORIGINS`) are documented in [backend/README.md](../backend/README.md#configuration-environment-variables-all-optional).

## 6. Web console

### 6.1 Install and run

From the repository root, in another terminal:

```bash
npm ci
npm run dev -- --host 127.0.0.1
```

Open **http://localhost:8080**. `npm ci` installs exactly what `package-lock.json` records; npm is the project's only package manager.

With npm 11 or newer you may see an `allow-scripts` warning listing `@swc/core`, `esbuild` and `fsevents`; the build, lint, type-check and tests all run without approving those install scripts.

`--host 127.0.0.1` keeps the dev server on your machine. Without it, Vite binds to all interfaces (`host: "::"` in `vite.config.ts`), and the Vite 5 dev server has open advisories (see [dependency-and-security-audit.md](dependency-and-security-audit.md)).

The console talks to `http://localhost:8000` by default. To use another backend URL, copy `.env.example` to `.env.local` (ignored by Git), set `VITE_API_BASE_URL` and restart `npm run dev`. If the console runs on a port other than 8080, add its origin to `DOMEWATCH_CORS_ORIGINS` on the backend.

### 6.2 Using the console

1. From the landing page, open the login page.
2. Choose **Operator** or **Authorized Personnel** and enter any values (sign-in is simulated).
3. In the sidebar, open **Detection**:
   - **Overview** shows whether the backend is connected and the model loaded.
   - **Image Detection**: upload a JPG, PNG or GIF.
   - **Live Camera**: press *Start Camera* and allow camera access (needs `localhost` or HTTPS).
   - **Video Detection**: upload an MP4 or MOV, then play it; boxes follow the playback position.

### 6.3 Frontend scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on port 8080 |
| `npm run build` | Production build to `dist/` |
| `npm run build:dev` | Build with `--mode development` (enables `lovable-tagger`) |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript check of the app, tests and config files |
| `npm test` / `npx vitest run` | Run the test suite once |
| `npm run test:watch` | Tests in watch mode |
| `npm run test:coverage` | Tests with coverage report in `coverage/` |

> Use `npm run typecheck`, not `npx tsc --noEmit`: the root `tsconfig.json` only references the real projects, so the bare command checks no files.

## 7. Running the tests

**Frontend** (repository root; no backend or camera needed, both are mocked):

```bash
npm run lint
npm run typecheck
npx vitest run
npm run build
```

**Backend** (from `backend/`):

```bash
.venv/bin/python -m pytest                   # all 47 tests
.venv/bin/python -m pytest -m "not model"    # 43 tests that need no checkpoint (what CI runs)
.venv/bin/pip check
```

The 4 tests marked `model` load the real checkpoint and compare DomeWatch's detections with the research project's own inference wrapper. They are skipped automatically when `backend/models/best.pt` or `../../uav-detection-research` (override with `DOMEWATCH_RESEARCH_ROOT`) is missing, and they only read the research project. See [testing.md](testing.md).

## 8. Translation experiments (optional)

These scripts run AI4Bharat **IndicTrans2** models locally. They are independent of the console and the detection backend and do not use the Bhashini API.

### 8.1 Notebook (recommended path)

`bhasini_translate/text_translate_working.ipynb` was written for Google Colab. It installs its own dependencies and clones the required repositories:

1. Open the notebook in Colab (GPU runtime recommended).
2. Run the cells in order. They:
   - clone `https://github.com/AI4Bharat/IndicTrans2` and change into `/content/IndicTrans2/huggingface_interface`,
   - install `nltk sacremoses pandas regex mock "transformers>=4.33.2" mosestokenizer bitsandbytes scipy accelerate datasets sentencepiece`,
   - clone and install `https://github.com/VarunGumma/IndicTransToolkit` in editable mode,
   - translate sample sentences English→Hindi, Hindi→English and Hindi→Marathi.

Running locally instead of Colab requires adjusting the `%cd /content/...` path in the second cell. Each model is roughly 1B parameters; the notebook comments list smaller distilled checkpoints (`*-dist-200M`, `*-dist-320M`).

### 8.2 Script

`bhasini_translate/text_translate.py` translates four Hindi sample sentences into Marathi. It needs the same Python packages as the notebook, with `IndicTransToolkit` installed, in a separate virtual environment from the backend:

```bash
git clone https://github.com/VarunGumma/IndicTransToolkit.git
pip install --editable ./IndicTransToolkit
python bhasini_translate/text_translate.py
```

There is no `requirements.txt` for these scripts.

## 9. Configuration reference

| Setting | Where | Default |
|---|---|---|
| Backend URL used by the console | `VITE_API_BASE_URL` in `.env.local` | `http://localhost:8000` |
| Checkpoint path | `DOMEWATCH_MODEL_PATH` | `backend/models/best.pt` |
| Inference device preference | `DOMEWATCH_DEVICE` (comma-separated `mps`, `cuda`, `cpu`) | `mps,cuda,cpu` |
| Origins allowed to call the backend | `DOMEWATCH_CORS_ORIGINS` (comma-separated) | `http://localhost:8080,http://127.0.0.1:8080` |
| Upload limits, frame sampling, thresholds | `backend/domewatch_api/config.py` | 20 MB images, 200 MB videos, ≤ 300 frames, `conf=0.25`, `iou=0.7` |
| Dev server host and port | `vite.config.ts` | `::`, `8080` |
| Default theme / language | `src/components/ThemeProvider.tsx`, `src/i18n/config.ts` | `dark`, `en` |

## 10. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| Console: "Could not reach the detection backend at …" | Backend not running, wrong `VITE_API_BASE_URL`, or the console's origin is not in `DOMEWATCH_CORS_ORIGINS` |
| Console: "Detection model unavailable: …"; health shows `degraded` | Checkpoint missing at `backend/models/best.pt` or its SHA-256 differs; see §4 |
| `pip install` fails resolving `torch==2.13.0` | Not Python 3.12; recreate the venv with `python3.12 -m venv .venv` |
| `ImportError: libGL.so.1` on Linux | `opencv-python` needs the system OpenGL library: `sudo apt-get install libgl1` |
| Camera does not start | Camera permission denied, camera used by another app, or page not served from `localhost`/HTTPS |
| Video boxes update in steps | Expected on long videos: at most 300 frames are analysed (see the stride shown on the page) |
| `npm run lint` shows 4 warnings | Expected: `react-refresh/only-export-components`, hot-reload only |
| Tests fail with `Cannot read properties of undefined (reading 'getItem')` | Running Vitest with a custom config on Node 25+: keep `execArgv: ["--no-experimental-webstorage"]` from `vitest.config.ts` |
| `npm ci` prints `EBADENGINE` warnings or tests fail to start | Node.js older than 22.13; upgrade to Node 22 or 24 LTS |
| Empty `Drone-Detection-YOLOv8x/` folder | Expected: legacy submodule pointer, not needed |
