import { useUserRole } from "@/hooks/use-user-role";
import { AppLayout } from "@/components/dashboard/AppLayout";
import { StatusCard } from "@/components/dashboard/StatusCard";
import { ThreatLevel } from "@/components/dashboard/ThreatLevel";
import { DetectionMap } from "@/components/dashboard/DetectionMap";
import { SystemStatus } from "@/components/dashboard/SystemStatus";
import { AlertTimeline } from "@/components/dashboard/AlertTimeline";
import { Shield, Cpu, Radio, AlertTriangle, User, Eye } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Dashboard() {
  const userRole = useUserRole();

  return (
    <AppLayout>
      <main className="flex-1 p-4 md:p-6">
        {userRole === "personnel" && (
          <Alert className="mb-4 bg-dome-purple/10 border-dome-purple/20">
            <Eye className="h-4 w-4 text-dome-purple-light" />
            <AlertTitle className="text-dome-purple-light">Monitoring Mode</AlertTitle>
            <AlertDescription className="text-muted-foreground">
              You're logged in as authorized personnel with view-only access.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4 md:gap-6">
          {/* Top row */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
            <StatusCard
              title="Total Detections"
              value="24"
              description="Last 24 hours"
              icon={<Cpu />}
              color="default"
            />
            <StatusCard
              title="RF Signals"
              value="7"
              description="Active signatures"
              icon={<Radio />}
              color="info"
            />
            <StatusCard
              title="Alerts"
              value="2"
              description="Requiring attention"
              icon={<AlertTriangle />}
              color="warning"
            />
            {userRole === "operator" ? (
              <StatusCard
                title="Countermeasures"
                value="1"
                description="Currently active"
                icon={<Shield />}
                color="success"
              />
            ) : (
              <StatusCard
                title="Access Level"
                value="Level 2"
                description="Monitoring clearance"
                icon={<User />}
                color="default"
              />
            )}
          </div>

          {/* Middle row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <ThreatLevel level="moderate" />
            </div>
            <div className="lg:col-span-2">
              <DetectionMap />
            </div>
          </div>

          {/* Bottom row */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-1">
              <SystemStatus />
            </div>
            <div className="lg:col-span-2">
              <AlertTimeline />
            </div>
          </div>

          <div className="text-center text-xs text-muted-foreground mt-4">
            <p>DomeWatch prototype • {userRole === "operator" ? "Operator Console" : "Monitoring Interface"} • Demo data</p>
          </div>
        </div>
      </main>
    </AppLayout>
  );
}
