// Client for the DomeWatch detection service.
//
// The detection backend (YOLOv8) is NOT part of this repository. These calls
// follow the contract documented in docs/architecture.md and fail with a clear
// error when no compatible service is reachable.

const DEFAULT_API_BASE_URL = "http://localhost:8000";

export const API_BASE_URL: string = (
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
).replace(/\/+$/, "");

export interface DetectionMidpoint {
  mid_x: number;
  mid_y: number;
}

export interface ImageDetectionResult {
  result_image_url: string;
  midpoints: DetectionMidpoint[];
}

export class DetectionServiceError extends Error {}

const UNAVAILABLE_MESSAGE =
  `Could not reach the detection service at ${API_BASE_URL}. ` +
  "The detection backend is not included in this repository.";

async function postFile(path: string, file: File): Promise<Response> {
  const formData = new FormData();
  formData.append("file", file);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new DetectionServiceError(UNAVAILABLE_MESSAGE);
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const body = await response.json();
      if (body && typeof body.detail === "string") detail = body.detail;
    } catch {
      // Response body was not JSON; keep the status-based message.
    }
    throw new DetectionServiceError(detail);
  }

  return response;
}

/** POST /predict/image: returns the annotated result image URL and detection midpoints. */
export async function detectDronesInImage(file: File): Promise<ImageDetectionResult> {
  const response = await postFile("/predict/image", file);
  const body: unknown = await response.json().catch(() => null);

  if (
    !body ||
    typeof body !== "object" ||
    typeof (body as ImageDetectionResult).result_image_url !== "string"
  ) {
    throw new DetectionServiceError("The detection service returned an unexpected response.");
  }

  const result = body as ImageDetectionResult;
  return {
    // The service may return a path relative to its own origin.
    result_image_url: new URL(result.result_image_url, `${API_BASE_URL}/`).toString(),
    midpoints: Array.isArray(result.midpoints) ? result.midpoints : [],
  };
}

/** POST /predict/video: returns the processed video. */
export async function detectDronesInVideo(file: File): Promise<Blob> {
  const response = await postFile("/predict/video", file);
  return response.blob();
}
