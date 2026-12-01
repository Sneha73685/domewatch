# Features and Status

Each feature is classified by what the code in this repository actually does, verified against the source files.

| Status | Meaning |
|---|---|
| ✅ **Implemented** | Works end to end with the code in this repository (the detection features also need the locally restored checkpoint) |
| 🟡 **Partial** | A real code path exists but is incomplete |
| 🔵 **Simulated** | UI exists, but behaviour is a demonstration (hard-coded data, in-memory mock). The UI labels these as demo data or simulation |
| ❌ **Not implemented** | Part of the DomeWatch vision; no code in this repository |

## Summary

### Implemented

| Feature | Evidence |
|---|---|
| YOLOv8s UAV visual detection (one class, `UAV`) | `backend/domewatch_api/detector.py`; checkpoint identity in `backend/models/PROVENANCE.md` |
| Checkpoint verification (SHA-256) and degraded mode when the model is unavailable | `backend/domewatch_api/detector.py`, `main.py` |
| Image upload and inference with box overlay, per-detection class and confidence, inference time | `src/pages/PhotoDetection.tsx` → `POST /api/detect/image` |
| Live browser-camera inference, sequential frames (at most 5/s, one request in flight) | `src/pages/CameraDetection.tsx` → `POST /api/detect/image` |
| Uploaded-video analysis (≤ 300 sampled frames) with overlays synchronised to playback time | `src/pages/VideoDetection.tsx`, `src/lib/detection.ts` → `POST /api/detect/video` |
| Backend health and model status (backend state, model, device, classes) | `src/pages/Detection.tsx` → `GET /api/health`, `GET /api/model` |
| Typed API client with response validation and specific error messages | `src/services/api.ts` |
| Landing page | `src/pages/Landing.tsx` (performance figures are labelled as design targets) |
| Routing and navigation, including the grouped Detection section in the sidebar | `src/App.tsx`, `src/components/dashboard/Sidebar.tsx` |
| Dark/light theme (persisted, including notifications) | `src/components/ThemeProvider.tsx`, `src/components/ui/sonner.tsx` |
| Responsive layout with mobile sidebar sheet | `src/components/dashboard/AppLayout.tsx` |
| Role-based views (Operator / Personnel), UI only, not access control | `src/hooks/use-user-role.ts` |

### Partial

| Feature | Evidence |
|---|---|
| UI language switching (en/hi/mr), remembered between visits | `src/i18n/config.ts`: the selector works, but all visible UI text is hard-coded English, so switching language changes nothing on screen |
| Hindi/English/Marathi text translation | `bhasini_translate/`: standalone IndicTrans2 scripts, not connected to the app |

### Simulated / demonstration

| Feature | Evidence |
|---|---|
| RF monitoring | `src/pages/Detection.tsx`: demo values; *Scan New Frequencies* and similar actions are disabled ("Coming soon" / "Not available") |
| Threat analysis | `src/pages/Detection.tsx`: demo values; no classification beyond the detector's `UAV` class |
| Countermeasures (jamming, geofencing, interception) | `src/pages/Countermeasures.tsx` + `src/lib/mongodb.ts`: in-memory toggles, labelled "Simulation • No hardware connected" |
| Dashboard statistics, threat level, system status | `src/pages/Dashboard.tsx`, `src/components/dashboard/*`: hard-coded values, labelled "Demo data" |
| Aerial surveillance map | `src/components/dashboard/DetectionMap.tsx`: random marker movement |
| Alert timeline and Alerts page | `AlertTimeline.tsx`, `src/pages/Alerts.tsx`: sample alerts; *Resolve* changes them locally (not saved) |
| Analytics charts | `src/pages/Analytics.tsx` (lazy-loaded): static arrays |
| Authentication | `src/components/auth/*LoginForm.tsx`: any input accepted; the login screen says so |
| Operator management | `src/pages/Operators.tsx`: static list; actions disabled |
| Settings (save, API key, password, 2FA) | `src/pages/Settings.tsx`: only *Dark Mode* works; the rest is not persisted or disabled |
| Database persistence | `src/lib/mongodb.ts`: in-memory mock, reset on reload |

### Not implemented

| Feature | Notes |
|---|---|
| RF signal detection hardware integration | No code reads any RF hardware |
| RF jamming or any countermeasure hardware | No code controls any hardware |
| AI–RF fusion | Detection is visual only |
| Fully operational or autonomous defence | DomeWatch only reports detections to an operator |
| Production-grade deployment and security | No authentication on the console or the backend, no TLS, no deployment configuration |
| Tracking / temporal consistency across frames | Each frame is detected independently |
| Detection logging, persistent alerts, SMS / email / siren alerts | Detections are shown, not stored |
| Offline edge-hardware packaging | The backend runs locally but is not packaged for edge devices |
| Bhashini API integration | No code calls the Bhashini platform |

## Feature details

### Detection workflows

All three workflows require the backend (`backend/`) to be running with the checkpoint restored. Without it, the pages show either "Could not reach the detection backend at …" (not running, or CORS refused) or "Detection model unavailable: …" (running in degraded mode).

- **Image detection** (`/photo-detection`): validates JPG/PNG/GIF in the browser, shows the image with detection boxes and labels ("UAV 87%"), a list of detections with confidence and box, the detection count and the inference time.
- **Live camera** (`/camera-detection`): the browser opens the camera only after *Start Camera*, captures one JPEG frame at a time, waits for its result and only then captures the next (at most 5 per second). Boxes show the latest result and may lag the live picture slightly. The camera is released on *Stop Camera* and when leaving the page. Errors pause detection with a visible message and retry after 2 s.
- **Video detection** (`/video-detection`): validates MP4/MOV, uploads the file once, and plays the original file locally with boxes from the sampled frame that matches the current playback position, including after seeking. The page reports the number of sampled frames with detections, the sampling stride and the mean inference time.

How each flow works internally is described in [architecture.md](architecture.md#3-detection-flow).

### Detection overview

`/detection` shows the live backend state (connected or unreachable), whether the YOLOv8 model is loaded (with the reason when the backend is degraded), the inference device and the model's classes. The RF Monitoring and Threat Analysis cards next to it are demo data, as the page footer states.

### Countermeasures

`/countermeasures` lists three countermeasures from the mock database. Operators can toggle them individually or all at once; personnel see the page view-only. **No RF jamming, geofencing or interception is performed**; the page and its notifications say so.

### Translation

The web UI offers English, हिंदी and मराठी and remembers the choice, but no application text is translated yet. Separately, `bhasini_translate/` contains IndicTrans2 experiments (see [setup-and-installation.md](setup-and-installation.md#8-translation-experiments-optional)); these are not used by the UI and do **not** call Bhashini.

## Known issues

### Detection

| Issue | Location |
|---|---|
| The checkpoint is not distributed with the repository; it must be restored locally (see `backend/models/PROVENANCE.md`) | `backend/models/` |
| Video analysis samples at most 300 frames, so on long videos boxes update only every `stride` frames | `backend/domewatch_api/config.py` (`max_video_frames`) |
| Camera boxes trail fast motion by one request round trip | `src/pages/CameraDetection.tsx` |
| Detections are a qualitative demonstration, not an accuracy measurement | See `backend/models/PROVENANCE.md` |

### Missing components

| Issue | Location |
|---|---|
| Legacy hackathon detection repository is an empty submodule pointer (unused) | `Drone-Detection-YOLOv8x` (no `.gitmodules`) |
| IndicTrans2 / IndicTransToolkit directories are empty | `bhasini_translate/IndicTrans2`, `bhasini_translate/IndicTransToolkit` (submodule pointers, no `.gitmodules`) |
| No automated end-to-end browser tests; real camera and real-model behaviour were verified manually | See [testing.md](testing.md#known-gaps) |

### Security and trust

| Issue | Location |
|---|---|
| No real authentication; all routes are public; the role is a client-side UI preference | `src/hooks/use-user-role.ts`, `src/App.tsx` |
| The backend has no authentication; keep it bound to `127.0.0.1` | `backend/README.md` |
| Third-party script loaded on every page without integrity pinning (Lovable editor; kept pending confirmation) | `index.html` (`cdn.gpteng.co/gptengineer.js`) |
| Dev server listens on all interfaces (relevant to the open Vite advisories) | `vite.config.ts` (`host: "::"`) |
| Default backend URL is plain HTTP (configurable via `VITE_API_BASE_URL`) | `src/services/api.ts` |
| Upload validation in the browser checks only the reported MIME type; size limits are enforced by the backend (20 MB images, 200 MB videos) | `src/lib/file-validation.ts`, `backend/domewatch_api/config.py` |
| Translation scripts load models with `trust_remote_code=True` | `bhasini_translate/` |

### Code quality

| Issue | Location |
|---|---|
| `npm run lint`: 0 errors, 4 warnings, all `react-refresh/only-export-components` (Fast Refresh only, no runtime effect) | `src/components/ui/button.tsx`, `src/components/ui/badge.tsx`, `src/components/ThemeProvider.tsx`, `src/context/MongoDBContext.tsx` |
| `npm audit` reports findings from Vite 5 (dev server) and React Router 6; none reachable in the production bundle. Closing them needs major upgrades | [dependency-and-security-audit.md](dependency-and-security-audit.md) |
| Backend tests print a Starlette deprecation warning about `httpx` in `TestClient` (test-only, no runtime effect) | `backend/requirements-dev.txt` |
