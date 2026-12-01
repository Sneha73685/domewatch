import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { API_BASE_URL } from "@/services/api";
import CameraDetection, { CAMERA_FRAME_INTERVAL_MS, CAMERA_RETRY_DELAY_MS } from "./CameraDetection";

// navigator.mediaDevices, canvas capture and fetch are mocked: these tests check
// how the page manages the camera and paces requests to the backend. They say
// nothing about real camera hardware or the real model.

function fakeStream() {
  const track = { stop: vi.fn() };
  return { stream: { getTracks: () => [track] } as unknown as MediaStream, track };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const frameResult = (detections: unknown[] = []) => ({
  detections,
  image_width: 640,
  image_height: 480,
  inference_ms: 14,
  confidence_threshold: 0.25,
  iou_threshold: 0.7,
});
const uav = { x1: 10, y1: 20, x2: 60, y2: 50, confidence: 0.83, class_id: 0, class_name: "UAV" };

/** A fetch whose responses are released by the test, one request at a time. */
function deferredFetch() {
  const pending: { resolve: (r: Response) => void; reject: (e: unknown) => void; init: RequestInit }[] = [];
  const fetchMock = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((resolve, reject) => {
    pending.push({ resolve, reject, init });
    init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  }));
  return { fetchMock, pending };
}

let getUserMedia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  getUserMedia = vi.fn();
  vi.stubGlobal("navigator", Object.assign(Object.create(navigator), {
    mediaDevices: { getUserMedia },
  }));
  // jsdom has no video decoding or canvas: pretend a 640x480 frame is available.
  vi.spyOn(HTMLMediaElement.prototype, "readyState", "get").mockReturnValue(4);
  vi.spyOn(HTMLVideoElement.prototype, "videoWidth", "get").mockReturnValue(640);
  vi.spyOn(HTMLVideoElement.prototype, "videoHeight", "get").mockReturnValue(480);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    { drawImage: vi.fn() } as unknown as CanvasRenderingContext2D
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (callback) {
    callback(new Blob(["jpeg"], { type: "image/jpeg" }));
  });
});

describe("CameraDetection: camera lifecycle", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
  });

  it("describes how detection works", () => {
    renderWithProviders(<CameraDetection />);
    expect(screen.getByText(new RegExp(`sent, one at a time, to the DomeWatch detection\\s+backend at ${API_BASE_URL}`))).toBeInTheDocument();
  });

  it("starts and stops the camera, releasing the device", async () => {
    const { stream, track } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    const { user } = renderWithProviders(<CameraDetection />);

    await user.click(screen.getByRole("button", { name: "Start Camera" }));

    expect(getUserMedia).toHaveBeenCalledWith({ video: true });
    expect(screen.getByRole("button", { name: "Stop Camera" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Stop Camera" }));

    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Start Camera" })).toBeInTheDocument();
  });

  it("turns the camera off when leaving the page (regression)", async () => {
    const { stream, track } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    const { user, unmount } = renderWithProviders(<CameraDetection />);

    await user.click(screen.getByRole("button", { name: "Start Camera" }));
    unmount();

    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it("releases a camera granted after the page was closed", async () => {
    const { stream, track } = fakeStream();
    let grant: (s: MediaStream) => void = () => {};
    getUserMedia.mockReturnValue(new Promise<MediaStream>(resolve => { grant = resolve; }));
    const { user, unmount } = renderWithProviders(<CameraDetection />);

    await user.click(screen.getByRole("button", { name: "Start Camera" }));
    unmount();
    await act(async () => grant(stream));

    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["NotAllowedError", "Camera access was denied. Allow camera access for this site in your browser settings."],
    ["NotFoundError", "No camera was found."],
    ["NotReadableError", "The camera is already in use by another application."],
  ])("explains a %s", async (name, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getUserMedia.mockRejectedValue(new DOMException("camera error", name));
    const { user } = renderWithProviders(<CameraDetection />);

    await user.click(screen.getByRole("button", { name: "Start Camera" }));

    expect(await screen.findByText("Camera unavailable")).toBeInTheDocument();
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Camera" })).toBeInTheDocument();
  });

  it("explains when the browser offers no camera API", async () => {
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { mediaDevices: undefined }));
    const { user } = renderWithProviders(<CameraDetection />);

    await user.click(screen.getByRole("button", { name: "Start Camera" }));

    expect(await screen.findByText(/secure HTTPS or localhost page is required/)).toBeInTheDocument();
  });
});

describe("CameraDetection: inference loop", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function startCamera() {
    const { stream, track } = fakeStream();
    getUserMedia.mockResolvedValue(stream);
    const rendered = renderWithProviders(<CameraDetection />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Start Camera" }));
    });
    return { ...rendered, track };
  }

  const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

  it("sends a captured JPEG frame to /api/detect/image and overlays the result", async () => {
    const { fetchMock, pending } = deferredFetch();
    vi.stubGlobal("fetch", fetchMock);
    await startCamera();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_BASE_URL}/api/detect/image`);
    const frame = (init.body as FormData).get("file") as File;
    expect(frame.name).toBe("frame.jpg");
    expect(frame.type).toBe("image/jpeg");
    expect(screen.getByText("Starting detection…")).toBeInTheDocument();

    await act(async () => pending[0].resolve(jsonResponse(frameResult([uav]))));

    const overlay = screen.getByTestId("detection-overlay");
    expect(overlay).toHaveAttribute("viewBox", "0 0 640 480");
    expect(overlay).toHaveAttribute("preserveAspectRatio", "xMidYMid slice"); // matches object-cover
    expect(overlay).toHaveTextContent("UAV 83%");
    expect(screen.getByText("1 UAV detection(s)")).toBeInTheDocument();
    expect(screen.getByText(/inference 14 ms/)).toBeInTheDocument();
  });

  it("never has more than one request in flight and queues no frames", async () => {
    const { fetchMock, pending } = deferredFetch();
    vi.stubGlobal("fetch", fetchMock);
    await startCamera();

    // A slow backend: nothing else is sent while the first request is pending.
    await advance(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => pending[0].resolve(jsonResponse(frameResult())));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // The request took longer than the interval, so the next frame goes out at once.
    await advance(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText("No UAVs detected")).toBeInTheDocument();
  });

  it("limits the request rate when the backend is fast", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(frameResult())));
    vi.stubGlobal("fetch", fetchMock);
    await startCamera();

    await advance(1000);

    const expected = 1 + Math.floor(1000 / CAMERA_FRAME_INTERVAL_MS);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(expected);
    expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(expected - 1);
  });

  it("pauses and retries slowly while the backend is unreachable", async () => {
    const fetchMock = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
    vi.stubGlobal("fetch", fetchMock);
    await startCamera();

    expect(screen.getByText(/Detection paused: Could not reach the detection backend/)).toBeInTheDocument();
    await advance(CAMERA_RETRY_DELAY_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows the backend's reason when the model is unavailable, then recovers", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ detail: "Detection model unavailable: wrong hash" }, 503))
      .mockResolvedValue(jsonResponse(frameResult([uav])));
    vi.stubGlobal("fetch", fetchMock);
    await startCamera();

    expect(screen.getByText(/Detection paused: Detection model unavailable: wrong hash/)).toBeInTheDocument();
    expect(screen.queryByTestId("detection-overlay")).not.toBeInTheDocument();

    await advance(CAMERA_RETRY_DELAY_MS);
    expect(screen.queryByText(/Detection paused/)).not.toBeInTheDocument();
    expect(screen.getByTestId("detection-overlay")).toBeInTheDocument();
  });

  it("does not capture frames while the tab is hidden", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(frameResult())));
    vi.stubGlobal("fetch", fetchMock);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await startCamera();
    await advance(1000);
    expect(fetchMock).not.toHaveBeenCalled();

    hidden.mockReturnValue(false);
    await advance(CAMERA_FRAME_INTERVAL_MS);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("stopping the camera cancels the request in flight and the loop", async () => {
    const { fetchMock, pending } = deferredFetch();
    vi.stubGlobal("fetch", fetchMock);
    const { track } = await startCamera();

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Stop Camera" }));
    });

    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(pending[0].init.signal?.aborted).toBe(true);
    await advance(10_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("detection-overlay")).not.toBeInTheDocument();
    expect(screen.queryByText(/Detection paused/)).not.toBeInTheDocument();
  });

  it("leaving the page stops the camera, the request and the loop", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(frameResult())));
    vi.stubGlobal("fetch", fetchMock);
    const { track, unmount } = await startCamera();
    const calls = fetchMock.mock.calls.length;

    unmount();
    await advance(10_000);

    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(calls);
    expect(vi.getTimerCount()).toBe(0);
  });
});
