import { beforeEach, describe, expect, it, vi } from "vitest";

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

describe("detectDronesInImage", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:8000");
  });

  it("posts the file as multipart field 'file' to /predict/image", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ result_image_url: "/results/sky.jpg", midpoints: [] })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { detectDronesInImage } = await loadApi();
    const file = imageFile();

    await detectDronesInImage(file);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://localhost:8000/predict/image");
    expect(init.method).toBe("POST");
    expect((init.body as FormData).get("file")).toBe(file);
  });

  it("resolves a relative result URL against the service URL and returns midpoints", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      jsonResponse({
        result_image_url: "/results/sky.jpg",
        midpoints: [{ mid_x: 10, mid_y: 20 }, { mid_x: 30, mid_y: 40 }],
      })
    ));
    const { detectDronesInImage } = await loadApi();

    const result = await detectDronesInImage(imageFile());

    expect(result.result_image_url).toBe("http://localhost:8000/results/sky.jpg");
    expect(result.midpoints).toEqual([{ mid_x: 10, mid_y: 20 }, { mid_x: 30, mid_y: 40 }]);
  });

  it("keeps an absolute result URL and treats missing midpoints as none", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      jsonResponse({ result_image_url: "https://cdn.example.test/out.jpg" })
    ));
    const { detectDronesInImage } = await loadApi();

    const result = await detectDronesInImage(imageFile());

    expect(result.result_image_url).toBe("https://cdn.example.test/out.jpg");
    expect(result.midpoints).toEqual([]);
  });

  it("reports an unreachable service with the configured URL", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { detectDronesInImage, DetectionServiceError } = await loadApi();

    const promise = detectDronesInImage(imageFile());

    await expect(promise).rejects.toBeInstanceOf(DetectionServiceError);
    await expect(promise).rejects.toThrow(
      "Could not reach the detection service at http://localhost:8000"
    );
  });

  it("uses the service's JSON 'detail' message for error responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      jsonResponse({ detail: "Unsupported image format" }, 422)
    ));
    const { detectDronesInImage } = await loadApi();

    await expect(detectDronesInImage(imageFile())).rejects.toThrow("Unsupported image format");
  });

  it("falls back to the HTTP status when an error response is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response("<html>Internal Server Error</html>", { status: 500 })
    ));
    const { detectDronesInImage } = await loadApi();

    await expect(detectDronesInImage(imageFile())).rejects.toThrow(
      "Request failed with status 500"
    );
  });

  it("rejects a successful response without result_image_url", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ midpoints: [] })));
    const { detectDronesInImage } = await loadApi();

    await expect(detectDronesInImage(imageFile())).rejects.toThrow(
      "The detection service returned an unexpected response."
    );
  });

  it("rejects a successful response whose body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not json", { status: 200 })));
    const { detectDronesInImage } = await loadApi();

    await expect(detectDronesInImage(imageFile())).rejects.toThrow(
      "The detection service returned an unexpected response."
    );
  });
});

describe("detectDronesInVideo", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_API_BASE_URL", "http://localhost:8000");
  });

  it("posts to /predict/video and returns the processed video body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("processed", { status: 200, headers: { "Content-Type": "video/mp4" } })
    );
    vi.stubGlobal("fetch", fetchMock);
    const { detectDronesInVideo } = await loadApi();

    const blob = await detectDronesInVideo(videoFile());

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8000/predict/video");
    expect(await blob.text()).toBe("processed");
  });

  it("reports an unreachable service", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { detectDronesInVideo } = await loadApi();

    await expect(detectDronesInVideo(videoFile())).rejects.toThrow(
      "Could not reach the detection service"
    );
  });
});
