import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Image as ImageIcon, Loader, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/dashboard/AppLayout";
import { ACCEPTED_IMAGE_TYPES, isAcceptedFileType, toAcceptAttribute } from "@/lib/file-validation";
import { API_BASE_URL, detectImage, type ImageDetectionResult } from "@/services/api";
import { DetectionOverlay } from "@/components/detection/DetectionOverlay";
import { DetectionList } from "@/components/detection/DetectionList";
import { formatMs } from "@/lib/detection";

export default function PhotoDetection() {
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<ImageDetectionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Release the previous preview URL when it is replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Allow re-selecting the same file after an error.
    event.target.value = "";
    if (!file) return;

    if (!isAcceptedFileType(file, ACCEPTED_IMAGE_TYPES)) {
      toast.error("Invalid file type", {
        description: "Please upload an image (JPG, PNG, GIF)",
      });
      return;
    }

    setUploadedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setError(null);
    handleDetection(file);
  };

  const handleDetection = async (file: File) => {
    setIsLoading(true);

    try {
      const detection = await detectImage(file);
      setResult(detection);
      const count = detection.detections.length;
      toast.success("Photo Analysis Complete", {
        description: count === 0 ? "No UAVs detected." : `${count} UAV detection(s) found.`,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not analyze the photo.";
      setError(message);
      toast.error("Photo analysis unavailable", { description: message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AppLayout>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">
        <Card className="bg-dome-darker border-dome-purple/10">
          <CardHeader>
            <CardTitle className="text-2xl text-white flex items-center gap-2">
              <ImageIcon className="h-6 w-6" />
              Image Detection
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex flex-col items-center justify-center space-y-4 min-h-[300px]">
                <Loader className="h-12 w-12 text-dome-purple animate-spin" />
                <p className="text-dome-purple-light">Analyzing uploaded photo...</p>
              </div>
            ) : (
              <div className="space-y-6">
                <div
                  role="button"
                  tabIndex={0}
                  className="border-2 border-dashed border-dome-purple/20 rounded-lg p-8 text-center hover:border-dome-purple/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dome-purple focus-visible:ring-offset-2 focus-visible:ring-offset-dome-darker"
                  onClick={() => document.getElementById('photo-upload')?.click()}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      document.getElementById('photo-upload')?.click();
                    }
                  }}
                >
                  <input
                    type="file"
                    id="photo-upload"
                    className="hidden"
                    accept={toAcceptAttribute(ACCEPTED_IMAGE_TYPES)}
                    onChange={handleFileUpload}
                  />
                  <ImageIcon className="h-12 w-12 mx-auto mb-4 text-dome-purple-light" />
                  <p className="text-dome-purple-light mb-2">
                    Click to upload a photo
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Supports JPG, PNG, GIF image files
                  </p>
                </div>

                <p className="text-xs text-muted-foreground text-center">
                  Photos are analysed by the DomeWatch detection backend at {API_BASE_URL} (YOLOv8s UAV model).
                </p>

                {uploadedFile && (
                  <div className="p-4 bg-dome-purple/10 rounded-lg space-y-4">
                    <p className="text-dome-purple-light text-center">
                      Selected photo: {uploadedFile.name}
                    </p>

                    {error && (
                      <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertTitle>Analysis failed</AlertTitle>
                        <AlertDescription>{error}</AlertDescription>
                      </Alert>
                    )}

                    {result && previewUrl && (
                      <>
                        <div className="relative mx-auto w-fit max-w-full">
                          <img
                            src={previewUrl}
                            alt={`Analysed photo ${uploadedFile.name}`}
                            className="block max-h-[70vh] max-w-full rounded-md"
                          />
                          <DetectionOverlay
                            detections={result.detections}
                            width={result.image_width}
                            height={result.image_height}
                          />
                        </div>

                        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                          <div>
                            <dt className="text-muted-foreground">Detections</dt>
                            <dd className="text-white">{result.detections.length}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Inference time</dt>
                            <dd className="text-white">{formatMs(result.inference_ms)}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Image size</dt>
                            <dd className="text-white">{result.image_width} × {result.image_height} px</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Confidence threshold</dt>
                            <dd className="text-white">{Math.round(result.confidence_threshold * 100)}%</dd>
                          </div>
                        </dl>

                        <DetectionList
                          detections={result.detections}
                          emptyText={`No UAVs detected at or above ${Math.round(result.confidence_threshold * 100)}% confidence.`}
                        />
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
