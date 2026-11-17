
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useEffect, useRef, useState } from "react";
import { Webcam } from "lucide-react";
import { toast } from "sonner";

export default function CameraDetection() {
  const [isStreaming, setIsStreaming] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  };

  // Turn the camera off when leaving the page.
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  const toggleCamera = async () => {
    if (isStreaming) {
      stopCamera();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsStreaming(true);
    } catch (error) {
      console.error('Error accessing camera:', error);
      toast.error("Camera unavailable", {
        description: "Camera access was denied or no camera was found.",
      });
    }
  };

  return (
    <div className="container mx-auto p-8">
      <Card className="bg-dome-darker border-dome-purple/10">
        <CardHeader>
          <CardTitle className="text-2xl text-white flex items-center gap-2">
            <Webcam className="h-6 w-6" />
            Camera Detection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="aspect-video bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Camera preview only. Drone detection is not run on this feed; live detection requires the
              DomeWatch detection service, which is not included in this repository.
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
    </div>
  );
}
