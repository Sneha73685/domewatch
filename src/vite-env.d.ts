/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the DomeWatch detection service (not included in this repository). */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
