// Client for the DomeWatch detection backend (backend/ in this repository).
//
// The backend serves the YOLOv8s UAV checkpoint; see backend/README.md for the
// API contract mirrored by the types below. Every call fails with a
// DetectionServiceError whose `kind` tells the UI what went wrong.

const DEFAULT_API_BASE_URL = "http://localhost:8000";

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, "");

/** One detected object. Coordinates are pixels in the original image or frame. */
export interface Detection {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  confidence: number;
  class_id: number;
  class_name: string;
}

export interface BackendHealth {
  status: "ok" | "degraded";
  model_loaded: boolean;
  device: string | null;
  error: string | null;
}

export interface ModelInfo {
  architecture: string;
  task: string;
  classes: Record<string, string>;
  input_size: number;
  parameter_count: number;
  checkpoint_file: string;
  checkpoint_sha256: string;
  ultralytics_version: string;
  checkpoint_ultralytics_version: string | null;
  device: string;
  default_confidence: number;
  default_iou: number;
}

export interface ImageDetectionResult {
  detections: Detection[];
  image_width: number;
  image_height: number;
  inference_ms: number;
  confidence_threshold: number;
  iou_threshold: number;
}

export interface VideoFrameResult {
  frame_index: number;
  timestamp_sec: number;
  detections: Detection[];
  inference_ms: number;
}

export interface VideoDetectionResult {
  fps: number;
  total_frames: number;
  frame_width: number;
  frame_height: number;
  sampled_frames: number;
  stride: number;
  frames: VideoFrameResult[];
  confidence_threshold: number;
  iou_threshold: number;
}

export type DetectionErrorKind =
  | "unreachable" // network failure: no backend at API_BASE_URL (or CORS refused)
  | "model_unavailable" // 503: backend is up but the model is not loaded
  | "invalid_file" // 400: the file could not be decoded
  | "too_large" // 413: over the backend's size limit
  | "invalid_request" // 422: missing file or invalid parameters
  | "server" // any other non-2xx status
  | "bad_response"; // 2xx with a body that does not match the contract

export class DetectionServiceError extends Error {
  constructor(message: string, readonly kind: DetectionErrorKind, readonly status?: number) {
    super(message);
    this.name = "DetectionServiceError";
  }
}

const UNREACHABLE_MESSAGE =
  `Could not reach the detection backend at ${API_BASE_URL}. ` +
  "Check that it is running (see backend/README.md).";

const KIND_BY_STATUS: Record<number, DetectionErrorKind> = {
  400: "invalid_file",
  413: "too_large",
  422: "invalid_request",
  503: "model_unavailable",
};

const FALLBACK_MESSAGE: Partial<Record<DetectionErrorKind, string>> = {
  invalid_file: "The file could not be read as a supported image or video.",
  too_large: "The file is larger than the detection backend accepts.",
  invalid_request: "The detection backend rejected the request as invalid.",
  model_unavailable: "The detection model is not loaded on the backend.",
};

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Human-readable message from a FastAPI error body ({detail: string | [{msg}]}). */
function detailMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map(item => (item && typeof item === "object" ? (item as { msg?: unknown }).msg : null))
      .filter((msg): msg is string => typeof msg === "string");
    if (messages.length) return messages.join("; ");
  }
  return null;
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch (error) {
    if (isAbortError(error)) throw error; // the caller cancelled; not a service failure
    throw new DetectionServiceError(UNREACHABLE_MESSAGE, "unreachable");
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const kind = KIND_BY_STATUS[response.status] ?? "server";
    const message =
      detailMessage(body) ?? FALLBACK_MESSAGE[kind] ?? `Request failed with status ${response.status}`;
    throw new DetectionServiceError(message, kind, response.status);
  }

  if (body === null) {
    throw new DetectionServiceError("The detection backend returned an unexpected response.", "bad_response");
  }
  return body;
}

function postFile(path: string, file: Blob, filename: string | undefined, signal?: AbortSignal) {
  const formData = new FormData();
  if (filename !== undefined) formData.append("file", file, filename);
  else formData.append("file", file);
  return request(path, { method: "POST", body: formData, signal });
}

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function isDetection(v: unknown): v is Detection {
  if (!v || typeof v !== "object") return false;
  const d = v as Record<string, unknown>;
  return (
    isNumber(d.x1) && isNumber(d.y1) && isNumber(d.x2) && isNumber(d.y2) &&
    isNumber(d.confidence) && isNumber(d.class_id) && typeof d.class_name === "string"
  );
}

const isDetectionList = (v: unknown): v is Detection[] => Array.isArray(v) && v.every(isDetection);

function validated<T>(body: unknown, valid: (b: Record<string, unknown>) => boolean): T {
  if (typeof body !== "object" || body === null || !valid(body as Record<string, unknown>)) {
    throw new DetectionServiceError("The detection backend returned an unexpected response.", "bad_response");
  }
  return body as T;
}

/** GET /api/health: whether the backend is up and the model is loaded. */
export async function getHealth(signal?: AbortSignal): Promise<BackendHealth> {
  const body = await request("/api/health", { signal });
  return validated<BackendHealth>(body, b =>
    (b.status === "ok" || b.status === "degraded") && typeof b.model_loaded === "boolean"
  );
}

/** GET /api/model: identity of the loaded checkpoint (503 when it is not loaded). */
export async function getModelInfo(signal?: AbortSignal): Promise<ModelInfo> {
  const body = await request("/api/model", { signal });
  return validated<ModelInfo>(body, b =>
    typeof b.architecture === "string" && typeof b.device === "string" && typeof b.classes === "object"
  );
}

/**
 * POST /api/detect/image. Accepts a File, or a Blob such as a captured camera
 * frame (pass `filename` for Blobs).
 */
export async function detectImage(
  file: Blob,
  options: { signal?: AbortSignal; filename?: string } = {}
): Promise<ImageDetectionResult> {
  const body = await postFile("/api/detect/image", file, options.filename, options.signal);
  return validated<ImageDetectionResult>(body, b =>
    isDetectionList(b.detections) && isNumber(b.image_width) && isNumber(b.image_height) &&
    isNumber(b.inference_ms)
  );
}

/** POST /api/detect/video: detections for frames sampled across the video. */
export async function detectVideo(
  file: File,
  options: { signal?: AbortSignal } = {}
): Promise<VideoDetectionResult> {
  const body = await postFile("/api/detect/video", file, undefined, options.signal);
  return validated<VideoDetectionResult>(body, b =>
    isNumber(b.frame_width) && isNumber(b.frame_height) && isNumber(b.fps) &&
    Array.isArray(b.frames) &&
    b.frames.every(f =>
      f && typeof f === "object" && isNumber(f.frame_index) && isNumber(f.timestamp_sec) &&
      isDetectionList(f.detections)
    )
  );
}
