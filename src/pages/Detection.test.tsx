import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Detection from "./Detection";

describe("Detection systems page", () => {
  it.each([
    ["Calibrate Cameras", "Not available: no camera hardware is connected in this prototype."],
    ["Scan New Frequencies", "Not available: RF monitoring is not implemented in this prototype."],
    ["Update AI Model", "Not available: the detection model is not included in this repository."],
  ])("'%s' reports that the capability is unavailable instead of claiming it ran", async (button, message) => {
    const { user } = renderWithProviders(<Detection />, { role: "operator" });

    await user.click(screen.getByRole("button", { name: button }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/initiated/)).not.toBeInTheDocument();
  });

  it("does not claim that webcam analysis happens in the browser", () => {
    renderWithProviders(<Detection />, { role: "operator" });

    expect(screen.queryByText(/All analysis happens directly in your browser/)).not.toBeInTheDocument();
    expect(screen.getByText(/Detection is not run in the browser/)).toBeInTheDocument();
    expect(screen.getByText(/Status values are demo data/)).toBeInTheDocument();
  });

  it.each([
    ["Start Webcam Detection", "/camera-detection", "Camera page"],
    ["Upload Photo", "/photo-detection", "Photo page"],
    ["Upload Video", "/video-detection", "Video page"],
  ])("'%s' opens %s", async (button, path, marker) => {
    const { user } = renderWithProviders(<Detection />, {
      role: "operator",
      routes: { [path]: <p>{marker}</p> },
    });

    await user.click(screen.getByRole("button", { name: new RegExp(button) }));

    expect(screen.getByText(marker)).toBeInTheDocument();
  });
});
