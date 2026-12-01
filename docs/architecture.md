# Architecture

This document describes the **implementation that exists in this repository**: a React operator console and a FastAPI backend that serves a YOLOv8s UAV detector. The original DomeWatch concept (YOLOv8 + RF fusion, targeted countermeasures, edge processing, Bhashini) is described in [project-background.md](project-background.md); what is implemented, simulated or missing is listed in [features-and-status.md](features-and-status.md).

## 1. System overview

```
Browser frontend   React console (src/), served by Vite on :8080
   │   Image / Video upload pages, Live Camera page, Detection overview
   ▼
React API service  src/services/api.ts: typed requests, response validation,
   │               errors mapped to kinds (unreachable, model_unavailable, …)
   │   HTTP + multipart/form-data, cross-origin (CORS allow-list)
   ▼
FastAPI backend    backend/domewatch_api/main.py on :8000
   │   size limits, image decoding, video frame sampling
   ▼
YOLOv8s detector   backend/domewatch_api/detector.py: loaded once at startup,
   │               SHA-256 verified, predictions serialised by a lock
   ▼
Detection results  JSON boxes {x1, y1, x2, y2, confidence, class_id, class_name}
   │               in source-image pixels (+ timestamps for video)
   ▼
Frontend overlays  src/components/detection/DetectionOverlay.tsx (SVG) over the
                   image, the live camera or the playing video
```

Everything else in the console (dashboard, alerts, analytics, countermeasures, operators, settings, sign-in) runs entirely in the browser on demo data; it does not call the backend.

Other directories: `bhasini_translate/` holds standalone Python IndicTrans2 experiments with no link to the app (§5).

## 2. Front end

### 2.1 Build and tooling

| File | Role |
|---|---|
| `index.html` | HTML shell; loads `src/main.tsx` and the Lovable editor script `https://cdn.gpteng.co/gptengineer.js` |
| `vite.config.ts` | Dev server on host `::`, port `8080`; React SWC plugin; `lovable-tagger` in development mode; `@` → `./src` alias. The backend's default CORS allow-list expects this port |
| `src/vite-env.d.ts` | Vite client types and the typed `VITE_API_BASE_URL` environment variable |
| `.env.example` | Documents `VITE_API_BASE_URL`; copy to `.env.local` |
| `tsconfig*.json` | Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`); check with `npm run typecheck` |
| `tailwind.config.ts` | Tailwind theme including the `dome-*` colour palette; scans `./src/**/*.{ts,tsx}` excluding tests |
| `components.json` | shadcn/ui generator configuration |
| `eslint.config.js` | ESLint for `**/*.{ts,tsx}` (all application source is TypeScript) |
| `vitest.config.ts`, `src/test/` | Test runner configuration, setup and render helper (see [testing.md](testing.md)) |
| `.github/workflows/ci.yml` | CI: frontend (install, type-check, lint, tests, build) and backend (pytest without the checkpoint) |

### 2.2 Bootstrap

`src/main.tsx` renders `<App />` into `#root`. `src/App.tsx` wraps the router in the following providers (outermost first):

1. `MongoDBProvider` (`src/context/MongoDBContext.tsx`): opens the in-memory mock database on mount (§2.6).
2. `ThemeProvider` (`src/components/ThemeProvider.tsx`): `dark` (default) or `light`; adds the class to `<html>` and persists it under `localStorage["theme"]` (invalid stored values fall back to the default). If browser storage is unavailable, the default theme is used and theme changes still work for the current visit.
3. `TooltipProvider` and the **sonner** toaster (`src/components/ui/sonner.tsx`), which follows the app theme. Sonner is the only toast system.
4. `BrowserRouter`, with React Router's `v7_startTransition` and `v7_relativeSplatPath` future flags enabled (v7 behaviour, no deprecation warnings).

`src/i18n/config.ts` is imported for its side-effect (initialises i18next).

### 2.3 Routing

All routes are public: there are no route guards (see §2.5).

| Path | Page file | Layout | Data source |
|---|---|---|---|
| `/` | `pages/Landing.tsx` | Standalone marketing page | Static |
| `/login` | `pages/Login.tsx` | Tabs: Operator / Authorized Personnel | Simulated sign-in |
| `/dashboard` | `pages/Dashboard.tsx` | `AppLayout` | Hard-coded demo data + `DetectionMap` random motion |
| `/detection` | `pages/Detection.tsx` | `AppLayout` (sidebar: Detection › Overview) | Live backend status (`GET /api/health`, `/api/model`); RF Monitoring and Threat Analysis cards are demo data; unimplemented actions are disabled |
| `/camera-detection` | `pages/CameraDetection.tsx` (**lazy-loaded**) | `AppLayout` (Detection › Live Camera) | Webcam frames → `POST /api/detect/image` |
| `/photo-detection` | `pages/PhotoDetection.tsx` (**lazy-loaded**) | `AppLayout` (Detection › Image Detection) | `POST /api/detect/image` via `services/api.ts` |
| `/video-detection` | `pages/VideoDetection.tsx` (**lazy-loaded**) | `AppLayout` (Detection › Video Detection) | `POST /api/detect/video` via `services/api.ts` |
| `/countermeasures` | `pages/Countermeasures.tsx` | `AppLayout` | Mock database collection (simulation) |
| `/alerts` | `pages/Alerts.tsx` | `AppLayout` | Sample alerts in page state; *Resolve* updates them locally (not saved); other actions are disabled ("Coming soon") |
| `/analytics` | `pages/Analytics.tsx` (**lazy-loaded**) | `AppLayout` | Hard-coded arrays → Recharts |
| `/operators` | `pages/Operators.tsx` | `AppLayout` | Hard-coded array; actions disabled ("Coming soon") |
| `/settings` | `pages/Settings.tsx` | `AppLayout` | *Dark Mode* drives the app theme (`ThemeProvider`); all other settings are disabled ("Coming soon") |
| `*` | `pages/NotFound.tsx` | Standalone | n/a |

Every sidebar link points to one of these routes. `components/dashboard/AppLayout.tsx` is the shared shell for signed-in pages: the sidebar (sticky on large screens, a slide-over sheet opened from the header's menu button on smaller ones) and the header. The sidebar groups the four detection routes under one expandable **Detection** section (Overview, Live Camera, Image Detection, Video Detection); the route paths are unchanged, so existing links keep working. The active entry is derived from the current URL and marked with `aria-current="page"`.

Controls for features that are not implemented use `components/ComingSoonButton.tsx`: a disabled button whose visible tag ("Coming soon" or "Not available") is part of its accessible name.

**Code splitting:** `/analytics` is loaded with `React.lazy` because it is the only page that uses Recharts (about 40% of the JavaScript). `components/LazyRoute.tsx` shows a spinner while the page downloads and a "This page could not be loaded" message with a reload button if the download fails. All other routes are part of the main bundle. See [bundle-analysis.md](bundle-analysis.md).

### 2.4 State management

There is no global store. State lives in four places:

| Mechanism | What it holds | Where |
|---|---|---|
| React component state (`useState`) | Page-local UI state, form inputs, demo data copies | Every page |
| React Context | Mock DB client/connection flags; theme | `context/MongoDBContext.tsx`, `components/ThemeProvider.tsx` |
| `localStorage` | `userRole` (`operator` / `personnel`), `theme` | `hooks/use-user-role.ts`, `components/ThemeProvider.tsx` |
| i18next singleton + `localStorage` | Current UI language, saved under `language` (only `en`, `hi`, `mr` are accepted) | `i18n/config.ts`, `components/ThemeLanguageControls.tsx` |

### 2.5 Roles

`src/hooks/use-user-role.ts` is the single place that reads and writes the role. Unknown or missing values fall back to `operator`.

- The login forms (`components/auth/OperatorLoginForm.tsx`, `components/auth/PersonnelLoginForm.tsx`) accept any input, wait 1.5 s, store the role and navigate to `/dashboard`.
- `Header`, `Sidebar`, `Dashboard` and `Countermeasures` read the role through `useUserRole()`, so the view is consistent on every page.
- For `personnel`: the dashboard shows a *Monitoring Mode* banner; the sidebar disables *Countermeasures* and hides *Operators* and *Settings*; the Countermeasures page is view-only (buttons disabled).
- Logout (Header or Sidebar) clears the role and navigates to `/`.

**The role is a UI preference, not access control.** It is stored client-side and any route can be opened directly by URL. Real authentication would require a backend.

### 2.6 Mock database

`src/lib/mongodb.ts` exports `connectToDatabase()` and `getCollection(name)`, implemented by `MockMongoClient` / `MockDb` / `MockCollection`, which operate on an in-memory object and mirror a subset of the MongoDB driver API (`find(...).toArray()`, `insertOne`, `insertMany`, `updateOne`, `bulkWrite`, `countDocuments`):

- `countermeasures`: seeded with three entries (Drone Jamming, Geofencing, Aerial Interception)
- `alerts`, `detections`: empty arrays

Changes persist while navigating within the app and are lost on page reload. Only `pages/Countermeasures.tsx` uses it. The `AlertData` and `DetectionData` interfaces are declared but unused.

### 2.7 Internationalisation

`src/i18n/config.ts` defines three languages (`en`, `hi`, `mr`) with **seven keys** each (`app.title`, `app.subtitle`, theme and language labels). The language menu in `ThemeLanguageControls.tsx` calls `i18n.changeLanguage`. Only the language menu itself uses `t(...)`, for the three language names, which are written the same way in every language. The `app.*` and `theme.*` keys are defined but not used anywhere, and the remaining UI text is hard-coded English. **Switching language therefore changes no visible text yet.**

The chosen language is saved in `localStorage` and restored on the next visit; unsupported stored values fall back to English. The document's `lang` attribute stays `en`, because most of the UI is English and marking it as Hindi or Marathi would make screen readers mispronounce it.

### 2.8 Components

| Folder | Contents |
|---|---|
| `components/dashboard/` | `Header`, `Sidebar`, `StatusCard`, `ThreatLevel`, `DetectionMap` (CSS grid "map"; drone markers jitter every 2 s via `Math.random`), `SystemStatus`, `AlertTimeline`, `DomeWatchBadge` |
| `components/auth/` | `OperatorLoginForm`, `PersonnelLoginForm` |
| `components/ui/` | The 17 shadcn/ui primitives the app uses: alert, avatar, badge, button, card, dropdown-menu, input, label, progress, scroll-area, separator, sheet, slider, sonner, switch, tabs, tooltip |
| `components/` | `Logo`, `ThemeProvider`, `ThemeLanguageControls`, `LazyRoute` (loading indicator and load-failure recovery for lazily loaded routes) |
| `hooks/` | `use-user-role.ts` |
| `components/detection/` | `DetectionOverlay` (SVG boxes and labels over an image or video), `DetectionList` (class, confidence, box per detection) |
| `services/` | `api.ts`: detection backend client |
| `lib/` | `detection.ts` (labels, device names, video timestamp lookup), `mongodb.ts` (mock database), `file-validation.ts` (upload MIME-type rules), `utils.ts` (`cn`) |

Further shadcn/ui components can be added with the shadcn CLI (`components.json`) when needed.

## 3. Detection flow

### 3.1 API client (`src/services/api.ts`)

The single client used by every detection page.

- **Base URL:** `VITE_API_BASE_URL` (see `.env.example`), default `http://localhost:8000`; trailing slashes are removed.
- **Functions:** `getHealth`, `getModelInfo`, `detectImage(blob, {filename, signal})`, `detectVideo(file, {signal})`.
- **Validation:** successful responses are checked against the expected shape; a mismatch is a `bad_response` error rather than a crash later in rendering.
- **Errors:** every failure is a `DetectionServiceError` with a `kind`: `unreachable` (network failure or CORS refusal), `model_unavailable` (503), `invalid_file` (400), `too_large` (413), `invalid_request` (422), `server` (other statuses) or `bad_response`. Messages come from FastAPI's `detail` when present. Aborted requests are re-thrown unchanged so pages can cancel work silently.

### 3.2 Image detection (`/photo-detection`)

1. The browser checks the file's MIME type (JPEG, PNG, GIF) and shows a local preview from an object URL.
2. The file is posted to `POST /api/detect/image`.
3. The backend reads at most 20 MB, decodes with OpenCV to BGR (the same pixels the research wrapper uses; Pillow is a fallback for formats OpenCV cannot read, such as GIF, first frame) and runs one prediction.
4. The response carries the boxes plus `image_width` / `image_height`. `DetectionOverlay` uses those as its SVG `viewBox`, so box coordinates are used unchanged and scale with the displayed image. `DetectionList` lists class, confidence and box.

### 3.3 Live camera detection (`/camera-detection`)

**Camera ownership.** The browser owns the camera. `getUserMedia` is called only when the user presses *Start Camera*; the stream plays in a local `<video>` element. The tracks are stopped on *Stop Camera*, when leaving the page, and if the page was closed while the permission prompt was open. The backend never opens a camera and has no streaming endpoint.

**Sequential frame inference.** While streaming, a loop:

1. draws the current video frame onto an off-screen canvas and encodes it as JPEG (quality 0.8);
2. posts it to `POST /api/detect/image` and **waits for the result**;
3. schedules the next capture no sooner than 200 ms after the previous one started (at most 5 requests per second).

Exactly one request is in flight at a time and frames are never queued, so a slow backend lowers the effective frame rate instead of building a backlog. Capture is skipped while the tab is hidden. After an error the loop shows "Detection paused … Retrying…" and waits 2 s before trying again. Stopping aborts the in-flight request. The overlay uses `fit="cover"` to match the video's `object-fit`, and shows the most recent result, so boxes can trail fast motion by one round trip.

### 3.4 Video detection (`/video-detection`)

1. The browser checks the MIME type (MP4, MOV) and posts the file to `POST /api/detect/video`.
2. The backend streams the upload to a temporary file (limit 200 MB; deleted afterwards), opens it with OpenCV and samples **at most 300 frames** evenly: `stride = ceil(total_frames / 300)`.
3. For each sampled frame it records the original `frame_index`, a `timestamp_sec` (the container's presentation time when available, otherwise `index / fps`) and the detections.
4. The response lists the sampled frames in time order with `fps`, `stride` and frame size. The video itself is **not** re-encoded or returned.

**Timestamp synchronisation.** The browser plays the user's original file from an object URL. While it plays, the page reads `video.currentTime` every animation frame (and on seek, pause, `timeupdate` and `loadedmetadata` otherwise) and finds, by binary search, the last sampled frame at or before that time (`sampledFrameIndexAt` in `src/lib/detection.ts`). That frame's boxes are drawn until the next sample. To avoid boxes lingering over footage that was never analysed, a sample is only shown for 1.5 × the sample spacing (`sampleHoldSeconds`). React state changes only when the active sample changes.

### 3.5 Backend status (`/detection`)

The Detection overview calls `GET /api/health` and, when the model is loaded, `GET /api/model`, and shows the backend state, whether the model is loaded (with the reason when degraded), the inference device and the model's classes. The full checkpoint identity is available from `GET /api/model`. Its RF Monitoring and Threat Analysis cards are demo data.

## 4. Backend (`backend/`)

| File | Role |
|---|---|
| `domewatch_api/main.py` | `create_app()`: lifespan model loading, CORS, the four endpoints, upload limits |
| `domewatch_api/config.py` | `Settings` from `DOMEWATCH_*` environment variables; pinned `EXPECTED_MODEL_SHA256` |
| `domewatch_api/detector.py` | Checkpoint verification and loading, device selection, `Detector.predict` |
| `domewatch_api/media.py` | `decode_image`, `VideoSampler` |
| `domewatch_api/schemas.py` | Pydantic response models (the API contract) |

### 4.1 Startup and degraded mode

At startup the lifespan handler calls `load_detector`, which:

1. checks that the checkpoint exists (`backend/models/best.pt` or `DOMEWATCH_MODEL_PATH`);
2. computes its SHA-256 and refuses any file that does not match the pinned value;
3. sets `YOLO_OFFLINE=1` (no downloads or analytics), picks the first available device from `DOMEWATCH_DEVICE` (default `mps,cuda,cpu`, CPU as last resort) and loads the model with Ultralytics;
4. runs one warm-up prediction so device problems surface at startup, not on the first request.

If any step fails the service still starts: `GET /api/health` returns `status: "degraded"` with the reason, and `/api/model` and the detection endpoints return `503`.

### 4.2 Concurrency

Endpoints are synchronous functions, so FastAPI runs them in its thread pool and model calls never block the event loop. A lock in `Detector` serialises predictions, because one Ultralytics model instance must not predict from several threads at once.

### 4.3 API

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/api/health` | | `{status: "ok"\|"degraded", model_loaded, device, error}` |
| GET | `/api/model` | | Architecture, task, classes, input size, parameter count, checkpoint file and SHA-256, Ultralytics versions, device, default thresholds |
| POST | `/api/detect/image` | multipart `file`; optional query `conf`, `iou` in [0, 1] | `{detections, image_width, image_height, inference_ms, confidence_threshold, iou_threshold}` |
| POST | `/api/detect/video` | multipart `file`; optional `conf`, `iou` | `{fps, total_frames, frame_width, frame_height, sampled_frames, stride, frames: [{frame_index, timestamp_sec, detections, inference_ms}], confidence_threshold, iou_threshold}` |

Defaults: `conf=0.25`, `iou=0.7`, `imgsz=640` (the research wrapper's settings). Errors are `{detail}` with `400`, `413`, `422` or `503`. CORS allows only `GET`/`POST` from `DOMEWATCH_CORS_ORIGINS` (default `http://localhost:8080`, `http://127.0.0.1:8080`). The backend has no authentication. Interactive docs are at `/docs` while it runs. Full reference: [backend/README.md](../backend/README.md).

The `/predict/image`, `/predict/video` and `/stream/*` endpoints of the original hackathon backend no longer exist and are not used.

## 5. Translation experiments (`bhasini_translate/`)

Despite the folder name, this code does **not** call the Bhashini platform API. It runs AI4Bharat IndicTrans2 models locally via Hugging Face `transformers`.

| File | Description |
|---|---|
| `text_translate.py` | Translates four sample Hindi sentences to Marathi with `ai4bharat/indictrans2-indic-indic-1B`, using `IndicProcessor` for pre/post-processing |
| `text_translate_working.ipynb` | Colab-style notebook: clones IndicTrans2 and IndicTransToolkit, installs dependencies, then demonstrates English→Hindi, Hindi→English and Hindi→Marathi batch translation, with optional 4/8-bit quantisation |

There is no integration between these scripts and the web application.

## 6. Removed submodule pointers

Until the repository clean-up (M6 of the YOLOv8 restoration), three empty Git *gitlinks* without a `.gitmodules` file were tracked. They could not be checked out and were removed from the index. For the record:

| Former path | Pointed to | Notes |
|---|---|---|
| `Drone-Detection-YOLOv8x` | commit `8c6536d3372ee193be0415c731b9e6536a836266` of the original hackathon detection repository (URL never recorded) | Superseded by `backend/`; the served model's provenance is in `backend/models/PROVENANCE.md` |
| `bhasini_translate/IndicTrans2` | commit `87b690cdac21d28dc3a9487c542a3df19b1b47c6` of [AI4Bharat/IndicTrans2](https://github.com/AI4Bharat/IndicTrans2) | The notebook clones the repository itself |
| `bhasini_translate/IndicTransToolkit` | commit `9ca9208435d2d24514b592286e89eb115483d2fb` of [VarunGumma/IndicTransToolkit](https://github.com/VarunGumma/IndicTransToolkit) | The notebook and §8.2 of the setup guide clone it |

The entries remain in Git history before that commit.
