
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Image as ImageIcon, Loader, Download } from "lucide-react";
import { toast } from "sonner";
import { ACCEPTED_IMAGE_TYPES, isAcceptedFileType, toAcceptAttribute } from "@/lib/file-validation";
import { API_BASE_URL, detectDronesInImage } from "@/services/api";

export default function PhotoDetection() {
  const [isLoading, setIsLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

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
    setResultUrl(null);
    handleDetection(file);
  };

  const handleDetection = async (file: File) => {
    setIsLoading(true);

    try {
      const result = await detectDronesInImage(file);
      setResultUrl(result.result_image_url);
      toast.success("Photo Analysis Complete", {
        description: `The detection service found ${result.midpoints.length} object(s).`,
      });
    } catch (error) {
      toast.error("Photo analysis unavailable", {
        description: error instanceof Error ? error.message : "Could not analyze the photo.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!resultUrl) return;
    const link = document.createElement("a");
    link.href = resultUrl;
    link.download = uploadedFile
      ? `detected-${uploadedFile.name.replace(/\.(jpg|jpeg|png|gif)$/i, "")}.jpg`
      : "detection-result.jpg";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link); // Required for FF
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="container mx-auto p-8">
      <Card className="bg-dome-darker border-dome-purple/10">
        <CardHeader>
          <CardTitle className="text-2xl text-white flex items-center gap-2">
            <ImageIcon className="h-6 w-6" />
            Photo Detection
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
                Analysis requires the DomeWatch detection service at {API_BASE_URL}, which is not
                included in this repository.
              </p>

              {uploadedFile && (
                <div className="p-4 bg-dome-purple/10 rounded-lg flex flex-col gap-2 items-center">
                  <p className="text-dome-purple-light mb-2">
                    Selected photo: {uploadedFile.name}
                  </p>
                  {resultUrl && (
                    <Button
                      className="flex items-center gap-2 bg-dome-green hover:bg-dome-green/80 text-white"
                      onClick={handleDownload}
                    >
                      <Download className="h-4 w-4" />
                      Download Analyzed Photo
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
