
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Video as VideoIcon, Loader, Download } from "lucide-react";
import { toast } from "sonner";
import { ACCEPTED_VIDEO_TYPES, isAcceptedFileType, toAcceptAttribute } from "@/lib/file-validation";
import { API_BASE_URL, detectDronesInVideo } from "@/services/api";

export default function VideoDetection() {
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [processedUrl, setProcessedUrl] = useState<string | null>(null);

  // Release the previous object URL when it is replaced or the page unmounts.
  useEffect(() => {
    return () => {
      if (processedUrl) URL.revokeObjectURL(processedUrl);
    };
  }, [processedUrl]);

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
    setProcessedUrl(null);
    handleDetection(file);
  };

  const handleDetection = async (file: File) => {
    setIsLoading(true);

    try {
      const processedVideo = await detectDronesInVideo(file);
      setProcessedUrl(URL.createObjectURL(processedVideo));
      toast.success("Video Analysis Complete", {
        description: "The processed video returned by the detection service is ready.",
      });
    } catch (error) {
      toast.error("Video analysis unavailable", {
        description: error instanceof Error ? error.message : "Could not analyze the video.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (processedUrl && uploadedFile) {
      const link = document.createElement("a");
      link.href = processedUrl;
      link.download = `detected-${uploadedFile.name}`;
      link.click();
    }
  };

  return (
    <div className="container mx-auto p-8">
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
                Analysis requires the DomeWatch detection service at {API_BASE_URL}, which is not
                included in this repository.
              </p>

              {uploadedFile && (
                <div className="p-4 bg-dome-purple/10 rounded-lg flex flex-col gap-2 items-center">
                  <p className="text-dome-purple-light mb-2">
                    Selected video: {uploadedFile.name}
                  </p>
                  {processedUrl && (
                    <Button
                      className="flex items-center gap-2 bg-dome-green hover:bg-dome-green/80 text-white"
                      onClick={handleDownload}
                    >
                      <Download className="h-4 w-4" />
                      Download Analyzed Video
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
