import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { API_BASE_URL } from "@/services/api";
import PhotoDetection from "./PhotoDetection";

// fetch is mocked: these tests check how the page handles the detection-service
// contract. They do not show that a real detection backend works.

const uploadInput = () => document.getElementById("photo-upload") as HTMLInputElement;
const png = () => new File(["png-bytes"], "sky.png", { type: "image/png" });

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("PhotoDetection", () => {
  it("states that analysis depends on the external detection service", () => {
    renderWithProviders(<PhotoDetection />);
    expect(screen.getByText(new RegExp(`requires the DomeWatch detection service at ${API_BASE_URL}`))).toBeInTheDocument();
  });

  it("rejects unsupported file types without contacting the service", async () => {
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

  it("reports an unavailable detection service and offers no result", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(await screen.findByText("Photo analysis unavailable")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Could not reach the detection service at ${API_BASE_URL}`))).toBeInTheDocument();
    expect(screen.getByText("Selected photo: sky.png")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Download Analyzed Photo/ })).not.toBeInTheDocument();
  });

  it("shows the service's error message for a rejected request", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ detail: "Image too large" }, 413)));
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());

    expect(await screen.findByText("Image too large")).toBeInTheDocument();
  });

  it("reports the detection count and downloads the annotated image from the returned URL", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      jsonResponse({ result_image_url: "/results/sky-annotated.jpg", midpoints: [{ mid_x: 1, mid_y: 2 }, { mid_x: 3, mid_y: 4 }] })
    ));
    const clickedLinks: { href: string; download: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clickedLinks.push({ href: this.href, download: this.download });
    });
    const { user } = renderWithProviders(<PhotoDetection />);

    await user.upload(uploadInput(), png());
    expect(await screen.findByText("Photo Analysis Complete")).toBeInTheDocument();
    expect(screen.getByText("The detection service found 2 object(s).")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Download Analyzed Photo/ }));

    expect(clickedLinks).toEqual([
      { href: `${API_BASE_URL}/results/sky-annotated.jpg`, download: "detected-sky.jpg" },
    ]);
  });

  it("lets keyboard users open the file picker", async () => {
    const pickerClick = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    const { user } = renderWithProviders(<PhotoDetection />);

    const dropZone = screen.getByRole("button", { name: /Click to upload a photo/ });
    await user.tab();
    expect(dropZone).toHaveFocus();
    await user.keyboard("{Enter}");
    await user.keyboard(" ");

    expect(pickerClick).toHaveBeenCalledTimes(2);
  });
});
