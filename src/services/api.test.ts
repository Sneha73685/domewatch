import { beforeEach, describe, expect, it, vi } from "vitest";

// fetch is mocked: these tests check the client against the backend contract in
// backend/README.md. They do not need the real backend or model.

// The base URL is read when the module loads, so each test imports a fresh copy.
async function loadApi() {
  vi.resetModules();
  return import("./api");
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const imageFile = () => new File(["fake image"], "sky.png", { type: "image/png" });
const videoFile = () => new File(["fake video"], "sky.mp4", { type: "video/mp4" });

const detection = { x1: 10, y1: 20, x2: 30, y2: 40, confidence: 0.87, class_id: 0, class_name: "UAV" };
const imageResult = {
  detections: [detection],
  image_width: 1280,
  image_height: 720,
  inference_ms: 11.2,
  confidence_threshold: 0.25,
  iou_threshold: 0.7,
};
const videoResult = {
  fps: 25,
  total_frames: 50,
  frame_width: 1280,
  frame_height: 720,
  sampled_frames: 2,
  stride: 25,
  frames: [
    { frame_index: 0, timestamp_sec: 0, detections: [detection], inference_ms: 10 },
    { frame_index: 25, timestamp_sec: 1, detections: [], inference_ms: 9 },
  ],
  confidence_threshold: 0.25,
  iou_threshold: 0.7,
};

beforeEach(() => {
  vi.stubEnv("VITE_API_BASE_URL", "http://localhost:8000");
});

describe("API configuration", () => {
  it("defaults to http://localhost:8000", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    const { API_BASE_URL } = await loadApi();
    expect(API_BASE_URL).toBe("http://localhost:8000");
  });

  it("uses VITE_API_BASE_URL and strips trailing slashes", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://detector.example.test/api//");
    const { API_BASE_URL } = await loadApi();
    expect(API_BASE_URL).toBe("https://detector.example.test/api");
  });
});

describe("getHealth", () => {
  it("GETs /api/health and returns a healthy status", async () => {
    const body = { status: "ok", model_loaded: true, device: "mps", error: null };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(body));
    vi.stubGlobal("fetch", fetchMock);
    const { getHealth } = await loadApi();

    expect(await getHealth()).toEqual(body);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/api/health");
  });

  it("returns a degraded status instead of throwing (the backend is up)", async () => {
    const body = { status: "degraded", model_loaded: false, device: null, error: "Checkpoint not found" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body)));
    const { getHealth } = await loadApi();

    expect(await getHealth()).toEqual(body);
  });

  it("reports an unreachable backend with the configured URL", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { getHealth, DetectionServiceError } = await loadApi();

    const error = await getHealth().catch(e => e);
    expect(error).toBeInstanceOf(DetectionServiceError);
    expect(error.kind).toBe("unreachable");
    expect(error.message).toMatch("Could not reach the detection backend at http://localhost:8000");
  });

  it("rejects a body that is not a health response", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ hello: "world" })));
    const { getHealth } = await loadApi();

    await expect(getHealth()).rejects.toMatchObject({ kind: "bad_response" });
  });
});

describe("getModelInfo", () => {
  it("GETs /api/model", async () => {
    const body = { architecture: "YOLOv8s", device: "cpu", classes: { "0": "UAV" } };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(body));
    vi.stubGlobal("fetch", fetchMock);
    const { getModelInfo } = await loadApi();

    expect(await getModelInfo()).toMatchObject(body);
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/api/model");
  });

  it("reports an unloaded model (503) as model_unavailable with the backend's reason", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      jsonResponse({ detail: "Detection model unavailable: Checkpoint not found" }, 503)
    ));
    const { getModelInfo } = await loadApi();

    await expect(getModelInfo()).rejects.toMatchObject({
      kind: "model_unavailable",
      status: 503,
      message: "Detection model unavailable: Checkpoint not found",
    });
  });
});

describe("detectImage", () => {
  it("posts the file as multipart field 'file' to /api/detect/image and returns the result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(imageResult));
    vi.stubGlobal("fetch", fetchMock);
    const { detectImage } = await loadApi();
    const file = imageFile();

    expect(await detectImage(file)).toEqual(imageResult);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/detect/image");
    expect(init.method).toBe("POST");
    expect((init.body as FormData).get("file")).toBe(file);
  });

  it("names a Blob upload (camera frame) and forwards the abort signal", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ...imageResult, detections: [] }));
    vi.stubGlobal("fetch", fetchMock);
    const { detectImage } = await loadApi();
    const controller = new AbortController();

    const result = await detectImage(new Blob(["jpeg"], { type: "image/jpeg" }), {
      signal: controller.signal,
      filename: "frame.jpg",
    });

    expect(result.detections).toEqual([]);
    const init = fetchMock.mock.calls[0][1];
    expect(((init.body as FormData).get("file") as File).name).toBe("frame.jpg");
    expect(init.signal).toBe(controller.signal);
  });

  it("re-throws an abort instead of reporting the backend as unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError")));
    const { detectImage, DetectionServiceError } = await loadApi();

    const error = await detectImage(imageFile()).catch(e => e);
    expect(error).not.toBeInstanceOf(DetectionServiceError);
    expect(error.name).toBe("AbortError");
  });

  it.each([
    [400, { detail: "Could not decode the uploaded file as an image (JPEG, PNG or GIF)." }, "invalid_file",
      "Could not decode the uploaded file as an image (JPEG, PNG or GIF)."],
    [413, { detail: "Image exceeds the 20 MB limit." }, "too_large", "Image exceeds the 20 MB limit."],
    [422, { detail: [{ msg: "Field required" }, { msg: "Input should be less than or equal to 1" }] },
      "invalid_request", "Field required; Input should be less than or equal to 1"],
    [503, { detail: "Detection model unavailable: wrong hash" }, "model_unavailable",
      "Detection model unavailable: wrong hash"],
    [500, { detail: "Internal error" }, "server", "Internal error"],
  ])("maps HTTP %i to kind and uses the backend's detail", async (status, body, kind, message) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(body, status)));
    const { detectImage } = await loadApi();

    await expect(detectImage(imageFile())).rejects.toMatchObject({ kind, status, message });
  });

  it.each([
    [413, "too_large", "The file is larger than the detection backend accepts."],
    [503, "model_unavailable", "The detection model is not loaded on the backend."],
    [502, "server", "Request failed with status 502"],
  ])("uses a fallback message when an HTTP %i body is not JSON", async (status, kind, message) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>proxy error</html>", { status })));
    const { detectImage } = await loadApi();

    await expect(detectImage(imageFile())).rejects.toMatchObject({ kind, message });
  });

  it.each([
    ["a non-JSON body", new Response("not json", { status: 200 })],
    ["the old /predict contract", jsonResponse({ result_image_url: "/r.jpg", midpoints: [] })],
    ["a malformed detection", jsonResponse({ ...imageResult, detections: [{ x1: 1 }] })],
  ])("rejects a successful response with %s", async (_label, response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    const { detectImage } = await loadApi();

    await expect(detectImage(imageFile())).rejects.toMatchObject({
      kind: "bad_response",
      message: "The detection backend returned an unexpected response.",
    });
  });
});

describe("detectVideo", () => {
  it("posts to /api/detect/video and returns the sampled frames", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(videoResult));
    vi.stubGlobal("fetch", fetchMock);
    const { detectVideo } = await loadApi();
    const file = videoFile();

    expect(await detectVideo(file)).toEqual(videoResult);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/api/detect/video");
    expect((init.body as FormData).get("file")).toBe(file);
  });

  it("rejects frames without timestamps", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
      ...videoResult,
      frames: [{ frame_index: 0, detections: [] }],
    })));
    const { detectVideo } = await loadApi();

    await expect(detectVideo(videoFile())).rejects.toMatchObject({ kind: "bad_response" });
  });

  it("reports an unreachable backend", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { detectVideo } = await loadApi();

    await expect(detectVideo(videoFile())).rejects.toMatchObject({ kind: "unreachable" });
  });
});
