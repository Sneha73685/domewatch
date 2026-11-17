import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import VideoDetection from "./VideoDetection";

// fetch and object URLs are mocked: these tests check the page's handling of the
// detection-service contract, not that a real detection backend works.

const uploadInput = () => document.getElementById("video-upload") as HTMLInputElement;
const mp4 = () => new File(["mp4-bytes"], "flight.mp4", { type: "video/mp4" });

let createObjectURL: ReturnType<typeof vi.fn>;
let revokeObjectURL: ReturnType<typeof vi.fn>;

beforeEach(() => {
  // jsdom does not implement object URLs.
  createObjectURL = vi.fn(() => "blob:processed-video");
  revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL, revokeObjectURL }));
});

describe("VideoDetection", () => {
  it("no longer fakes an analysis: an unavailable service is reported as such", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { user } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());

    expect(await screen.findByText("Video analysis unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Video Analysis Complete")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Download Analyzed Video/ })).not.toBeInTheDocument();
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("rejects unsupported formats without contacting the service", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { user } = renderWithProviders(<VideoDetection />, { userOptions: { applyAccept: false } });

    await user.upload(uploadInput(), new File(["webm"], "clip.webm", { type: "video/webm" }));

    expect(await screen.findByText("Please upload a video (MP4 or MOV)")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("offers the processed video returned by the service and releases it on unmount", async () => {
    let respond: (response: Response) => void = () => {};
    const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>(resolve => { respond = resolve; }));
    vi.stubGlobal("fetch", fetchMock);
    const { user, unmount } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());
    expect(screen.getByText("Analyzing uploaded video...")).toBeInTheDocument();

    respond(new Response("processed-bytes", { status: 200, headers: { "Content-Type": "video/mp4" } }));
    expect(await screen.findByText("Video Analysis Complete")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/predict\/video$/);
    expect(screen.getByRole("button", { name: /Download Analyzed Video/ })).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledTimes(1);

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:processed-video");
  });

  it("releases the previous result when a new video is analysed", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() =>
      Promise.resolve(new Response("processed", { status: 200 }))
    ));
    createObjectURL.mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    const { user } = renderWithProviders(<VideoDetection />);

    await user.upload(uploadInput(), mp4());
    await screen.findByRole("button", { name: /Download Analyzed Video/ });
    await user.upload(uploadInput(), new File(["b"], "second.mov", { type: "video/quicktime" }));
    await screen.findByText("Selected video: second.mov");
    await screen.findByRole("button", { name: /Download Analyzed Video/ });

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first");
    expect(revokeObjectURL).not.toHaveBeenCalledWith("blob:second");
  });
});
