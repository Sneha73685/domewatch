import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { API_BASE_URL } from "@/services/api";
import VideoDetection from "./VideoDetection";

// fetch, object URLs and media playback are mocked: these tests check how the
// page uses the backend's per-frame results, not real video decoding.

const uploadInput = () => document.getElementById("video-upload") as HTMLInputElement;
const mp4 = () => new File(["mp4-bytes"], "flight.mp4", { type: "video/mp4" });

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const uav = (x1: number, confidence = 0.8) => ({
  x1, y1: 100, x2: x1 + 50, y2: 130, confidence, class_id: 0, class_name: "UAV",
});

// Samples every 10 frames at 25 fps (0.4 s apart). Frame 10 has no detection.
const videoResult = {
  fps: 25,
  total_frames: 40,
  frame_width: 1280,
  frame_height: 720,
  sampled_frames: 4,
  stride: 10,
  frames: [
    { frame_index: 0, timestamp_sec: 0, detections: [uav(100, 0.91)], inference_ms: 12 },
    { frame_index: 10, timestamp_sec: 0.4, detections: [], inference_ms: 10 },
    { frame_index: 20, timestamp_sec: 0.8, detections: [uav(300, 0.75), uav(600, 0.5)], inference_ms: 11 },
    { frame_index: 30, timestamp_sec: 1.2, detections: [uav(500, 0.66)], inference_ms: 11 },
  ],
  confidence_threshold: 0.25,
  iou_threshold: 0.7,
};

let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // jsdom does not implement object URLs.
  createObjectURL = vi.fn(() => "blob:original-video");
  revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
});

async function renderWithResult() {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(videoResult)));
  const rendered = renderWithProviders(<VideoDetection />);
  await rendered.user.upload(uploadInput(), mp4());
  await screen.findByText("Video Analysis Complete");
  const video = document.querySelector("video") as HTMLVideoElement;
  return { ...rendered, video };
}

/** Simulate the browser moving the playhead and firing a media event. */
function moveTo(video: HTMLVideoElement, time: number, event = "seeked") {
  act(() => {
    video.currentTime = time;
    fireEvent(video, new Event(event));
  });
}

const boxes = () => screen.queryAllByTestId("detection-box");

describe("VideoDetection", () => {
  it("rejects unsupported formats without contacting the backend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { user } = renderWithProviders(<VideoDetection />, { userOptions: { applyAccept: false } });

    await user.upload(uploadInput(), new File(["webm"], "clip.webm", { type: "video/webm" }));

    expect(await screen.findByText("Please upload a video (MP4 or MOV)")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports an unreachable backend and shows no overlay", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { user } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());

    expect(await screen.findByText("Video analysis unavailable")).toBeInTheDocument();
    expect(screen.getByText("Analysis failed")).toBeInTheDocument();
    expect(screen.queryByText("Video Analysis Complete")).not.toBeInTheDocument();
    expect(document.querySelector("video")).toBeNull();
  });

  it.each([
    [503, "Detection model unavailable: wrong hash"],
    [413, "Video exceeds the 200 MB limit."],
    [400, "Could not open the uploaded file as a video (MP4 or MOV)."],
  ])("shows the backend's message for HTTP %i", async (status, detail) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ detail }, status)));
    const { user } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());

    expect(await screen.findByText("Analysis failed")).toBeInTheDocument();
    expect(screen.getAllByText(detail).length).toBeGreaterThan(0);
  });

  it("plays the original file with an overlay instead of a processed video", async () => {
    let respond: (response: Response) => void = () => {};
    const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>(resolve => { respond = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    const { user } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());
    expect(screen.getByText("Analyzing uploaded video...")).toBeInTheDocument();
    respond(jsonResponse(videoResult));

    expect(await screen.findByText("UAVs detected in 3 of 4 sampled frames.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/detect/video`);
    expect(document.querySelector("video")).toHaveAttribute("src", "blob:original-video");
    expect(screen.getByTestId("detection-overlay")).toHaveAttribute("viewBox", "0 0 1280 720");
    expect(screen.queryByRole("button", { name: /Download/ })).not.toBeInTheDocument();
    expect(screen.getByText("3 of 4 sampled")).toBeInTheDocument();
    expect(screen.getByText("every 10 frames")).toBeInTheDocument();
  });

  it("shows the boxes of the sampled frame at the playback position when seeking", async () => {
    const { video } = await renderWithResult();

    // Paused at the start: frame 0.
    expect(boxes()).toHaveLength(1);
    expect(screen.getByText("Showing sampled frame 0 (0.00 s)")).toBeInTheDocument();

    moveTo(video, 0.9);
    expect(boxes()).toHaveLength(2);
    expect(screen.getByText("Showing sampled frame 20 (0.80 s)")).toBeInTheDocument();
    expect(screen.getByTestId("detection-overlay")).toHaveTextContent("UAV 75%");

    moveTo(video, 0.5); // seek backwards onto a frame without detections
    expect(boxes()).toHaveLength(0);
    expect(screen.getByText("No UAVs detected in this frame.")).toBeInTheDocument();

    moveTo(video, 1.3);
    expect(boxes()).toHaveLength(1);
    expect(screen.getByTestId("detection-overlay")).toHaveTextContent("UAV 66%");

    moveTo(video, 5); // past the analysed range: no stale boxes
    expect(boxes()).toHaveLength(0);
    expect(screen.getByText("No analysed frame at this position")).toBeInTheDocument();
  });

  it("follows playback every animation frame and stops when paused", async () => {
    const rafCallbacks = new Map<number, FrameRequestCallback>();
    let nextId = 1;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      rafCallbacks.set(nextId, cb);
      return nextId++;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => rafCallbacks.delete(id));
    const runFrame = () => act(() => {
      const pending = [...rafCallbacks.entries()];
      rafCallbacks.clear();
      pending.forEach(([, cb]) => cb(performance.now()));
    });

    const { video } = await renderWithResult();
    let paused = true;
    vi.spyOn(video, "paused", "get").mockImplementation(() => paused);

    paused = false;
    fireEvent(video, new Event("play"));
    // While playing, the overlay follows currentTime without any media event.
    video.currentTime = 0.85;
    runFrame();
    expect(boxes()).toHaveLength(2);
    video.currentTime = 1.25;
    runFrame();
    expect(boxes()).toHaveLength(1);

    paused = true;
    fireEvent(video, new Event("pause"));
    expect(rafCallbacks.size).toBe(0); // no loop while paused

    // Resuming restarts the loop.
    paused = false;
    fireEvent(video, new Event("play"));
    expect(rafCallbacks.size).toBe(1);
    video.currentTime = 0.1;
    runFrame();
    expect(boxes()).toHaveLength(1);
    expect(screen.getByTestId("detection-overlay")).toHaveTextContent("UAV 91%");
  });

  it("stops the playback loop and releases the video when leaving the page", async () => {
    const cancel = vi.fn();
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 7));
    vi.stubGlobal("cancelAnimationFrame", cancel);
    const { video, unmount } = await renderWithResult();
    vi.spyOn(video, "paused", "get").mockReturnValue(false);
    fireEvent(video, new Event("play"));

    unmount();

    expect(cancel).toHaveBeenCalledWith(7);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:original-video");
  });

  it("releases the previous video when a new one is analysed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(videoResult))));
    createObjectURL.mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    const { user } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());
    await screen.findByText("Selected video: flight.mp4");
    await user.upload(uploadInput(), new File(["b"], "second.mov", { type: "video/quicktime" }));
    await screen.findByText("Selected video: second.mov");

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first");
    expect(revokeObjectURL).not.toHaveBeenCalledWith("blob:second");
  });
});
