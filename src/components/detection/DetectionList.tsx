import type { Detection } from "@/services/api";

interface DetectionListProps {
  detections: Detection[];
  /** Shown when there are no detections. */
  emptyText: string;
}

/** Text list of detections (class, confidence, box), readable without the overlay. */
export function DetectionList({ detections, emptyText }: DetectionListProps) {
  if (detections.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <ul className="space-y-1 text-sm" aria-label="Detections">
      {detections.map((d, i) => (
        <li key={i} className="flex flex-wrap justify-between gap-x-4 text-white">
          <span>
            <span className="font-medium text-dome-red">{d.class_name}</span>{" "}
            {Math.round(d.confidence * 100)}% confidence
          </span>
          <span className="text-muted-foreground tabular-nums">
            box ({Math.round(d.x1)}, {Math.round(d.y1)}) – ({Math.round(d.x2)}, {Math.round(d.y2)})
          </span>
        </li>
      ))}
    </ul>
  );
}
