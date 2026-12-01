import type { Detection } from "@/services/api";
import { formatDetectionLabel } from "@/lib/detection";

interface DetectionOverlayProps {
  detections: Detection[];
  /** Pixel size of the image or frame the detections refer to. */
  width: number;
  height: number;
  /**
   * How the underlying <img>/<video> is fitted into its box. Must match its
   * CSS object-fit so boxes line up: "contain" (default, also correct when the
   * element keeps its natural aspect ratio) or "cover".
   */
  fit?: "contain" | "cover";
}

/**
 * Transparent SVG layer drawn over an image or video. The viewBox is the
 * source's pixel size, so detection coordinates are used as-is and the browser
 * scales them with the element, the same way object-fit scales the media.
 * Place it inside a `relative` container that wraps the media element.
 */
export function DetectionOverlay({ detections, width, height, fit = "contain" }: DetectionOverlayProps) {
  if (width <= 0 || height <= 0) return null;
  const fontSize = Math.max(width, height) * 0.022;

  return (
    <svg
      data-testid="detection-overlay"
      className="pointer-events-none absolute inset-0 h-full w-full text-dome-red"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"}
      aria-hidden="true"
    >
      {detections.map((d, i) => {
        const label = formatDetectionLabel(d);
        // Label above the box, or inside it when the box touches the top edge.
        const labelY = d.y1 - fontSize * 0.4 >= fontSize ? d.y1 - fontSize * 0.4 : d.y1 + fontSize * 1.1;
        return (
          <g key={i} data-testid="detection-box">
            <rect
              x={d.x1}
              y={d.y1}
              width={Math.max(0, d.x2 - d.x1)}
              height={Math.max(0, d.y2 - d.y1)}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={d.x1}
              y={labelY}
              fontSize={fontSize}
              fontWeight={600}
              fill="currentColor"
              stroke="black"
              strokeWidth={fontSize * 0.2}
              paintOrder="stroke"
            >
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
