# Features and Status

Each feature is classified by what the code in this repository actually does, verified against the source files.

| Status | Meaning |
|---|---|
| ✅ **Implemented** | Works as described, end to end, with the code in this repository |
| 🟡 **Partially implemented** | Real code path exists but is incomplete or depends on something not in this repository |
| 🔵 **Simulated** | UI exists, but behaviour is faked (hard-coded data, toasts, in-memory mock). The UI labels these as demo data or simulation |
| 📋 **Planned** | Part of the DomeWatch vision; no code in this repository |

## Summary

| Feature | Status | Evidence |
|---|---|---|
| Landing page | ✅ Implemented | `src/pages/Landing.tsx` (performance figures are labelled as design targets) |
| Routing and navigation | ✅ Implemented | `src/App.tsx`, `src/components/dashboard/Sidebar.tsx` (every link resolves to a route) |
| Dark/light theme (persisted, including notifications) | ✅ Implemented | `src/components/ThemeProvider.tsx`, `src/components/ui/sonner.tsx` |
| Responsive layout with mobile sidebar sheet | ✅ Implemented | `src/pages/Dashboard.tsx` and other dashboard pages |
| Role-based views (Operator / Personnel) | ✅ Implemented (UI only) | `src/hooks/use-user-role.ts`; applied consistently in Header, Sidebar, Dashboard and Countermeasures. Not access control |
| UI language switching (en/hi/mr), remembered between visits | 🟡 Partial | `src/i18n/config.ts`: 7 keys, none of which translate application content in use; all visible UI text is hard-coded English, so switching language changes nothing on screen |
| Webcam feed | 🟡 Partial | `src/pages/CameraDetection.tsx`: live preview only; no detection. The page says so |
| Photo drone detection | 🟡 Partial | `src/pages/PhotoDetection.tsx` → `src/services/api.ts` (`POST /predict/image`). Requires the external detection service |
| Video drone detection | 🟡 Partial | `src/pages/VideoDetection.tsx` → `src/services/api.ts` (`POST /predict/video`). Requires the external detection service |
| Detection-service client | 🟡 Partial | `src/services/api.ts`: implements the documented contract with clear error messages; not verified against a running backend because none is available |
| Hindi/English/Marathi text translation | 🟡 Partial (standalone) | `bhasini_translate/`: IndicTrans2 scripts, not connected to the app |
| Authentication | 🔵 Simulated | `src/components/auth/*LoginForm.tsx`: any input accepted; the login screen says so |
| Dashboard statistics, threat level, system status | 🔵 Simulated | `src/pages/Dashboard.tsx`, `src/components/dashboard/*`: hard-coded values |
| Aerial surveillance map | 🔵 Simulated | `src/components/dashboard/DetectionMap.tsx`: random marker movement |
| Alert timeline and Alerts page | 🔵 Simulated | `AlertTimeline.tsx`, `src/pages/Alerts.tsx`: sample alerts; *Resolve* changes them locally (not saved); Respond, Details, history and export report "not available" |
| Analytics charts | 🔵 Simulated | `src/pages/Analytics.tsx` (lazy-loaded): static arrays; export/filters report "not available" |
| Detection systems panel (calibrate, scan RF, update AI) | 🔵 Simulated | `src/pages/Detection.tsx`: status values are demo data; actions report "not available" |
| Countermeasures (jamming, geofencing, interception) | 🔵 Simulated | `src/pages/Countermeasures.tsx` + `src/lib/mongodb.ts`: in-memory toggles, labelled "Simulation • No hardware connected" |
| Operator management | 🔵 Simulated | `src/pages/Operators.tsx`: static list; actions report "not available" |
| Settings (save, API key, password, 2FA) | 🔵 Simulated | `src/pages/Settings.tsx`: not persisted; actions report "not available" |
| Database persistence | 🔵 Simulated | `src/lib/mongodb.ts`: in-memory mock, reset on reload |
| YOLOv8 visual drone detection | 📋 Not in repository | `Drone-Detection-YOLOv8x` is an empty submodule pointer |
| Detection logging with timestamps | 📋 Planned | No code |
| RF signal analysis / AI–RF fusion | 📋 Planned | No code |
| Targeted RF countermeasures | 📋 Planned | No code |
| Offline edge processing | 📋 Planned | No code |
| Bhashini API integration | 📋 Planned | No code calls the Bhashini platform |
| SMS / email / siren alerts | 📋 Planned | No code |

## Feature details

### Detection workflow

The `/detection` page links to three media workflows:

- **Camera detection** (`/camera-detection`): requests camera access with `navigator.mediaDevices.getUserMedia` and plays the stream in a `<video>` element. Start/stop works, the camera is released when leaving the page, and permission errors are reported. Frames are **not** analysed; the page states that live detection requires the detection service.
- **Photo detection** (`/photo-detection`): validates JPG/PNG/GIF and sends the file to `POST {VITE_API_BASE_URL}/predict/image`. On success it reports the number of detected objects and offers the annotated image from the returned `result_image_url`. Without a reachable service it shows "Could not reach the detection service at …".
- **Video detection** (`/video-detection`): validates MP4/MOV and sends the file to `POST {VITE_API_BASE_URL}/predict/video`. On success it offers the processed video returned by the service. Without a reachable service it shows the same error. (Before Milestone 3 this page simulated a 4-second analysis and returned the original file.)

Both upload pages state, below the upload area, that analysis requires the detection service and that it is not included in this repository. The API contract is in [architecture.md](architecture.md#3-detection-backend-expected-api-contract).

### Countermeasures

`/countermeasures` lists three countermeasures from the mock database. Operators can toggle them individually or activate/deactivate all; personnel see the page view-only. Changes are kept in the in-memory mock until the page is reloaded. **No RF jamming, geofencing or interception is performed**; the page and its notifications say so.

### Translation

The web UI offers English, हिंदी and मराठी, and remembers the choice, but there is no translated application content yet. Translations exist for the app title, subtitle and theme labels, but no component displays them; the only translated strings shown are the language names in the menu, which are the same in every language. Switching language therefore does not change any visible text. Separately, `bhasini_translate/` contains IndicTrans2 experiments (see [setup-and-installation.md](setup-and-installation.md#4-translation-experiments-optional)); these are not used by the UI and do **not** call Bhashini.

## Known issues

Issues are listed with their location so they can be addressed in later milestones.

### Missing components

| Issue | Location |
|---|---|
| Detection backend and YOLOv8 model are not in the repository | `Drone-Detection-YOLOv8x` (empty submodule pointer, no `.gitmodules`) |
| IndicTrans2 / IndicTransToolkit directories are empty | `bhasini_translate/IndicTrans2`, `bhasini_translate/IndicTransToolkit` (submodule pointers, no `.gitmodules`) |
| No end-to-end browser tests or tests against a real detection service; the static Landing and Operators pages are untested | See [testing.md](testing.md#known-gaps) |

### Functional limitations

| Issue | Location |
|---|---|
| The detection-service client has not been exercised against a real backend; the service must also allow CORS from the front-end origin | `src/services/api.ts` |
| When `result_image_url` is on another origin, browsers ignore the `download` attribute and open the image in a new tab instead | `src/pages/PhotoDetection.tsx` |
| Countermeasures has no mobile sidebar sheet (unlike the other dashboard pages) | `src/pages/Countermeasures.tsx` |

### Security and trust

| Issue | Location |
|---|---|
| No real authentication; all routes are public; the role is a client-side UI preference | `src/hooks/use-user-role.ts`, `src/App.tsx` |
| Third-party script loaded on every page without integrity pinning (Lovable editor; kept pending confirmation) | `index.html` (`cdn.gpteng.co/gptengineer.js`) |
| Dev server listens on all interfaces (relevant to the open Vite advisories) | `vite.config.ts` (`host: "::"`) |
| Default detection-service URL is plain HTTP (configurable via `VITE_API_BASE_URL`) | `src/services/api.ts` |
| Upload validation checks only the browser-reported MIME type; there is no client-side size limit | `src/pages/PhotoDetection.tsx`, `src/pages/VideoDetection.tsx` |
| Translation scripts load models with `trust_remote_code=True` | `bhasini_translate/` |

### Code quality

| Issue | Location |
|---|---|
| `npm run lint`: 0 errors, 4 warnings, all `react-refresh/only-export-components` (Fast Refresh only, no runtime effect). `button`/`badge` export their style variants (shadcn convention) and `ThemeProvider`/`MongoDBContext` export a hook next to the provider | `src/components/ui/button.tsx`, `src/components/ui/badge.tsx`, `src/components/ThemeProvider.tsx`, `src/context/MongoDBContext.tsx` |
| Initial JavaScript is ~500 kB after lazy-loading Analytics (was ~879 kB); further splitting offers little | [bundle-analysis.md](bundle-analysis.md) |
| `npm audit` reports 4 findings (3 moderate, 1 high) from Vite 5 (dev server) and React Router 6; none reachable in the production bundle. Closing them needs major upgrades | [dependency-and-security-audit.md](dependency-and-security-audit.md#7-milestone-5-security-review) |
