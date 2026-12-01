import { AppLayout } from "@/components/dashboard/AppLayout";
import { Settings as SettingsIcon, Bell, Shield, Database, Save, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ComingSoonButton } from "@/components/ComingSoonButton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useTheme } from "@/components/ThemeProvider";
import { toast } from "sonner";

function ComingSoonTag() {
  return (
    <span className="ml-2 rounded-sm border border-current px-1 py-px text-[10px] font-medium uppercase leading-none tracking-wide text-muted-foreground">
      Coming soon
    </span>
  );
}

/** A setting shown for completeness but not implemented: always off and disabled. */
function PlannedSwitchRow({ label, description }: { label: string; description: string }) {
  return (
    <div className="flex justify-between items-center gap-4">
      <div>
        <p className="text-sm font-medium text-white">
          {label}{" "}
          <ComingSoonTag />
        </p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch aria-label={label} checked={false} disabled />
    </div>
  );
}

export default function Settings() {
  const { theme, setTheme } = useTheme();

  const handleResetDefaults = () => {
    setTheme("dark");
    toast.info("Reset to defaults", {
      description: "The theme is back to dark mode."
    });
  };

  return (
    <AppLayout>
      <main className="flex-1 p-4 md:p-6">
        <div className="grid gap-4 md:gap-6">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h1 className="text-2xl font-bold text-white">Settings</h1>
            <ComingSoonButton className="bg-dome-purple text-white">
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </ComingSoonButton>
          </div>

          <Alert className="bg-dome-purple/10 border-dome-purple/20">
            <Info className="h-4 w-4 text-dome-purple-light" />
            <AlertDescription className="text-muted-foreground">
              Only the theme setting works in this prototype: it applies immediately and is remembered in this browser.
              The other settings are not implemented yet.
            </AlertDescription>
          </Alert>

          <Tabs defaultValue="general" className="w-full">
            <TabsList className="grid grid-cols-4 mb-4 bg-dome-purple/5 border border-dome-purple/10">
              <TabsTrigger value="general" className="px-1 text-xs sm:text-sm">General</TabsTrigger>
              <TabsTrigger value="notifications" className="px-1 text-xs sm:text-sm">Notifications</TabsTrigger>
              <TabsTrigger value="security" className="px-1 text-xs sm:text-sm">Security</TabsTrigger>
              <TabsTrigger value="system" className="px-1 text-xs sm:text-sm">System</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="space-y-4">
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <SettingsIcon className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">General Settings</CardTitle>
                  </div>
                  <CardDescription>Configure basic preferences</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center gap-4">
                    <div>
                      <p className="text-sm font-medium text-white">Dark Mode</p>
                      <p className="text-xs text-muted-foreground">Use dark theme across the application</p>
                    </div>
                    <Switch
                      aria-label="Dark Mode"
                      checked={theme === "dark"}
                      onCheckedChange={checked => setTheme(checked ? "dark" : "light")}
                    />
                  </div>

                  <Separator className="bg-dome-purple/10" />

                  <div className="space-y-2">
                    <Label htmlFor="sensitivity" className="text-sm font-medium text-white">
                      Detection Sensitivity{" "}
                      <ComingSoonTag />
                    </Label>
                    <Slider
                      id="sensitivity"
                      aria-label="Detection Sensitivity"
                      defaultValue={[75]}
                      max={100}
                      step={1}
                      disabled
                    />
                    <p className="text-xs text-muted-foreground">Adjust threshold for threat detection</p>
                  </div>

                  <Separator className="bg-dome-purple/10" />

                  <div className="space-y-2">
                    <Label htmlFor="apiKey" className="text-sm font-medium text-white">
                      API Key
                    </Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        id="apiKey"
                        type="text"
                        placeholder="Not configured"
                        readOnly
                        disabled
                        className="flex-1 min-w-[12rem] bg-dome-dark border-dome-purple/20 text-white"
                      />
                      <ComingSoonButton
                        variant="outline"
                        className="bg-dome-darker text-dome-purple-light border border-dome-purple/30"
                      >
                        Regenerate
                      </ComingSoonButton>
                    </div>
                    <p className="text-xs text-muted-foreground">For third-party integrations</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="notifications" className="space-y-4">
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <Bell className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Notification Settings</CardTitle>
                  </div>
                  <CardDescription>Configure alerts and notifications</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <PlannedSwitchRow label="Enable Notifications" description="Show system alerts and notifications" />
                  <Separator className="bg-dome-purple/10" />
                  <PlannedSwitchRow label="Alert Sounds" description="Play sounds for critical alerts" />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="security" className="space-y-4">
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <Shield className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">Security Settings</CardTitle>
                  </div>
                  <CardDescription>Configure security preferences</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword" className="text-sm font-medium text-white">
                      Update Password
                    </Label>
                    <div className="flex flex-col gap-2 md:flex-row">
                      <Input
                        id="currentPassword"
                        type="password"
                        aria-label="Current password"
                        autoComplete="current-password"
                        placeholder="Current password"
                        disabled
                        className="bg-dome-dark border-dome-purple/20 text-white"
                      />
                      <Input
                        id="newPassword"
                        type="password"
                        aria-label="New password"
                        autoComplete="new-password"
                        placeholder="New password"
                        disabled
                        className="bg-dome-dark border-dome-purple/20 text-white"
                      />
                      <ComingSoonButton status="Not available" className="bg-dome-purple text-white">
                        Update
                      </ComingSoonButton>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Sign-in is simulated in this prototype; there are no stored passwords.
                    </p>
                  </div>

                  <Separator className="bg-dome-purple/10" />

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-white">
                      Two-Factor Authentication
                    </Label>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">Enhance account security with 2FA</p>
                      <ComingSoonButton
                        variant="outline"
                        className="bg-dome-darker text-dome-purple-light border border-dome-purple/30"
                      >
                        Configure
                      </ComingSoonButton>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="system" className="space-y-4">
              <Card className="bg-dome-darker border-dome-purple/10">
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-full bg-dome-purple/10">
                      <Database className="h-5 w-5 text-dome-purple-light" />
                    </div>
                    <CardTitle className="text-white">System Settings</CardTitle>
                  </div>
                  <CardDescription>Configure system behavior</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <PlannedSwitchRow label="Automatic Updates" description="Keep the system up to date" />
                  <Separator className="bg-dome-purple/10" />
                  <PlannedSwitchRow label="Usage Telemetry" description="Send anonymous usage data" />
                  <Separator className="bg-dome-purple/10" />

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-white">
                      System Information <span className="text-xs font-normal text-yellow-500">· demo values</span>
                    </Label>
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-xs text-muted-foreground">DomeWatch Version</span>
                        <span className="text-xs text-white">2.4.0</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-xs text-muted-foreground">Database Version</span>
                        <span className="text-xs text-white">1.2.8</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-xs text-muted-foreground">Last Update</span>
                        <span className="text-xs text-white">2 days ago</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end">
            <Button
              variant="outline"
              className="bg-dome-darker text-dome-red border border-dome-red/30 hover:bg-dome-red/10"
              onClick={handleResetDefaults}
            >
              Reset to Defaults
            </Button>
          </div>

          <div className="text-center text-xs text-muted-foreground mt-4">
            <p>DomeWatch prototype • Only the theme setting is applied in this demo</p>
          </div>
        </div>
      </main>
    </AppLayout>
  );
}
