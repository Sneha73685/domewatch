import type { Detection, VideoFrameResult } from "@/services/api";

/** "UAV 87%" */
export function formatDetectionLabel(detection: Pick<Detection, "class_name" | "confidence">): string {
  return `${detection.class_name} ${Math.round(detection.confidence * 100)}%`;
}

export function formatMs(ms: number): string {
  return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;
}

/** Display name for the backend's inference device ("mps", "cuda", "cpu"). */
export function deviceLabel(device: string | null | undefined): string {
  switch (device) {
    case "mps":
      return "Apple GPU (MPS)";
    case "cuda":
      return "NVIDIA GPU (CUDA)";
    case "cpu":
      return "CPU";
    default:
      return device ?? "Unknown";
  }
}

// Video timestamps are floats from two sources (the backend's container
// timestamps and the browser's currentTime); allow for rounding.
const TIME_EPSILON_SEC = 0.001;

/**
 * Index of the sampled frame whose detections apply at `time` (seconds): the
 * last sample at or before `time`, i.e. the frame that is on screen. Returns -1
 * before the first sample, or when the nearest earlier sample is more than
 * `maxAgeSec` old (so boxes never linger over footage that was not analysed).
 * `frames` must be sorted by timestamp, as the backend returns them.
 */
export function sampledFrameIndexAt(frames: VideoFrameResult[], time: number, maxAgeSec: number): number {
  let lo = 0;
  let hi = frames.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid].timestamp_sec <= time + TIME_EPSILON_SEC) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (found === -1 || time - frames[found].timestamp_sec > maxAgeSec) return -1;
  return found;
}

/**
 * How long one sample's boxes stay valid: the spacing between samples plus
 * half a sample of slack, so boxes persist between samples but not beyond.
 */
export function sampleHoldSeconds(stride: number, fps: number): number {
  return (Math.max(1, stride) / (fps > 0 ? fps : 30)) * 1.5;
}
