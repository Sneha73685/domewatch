import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  BarChart3,
  Radar,
  Shield,
  Settings,
  AlertTriangle,
  Database,
  Users,
  LogOut,
  LayoutGrid,
  ChevronDown,
  Webcam,
  Image as ImageIcon,
  Video as VideoIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DomeWatchBadge } from "./DomeWatchBadge";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { clearStoredUserRole, useUserRole } from "@/hooks/use-user-role";

interface SidebarProps {
  className?: string;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
}

/**
 * The detection pages, grouped under one expandable "Detection" section. The
 * routes are the original ones, so existing links and bookmarks keep working.
 */
const DETECTION_NAV_ITEMS: NavItem[] = [
  { to: "/detection", label: "Overview", icon: <LayoutGrid className="h-4 w-4" /> },
  { to: "/camera-detection", label: "Live Camera", icon: <Webcam className="h-4 w-4" /> },
  { to: "/photo-detection", label: "Image Detection", icon: <ImageIcon className="h-4 w-4" /> },
  { to: "/video-detection", label: "Video Detection", icon: <VideoIcon className="h-4 w-4" /> },
];

const itemClasses = (active: boolean) =>
  cn(
    "w-full justify-start",
    active
      ? "bg-dome-purple/10 text-dome-purple-light"
      : "text-muted-foreground hover:bg-dome-purple/5 hover:text-dome-purple-light"
  );

function SidebarLink({ to, icon, label, alert, nested }: NavItem & { alert?: boolean; nested?: boolean }) {
  const { pathname } = useLocation();
  const active = pathname === to;
  return (
    <Button asChild variant="ghost" size={nested ? "sm" : "default"} className={itemClasses(active)}>
      <Link to={to} aria-current={active ? "page" : undefined}>
        <span className="relative">
          {icon}
          {alert && <span aria-hidden="true" className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-dome-red" />}
        </span>
        <span className={nested ? "ml-1" : "ml-3"}>{label}</span>
      </Link>
    </Button>
  );
}

function DisabledSidebarItem({ icon, label, reason }: { icon: React.ReactNode; label: string; reason: string }) {
  return (
    <Button
      variant="ghost"
      disabled
      className="w-full justify-start text-muted-foreground"
    >
      {icon}
      <span className="ml-3">{label}</span>{" "}
      <span className="ml-auto text-[10px] uppercase tracking-wide">{reason}</span>
    </Button>
  );
}

function DetectionGroup() {
  const { pathname } = useLocation();
  const groupActive = DETECTION_NAV_ITEMS.some(item => item.to === pathname);
  // Open by default while one of its pages is shown.
  const [open, setOpen] = useState(groupActive);
  const listId = useId();

  return (
    <div>
      <Button
        variant="ghost"
        className={cn(itemClasses(groupActive && !open), groupActive && "text-dome-purple-light")}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(value => !value)}
      >
        <Radar className="h-5 w-5" />
        <span className="ml-3">Detection</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("ml-auto h-4 w-4 transition-transform", open && "rotate-180")}
        />
      </Button>
      <ul id={listId} hidden={!open} aria-label="Detection pages" className="mt-1 space-y-1 border-l border-dome-purple/10 ml-5 pl-2">
        {DETECTION_NAV_ITEMS.map(item => (
          <li key={item.to}>
            <SidebarLink {...item} nested />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sidebar({ className }: SidebarProps) {
  const navigate = useNavigate();
  const userRole = useUserRole();

  const handleLogout = () => {
    toast.success("Logged out successfully", {
      description: "Redirecting to home page..."
    });
    clearStoredUserRole();
    setTimeout(() => navigate("/"), 1500);
  };

  const isPersonnel = userRole === "personnel";

  return (
    <aside
      className={cn(
        "flex flex-col border-r border-dome-purple/10 bg-dome-darker w-64 p-4",
        className
      )}
    >
      <Link to="/dashboard" aria-label="DomeWatch dashboard" className="flex items-center py-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dome-purple focus-visible:ring-offset-2 focus-visible:ring-offset-dome-darker rounded-md">
        <DomeWatchBadge />
      </Link>

      <Separator className="my-4 bg-dome-purple/10" />

      <nav aria-label="Main navigation" className="space-y-1.5">
        <SidebarLink to="/dashboard" label="Dashboard" icon={<BarChart3 className="h-5 w-5" />} />
        <DetectionGroup />
        {isPersonnel ? (
          <DisabledSidebarItem
            icon={<Shield className="h-5 w-5" />}
            label="Countermeasures"
            reason="Operators only"
          />
        ) : (
          <SidebarLink to="/countermeasures" label="Countermeasures" icon={<Shield className="h-5 w-5" />} alert />
        )}
        <SidebarLink to="/alerts" label="Alerts" icon={<AlertTriangle className="h-5 w-5" />} />
        <SidebarLink to="/analytics" label="Analytics" icon={<Database className="h-5 w-5" />} />

        {!isPersonnel && (
          <>
            <SidebarLink to="/operators" label="Operators" icon={<Users className="h-5 w-5" />} />
            <SidebarLink to="/settings" label="Settings" icon={<Settings className="h-5 w-5" />} />
          </>
        )}
      </nav>

      <div className="mt-auto">
        <Separator className="my-4 bg-dome-purple/10" />
        <Button
          variant="ghost"
          className="w-full justify-start text-muted-foreground hover:bg-dome-red/10 hover:text-dome-red"
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5" />
          <span className="ml-3">Log Out</span>
        </Button>
      </div>
    </aside>
  );
}
