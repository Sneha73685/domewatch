import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DetectionOverlay } from "./DetectionOverlay";

const uav = { x1: 100, y1: 50, x2: 180, y2: 90, confidence: 0.91, class_id: 0, class_name: "UAV" };

describe("DetectionOverlay", () => {
  it("uses the source's pixel size as the coordinate system", () => {
    render(<DetectionOverlay detections={[uav]} width={1280} height={720} />);

    const svg = screen.getByTestId("detection-overlay");
    expect(svg).toHaveAttribute("viewBox", "0 0 1280 720");
    expect(svg).toHaveAttribute("preserveAspectRatio", "xMidYMid meet");

    const rect = svg.querySelector("rect")!;
    expect(rect).toHaveAttribute("x", "100");
    expect(rect).toHaveAttribute("y", "50");
    expect(rect).toHaveAttribute("width", "80");
    expect(rect).toHaveAttribute("height", "40");
    expect(svg).toHaveTextContent("UAV 91%");
  });

  it("matches object-fit: cover for the camera preview", () => {
    render(<DetectionOverlay detections={[]} width={640} height={480} fit="cover" />);
    expect(screen.getByTestId("detection-overlay")).toHaveAttribute("preserveAspectRatio", "xMidYMid slice");
    expect(screen.queryAllByTestId("detection-box")).toHaveLength(0);
  });

  it("renders nothing without a valid size", () => {
    render(<DetectionOverlay detections={[uav]} width={0} height={0} />);
    expect(screen.queryByTestId("detection-overlay")).not.toBeInTheDocument();
  });
});
