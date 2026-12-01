import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BellRing, ChevronDown, Menu, ShieldAlert, Radio } from "lucide-react";
import { ThemeLanguageControls } from "@/components/ThemeLanguageControls";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { clearStoredUserRole, useUserRole } from "@/hooks/use-user-role";

interface HeaderProps {
  className?: string;
  onMenuClick?: () => void;
}

export function Header({ className, onMenuClick }: HeaderProps) {
  const navigate = useNavigate();
  const userRole = useUserRole();

  const handleSettingsClick = () => {
    navigate("/settings");
  };

  const handleHelpClick = () => {
    toast.info("Help Documentation", {
      description: "See the docs/ folder in the project repository"
    });
  };

  const handleLogout = () => {
    toast.success("Logged out successfully", {
      description: "Redirecting to home page..."
    });
    clearStoredUserRole();
    setTimeout(() => navigate("/"), 1500);
  };

  return (
    <header className={cn("border-b border-dome-purple/10 bg-dome-darker p-4", className)}>
      <div className="flex items-center justify-between">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          {/* Only pages with a mobile navigation sheet pass onMenuClick. */}
          {onMenuClick && (
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation menu"
              onClick={onMenuClick}
            >
              <Menu className="h-5 w-5" />
            </Button>
          )}
          <Link to="/dashboard" className="flex min-w-0 items-center space-x-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dome-purple focus-visible:ring-offset-2 focus-visible:ring-offset-dome-darker rounded-md">
            {userRole === "operator" ? (
              <ShieldAlert className="h-6 w-6 text-dome-purple" />
            ) : (
              <Radio className="h-6 w-6 text-dome-purple" />
            )}
            <h1 className="text-xl font-bold text-white">DomeWatch</h1>
            <Badge variant="outline" className="ml-2 hidden sm:inline-flex bg-dome-purple/10 text-dome-purple-light">
              {userRole === "operator" ? "Command Center" : "Monitoring System"}
            </Badge>
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-4">
          <ThemeLanguageControls />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                aria-label="Notifications (2 unread)"
              >
                <BellRing className="h-5 w-5" />
                <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-dome-red text-[10px] font-medium text-white">
                  2
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-dome-darker border-dome-purple/20">
              <DropdownMenuLabel>
                Notifications <span className="text-xs font-normal text-muted-foreground">· demo</span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="flex flex-col items-start cursor-pointer" onClick={() => navigate("/alerts")}>
                <span className="text-dome-red font-medium">Critical Alert</span>
                <span className="text-xs text-muted-foreground">Unauthorized drone in Zone A</span>
              </DropdownMenuItem>
              {/* No update service exists, so this sample notification has no action. */}
              <DropdownMenuItem className="flex flex-col items-start" disabled>
                <span>System Update</span>
                <span className="text-xs text-muted-foreground">New threat detection model ready</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-center text-xs text-dome-purple-light cursor-pointer"
                onClick={() => navigate("/alerts")}
              >
                View all
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="flex items-center space-x-2 px-2">
                <Avatar className="h-8 w-8">
                  <AvatarImage src="/placeholder.svg" alt="" />
                  <AvatarFallback className="bg-dome-purple text-white">
                    {userRole === "operator" ? "OP" : "AP"}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden md:flex flex-col items-start text-left">
                  <span className="text-sm font-medium">
                    {userRole === "operator" ? "Operator" : "Personnel"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {userRole === "operator" ? "Security Level: Alpha" : "Access Level: Beta"}
                  </span>
                </div>
                <ChevronDown className="hidden md:block h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-dome-darker border-dome-purple/20">
              <DropdownMenuLabel>Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled>
                Profile{" "}
                <span className="ml-auto pl-3 text-[10px] uppercase tracking-wide">Coming soon</span>
              </DropdownMenuItem>
              {userRole === "operator" && (
                <DropdownMenuItem onClick={handleSettingsClick}>
                  Settings
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={handleHelpClick}>
                Help
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
