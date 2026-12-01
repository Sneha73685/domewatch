import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Detection from "./Detection";

// fetch is mocked: these tests check how the page reports the backend's own
// health and model information. They do not contact a real backend.

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const healthy = { status: "ok", model_loaded: true, device: "mps", error: null };
const modelInfo = {
  architecture: "YOLOv8s",
  task: "detect",
  classes: { "0": "UAV" },
  input_size: 640,
  parameter_count: 11135987,
  checkpoint_file: "best.pt",
  checkpoint_sha256: "01d36669adb95292453253905c34632a5619b42a4f6730beefb3460b5ea7705e",
  ultralytics_version: "8.4.120",
  checkpoint_ultralytics_version: "8.4.120",
  device: "mps",
  default_confidence: 0.25,
  default_iou: 0.7,
};

/** Routes mocked fetch calls by path. */
function backend(routes: Record<string, () => Promise<Response>>) {
  const fetchMock = vi.fn((url: string) => {
    const path = new URL(url).pathname;
    const route = routes[path];
    return route ? route() : Promise.resolve(jsonResponse({ detail: "Not Found" }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const status = () => screen.getByLabelText("Detection backend status");

beforeEach(() => {
  backend({
    "/api/health": () => Promise.resolve(jsonResponse(healthy)),
    "/api/model": () => Promise.resolve(jsonResponse(modelInfo)),
  });
});

describe("Detection systems page", () => {
  it("shows live backend, model and device status", async () => {
    renderWithProviders(<Detection />, { role: "operator" });

    expect(within(status()).getByText("Checking…")).toBeInTheDocument();
    expect(await within(status()).findByText("Connected")).toBeInTheDocument();
    expect(within(status()).getByText("YOLOv8s loaded")).toBeInTheDocument();
    expect(within(status()).getByText("Apple GPU (MPS)")).toBeInTheDocument();
    expect(within(status()).getByText("UAV")).toBeInTheDocument();
  });

  it("reports a degraded backend whose model is not loaded, with the reason", async () => {
    const fetchMock = backend({
      "/api/health": () => Promise.resolve(jsonResponse({
        status: "degraded", model_loaded: false, device: null,
        error: "Checkpoint not found at backend/models/best.pt.",
      })),
    });
    renderWithProviders(<Detection />, { role: "operator" });

    expect(await within(status()).findByText("Connected")).toBeInTheDocument();
    expect(within(status()).getByText("Not loaded")).toBeInTheDocument();
    expect(within(status()).getByText("None")).toBeInTheDocument();
    expect(within(status()).getByText("Checkpoint not found at backend/models/best.pt.")).toBeInTheDocument();
    // /api/model is not requested when the model is not loaded.
    expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(["/api/health"]);
  });

  it("reports an unreachable backend and can check again", async () => {
    const fetchMock = backend({ "/api/health": () => Promise.reject(new TypeError("Failed to fetch")) });
    const { user } = renderWithProviders(<Detection />, { role: "operator" });

    expect(await within(status()).findByText("Unreachable")).toBeInTheDocument();
    expect(within(status()).getByText("Unknown")).toBeInTheDocument();
    expect(within(status()).getByText(/Could not reach the detection backend/)).toBeInTheDocument();

    backend({
      "/api/health": () => Promise.resolve(jsonResponse(healthy)),
      "/api/model": () => Promise.resolve(jsonResponse(modelInfo)),
    });
    await user.click(screen.getByRole("button", { name: "Check Again" }));

    expect(await within(status()).findByText("YOLOv8s loaded")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("no longer shows invented model figures as live data", async () => {
    renderWithProviders(<Detection />, { role: "operator" });
    await within(status()).findByText("Connected");

    expect(screen.queryByText("97.8%")).not.toBeInTheDocument();
    expect(screen.queryByText("1.2 km")).not.toBeInTheDocument();
    expect(screen.getByText(/RF Monitoring and Threat Analysis values are demo data/)).toBeInTheDocument();
  });

  it.each([
    ["Calibrate Cameras Not available", "No camera hardware is connected in this prototype."],
    ["Scan New Frequencies Coming soon", "RF monitoring is not implemented yet."],
    ["Update AI Model Not available", "The console serves one fixed, hash-verified YOLOv8s checkpoint."],
  ])("'%s' is disabled and explains why", (button, reason) => {
    renderWithProviders(<Detection />, { role: "operator" });

    expect(screen.getByRole("button", { name: button })).toBeDisabled();
    expect(screen.getByText(reason)).toBeInTheDocument();
  });

  it("marks the simulated RF Monitoring and Threat Analysis cards as demo data", () => {
    renderWithProviders(<Detection />, { role: "operator" });

    expect(screen.getAllByText("demo data")).toHaveLength(2);
  });

  it("states that webcam detection runs on the backend, not in the browser", () => {
    renderWithProviders(<Detection />, { role: "operator" });

    expect(screen.queryByText(/All analysis happens directly in your browser/)).not.toBeInTheDocument();
    expect(screen.getByText(/Detection does not run in the browser/)).toBeInTheDocument();
  });

  it.each([
    ["Start Webcam Detection", "/camera-detection", "Camera page"],
    ["Upload Photo", "/photo-detection", "Photo page"],
    ["Upload Video", "/video-detection", "Video page"],
    ["Image Detection", "/photo-detection", "Photo page"],
  ])("'%s' opens %s", async (button, path, marker) => {
    const { user } = renderWithProviders(<Detection />, {
      role: "operator",
      routes: { [path]: <p>{marker}</p> },
    });

    await user.click(screen.getByRole("button", { name: new RegExp(button) }));

    expect(screen.getByText(marker)).toBeInTheDocument();
  });
});
