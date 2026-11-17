import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import CameraDetection from "./CameraDetection";

// navigator.mediaDevices is mocked: these tests check how the page manages the
// camera stream lifecycle. They say nothing about real camera hardware, and no
// drone detection runs on the camera feed.

function fakeStream() {
  const track = { stop: vi.fn() };
  return { stream: { getTracks: () => [track] } as unknown as MediaStream, track };
}

let getUserMedia: ReturnType<typeof vi.fn>;

beforeEach(() => {
  getUserMedia = vi.fn();
  vi.stubGlobal("navigator", Object.assign(Object.create(navigator), {
    mediaDevices: { getUserMedia },
  }));
});

describe("CameraDetection", () => {
  it("states that the feed is a preview without detection", () => {
    renderWithProviders(<CameraDetection />);
    expect(screen.getByText(/Camera preview only\. Drone detection is not run on this feed/)).toBeInTheDocument();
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

  it("explains when camera access is denied", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    getUserMedia.mockRejectedValue(new DOMException("Permission denied", "NotAllowedError"));
    const { user } = renderWithProviders(<CameraDetection />);

    await user.click(screen.getByRole("button", { name: "Start Camera" }));

    expect(await screen.findByText("Camera unavailable")).toBeInTheDocument();
    expect(screen.getByText("Camera access was denied or no camera was found.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start Camera" })).toBeInTheDocument();
  });
});
