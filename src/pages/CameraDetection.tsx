import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useEffect, useRef, useState } from "react";
import { Webcam } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/dashboard/AppLayout";
import { API_BASE_URL, detectImage, type ImageDetectionResult } from "@/services/api";
import { DetectionOverlay } from "@/components/detection/DetectionOverlay";
import { formatMs } from "@/lib/detection";

/** Minimum time between the starts of two inference requests (at most 5 per second). */
export const CAMERA_FRAME_INTERVAL_MS = 200;
/** Wait before retrying after a failed request, so an unavailable backend is not hammered. */
export const CAMERA_RETRY_DELAY_MS = 2000;
const JPEG_QUALITY = 0.8;

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Camera access was denied. Allow camera access for this site in your browser settings.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "No camera was found.";
    case "NotReadableError":
      return "The camera is already in use by another application.";
    default:
      return "Camera access was denied or no camera was found.";
  }
}

/** JPEG snapshot of the current video frame, or null if no frame is available yet. */
function captureFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): Promise<Blob | null> {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) {
    return Promise.resolve(null);
  }
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context) return Promise.resolve(null);
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
}

export default function CameraDetection() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [latest, setLatest] = useState<ImageDetectionResult | null>(null);
  const [detectionError, setDetectionError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setLatest(null);
    setDetectionError(null);
  };

  // Turn the camera off when leaving the page.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  // Inference loop: capture a frame, wait for its result, then schedule the
  // next capture. Exactly one request is in flight at a time and frames are
  // never queued; a slow backend simply lowers the frame rate.
  useEffect(() => {
    if (!isStreaming) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const canvas = document.createElement("canvas");

    const step = async () => {
      const startedAt = performance.now();
      let interval = CAMERA_FRAME_INTERVAL_MS;
      const video = videoRef.current;

      // Skip work while the tab is hidden.
      if (video && !document.hidden) {
        try {
          const frame = await captureFrame(video, canvas);
          if (frame && !cancelled) {
            const result = await detectImage(frame, { signal: controller.signal, filename: "frame.jpg" });
            if (cancelled) return;
            setLatest(result);
            setDetectionError(null);
          }
        } catch (error) {
          if (cancelled) return;
          setDetectionError(error instanceof Error ? error.message : "Detection failed.");
          setLatest(null);
          interval = CAMERA_RETRY_DELAY_MS;
        }
      }

      if (cancelled) return;
      const elapsed = performance.now() - startedAt;
      timer = setTimeout(step, Math.max(0, interval - elapsed));
    };

    step();

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [isStreaming]);

  const toggleCamera = async () => {
    if (isStreaming) {
      stopCamera();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Camera unavailable", {
        description: "This browser does not allow camera access here (a secure HTTPS or localhost page is required).",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (!mountedRef.current) {
        // The page was closed while the permission prompt was open.
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsStreaming(true);
    } catch (error) {
      console.error('Error accessing camera:', error);
      toast.error("Camera unavailable", {
        description: cameraErrorMessage(error),
      });
    }
  };

  return (
    <AppLayout>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">
        <Card className="bg-dome-darker border-dome-purple/10">
          <CardHeader>
            <CardTitle className="text-2xl text-white flex items-center gap-2">
              <Webcam className="h-6 w-6" />
              Live Camera Detection
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {isStreaming && latest && (
                  <DetectionOverlay
                    detections={latest.detections}
                    width={latest.image_width}
                    height={latest.image_height}
                    fit="cover"
                  />
                )}
              </div>

              <div className="min-h-[1.25rem] text-sm" aria-live="polite">
                {isStreaming && detectionError && (
                  <p className="text-dome-red">Detection paused: {detectionError} Retrying…</p>
                )}
                {isStreaming && !detectionError && latest && (
                  <p className="text-white">
                    {latest.detections.length === 0
                      ? "No UAVs detected"
                      : `${latest.detections.length} UAV detection(s)`}
                    <span className="text-muted-foreground"> · inference {formatMs(latest.inference_ms)}</span>
                  </p>
                )}
                {isStreaming && !detectionError && !latest && (
                  <p className="text-muted-foreground">Starting detection…</p>
                )}
              </div>

              <p className="text-xs text-muted-foreground">
                Camera frames are captured in your browser and sent, one at a time, to the DomeWatch detection
                backend at {API_BASE_URL}. Boxes show the most recent result and may lag slightly behind the live
                picture.
              </p>
              <Button
                onClick={toggleCamera}
                className="bg-dome-purple hover:bg-dome-purple-dark text-white"
              >
                {isStreaming ? 'Stop Camera' : 'Start Camera'}
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </AppLayout>
  );
}
