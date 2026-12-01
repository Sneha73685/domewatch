# DomeWatch – AI-Powered Anti-Drone Security System

> *Securing the skies, one drone at a time.*

[![CI](https://github.com/Sneha73685/domewatch/actions/workflows/ci.yml/badge.svg)](https://github.com/Sneha73685/domewatch/actions/workflows/ci.yml)

DomeWatch is a working **anti-drone security prototype**: a React operator console connected to a FastAPI backend that runs a **YOLOv8s UAV detector** on uploaded images, uploaded videos and a live browser camera. It was first built for **Maha Hackathon 1.0** (theme: *Use of Drones in Disaster Management*), where it placed **Runner-Up**, and went on to win the **Bharat Shiksha Expo Hackathon**.

Visual detection is real. RF monitoring, threat analysis, countermeasures and most dashboard figures are **simulated demonstrations**, labelled as such in the console. DomeWatch is a prototype, not a deployable defence system; see [Feature status](#feature-status).

---

## Contents

- [Motivation](#motivation)
- [The DomeWatch concept](#the-domewatch-concept)
- [Feature status](#feature-status)
- [Detection workflows](#detection-workflows)
- [Screenshots](#screenshots)
- [The detection model](#the-detection-model)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Hackathon achievements](#hackathon-achievements)
- [Team](#team)
- [Limitations](#limitations)
- [Future work](#future-work)
- [Documentation](#documentation)
- [License](#license)

---

## Motivation

Low-cost consumer drones are easy to buy and fly. Restricted and sensitive areas — borders, airports, critical infrastructure, public events and disaster zones — need a way to **detect unauthorised drones early**, **assess the threat** and **respond proportionately** without disrupting legitimate communications. In disaster-management operations, unauthorised drones can also obstruct rescue and relief work. Existing counter-drone systems tend to be expensive, fixed-site and military-oriented, leaving civilian and disaster-management users underserved.

## The DomeWatch concept

The original DomeWatch design set out to:

1. Detect drones visually with a YOLOv8 object-detection model.
2. Fuse AI vision with RF signal analysis for more reliable detection.
3. Apply **targeted** RF countermeasures rather than broad-spectrum jamming.
4. Run offline on portable edge hardware.
5. Communicate with operators in Indian languages (for example Hindi and Marathi) via Bhashini.
6. Serve civilian security and disaster-management use cases.

This repository implements the first item end to end and presents the rest of the operator experience as a clearly labelled demonstration. See [docs/project-background.md](docs/project-background.md) for the full background.

## Feature status

### ✅ Implemented

| Capability | Where |
|---|---|
| YOLOv8s UAV visual detection served by a local FastAPI backend | `backend/` |
| Image upload and inference, with boxes drawn over the image | `/photo-detection` |
| Live browser-camera inference, one frame at a time | `/camera-detection` |
| Uploaded-video analysis with overlays synchronised to the playback timestamp | `/video-detection` |
| Backend health and model status (backend state, model, device, classes) | `/detection`, `GET /api/health`, `GET /api/model` |
| Per-detection confidence, inference time and detection counts | All three detection pages |
| Operator console: landing, sign-in screen, dashboard, navigation, dark/light theme, responsive layout | `src/` |

### 🔵 Simulated / demonstration

| Capability | What actually happens |
|---|---|
| RF monitoring | Demo values on the Detection overview; actions are disabled |
| Threat analysis | Demo values; no classification beyond the visual UAV class |
| Countermeasures (jamming, geofencing, interception) | In-memory toggles, labelled "Simulation • No hardware connected" |
| Dashboard statistics, threat level, surveillance map | Hard-coded or randomly animated sample data, labelled "Demo data" |
| Alerts and analytics | Sample data; changes are not saved |
| Sign-in and Operator / Authorized Personnel roles | Any input is accepted; the role only changes the UI, it is not access control |
| Operator management and settings | Static lists; most actions report "Coming soon" / "Not available" |

### ❌ Not implemented

- RF signal detection hardware integration.
- RF jamming or any other countermeasure hardware.
- Autonomous or operational defence of any kind.
- Production-grade deployment, authentication and security hardening.
- Detection logging, persistence, or alerting (SMS / email / siren).
- Bhashini integration and translated UI text (the language selector exists, but no text is translated yet).
- Offline edge-hardware packaging.

`bhasini_translate/` holds standalone IndicTrans2 translation experiments that are not connected to the app. The full feature-by-feature breakdown is in [docs/features-and-status.md](docs/features-and-status.md).

## Detection workflows

All three workflows send media from the browser to the backend at `VITE_API_BASE_URL` (default `http://localhost:8000`) and draw the returned boxes as an SVG overlay on top of the original media. Box coordinates are in source-image pixels, so the overlay scales with the picture.

- **Image** — choose a JPG, PNG or GIF. The image is posted to `POST /api/detect/image`; the page shows the image with boxes, each detection's class and confidence, and the inference time.
- **Live camera** — the browser opens the camera (`getUserMedia`) and keeps ownership of it; the backend never touches a camera. Frames are captured as JPEG and sent **one at a time**: the next frame is captured only after the previous result arrives, at most five per second. A slow backend lowers the frame rate rather than building a queue. Boxes show the most recent result and may lag slightly behind the live picture.
- **Video** — choose an MP4 or MOV. The backend samples up to 300 frames evenly across the video and returns per-frame detections with timestamps. The browser plays **your original file** and, as it plays or seeks, overlays the detections of the sampled frame on screen at that moment. No video is re-encoded.

## Screenshots

Captured from the current production build at 1440 × 900, with the detection backend running the YOLOv8s checkpoint on Apple Silicon (MPS). Every box, confidence value and model status shown was produced by the running backend; nothing was drawn or edited by hand.

### Detection (real model output)

| | |
|---|---|
| ![Image Detection page: a quadcopter against blue sky with a red box labelled "UAV 92%", and below it 1 detection, 58 ms inference, 1280 × 720 px](docs/screenshots/photo-detection.jpg) **Image detection.** One upload, one detection at 92% confidence. | ![Video Detection page paused at 3.70 s: a white quadcopter above a street boxed as "UAV 92%", with 90 of 90 sampled frames containing UAVs and 13 ms mean inference](docs/screenshots/video-detection.jpg) **Video detection.** Boxes follow the playback position of the original video. |
| ![Live Camera Detection page: a quadcopter over a sports field boxed as "UAV 90%", 1 UAV detection, 28 ms inference](docs/screenshots/camera-detection.jpg) **Live camera.** Frames captured in the browser and sent one at a time. | ![Detection Systems overview: Visual Detection card showing Backend Connected, YOLOv8s loaded, Apple GPU (MPS), class UAV; RF Monitoring and Threat Analysis cards marked demo data](docs/screenshots/detection-overview.png) **Detection overview.** Live backend and model status; the RF and threat cards are demo data. |

> **About the detection imagery.** The drone images in the three detection screenshots are frames from the test split of the [DUT Anti-UAV](https://github.com/wangdongdut/DUT-Anti-UAV) dataset, the dataset the checkpoint was evaluated on. They are used here for demonstration only, and the licensing terms for redistributing the dataset's imagery have **not** been independently established. No dataset files are included in this repository.
>
> How each image was produced: the **image** screenshot is test frame `test_00376.jpg` uploaded through the page. The **video** screenshot uses a 9-second MP4 assembled locally from six test frames (each held 1.5 s), uploaded through the page and paused at 3.70 s. For the **live camera** screenshot, Chrome's file-backed fake capture device was fed one test frame (`test_01311.jpg`), so the page's real camera pipeline ran (getUserMedia → frame capture → backend → overlay), but the input was not a physical camera. Camera detection with a physical webcam was verified separately in a real browser.

### Console (demo data)

| | |
|---|---|
| ![Landing page with the DomeWatch logo, the tagline "Securing the skies, one drone at a time" and an Access System button](docs/screenshots/landing.png) **Landing page** | ![Operator Login form with Operator ID, Password and Security Token fields and the note that any values are accepted](docs/screenshots/login.png) **Sign-in (simulated: any values are accepted)** |
| ![Operator dashboard with detection, RF, alert and countermeasure tiles, a threat level card, a surveillance map and system status, all sample data](docs/screenshots/dashboard.png) **Operator dashboard (demo data)** | ![Countermeasures page with Drone Jamming, Geofencing and Aerial Interception cards and a "Simulation • No hardware connected" badge](docs/screenshots/countermeasures.png) **Countermeasures (simulation, no hardware)** |
| ![Analytics Dashboard with a weekly detections bar chart, a system performance line chart and threat assessment figures, all sample data](docs/screenshots/analytics.png) **Analytics (demo data)** | |

## The detection model

DomeWatch serves an existing checkpoint from the author's UAV detection research project: **YOLOv8s, one class (`UAV`)**, trained on the DUT Anti-UAV detection subset. It was not trained or modified for DomeWatch. The weights file is **not committed**; the backend only loads a file whose SHA-256 matches the pinned value. Provenance, training details and restoration steps: [backend/models/PROVENANCE.md](backend/models/PROVENANCE.md).

Detections shown in the console are a qualitative demonstration, not an accuracy measurement. The model's evaluated metrics live in the research project and are not restated here.

## Architecture

```
Browser (React console, Vite dev server :8080)
  │  Image / Video / Camera pages capture or upload media
  ▼
src/services/api.ts   typed client, response validation, error kinds
  │  HTTP, multipart/form-data (CORS)
  ▼
FastAPI backend :8000 (backend/domewatch_api)
  │  decode image (OpenCV) / sample video frames
  ▼
YOLOv8s detector   loaded once, SHA-256 verified, one prediction at a time
  │
  ▼
JSON detections  {x1, y1, x2, y2, confidence, class_name} in source pixels
  │
  ▼
DetectionOverlay (SVG) over the image, live camera or playing video
```

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | `ok` or `degraded` (with the reason), model loaded, device |
| `GET /api/model` | Architecture, classes, checkpoint SHA-256, Ultralytics version, defaults |
| `POST /api/detect/image` | Detections for one image (also used for camera frames) |
| `POST /api/detect/video` | Detections for frames sampled across a video, with timestamps |

If the checkpoint is missing or its hash does not match, the backend still starts in **degraded mode**: health reports why and the detection endpoints return `503`, which the console shows as "model unavailable". Details: [docs/architecture.md](docs/architecture.md) and [backend/README.md](backend/README.md).

<details>
<summary>Repository structure</summary>

```
.
├── backend/                    # FastAPI detection backend (Python 3.12)
│   ├── domewatch_api/          # App, settings, detector, media decoding, schemas
│   ├── models/PROVENANCE.md    # Checkpoint identity and restore steps (best.pt is git-ignored)
│   ├── tests/                  # pytest; `model`-marked tests need the real checkpoint
│   ├── requirements.txt        # Pinned runtime dependencies
│   └── requirements-dev.txt    # + pytest, httpx
├── src/
│   ├── pages/                  # One file per route (detection pages included)
│   ├── components/detection/   # DetectionOverlay, DetectionList
│   ├── components/             # dashboard/, auth/, ui/ (shadcn), theme and language controls
│   ├── services/api.ts         # Detection backend client
│   ├── lib/                    # detection helpers, file validation, mock data store
│   └── **/*.test.ts(x)         # Vitest tests next to the code they cover
├── .github/workflows/ci.yml    # Frontend and backend CI
├── .env.example                # VITE_API_BASE_URL
├── bhasini_translate/          # Standalone IndicTrans2 experiments
└── docs/                       # Documentation and screenshots
```

</details>

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | TypeScript (strict), React 18, Vite 5, React Router 6, Tailwind CSS 3, shadcn/ui (Radix UI), lucide-react, sonner, Recharts, i18next |
| Backend | Python 3.12, FastAPI, Uvicorn, python-multipart |
| Detection | Ultralytics 8.4.120 (YOLOv8s), PyTorch 2.13, OpenCV, NumPy, Pillow |
| Testing | Vitest, React Testing Library, jsdom (frontend); pytest, FastAPI TestClient (backend) |
| Tooling | ESLint 9, typescript-eslint, GitHub Actions; scaffolded with Lovable (`lovable-tagger`) |

Inference runs on Apple Silicon (MPS), NVIDIA (CUDA) or CPU, whichever is available first.

## Getting started

**Prerequisites:** Node.js 22.13+ (22 or 24 LTS) with npm, **Python 3.12**, Git, a modern browser. The camera page needs camera permission and `localhost` or HTTPS.

The step-by-step guide, including troubleshooting, is [docs/setup-and-installation.md](docs/setup-and-installation.md). The short version:

```bash
git clone https://github.com/Sneha73685/domewatch.git
cd domewatch

# 1. Backend
cd backend
python3.12 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt     # runtime + test dependencies

# 2. Restore the checkpoint (not in Git) and verify it
#    see backend/models/PROVENANCE.md#restoring-the-checkpoint
shasum -a 256 models/best.pt
# must print 01d36669adb95292453253905c34632a5619b42a4f6730beefb3460b5ea7705e

# 3. Start the API (keep this terminal open)
.venv/bin/uvicorn domewatch_api.main:app --host 127.0.0.1 --port 8000
```

```bash
# 4. In a second terminal: check the API
curl http://127.0.0.1:8000/api/health
# {"status":"ok","model_loaded":true,"device":"mps","error":null}

# 5. Frontend, from the repository root
npm ci
npm run dev -- --host 127.0.0.1
```

Open **http://localhost:8080**, sign in with any values (sign-in is simulated) and open **Detection** in the sidebar.

## Testing

```bash
# Frontend (repository root): 208 tests in 25 files
npm run lint
npm run typecheck
npx vitest run          # or: npm test
npm run build

# Backend (from backend/): 47 tests
.venv/bin/python -m pytest                  # all tests
.venv/bin/python -m pytest -m "not model"   # 43 tests, no checkpoint needed
.venv/bin/pip check
```

Frontend tests mock the camera, network and backend; they verify how the console behaves. Backend API tests use a fake detector. The 4 `model`-marked tests load the real checkpoint and check that DomeWatch's detections match the research project's own inference wrapper; they are skipped when the checkpoint or the sibling research project is absent.

CI (`.github/workflows/ci.yml`) runs on pushes to `main` and on pull requests: type-check, lint, tests with coverage and build on Node 22 and 24, plus the backend tests that do not need the checkpoint on Python 3.12. See [docs/testing.md](docs/testing.md).

## Hackathon achievements

| Event | Result |
|---|---|
| **Maha Hackathon 1.0**: theme *Use of Drones in Disaster Management* | 🥈 **Runner-Up**, ₹1 lakh prize |
| **Bharat Shiksha Expo Hackathon** | 🏆 **Winning project** (DomeWatch) |

## Team

The same team built DomeWatch for both hackathons:

| Member | Role |
|---|---|
| Sneha [@Sneha73685](https://github.com/Sneha73685) | Team Lead, AI/ML and System Integration |
| Ameya Khyati [@ameyakhyati](https://github.com/ameyakhyati) | Frontend Development |
| Sarthak Rawat [@sarthakrawat498](https://github.com/sarthakrawat498) | Backend and APIs |
| Param Saxena [@BLANK-Zora](https://github.com/BLANK-Zora) | AI/ML Development |

Thanks to the open-source projects DomeWatch builds on, including [Ultralytics YOLOv8](https://github.com/ultralytics/ultralytics), [FastAPI](https://github.com/fastapi/fastapi), [AI4Bharat IndicTrans2](https://github.com/AI4Bharat/IndicTrans2), and [shadcn/ui](https://github.com/shadcn-ui/ui).

## Limitations

- **Visual detection only.** One class (`UAV`); no tracking across frames, no temporal smoothing, no RF input.
- **The checkpoint is not distributed.** Without `backend/models/best.pt` (matching the pinned SHA-256) the backend runs in degraded mode and detection is unavailable.
- **Video analysis is sampled**: at most 300 frames per video, so boxes on long videos update only every few frames. Limits: images 20 MB, videos 200 MB.
- **Camera detection depends on round-trip latency**; boxes can trail fast motion.
- **Demo data everywhere else**: dashboard, alerts, analytics, operators and countermeasures are simulations held in browser memory.
- **No real authentication or access control**; all routes are public and the backend has no auth. Run it on `127.0.0.1` only.
- **Development tooling** (Vite 5) has open `npm audit` advisories affecting the dev server, which listens on all interfaces by default; prefer `npm run dev -- --host 127.0.0.1`. Details: [docs/dependency-and-security-audit.md](docs/dependency-and-security-audit.md).
- The page loads a Lovable editor script from `cdn.gpteng.co` (`index.html`).

The complete list is in [docs/features-and-status.md](docs/features-and-status.md#known-issues).

## Future work

- Temporal consistency / tracking for camera and video detection.
- Detection logging, so the dashboard and alerts can show real events instead of demo data.
- RF signal analysis and AI/RF fusion; targeted RF countermeasures (hardware-dependent).
- Offline edge deployment.
- Bhashini-based multilingual alerts and full UI translation.
- Real authentication and role-based access control.
- Upgrades to Vite 6+ and React Router 7 to close the remaining audit advisories.

## Documentation

| Document | Contents |
|---|---|
| [docs/project-background.md](docs/project-background.md) | Problem, vision, use cases, hackathons and team |
| [docs/architecture.md](docs/architecture.md) | Frontend, backend, detection flow and API |
| [docs/features-and-status.md](docs/features-and-status.md) | Feature-by-feature status and known issues |
| [docs/setup-and-installation.md](docs/setup-and-installation.md) | Full local setup, checkpoint restoration, troubleshooting |
| [docs/testing.md](docs/testing.md) | Frontend and backend tests, coverage and CI |
| [backend/README.md](backend/README.md) | Backend configuration and API reference |
| [backend/models/PROVENANCE.md](backend/models/PROVENANCE.md) | Checkpoint identity, training provenance, restoration |
| [docs/bundle-analysis.md](docs/bundle-analysis.md) | JavaScript bundle composition |
| [docs/dependency-and-security-audit.md](docs/dependency-and-security-audit.md) | Dependencies and `npm audit` findings |
| [docs/repository-maintenance.md](docs/repository-maintenance.md) | Maintenance log from the earlier clean-up phase |

## License

No license file is included yet. An earlier version of this README stated MIT; the intended license is pending confirmation by the project owner. Until a `LICENSE` file is added, all rights are reserved by default.
