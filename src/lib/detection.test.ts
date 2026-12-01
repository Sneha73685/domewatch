import { describe, expect, it } from "vitest";
import type { VideoFrameResult } from "@/services/api";
import { deviceLabel, formatDetectionLabel, formatMs, sampleHoldSeconds, sampledFrameIndexAt } from "./detection";

const frame = (timestamp_sec: number): VideoFrameResult => ({
  frame_index: Math.round(timestamp_sec * 25),
  timestamp_sec,
  detections: [],
  inference_ms: 10,
});

describe("sampledFrameIndexAt", () => {
  // Samples every 0.4 s, as for stride 10 at 25 fps.
  const frames = [0, 0.4, 0.8, 1.2].map(frame);
  const hold = sampleHoldSeconds(10, 25); // 0.6 s

  it.each([
    [0, 0],
    [0.2, 0],
    [0.4, 1],
    [0.3999999, 1], // float rounding between backend and browser timestamps
    [0.79, 1],
    [0.8, 2],
    [1.5, 3],
    [1.8, 3], // last sample still within its hold time
  ])("at %s s shows sample %i", (time, expected) => {
    expect(sampledFrameIndexAt(frames, time, hold)).toBe(expected);
  });

  it("shows nothing once the last sample is older than the hold time", () => {
    expect(sampledFrameIndexAt(frames, 1.81, hold)).toBe(-1);
  });

  it("shows nothing before the first sample or when there are no samples", () => {
    expect(sampledFrameIndexAt([frame(0.5)], 0.2, hold)).toBe(-1);
    expect(sampledFrameIndexAt([], 1, hold)).toBe(-1);
  });

  it("is consistent with seeking backwards", () => {
    expect(sampledFrameIndexAt(frames, 1.3, hold)).toBe(3);
    expect(sampledFrameIndexAt(frames, 0.1, hold)).toBe(0);
  });
});

describe("sampleHoldSeconds", () => {
  it("is 1.5 sample intervals, with a 30 fps fallback", () => {
    expect(sampleHoldSeconds(10, 25)).toBeCloseTo(0.6);
    expect(sampleHoldSeconds(1, 0)).toBeCloseTo(0.05);
  });
});

describe("formatting", () => {
  it("formats labels, times and devices", () => {
    expect(formatDetectionLabel({ class_name: "UAV", confidence: 0.866 })).toBe("UAV 87%");
    expect(formatMs(9.84)).toBe("9.8 ms");
    expect(formatMs(286.2)).toBe("286 ms");
    expect(deviceLabel("mps")).toBe("Apple GPU (MPS)");
    expect(deviceLabel("cuda")).toBe("NVIDIA GPU (CUDA)");
    expect(deviceLabel("cpu")).toBe("CPU");
    expect(deviceLabel(null)).toBe("Unknown");
  });
});
