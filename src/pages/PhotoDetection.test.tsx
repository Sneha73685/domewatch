import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { API_BASE_URL } from "@/services/api";
import PhotoDetection from "./PhotoDetection";

// fetch and object URLs are mocked: these tests check how the page handles the
// backend contract (backend/README.md). They do not run the real model.

const uploadInput = () => document.getElementById("photo-upload") as HTMLInputElement;
const png = () => new File(["png-bytes"], "sky.png", { type: "image/png" });

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const result = (detections: unknown[]) => ({
  detections,
  image_width: 1280,
  image_height: 720,
  inference_ms: 11.24,
  confidence_threshold: 0.25,
  iou_threshold: 0.7,
});
const uav = (confidence: number, x1 = 600) => ({
  x1, y1: 540, x2: x1 + 70, y2: 600, confidence, class_id: 0, class_name: "UAV",
});

let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // jsdom does not implement object URLs.
  createObjectURL = vi.fn(() => "blob:photo-preview");
  revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
});

describe("PhotoDetection", () => {
  it("names the detection backend it uses", () => {
    renderWithProviders(<PhotoDetection />);
    expect(screen.getByText(new RegExp(`analysed by the DomeWatch detection backend at ${API_BASE_URL}`))).toBeInTheDocument();
  });

  it("rejects unsupported file types without contacting the backend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { user } = renderWithProviders(<PhotoDetection />, { userOptions: { applyAccept: false } });

    await user.upload(uploadInput(), new File(["%PDF"], "report.pdf", { type: "application/pdf" }));

    expect(await screen.findByText("Invalid file type")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/Selected photo/)).not.toBeInTheDocument();
  });

  it("shows a loading state while the photo is analysed", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(screen.getByText("Analyzing uploaded photo...")).toBeInTheDocument();
  });

  it("draws returned boxes over the uploaded photo with class, confidence and timing", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(result([uav(0.868), uav(0.41, 100)])));
    vi.stubGlobal("fetch", fetchMock);
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(await screen.findByText("Photo Analysis Complete")).toBeInTheDocument();
    expect(screen.getByText("2 UAV detection(s) found.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/detect/image`);

    // The browser shows the user's own file; the backend returns only coordinates.
    expect(screen.getByRole("img", { name: "Analysed photo sky.png" })).toHaveAttribute("src", "blob:photo-preview");
    const overlay = screen.getByTestId("detection-overlay");
    expect(overlay).toHaveAttribute("viewBox", "0 0 1280 720");
    expect(screen.getAllByTestId("detection-box")).toHaveLength(2);
    expect(overlay).toHaveTextContent("UAV 87%");

    expect(screen.getByText("11 ms")).toBeInTheDocument();
    expect(screen.getByText("1280 × 720 px")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Detections" });
    expect(list).toHaveTextContent("UAV 87% confidence");
    expect(list).toHaveTextContent("UAV 41% confidence");
    expect(list).toHaveTextContent("box (600, 540) – (670, 600)");
  });

  it("reports an image with no detections", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(result([]))));
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(await screen.findByText("No UAVs detected.")).toBeInTheDocument();
    expect(screen.getByText("No UAVs detected at or above 25% confidence.")).toBeInTheDocument();
    expect(screen.queryAllByTestId("detection-box")).toHaveLength(0);
    expect(screen.getByRole("img", { name: "Analysed photo sky.png" })).toBeInTheDocument();
  });

  it("reports an unreachable backend and shows no result", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(await screen.findByText("Photo analysis unavailable")).toBeInTheDocument();
    expect(screen.getByText("Analysis failed")).toBeInTheDocument();
    expect(screen.getAllByText(new RegExp(`Could not reach the detection backend at ${API_BASE_URL}`)).length).toBeGreaterThan(0);
    expect(screen.getByText("Selected photo: sky.png")).toBeInTheDocument();
    expect(screen.queryByTestId("detection-overlay")).not.toBeInTheDocument();
  });

  it.each([
    [503, "Detection model unavailable: Checkpoint not found at backend/models/best.pt."],
    [413, "Image exceeds the 20 MB limit."],
    [400, "Could not decode the uploaded file as an image (JPEG, PNG or GIF)."],
  ])("shows the backend's message for HTTP %i", async (status, detail) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ detail }, status)));
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(await screen.findByText("Analysis failed")).toBeInTheDocument();
    expect(screen.getAllByText(detail).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("detection-overlay")).not.toBeInTheDocument();
  });

  it("releases the previous preview when a new photo is chosen", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(jsonResponse(result([])))));
    createObjectURL.mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    const { user, unmount } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());
    await screen.findByRole("img", { name: "Analysed photo sky.png" });
    await user.upload(uploadInput(), new File(["b"], "second.jpg", { type: "image/jpeg" }));
    await screen.findByRole("img", { name: "Analysed photo second.jpg" });

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first");
    expect(revokeObjectURL).not.toHaveBeenCalledWith("blob:second");
    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:second");
  });

  it("lets keyboard users open the file picker", async () => {
    const pickerClick = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    const { user } = renderWithProviders(<PhotoDetection />);

    const dropZone = screen.getByRole("button", { name: /Click to upload a photo/ });
    // The drop zone is in the tab order (after the header and sidebar links).
    expect(dropZone).toHaveAttribute("tabindex", "0");
    dropZone.focus();
    expect(dropZone).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");

    expect(pickerClick).toHaveBeenCalledTimes(2);
  });
});
