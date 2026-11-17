# Testing

DomeWatch's front end has an automated test suite (123 tests in 19 files) and a GitHub Actions workflow that runs it on every push to `main` and every pull request.

> **Scope.** The tests exercise the React application in a simulated browser (jsdom). The camera, the network and the detection service are **mocked**. A passing suite shows that the UI handles those APIs correctly; it does **not** show that any camera, RF hardware or detection backend works. No detection backend is included in this repository.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Run all tests once (`vitest run`) |
| `npm run test:watch` | Re-run affected tests on file changes |
| `npm run test:coverage` | Run all tests with coverage; HTML report in `coverage/index.html` |
| `npm run typecheck` | Strict TypeScript check of the app, tests and config files |
| `npm run lint` | ESLint |

Run a single file or test by name: `npx vitest run src/pages/PhotoDetection.test.tsx -t "unavailable"`.

> `npx tsc --noEmit` on its own checks **nothing** in this repository: the root `tsconfig.json` only references `tsconfig.app.json` and `tsconfig.node.json`. Use `npm run typecheck`.

## Tooling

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

## Layout and conventions

- Tests live next to the code they cover: `Foo.tsx` → `Foo.test.tsx`.
- `src/test/setup.ts` loads jest-dom matchers and the app's i18n configuration, adds minimal stand-ins for browser APIs jsdom lacks (`matchMedia`, `ResizeObserver`, pointer capture, `scrollIntoView`), and resets the DOM, `localStorage` and the theme class after each test.
- `src/test/render.tsx` (`renderWithProviders`) renders a component inside the same providers as `App.tsx` — mock data store, theme, tooltip, the real sonner toaster and a router — so tests assert on **notifications users actually see** and observe navigation through real routes. Options: `role` (pre-sets the signed-in role), `route`, `path`, `routes`, `userOptions`.
- Elements are queried by **role and accessible name** (`getByRole("button", { name: "Start Camera" })`). This also guards the accessibility fixes: a control that loses its name fails the test.
- The simulated 1.5-second sign-in and sign-out delays use fake timers rather than real waiting.
- The mock database is module-level state; tests that change it load fresh modules (`vi.resetModules()`) so they cannot affect each other.
- Test files are excluded from Tailwind's `content` scan so words in tests cannot generate CSS.

### What is mocked

| Dependency | How | Where |
|---|---|---|
| Detection service (`fetch`) | `vi.stubGlobal("fetch", …)` returning `Response` objects, rejections or never-settling promises | `services/api.test.ts`, Photo/Video page tests |
| Camera (`navigator.mediaDevices.getUserMedia`) | Stub returning a fake stream whose track records `stop()` calls, or rejecting with `NotAllowedError` | `CameraDetection.test.tsx` |
| Object URLs | `URL.createObjectURL` / `revokeObjectURL` stubs (jsdom does not implement them) | `VideoDetection.test.tsx` |
| Data-store failure | `vi.doMock("@/lib/mongodb")` with a rejecting `connectToDatabase` | `Countermeasures.test.tsx` |
| Environment variable | `vi.stubEnv("VITE_API_BASE_URL", …)` | `services/api.test.ts` |

## What is tested

| File | Tests | Behaviour covered |
|---|---|---|
| `App.test.tsx` | 4 | Analytics loads on demand behind a loading state; eager routes render immediately; unknown routes show 404; the app still renders when browser storage is unavailable |
| `components/LazyRoute.test.tsx` | 3 | Loading indicator, loaded page, recovery message when a page fails to download |
| `hooks/use-user-role.test.ts` | 7 | Default role, valid/invalid stored values, storage exceptions, set/clear, hook |
| `components/ThemeProvider.test.tsx` | 6 | Default, restore, invalid stored value, switching updates `<html>` class and storage, unreadable storage falls back to the default, unwritable storage still allows switching |
| `services/api.test.ts` | 12 | Base URL default and override, request shape, relative/absolute result URLs, missing midpoints, unreachable service, JSON `detail` errors, non-JSON errors, malformed success responses, video endpoint |
| `lib/file-validation.test.ts` | 11 | Accepted/rejected image and video MIME types, MIME vs file name, `accept` attribute values |
| `i18n/config.test.ts` | 11 | Same keys and non-empty values in en/hi/mr, switching, fallback to English, saving and restoring the chosen language, rejecting unsupported or unreadable stored values |
| `lib/mongodb.test.ts` | 7 | Seed data, synchronous `find()` cursor (regression), filters, persistence, `bulkWrite`, new collections |
| `components/auth/LoginForms.test.tsx` | 7 | Labelled inputs and autocomplete, simulated sign-in delay, stored role, confirmation, honest copy, `?type=` tab selection, navigation to dashboard |
| `components/ThemeLanguageControls.test.tsx` | 3 | Theme toggle, language menu (choice saved), keyboard operation |
| `pages/Countermeasures.test.tsx` | 8 | Loads store data (regression), no dead mobile-menu button (regression), simulation badge, toggle/activate-all/deactivate-all, persistence across visits, personnel view-only, store failure with a single notification |
| `pages/PhotoDetection.test.tsx` | 7 | Service-dependency notice, invalid type, loading state, unreachable service, service error message, success count and download URL, keyboard file picker |
| `pages/VideoDetection.test.tsx` | 4 | No fake success when unavailable, invalid type, loading → processed result, object-URL release |
| `pages/CameraDetection.test.tsx` | 4 | Preview-only notice, start/stop, camera released on leaving the page (regression), permission denied |
| `pages/Dashboard.test.tsx` | 9 | Operator vs personnel rendering and navigation, no dead links (regression), demo-data labelling, brand links, icon-button names, mobile navigation dialog has a name and raises no accessibility errors, sign-out |
| `pages/Detection.test.tsx` | 7 | Unavailable actions say so, honest webcam copy, navigation to media pages |
| `pages/Alerts.test.tsx` | 6 | Resolving an alert updates it locally and says it is not saved; Resolve only for open alerts; Respond, Details, history and export report "not available" |
| `pages/Analytics.test.tsx` | 3 | Sections and demo-data label; Filters and Export report "not available" |
| `pages/Settings.test.tsx` | 4 | Named switches and slider, local toggling, "not saved" notice, password form submit and autocomplete |

### Do the tests catch regressions?

During Milestones 4 and 5, seven previously fixed bugs were temporarily reintroduced, one at a time, and the suite was run against each:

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

## Coverage

`npm run test:coverage` (after the acceptance corrections, excluding generated `components/ui/*` primitives and test files; Milestone 5 figures in brackets):

| Metric | Coverage |
|---|---|
| Statements | 83.1% (82.9%) |
| Branches | 82.6% (82.5%) |
| Functions | 75.5% (75.2%) |
| Lines | 83.1% (83.0%) |

Fully covered: `services/api.ts`, `hooks/use-user-role.ts`, `lib/file-validation.ts`, `i18n/config.ts`, both login forms, `App.tsx` routing. Not covered by tests: the static `Landing` and `Operators` pages and `Logo` (hard-coded content with no logic), and parts of the `Header`/`Sidebar` dropdown actions. No coverage threshold is enforced yet.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests, on Node 22 and Node 24:

1. `npm ci` (with npm caching via `actions/setup-node`)
2. `npm run typecheck`
3. `npm run lint`
4. `npm run test:coverage`
5. `npm run build`

The workflow has read-only repository permissions, cancels superseded runs, and has no deployment step.

## Known gaps

- No end-to-end browser tests; jsdom does not perform layout, so visual regressions are not detected.
- No tests against a real detection service (none exists in this repository).
- The static Landing and Operators pages are untested.
- jsdom has no layout, so Recharts draws charts at zero size in tests; chart rendering was verified in headless Chrome instead (see [bundle-analysis.md](bundle-analysis.md)).
