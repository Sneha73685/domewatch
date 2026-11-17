# Setup and Installation

This guide covers what can be run from this repository: the **web console** and the optional **translation experiments**. The YOLOv8 detection backend is not part of this repository (see [features-and-status.md](features-and-status.md#missing-components)), so no backend setup steps are given.

> **Verification note:** the web-console steps `npm ci`, `npm install`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` were executed during validation (Node.js 26, npm 11), and every route of the production build was loaded in a headless browser during Milestone 3. The CI workflow runs the same steps on Node 22 and 24. `npm run dev` and the translation experiments (section 4) have not been executed; the translation steps are derived from the commands inside `bhasini_translate/text_translate_working.ipynb`. Please report any step that fails.

## 1. Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | Cloning |
| Node.js | 22.13 or newer (Node 22 or 24 LTS recommended; required by the test tooling) | Web console and tests |
| npm | bundled with Node.js | Web console |
| Python | 3.8+ (notebook metadata records 3.12) | Translation experiments only |
| NVIDIA GPU with CUDA | optional | Faster translation; CPU works but is slow for 1B-parameter models |

## 2. Clone the repository

```bash
git clone https://github.com/Sneha73685/domewatch.git
cd domewatch
```

The directories `Drone-Detection-YOLOv8x/`, `bhasini_translate/IndicTrans2/` and `bhasini_translate/IndicTransToolkit/` will be **empty**. They are recorded as submodule pointers without a `.gitmodules` file, so `git submodule update --init` cannot populate them.

## 3. Web console

### 3.1 Install dependencies

```bash
npm install
```

`package-lock.json` is in sync with `package.json`, so `npm ci` can also be used for a clean install from the lockfile.

With npm 11 or newer you may see an `allow-scripts` warning listing `@swc/core`, `esbuild` and `fsevents`. In validation the build, lint, type-check and tests all ran successfully without approving those install scripts.

npm is the project's only package manager; `package-lock.json` is the single lockfile. Please do not commit lockfiles from other package managers.

### 3.2 Run the development server

```bash
npm run dev
```

Open **http://localhost:8080**. The server binds to all network interfaces (`host: "::"` in `vite.config.ts`), so it is also reachable from other machines on your network. The Vite 5 dev server has open security advisories (see [dependency-and-security-audit.md](dependency-and-security-audit.md#7-milestone-5-security-review)), so on untrusted networks restrict it to your machine:

```bash
npm run dev -- --host 127.0.0.1
```

### 3.3 Using the console

1. From the landing page, open the login page.
2. Choose **Operator** (full console) or **Authorized Personnel** (monitoring view) and enter any values. Authentication is simulated.
3. You are redirected to `/dashboard`.

Camera preview (`/camera-detection`) requires browser camera permission and a secure context (`localhost` or HTTPS).

Photo and video detection (`/photo-detection`, `/video-detection`) send files to the detection service at `VITE_API_BASE_URL` (default `http://localhost:8000`). That service is not included in this repository, so without one the pages report that the service could not be reached. See the [expected API contract](architecture.md#3-detection-backend-expected-api-contract) and §5 for configuration.

### 3.4 Other scripts

| Command | Purpose |
|---|---|
| `npm run build` | Production build to `dist/` |
| `npm run build:dev` | Build with `--mode development` (enables `lovable-tagger`) |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint (all application source is TypeScript) |
| `npm run typecheck` | Strict TypeScript check of the app, tests and config files |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Tests with coverage report in `coverage/` |

### 3.5 Tests and CI

```bash
npm test                 # 123 tests, a few seconds
npm run test:coverage    # HTML report: coverage/index.html
```

The camera, network and detection service are mocked in tests, so no hardware or backend is needed. Every push to `main` and every pull request runs `.github/workflows/ci.yml` (install, type-check, lint, tests, build on Node 22 and 24). See [testing.md](testing.md) for the test architecture.

> Use `npm run typecheck`, not `npx tsc --noEmit`: the root `tsconfig.json` only references the real projects, so the bare command checks no files.

## 4. Translation experiments (optional)

These scripts run AI4Bharat **IndicTrans2** models locally. They are independent of the web console and do not use the Bhashini API.

### 4.1 Notebook (recommended path)

`bhasini_translate/text_translate_working.ipynb` was written for Google Colab. It installs its own dependencies and clones the required repositories:

1. Open the notebook in Colab (GPU runtime recommended).
2. Run the cells in order. They:
   - clone `https://github.com/AI4Bharat/IndicTrans2` and change into `/content/IndicTrans2/huggingface_interface`,
   - install `nltk sacremoses pandas regex mock "transformers>=4.33.2" mosestokenizer bitsandbytes scipy accelerate datasets sentencepiece`,
   - clone and install `https://github.com/VarunGumma/IndicTransToolkit` in editable mode,
   - translate sample sentences English→Hindi, Hindi→English and Hindi→Marathi.

Running locally instead of Colab requires adjusting the `%cd /content/...` path in the second cell.

Each model download is roughly 1B parameters. The notebook comments list smaller distilled checkpoints (`*-dist-200M`, `*-dist-320M`) if memory is limited.

### 4.2 Script

`bhasini_translate/text_translate.py` translates four Hindi sample sentences into Marathi. It needs the same Python packages as the notebook, with `IndicTransToolkit` installed:

```bash
# In a Python virtual environment, after installing the packages listed in 4.1
git clone https://github.com/VarunGumma/IndicTransToolkit.git
pip install --editable ./IndicTransToolkit
python bhasini_translate/text_translate.py
```

There is no `requirements.txt` for these scripts yet.

## 5. Configuration reference

One setting is configured through an environment variable; copy `.env.example` to `.env.local` (ignored by Git) to change it. Restart `npm run dev` after editing. Other values are set in code:

| Setting | File | Default |
|---|---|---|
| Dev server host and port | `vite.config.ts` | `::`, `8080` |
| Import alias `@` | `vite.config.ts`, `tsconfig*.json` | `./src` |
| Detection service base URL | `VITE_API_BASE_URL` (`.env.local`), read in `src/services/api.ts` | `http://localhost:8000` |
| Default theme | `src/components/ThemeProvider.tsx` | `dark` |
| Default / fallback language | `src/i18n/config.ts` | `en` |
| Translation model and languages | `bhasini_translate/text_translate.py` | `ai4bharat/indictrans2-indic-indic-1B`, `hin_Deva → mar_Deva` |

## 6. Troubleshooting

| Symptom | Cause |
|---|---|
| `npm run lint` shows 4 warnings | Expected: `react-refresh/only-export-components` warnings that only affect hot reload (see [features-and-status.md](features-and-status.md#code-quality)) |
| Tests fail with `Cannot read properties of undefined (reading 'getItem')` | Running Vitest with a custom config on Node 25+: keep `execArgv: ["--no-experimental-webstorage"]` from `vitest.config.ts` |
| `npm ci` prints `EBADENGINE` warnings (e.g. for `jsdom`), or tests fail to start | Node.js older than 22.13; upgrade to Node 22 or 24 LTS |
| Build warns that a chunk is larger than 500 kB | Not expected: since Milestone 5 the Analytics page is a separate chunk and the initial bundle (~500 kB) is just under Vite's warning limit. A warning means the bundle has grown; see [bundle-analysis.md](bundle-analysis.md) |
| Photo/video detection reports "Could not reach the detection service" | No detection service at `VITE_API_BASE_URL`, or it does not allow cross-origin requests from the front end |
| Camera does not start | Camera permission denied, or page not served over `localhost`/HTTPS |
| Empty `Drone-Detection-YOLOv8x/` folder | Expected: submodule pointer without `.gitmodules` |
