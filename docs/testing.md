# Testing

DomeWatch has two automated test suites: the **frontend** (Vitest, 208 tests in 25 files) and the **detection backend** (pytest, 47 tests in 3 files). A GitHub Actions workflow runs both on every push to `main` and every pull request; the backend job runs only the tests that do not need the model checkpoint.

> **Scope.** Frontend tests exercise the React application in a simulated browser (jsdom), with the camera, the network and the detection backend **mocked**: they show the console handles those APIs correctly, not that a camera or the model works. Backend API tests use a fake detector. Only the 4 `model`-marked backend tests run the real YOLOv8s checkpoint. Real camera, image and video detection in a browser were verified manually. Nothing tests RF hardware, because none is integrated.

## Frontend

### Commands

| Command | What it does |
|---|---|
| `npm test` | Run all tests once (`vitest run`) |
| `npm run test:watch` | Re-run affected tests on file changes |
| `npm run test:coverage` | Run all tests with coverage; HTML report in `coverage/index.html` |
| `npm run typecheck` | Strict TypeScript check of the app, tests and config files |
| `npm run lint` | ESLint |

Run a single file or test by name: `npx vitest run src/pages/PhotoDetection.test.tsx -t "unavailable"`.

> `npx tsc --noEmit` on its own checks **nothing** in this repository: the root `tsconfig.json` only references `tsconfig.app.json` and `tsconfig.node.json`. Use `npm run typecheck`.

### Tooling

| Package | Purpose |
|---|---|
| `vitest` 4 | Test runner (Vite-based, Jest-compatible API) |
| `@vitest/coverage-v8` | Coverage using V8's built-in instrumentation |
| `jsdom` 29 | Browser-like DOM for component tests |
| `@testing-library/react`, `@testing-library/dom` | Render components and query them as users and assistive technology do |
| `@testing-library/user-event` | Realistic typing, clicking, keyboard and file-upload interactions |
| `@testing-library/jest-dom` | DOM matchers such as `toBeDisabled`, `toHaveAccessibleName`, `toHaveClass` |

**Why Vitest 4 when the app uses Vite 5:** Vitest 3 bundles `tinypool` versions with two critical advisories, and Vitest's own moderate advisories are fixed only in 4.1.12+. Vitest 4 requires Vite 6+, so npm installs a separate Vite 8 for the test runner only (`node_modules/vitest/node_modules/vite`); the application is still built with Vite 5. Consequences:

- `vitest.config.ts` is standalone and does **not** load `vite.config.ts` (the app's React SWC and `lovable-tagger` plugins support only Vite ≤ 5). JSX is compiled using `"jsx": "react-jsx"` from `tsconfig.app.json`.
- `esbuild@^0.28.2` and `@types/node@^22.20.5` are declared as dev dependencies to satisfy optional peer dependencies of the test runner's Vite 8, keeping `npm ls` clean. The production build was verified byte-identical before and after.

**Node.js:** 22.13+ (jsdom 29 and jest-dom 6.9 require Node 22). On Node 25+, the test workers run with `--no-experimental-webstorage`, because Node's experimental global `localStorage` would otherwise shadow jsdom's (see `vitest.config.ts`).

### Layout and conventions

- Tests live next to the code they cover: `Foo.tsx` → `Foo.test.tsx`.
- `src/test/setup.ts` loads jest-dom matchers and the app's i18n configuration, adds minimal stand-ins for browser APIs jsdom lacks (`matchMedia`, `ResizeObserver`, pointer capture, `scrollIntoView`), and resets the DOM, `localStorage` and the theme class after each test.
- `src/test/render.tsx` (`renderWithProviders`) renders a component inside the same providers as `App.tsx` — mock data store, theme, tooltip, the real sonner toaster and a router — so tests assert on **notifications users actually see** and observe navigation through real routes. Options: `role` (pre-sets the signed-in role), `route`, `path`, `routes`, `userOptions`.
- Elements are queried by **role and accessible name** (`getByRole("button", { name: "Start Camera" })`). This also guards the accessibility fixes: a control that loses its name fails the test.
- The simulated 1.5-second sign-in and sign-out delays use fake timers rather than real waiting.
- The mock database is module-level state; tests that change it load fresh modules (`vi.resetModules()`) so they cannot affect each other.
- Test files are excluded from Tailwind's `content` scan so words in tests cannot generate CSS.

#### What is mocked

| Dependency | How | Where |
|---|---|---|
| Detection backend (`fetch`) | `vi.stubGlobal("fetch", …)` returning `Response` objects, rejections or never-settling promises | `services/api.test.ts`, Detection, Photo, Video and Camera page tests |
| Camera (`navigator.mediaDevices.getUserMedia`) | Stub returning a fake stream whose track records `stop()` calls, or rejecting with `NotAllowedError`; frame capture and timers are faked | `CameraDetection.test.tsx` |
| Object URLs | `URL.createObjectURL` / `revokeObjectURL` stubs (jsdom does not implement them) | `VideoDetection.test.tsx` |
| Data-store failure | `vi.doMock("@/lib/mongodb")` with a rejecting `connectToDatabase` | `Countermeasures.test.tsx` |
| Environment variable | `vi.stubEnv("VITE_API_BASE_URL", …)` | `services/api.test.ts` |

### What is tested

| File | Tests | Behaviour covered |
|---|---|---|
| `App.test.tsx` | 8 | Analytics loads on demand behind a loading state; the four detection routes keep their paths and select the right sidebar entry; 404; rendering when browser storage is unavailable |
| `branding.test.ts` | 4 | DomeWatch favicons, title and description; no Lovable branding in metadata or public assets |
| `components/LazyRoute.test.tsx` | 3 | Loading indicator, loaded page, recovery message when a page fails to download |
| `components/ThemeProvider.test.tsx` | 6 | Default, restore, invalid stored value, switching, unreadable/unwritable storage |
| `components/ThemeLanguageControls.test.tsx` | 3 | Theme toggle, language menu (choice saved), keyboard operation |
| `components/auth/LoginForms.test.tsx` | 7 | Labelled inputs, simulated sign-in delay, stored role, honest copy, `?type=` tab selection, navigation |
| `components/dashboard/Header.test.tsx` | 2 | Notifications labelled as demo data; Profile marked coming soon; Settings link |
| `components/dashboard/Sidebar.test.tsx` | 10 | Grouped Detection section at the existing routes, keyboard expand/collapse, every entry resolves, personnel restrictions |
| `components/detection/DetectionOverlay.test.tsx` | 3 | Boxes in source-pixel coordinates, `object-fit: cover` for the camera, nothing rendered without a valid size |
| `hooks/use-user-role.test.ts` | 7 | Default role, valid/invalid stored values, storage exceptions, set/clear, hook |
| `i18n/config.test.ts` | 11 | Same keys in en/hi/mr, switching, fallback, saving and restoring the language |
| `lib/detection.test.ts` | 13 | Video timestamp lookup (before first sample, between samples, hold time, seeking backwards), hold-time formula, label/time/device formatting |
| `lib/file-validation.test.ts` | 11 | Accepted/rejected image and video MIME types, `accept` attribute values |
| `lib/mongodb.test.ts` | 7 | Seed data, synchronous `find()` cursor (regression), filters, persistence, `bulkWrite` |
| `services/api.test.ts` | 25 | Base URL, request shape for each endpoint, response validation, every error kind (unreachable, 400, 413, 422, 503, other, malformed), FastAPI `detail` formats, abort pass-through |
| `pages/Detection.test.tsx` | 13 | Live backend status (connected, degraded with reason, unreachable), model and device display, demo labelling of RF/threat cards, unavailable actions, navigation |
| `pages/PhotoDetection.test.tsx` | 11 | Invalid type, loading state, boxes with class, confidence and timing, zero detections, unreachable backend and 503/413/400 messages, preview release, keyboard file picker |
| `pages/CameraDetection.test.tsx` | 16 | Start/stop releases the camera (also on leaving the page and when access is granted after the page closed); camera error messages; JPEG frame sent and overlaid; never more than one request in flight; request-rate limit; slow retries while unreachable; model-unavailable reason then recovery; no capture while the tab is hidden; stopping cancels the request in flight |
| `pages/VideoDetection.test.tsx` | 10 | Invalid type; unreachable, 503, 413 and 400 errors; original file played with an overlay (no processed video); boxes follow seeking and playback, loop stops when paused; video and loop released on leaving or replacing |
| `pages/Countermeasures.test.tsx` | 8 | Loads store data, simulation badge, toggles, persistence across visits, personnel view-only, store failure |
| `pages/Dashboard.test.tsx` | 9 | Operator vs personnel views, no dead links, demo-data labelling, mobile navigation dialog, sign-out |
| `pages/Landing.test.tsx` | 8 | Every *Access System* button opens the login page; no other interactive controls |
| `pages/Alerts.test.tsx` | 6 | Local *Resolve*, not-saved notice, unavailable actions |
| `pages/Analytics.test.tsx` | 3 | Sections and demo-data label; Filters and Export report "not available" |
| `pages/Settings.test.tsx` | 4 | Named switches and slider, local toggling, "not saved" notice, password form |

### Do the tests catch regressions?

During the earlier maintenance phase (Milestones 4 and 5), seven previously fixed bugs were temporarily reintroduced, one at a time, and the suite was run against each:

| Reintroduced bug | Failing tests |
|---|---|
| Mock `find()` made `async` again (Countermeasures load failure, M3) | 7 |
| Camera not stopped on unmount (M3) | 1 |
| Role validation inverted | 3 |
| Fallback-data flicker on the Countermeasures page (M4) | 6 |
| Mobile navigation dialog title removed (M5) | 1 |
| Language no longer saved (M5) | 2 |
| Alerts *Resolve* button made inert again (M5) | 1 |

The suite also passed with five different shuffled orders (`--sequence.shuffle`), without file parallelism, and on repeated runs.

### Coverage

`npm run test:coverage` (excluding generated `components/ui/*` primitives and test files), measured at the end of the YOLOv8 restoration:

| Metric | Coverage |
|---|---|
| Statements | 92.2% |
| Branches | 88.2% |
| Functions | 92.0% |
| Lines | 93.0% |

No coverage threshold is enforced.

## Backend

Run from `backend/` after installing `requirements-dev.txt` (see [setup-and-installation.md](setup-and-installation.md#3-backend-environment)):

```bash
.venv/bin/python -m pytest                   # all tests
.venv/bin/python -m pytest -m "not model"    # no checkpoint or research project needed
```

| File | Tests | Needs checkpoint | Behaviour covered |
|---|---|---|---|
| `tests/test_api.py` | 25 | No | Health and model contracts, degraded mode (503 with reason), image and video response contracts, threshold pass-through and validation, missing/undecodable/oversized uploads (400/413/422), temporary video files cleaned up, even frame sampling, inference off the event loop, CORS allow-list |
| `tests/test_detector.py` | 18 | No | Settings and `DOMEWATCH_*` parsing, missing checkpoint and hash mismatch rejected, device selection, model called exactly like the research wrapper, concurrent predictions serialised, image decoding to BGR for several formats, garbage rejected |
| `tests/test_model_parity.py` | 4 | **Yes** (`model` marker) | Local checkpoint is byte-identical to the research checkpoint; loaded model identity; detections and the image endpoint match the research project's inference wrapper on research test-split images |

`tests/conftest.py` provides a fake detector so API tests run without PyTorch loading a model. The `model` tests skip themselves when `backend/models/best.pt` or the sibling `uav-detection-research` project (override with `DOMEWATCH_RESEARCH_ROOT`) is missing; they only read the research project.

A `StarletteDeprecationWarning` about `httpx` in `TestClient` is expected and harmless.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests, with read-only repository permissions, cancellation of superseded runs and no deployment step or secrets.

**Frontend** job, on Node 22 and Node 24:

1. `npm ci` (with npm caching via `actions/setup-node`)
2. `npm run typecheck`
3. `npm run lint`
4. `npm run test:coverage`
5. `npm run build`

**Backend** job, on Python 3.12:

1. Install CPU-only `torch`/`torchvision` from the PyTorch CPU index (avoids multi-GB CUDA downloads), then `requirements-dev.txt` (pip caching enabled)
2. `pip check`
3. `pytest -m "not model"`

The backend job does not download, train or need the checkpoint, and does not need the research project.

## Known gaps

- No automated end-to-end browser tests; camera, image and video detection against the real model were verified manually in a browser.
- jsdom does not perform layout, so visual regressions are not detected, and Recharts draws charts at zero size in tests.
- The real-model parity tests need the private checkpoint and the research project, so they do not run in CI.
