# DomeWatch – AI-Powered Anti-Drone Security System

> *Securing the skies, one drone at a time.*

[![CI](https://github.com/Sneha73685/domewatch/actions/workflows/ci.yml/badge.svg)](https://github.com/Sneha73685/domewatch/actions/workflows/ci.yml)

DomeWatch is a modular, portable anti-drone security concept that combines AI-based visual detection, RF signal analysis and targeted countermeasures with multilingual operator communication. It was built for **Maha Hackathon 1.0** (theme: *Use of Drones in Disaster Management*), where it placed **Runner-Up**, and went on to win the **Bharat Shiksha Expo Hackathon**.

This repository contains the **DomeWatch operator console**, a React web application, and **Indian-language translation experiments**. Several capabilities from the original vision appear in the console as clearly labelled **simulations** and are not implemented here; see [What is implemented](#what-is-implemented).

---

## Contents

- [Problem statement](#problem-statement)
- [Vision](#vision)
- [What is implemented](#what-is-implemented)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Hackathon achievements](#hackathon-achievements)
- [Team](#team)
- [Known limitations](#known-limitations)
- [Future improvements](#future-improvements)
- [Documentation](#documentation)
- [License](#license)

---

## Problem statement

Low-cost consumer drones are easy to buy and fly. Restricted and sensitive areas — borders, airports, critical infrastructure, public events and disaster zones — need a way to **detect unauthorised drones early**, **assess the threat** and **respond proportionately** without disrupting legitimate communications. In disaster-management operations, unauthorised drones can also obstruct rescue and relief work. Existing counter-drone systems tend to be expensive, fixed-site and military-oriented, leaving civilian and disaster-management users underserved.

## Vision

The DomeWatch concept sets out to:

1. Detect drones visually with a YOLOv8 object-detection model.
2. Fuse AI vision with RF signal analysis for more reliable detection.
3. Apply **targeted** RF countermeasures rather than broad-spectrum jamming.
4. Run offline on portable edge hardware.
5. Communicate with operators in Indian languages (for example Hindi and Marathi) via Bhashini.
6. Serve civilian security and disaster-management use cases.

See [docs/project-background.md](docs/project-background.md) for the full background.

## What is implemented

| Area | Status in this repository |
|---|---|
| Operator console UI: landing, login, dashboard, detection, countermeasures, alerts, analytics, operators, settings | ✅ Implemented (front end) |
| Operator and Authorized Personnel views (personnel are view-only) | ✅ Implemented in the UI (not access control) |
| Dark/light theme, remembered between visits | ✅ Implemented |
| UI language choice (English / हिंदी / मराठी), remembered between visits | 🟡 Partial: the selector works, but no application text is translated yet, so switching language does not change what is shown |
| Photo and video detection | 🟡 Partial: files are sent to an external detection service (configurable URL) that is **not included** here; the pages say so |
| Webcam | 🟡 Partial: live preview only; no detection runs on the feed |
| YOLOv8 detection model and backend | ❌ Not in this repository (see [Known limitations](#known-limitations)) |
| Dashboard metrics, map, alerts, analytics, operator list | 🔵 Simulated: sample data, labelled as demo data in the UI |
| Countermeasures (jamming, geofencing, interception) | 🔵 Simulated: in-memory toggles, labelled "Simulation • No hardware connected" |
| Sign-in | 🔵 Simulated: any values are accepted, as the login screen states |
| Indian-language translation with IndicTrans2 | 🧪 Standalone Python experiment, not connected to the app |
| RF signal analysis, edge deployment, Bhashini API | 📋 Planned |

The feature-by-feature breakdown is in [docs/features-and-status.md](docs/features-and-status.md).

## Screenshots

Captured from the production build of this repository (operator view). Figures shown are the app's built-in demo data.

| | |
|---|---|
| ![Landing page](docs/screenshots/landing.png) **Landing page** | ![Login](docs/screenshots/login.png) **Sign-in (simulated)** |
| ![Dashboard](docs/screenshots/dashboard.png) **Operator dashboard** | ![Detection systems](docs/screenshots/detection.png) **Detection systems** |
| ![Countermeasures](docs/screenshots/countermeasures.png) **Countermeasures (simulation)** | ![Analytics](docs/screenshots/analytics.png) **Analytics** |

## Technology stack

**Web application**

| Concern | Technology |
|---|---|
| Language | TypeScript (strict mode) |
| UI | React 18, shadcn/ui (Radix UI), lucide-react icons |
| Build and dev server | Vite 5 with `@vitejs/plugin-react-swc` |
| Routing | React Router 6 (Analytics page lazy-loaded) |
| Styling | Tailwind CSS 3, `tailwindcss-animate` |
| Notifications | sonner |
| Charts | Recharts |
| Internationalisation | i18next, react-i18next |
| Testing | Vitest, React Testing Library, user-event, jest-dom, jsdom |
| Linting | ESLint 9, typescript-eslint |
| CI | GitHub Actions |
| Scaffolding | Lovable (`lovable-tagger` development plugin) |

**Translation experiments** (`bhasini_translate/`): Python 3, PyTorch, Hugging Face `transformers`, AI4Bharat IndicTrans2 and IndicTransToolkit.

**Not in this repository:** the Python detection backend, Ultralytics YOLOv8 code, model weights and any database server.

## Architecture

```
┌──────────────────────────── Browser ─────────────────────────────┐
│ React single-page app (Vite)                                     │
│  ├─ React Router: 13 routes (src/App.tsx); Analytics lazy-loaded │
│  ├─ ThemeProvider: dark/light, saved in localStorage             │
│  ├─ i18next: en / hi / mr, choice saved in localStorage          │
│  ├─ useUserRole: operator / personnel view (UI only)             │
│  ├─ MongoDBProvider → in-memory mock data store                  │
│  └─ Pages: demo data and labelled simulations                    │
│  Photo/Video detection ─► src/services/api.ts ────┐              │
└───────────────────────────────────────────────────┼──────────────┘
                                                    ▼
         Detection service at VITE_API_BASE_URL (not in this repository)

bhasini_translate/   standalone Python IndicTrans2 experiments
```

The app runs entirely in the browser, with no server of its own. Details, including the API a detection backend must provide, are in [docs/architecture.md](docs/architecture.md).

<details>
<summary>Repository structure</summary>

```
.
├── index.html                  # Vite HTML entry
├── package.json                # npm scripts and dependencies
├── vite.config.ts              # Dev server (port 8080) and "@" alias
├── vitest.config.ts            # Test runner configuration
├── tailwind.config.ts          # Theme incl. DomeWatch colour palette
├── components.json             # shadcn/ui configuration
├── .env.example                # Documents VITE_API_BASE_URL
├── .github/workflows/ci.yml    # CI: type-check, lint, tests, build
├── public/                     # Favicon, logo, robots.txt
├── src/
│   ├── main.tsx, App.tsx       # Bootstrap and routes
│   ├── pages/                  # One file per route
│   ├── components/             # dashboard/, auth/, ui/ (shadcn), LazyRoute, theme and language controls
│   ├── services/api.ts         # Detection-service client
│   ├── hooks/                  # use-user-role
│   ├── context/, lib/          # Mock data store, file validation, utilities
│   ├── i18n/                   # Translations and language persistence
│   ├── test/                   # Test setup and render helper
│   └── **/*.test.ts(x)         # Tests, next to the code they cover
├── bhasini_translate/          # IndicTrans2 translation experiments (Python)
├── Drone-Detection-YOLOv8x     # Empty submodule pointer (see limitations)
└── docs/                       # Documentation and screenshots
```

</details>

## Getting started

**Prerequisites:** Node.js 22.13 or newer (22 or 24 LTS) with npm, and a modern browser. The webcam preview needs camera permission and `localhost` or HTTPS.

```bash
git clone https://github.com/Sneha73685/domewatch.git
cd domewatch
npm ci
npm run dev
```

Open **http://localhost:8080**. On the login page choose **Operator** or **Authorized Personnel** and enter any values; sign-in is simulated.

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on port 8080 |
| `npm run build` | Production build into `dist/` |
| `npm run build:dev` | Build in development mode |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript check |
| `npm test` | Run the test suite |
| `npm run test:watch` | Tests in watch mode |
| `npm run test:coverage` | Tests with coverage report (`coverage/index.html`) |

**Configuration**

| Setting | How to change | Default |
|---|---|---|
| Detection service URL | `VITE_API_BASE_URL` in `.env.local` (see `.env.example`) | `http://localhost:8000` |
| Dev server host / port | `vite.config.ts`, or `npm run dev -- --host 127.0.0.1` for this machine only | All network interfaces / `8080` |

The detection service must implement the API in [docs/architecture.md](docs/architecture.md#3-detection-backend-expected-api-contract) and allow cross-origin requests from the front end. The translation experiments and a step-by-step walkthrough are in [docs/setup-and-installation.md](docs/setup-and-installation.md).

## Testing

```bash
npm test                 # 123 tests in 19 files
npm run test:coverage    # coverage report in coverage/index.html
```

Tests use Vitest and React Testing Library and query the UI by role and accessible name, so they also guard accessibility. The camera, network and detection service are mocked: the tests verify how the console behaves, not that any hardware or backend works. Every push to `main` and every pull request runs type-checking, linting, the tests with coverage and a production build on Node 22 and 24 (`.github/workflows/ci.yml`). See [docs/testing.md](docs/testing.md).

## Hackathon achievements

| Event | Result |
|---|---|
| **Maha Hackathon 1.0**: theme *Use of Drones in Disaster Management* | 🥈 **Runner-Up**, ₹1 lakh prize |
| **Bharat Shiksha Expo Hackathon** | 🏆 **Winning project** (DomeWatch) |

## Team

The same team built DomeWatch for both hackathons:

| Member | Role |
|---|---|
| **Sneha** ([@Sneha73685](https://github.com/Sneha73685)) | Team Lead, System Integration and Coordination |
| **Sarthak Rawat** | Backend and APIs |
| **Ameya Khyati** | Frontend Development |
| **Param Saxena** | AI/ML Development |

Thanks to the open-source projects DomeWatch builds on, including Ultralytics YOLOv8, AI4Bharat IndicTrans2 and shadcn/ui.

## Known limitations

- **No detection model or backend in this repository.** The YOLOv8 work is referenced through `Drone-Detection-YOLOv8x`, a Git submodule pointer without a `.gitmodules` entry, so the directory is empty after cloning. The same applies to `bhasini_translate/IndicTrans2` and `bhasini_translate/IndicTransToolkit`.
- **Photo and video detection need an external detection service**; without one, the pages report that it could not be reached. The webcam page is a preview only.
- **Dashboard, alerts, analytics and operator data are sample data**; the data store is an in-memory mock that resets on reload.
- **No real authentication or route protection.** The role chosen at sign-in only changes the UI.
- **Countermeasures do not control any hardware.**
- **Bhashini is not integrated**, and all application text is English only; the language selector has no translated content to show yet.
- **Tests run in a simulated browser** with hardware and the detection service mocked.
- **Development tooling** (Vite 5) has open `npm audit` advisories affecting the dev server, which listens on all network interfaces by default; use `npm run dev -- --host 127.0.0.1` on untrusted networks. Details: [docs/dependency-and-security-audit.md](docs/dependency-and-security-audit.md).
- The page loads a Lovable editor script from `cdn.gpteng.co` (`index.html`).

The complete list is in [docs/features-and-status.md](docs/features-and-status.md#known-issues).

## Future improvements

- Restore or re-link the YOLOv8 detection backend and connect the existing detection pages to it.
- Replace sample dashboard data with real detection logs.
- RF signal analysis and AI/RF fusion; targeted RF countermeasures.
- Offline edge deployment.
- Bhashini-based multilingual alerts and full UI translation.
- Real authentication and role-based access control.
- Upgrades to Vite 6+ and React Router 7 to close the remaining audit advisories.

## Documentation

| Document | Contents |
|---|---|
| [docs/project-background.md](docs/project-background.md) | Problem, vision, use cases, hackathons and team |
| [docs/architecture.md](docs/architecture.md) | Actual implementation: routing, state, data flow, API contract |
| [docs/features-and-status.md](docs/features-and-status.md) | Feature-by-feature status and known issues |
| [docs/setup-and-installation.md](docs/setup-and-installation.md) | Installation, configuration and translation-experiment setup |
| [docs/testing.md](docs/testing.md) | Test architecture, commands, coverage and CI |
| [docs/bundle-analysis.md](docs/bundle-analysis.md) | JavaScript bundle composition and the Analytics lazy-loading result |
| [docs/dependency-and-security-audit.md](docs/dependency-and-security-audit.md) | Dependencies and `npm audit` findings |
| [docs/repository-maintenance.md](docs/repository-maintenance.md) | Maintenance log (M1–M5) and proposed clean-ups |

## License

No license file is included yet. An earlier version of this README stated MIT; the intended license is pending confirmation by the project owner. Until a `LICENSE` file is added, all rights are reserved by default.
