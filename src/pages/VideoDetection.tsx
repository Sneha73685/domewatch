import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Video as VideoIcon, Loader, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/dashboard/AppLayout";
import { ACCEPTED_VIDEO_TYPES, isAcceptedFileType, toAcceptAttribute } from "@/lib/file-validation";
import { API_BASE_URL, detectVideo, type VideoDetectionResult } from "@/services/api";
import { DetectionOverlay } from "@/components/detection/DetectionOverlay";
import { DetectionList } from "@/components/detection/DetectionList";
import { formatMs, sampleHoldSeconds, sampledFrameIndexAt } from "@/lib/detection";

export default function VideoDetection() {
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [result, setResult] = useState<VideoDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeFrame, setActiveFrame] = useState(-1);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Release the previous object URL when it is replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Keep the overlay on the sampled frame that matches the playback position.
  // While playing, the position is read every animation frame; seeking, pausing
  // and other media events update it when paused. State changes only when the
  // active sample changes, so this does not re-render on every animation frame.
  useEffect(() => {
    const video = videoRef.current;
    // The <video> element only exists once a result is shown.
    if (!video || !result) return;

    const holdSeconds = sampleHoldSeconds(result.stride, result.fps);
    const update = () => setActiveFrame(sampledFrameIndexAt(result.frames, video.currentTime, holdSeconds));
    let rafId = 0;
    const tick = () => {
      update();
      rafId = requestAnimationFrame(tick);
    };
    const startTicking = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    };
    const stopTicking = () => {
      cancelAnimationFrame(rafId);
      update();
    };

    const events: [string, () => void][] = [
      ["play", startTicking],
      ["pause", stopTicking],
      ["ended", stopTicking],
      ["seeking", update],
      ["seeked", update],
      ["timeupdate", update],
      ["loadedmetadata", update],
    ];
    events.forEach(([name, handler]) => video.addEventListener(name, handler));
    update();
    if (!video.paused) startTicking();

    return () => {
      cancelAnimationFrame(rafId);
      events.forEach(([name, handler]) => video.removeEventListener(name, handler));
    };
  }, [result, isLoading]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow re-selecting the same file after an error.
    event.target.value = "";
    if (!file) return;

    if (!isAcceptedFileType(file, ACCEPTED_VIDEO_TYPES)) {
      toast.error("Invalid file type", {
        description: "Please upload a video (MP4 or MOV)",
      });
      return;
    }

    setUploadedFile(file);
    setVideoUrl(URL.createObjectURL(file));
    setResult(null);
    setError(null);
    setActiveFrame(-1);
    handleDetection(file);
  };

  const handleDetection = async (file: File) => {
    setIsLoading(true);

    try {
      const detection = await detectVideo(file);
      setResult(detection);
      const withDetections = detection.frames.filter(f => f.detections.length > 0).length;
      toast.success("Video Analysis Complete", {
        description: `UAVs detected in ${withDetections} of ${detection.sampled_frames} sampled frames.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not analyze the video.";
      setError(message);
      toast.error("Video analysis unavailable", { description: message });
    } finally {
      setIsLoading(false);
    }
  };

  const current = result && activeFrame >= 0 ? result.frames[activeFrame] : null;
  const framesWithDetections = result ? result.frames.filter(f => f.detections.length > 0).length : 0;
  const meanInferenceMs = result && result.frames.length
    ? result.frames.reduce((sum, f) => sum + f.inference_ms, 0) / result.frames.length
    : 0;

  return (
    <AppLayout>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">
        <Card className="bg-dome-darker border-dome-purple/10">
          <CardHeader>
            <CardTitle className="text-2xl text-white flex items-center gap-2">
              <VideoIcon className="h-6 w-6" />
              Video Detection
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex flex-col items-center justify-center space-y-4 min-h-[300px]">
                <Loader className="h-12 w-12 text-dome-purple animate-spin" />
                <p className="text-dome-purple-light">Analyzing uploaded video...</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div
                  role="button"
                  tabIndex={0}
                  className="border-2 border-dashed border-dome-purple/20 rounded-lg p-8 text-center hover:border-dome-purple/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dome-purple focus-visible:ring-offset-2 focus-visible:ring-offset-dome-darker"
                  onClick={() => document.getElementById('video-upload')?.click()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      document.getElementById('video-upload')?.click();
                    }
                  }}
                >
                  <input
                    type="file"
                    id="video-upload"
                    className="hidden"
                    accept={toAcceptAttribute(ACCEPTED_VIDEO_TYPES)}
                    onChange={handleFileUpload}
                  />
                  <VideoIcon className="h-12 w-12 mx-auto mb-4 text-dome-purple-light" />
                  <p className="text-dome-purple-light mb-2">
                    Click to upload a video
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Supports MP4 and MOV video files
                  </p>
                </div>

                <p className="text-xs text-muted-foreground text-center">
                  Videos are analysed by the DomeWatch detection backend at {API_BASE_URL} (YOLOv8s UAV model).
                  Up to 300 frames are sampled evenly across the video; boxes are drawn over your original video.
                </p>

                {uploadedFile && (
                  <div className="p-4 bg-dome-purple/10 rounded-lg space-y-4">
                    <p className="text-dome-purple-light text-center">
                      Selected video: {uploadedFile.name}
                    </p>

                    {error && (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Analysis failed</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    {result && videoUrl && (
                      <>
                        <div className="relative mx-auto w-fit max-w-full">
                          <video
                            ref={videoRef}
                            src={videoUrl}
                            controls
                            playsInline
                            className="block max-h-[70vh] max-w-full rounded-md"
                          />
                          <DetectionOverlay
                            detections={current?.detections ?? []}
                            width={result.frame_width}
                            height={result.frame_height}
                          />
                        </div>

                        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                          <div>
                            <dt className="text-muted-foreground">Frames with UAVs</dt>
                            <dd className="text-white">{framesWithDetections} of {result.sampled_frames} sampled</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Sampling</dt>
                            <dd className="text-white">every {result.stride === 1 ? "frame" : `${result.stride} frames`}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Mean inference</dt>
                            <dd className="text-white">{formatMs(meanInferenceMs)}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Frame size</dt>
                            <dd className="text-white">{result.frame_width} × {result.frame_height} px</dd>
                          </div>
                        </dl>

                        <div className="space-y-2">
                          <p className="text-sm text-muted-foreground">
                            {current
                              ? `Showing sampled frame ${current.frame_index} (${current.timestamp_sec.toFixed(2)} s)`
                              : "No analysed frame at this position"}
                          </p>
                          {current && (
                            <DetectionList detections={current.detections} emptyText="No UAVs detected in this frame." />
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </AppLayout>
  );
}
