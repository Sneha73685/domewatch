
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "@/components/dashboard/Header";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Radar, Radio, AlertTriangle, Webcam, Upload, Image as ImageIcon, Video as VideoIcon } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { getHealth, getModelInfo, type BackendHealth, type ModelInfo } from "@/services/api";
import { deviceLabel } from "@/lib/detection";

type BackendStatus =
  | { state: "checking" }
  | { state: "unreachable"; message: string }
  | { state: "ready"; health: BackendHealth; model: ModelInfo | null };

/** Live status of the detection backend and its model, re-checked on demand. */
function useBackendStatus() {
  const [status, setStatus] = useState<BackendStatus>({ state: "checking" });

  const check = useCallback(async (signal?: AbortSignal) => {
    setStatus({ state: "checking" });
    try {
      const health = await getHealth(signal);
      const model = health.model_loaded ? await getModelInfo(signal).catch(() => null) : null;
      if (!signal?.aborted) setStatus({ state: "ready", health, model });
    } catch (error) {
      if (signal?.aborted) return;
      setStatus({ state: "unreachable", message: error instanceof Error ? error.message : String(error) });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    check(controller.signal);
    return () => controller.abort();
  }, [check]);

  return { status, recheck: () => check() };
}

function StatusRow({ label, value, tone }: { label: string; value: string; tone: "ok" | "bad" | "neutral" }) {
  const toneClass = tone === "ok" ? "text-dome-green" : tone === "bad" ? "text-dome-red" : "text-white";
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`text-right ${toneClass}`}>{value}</span>
    </div>
  );
}

export default function Detection() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const { status, recheck } = useBackendStatus();
  
  const handleCalibrateSystem = (system: string) => {
    toast.info(`${system} calibration`, {
      description: "Not available: no camera hardware is connected in this prototype."
    });
  };
  
  const handleScanFrequencies = () => {
    toast.info("Frequency scanning", {
      description: "Not available: RF monitoring is not implemented in this prototype."
    });
  };
  
  const handleUpdateAI = () => {
    toast.info("AI model update", {
      description: "Not available: the console serves one fixed, hash-verified YOLOv8s checkpoint."
    });
  };
  
  return (
    <div className="flex min-h-screen bg-dome-dark">
      {/* Sidebar for larger screens */}
      <div className="hidden lg:block">
        <Sidebar activePage="detection" />
      </div>
      
      {/* Mobile sidebar */}
      <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetContent side="left" className="p-0 w-64 border-dome-purple/10 bg-dome-darker" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          <Sidebar activePage="detection" />
        </SheetContent>
      </Sheet>
      
      <div className="flex flex-col flex-1">
        <Header onMenuClick={() => setIsSidebarOpen(true)} />
        
        <main className="flex-1 p-4 md:p-6">
          <div className="grid gap-4 md:gap-6">
            <div className="flex justify-between items-center">
              <h1 className="text-2xl font-bold text-white">Detection Systems</h1>
              <Button
                className="bg-dome-purple hover:bg-dome-purple/90 text-white"
                onClick={() => navigate("/photo-detection")}
              >
                <Upload className="mr-2 h-4 w-4" />
                Media Detection
              </Button>
            </div>
            
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <Radar className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Visual Detection</CardTitle>
                  </div>
                  <CardDescription>YOLOv8s UAV detection · live status</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="space-y-2" aria-live="polite" aria-label="Detection backend status">
                      {status.state === "checking" && (
                        <StatusRow label="Backend" value="Checking…" tone="neutral" />
                      )}
                      {status.state === "unreachable" && (
                        <>
                          <StatusRow label="Backend" value="Unreachable" tone="bad" />
                          <StatusRow label="YOLOv8 model" value="Unknown" tone="neutral" />
                          <p className="text-xs text-muted-foreground break-words">{status.message}</p>
                        </>
                      )}
                      {status.state === "ready" && (
                        <>
                          <StatusRow label="Backend" value="Connected" tone="ok" />
                          <StatusRow
                            label="YOLOv8 model"
                            value={status.health.model_loaded ? `${status.model?.architecture ?? "YOLOv8"} loaded` : "Not loaded"}
                            tone={status.health.model_loaded ? "ok" : "bad"}
                          />
                          <StatusRow
                            label="Inference device"
                            value={status.health.device ? deviceLabel(status.health.device) : "None"}
                            tone={status.health.device ? "ok" : "bad"}
                          />
                          {status.model && (
                            <StatusRow
                              label="Classes"
                              value={Object.values(status.model.classes).join(", ")}
                              tone="neutral"
                            />
                          )}
                          {!status.health.model_loaded && status.health.error && (
                            <p className="text-xs text-muted-foreground break-words">{status.health.error}</p>
                          )}
                        </>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      className="w-full border-dome-purple/30 text-white"
                      onClick={recheck}
                      disabled={status.state === "checking"}
                    >
                      Check Again
                    </Button>
                    <Button 
                      className="w-full bg-dome-purple hover:bg-dome-purple/90 text-white"
                      onClick={() => handleCalibrateSystem("Visual Detection")}
                    >
                      Calibrate Cameras
                    </Button>
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <Radio className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">RF Monitoring</CardTitle>
                  </div>
                  <CardDescription>Signal pattern analysis</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">System Status</span>
                        <span className="text-dome-green">Active</span>
                      </div>
                      <Progress value={88} className="h-2 bg-dome-purple/10" />
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Active Frequencies</span>
                        <span className="text-white">7 channels</span>
                      </div>
                    </div>
                    <Button 
                      className="w-full bg-dome-purple hover:bg-dome-purple/90 text-white"
                      onClick={handleScanFrequencies}
                    >
                      Scan New Frequencies
                    </Button>
                  </div>
                </CardContent>
              </Card>
              
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <AlertTriangle className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Threat Analysis</CardTitle>
                  </div>
                  <CardDescription>AI classification engine</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">System Status</span>
                        <span className="text-dome-green">Active</span>
                      </div>
                      <Progress value={95} className="h-2 bg-dome-purple/10" />
                    </div>
                    <Button 
                      className="w-full bg-dome-purple hover:bg-dome-purple/90 text-white"
                      onClick={handleUpdateAI}
                    >
                      Update AI Model
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Webcam Detection Section */}
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <Webcam className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Webcam Detection</CardTitle>
                  </div>
                  <CardDescription>Live detection on your webcam feed</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <p className="text-muted-foreground text-sm">
                      Frames from your webcam are sent to the DomeWatch detection backend, which runs the YOLOv8s model. Detection does not run in the browser.
                    </p>
                    <Button
                      className="w-full bg-dome-purple hover:bg-dome-purple/90 text-white"
                      onClick={() => navigate("/camera-detection")}
                    >
                      <Webcam className="mr-2 h-4 w-4" />
                      Start Webcam Detection
                    </Button>
                  </div>
                </CardContent>
              </Card>
              {/* End Webcam Detection Section */}

              {/* Photo Detection Shortcut */}
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <ImageIcon className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Photo Detection</CardTitle>
                  </div>
                  <CardDescription>Upload an image for drone detection</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <Button
                      className="w-full bg-dome-purple hover:bg-dome-purple/90 text-white"
                      onClick={() => navigate("/photo-detection")}
                    >
                      Upload Photo
                    </Button>
                  </div>
                </CardContent>
              </Card>
              {/* Video Detection Shortcut */}
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <VideoIcon className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Video Detection</CardTitle>
                  </div>
                  <CardDescription>Upload a video for drone detection</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <Button
                      className="w-full bg-dome-purple hover:bg-dome-purple/90 text-white"
                      onClick={() => navigate("/video-detection")}
                    >
                      Upload Video
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            <div className="text-center text-xs text-muted-foreground mt-4">
              <p>DomeWatch prototype • Visual Detection status is live from the detection backend; RF Monitoring and Threat Analysis values are demo data</p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
