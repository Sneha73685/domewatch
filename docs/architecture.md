# Architecture

This document describes the **implementation that actually exists in this repository**. The original DomeWatch concept (YOLOv8 + RF fusion, targeted countermeasures, edge processing, Bhashini) is described in [project-background.md](project-background.md); the parts of it that are not implemented here are listed in [features-and-status.md](features-and-status.md).

## 1. System overview

```
┌──────────────────────────────── Browser ────────────────────────────────┐
│                                                                         │
│  index.html ─► src/main.tsx ─► src/App.tsx                              │
│                                   │                                     │
│   MongoDBProvider ────────────────┼──► src/lib/mongodb.ts (in-memory)   │
│    └─ ThemeProvider ──────────────┼──► localStorage "theme"             │
│        └─ TooltipProvider + Sonner toaster                              │
│            └─ BrowserRouter ─► 13 routes (src/pages/*)                  │
│                                                                         │
│  i18next (src/i18n/config.ts) – loaded as a side-effect import          │
│  localStorage "userRole" – via src/hooks/use-user-role.ts               │
│                                                                         │
│  PhotoDetection / VideoDetection ─► src/services/api.ts ──┐             │
└───────────────────────────────────────────────────────────┼─────────────┘
                                                            ▼
              Detection backend at VITE_API_BASE_URL (default http://localhost:8000)
              NOT INCLUDED in this repository

bhasini_translate/   Standalone Python scripts (IndicTrans2). No link to the app.
Drone-Detection-YOLOv8x/   Empty submodule pointer (no .gitmodules).
```

DomeWatch, as shipped here, is a **client-side single-page application**. It has no server component, no real database and no detection model. Everything runs in the browser; the photo and video pages call an external detection service when one is available.

## 2. Front end

### 2.1 Build and tooling

| File | Role |
|---|---|
| `index.html` | HTML shell; loads `src/main.tsx` and the Lovable editor script `https://cdn.gpteng.co/gptengineer.js` |
| `vite.config.ts` | Dev server on host `::`, port `8080`; React SWC plugin; `lovable-tagger` in development mode; `@` → `./src` alias |
| `src/vite-env.d.ts` | Vite client types and the typed `VITE_API_BASE_URL` environment variable |
| `.env.example` | Documents `VITE_API_BASE_URL`; copy to `.env.local` |
| `tsconfig*.json` | Strict TypeScript (`strict`, `noUnusedLocals`, `noUnusedParameters`); check with `npm run typecheck` |
| `tailwind.config.ts` | Tailwind theme including the `dome-*` colour palette; scans `./src/**/*.{ts,tsx}` excluding tests |
| `components.json` | shadcn/ui generator configuration |
| `eslint.config.js` | ESLint for `**/*.{ts,tsx}` (all application source is TypeScript) |
| `vitest.config.ts`, `src/test/` | Test runner configuration, setup and render helper (see [testing.md](testing.md)) |
| `.github/workflows/ci.yml` | CI: install, type-check, lint, tests, build |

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
| `services/` | `api.ts`: detection-service client |
| `lib/` | `mongodb.ts` (mock database), `file-validation.ts` (upload MIME-type rules), `utils.ts` (`cn`) |

Further shadcn/ui components can be added with the shadcn CLI (`components.json`) when needed.

## 3. Detection backend: expected API contract

No backend is included. `src/services/api.ts` is the single client used by the routed pages.

- **Base URL:** `VITE_API_BASE_URL` (see `.env.example`), default `http://localhost:8000`; trailing slashes are removed.
- **Errors:** network failures produce a "Could not reach the detection service at …" message; non-2xx responses use the JSON `detail` field when present. Pages show these messages in an error toast.

| Method | Path | Request | Expected response | Used by |
|---|---|---|---|---|
| POST | `/predict/image` | `multipart/form-data`, field `file` | JSON `{ result_image_url: string, midpoints: [{ mid_x, mid_y }] }`; on error `{ detail }`. `result_image_url` may be absolute or relative to the service | `PhotoDetection.tsx` |
| POST | `/predict/video` | `multipart/form-data`, field `file` | Processed video as a binary body; on error `{ detail }` | `VideoDetection.tsx` |

The legacy client removed in Milestone 3 (`src/services/api.js`, available in Git history) also called `GET /health`, `GET /stream/start`, `GET /stream/stop`, `GET /stream/status` (`{ active: boolean }`), `GET /stream/webcam` (an image stream for an `<img>` tag) and `GET /result/image/{filename}`. These endpoints are part of the original backend design but are not used by the current front end.

Because the front end and the service run on different origins in development, the service must allow cross-origin requests (CORS) from the front-end origin.

## 4. Translation experiments (`bhasini_translate/`)

Despite the folder name, this code does **not** call the Bhashini platform API. It runs AI4Bharat IndicTrans2 models locally via Hugging Face `transformers`.

| File | Description |
|---|---|
| `text_translate.py` | Translates four sample Hindi sentences to Marathi with `ai4bharat/indictrans2-indic-indic-1B`, using `IndicProcessor` for pre/post-processing |
| `text_translate_working.ipynb` | Colab-style notebook: clones IndicTrans2 and IndicTransToolkit, installs dependencies, then demonstrates English→Hindi, Hindi→English and Hindi→Marathi batch translation, with optional 4/8-bit quantisation |
| `IndicTrans2/`, `IndicTransToolkit/` | Empty submodule pointers (no `.gitmodules`); the notebook clones these repositories itself |

There is no integration between these scripts and the web application.

## 5. Detection model (`Drone-Detection-YOLOv8x`)

This path is a Git *gitlink* (submodule entry) pointing to commit `8c6536d3372ee193be0415c731b9e6536a836266` of an external repository. Because there is no `.gitmodules` file, Git does not know where that repository lives and the directory is empty after cloning. No YOLOv8 code, weights or Python dependencies are present elsewhere in the repository or its history.
