import { useState, type ReactNode } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

/**
 * Shell for every signed-in page: the sidebar on large screens, the same
 * sidebar in a slide-over sheet (opened from the header's menu button) on
 * smaller ones, and the header. Pages render their own <main>.
 */
export function AppLayout({ children }: { children: ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-dome-dark">
      {/* Sidebar for larger screens: stays in view while the page scrolls. */}
      <div className="hidden lg:block">
        <Sidebar className="sticky top-0 h-screen overflow-y-auto" />
      </div>

      {/* Mobile sidebar */}
      <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetContent side="left" className="p-0 w-64 border-dome-purple/10 bg-dome-darker" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Navigation menu</SheetTitle>
          <Sidebar className="h-full overflow-y-auto" />
        </SheetContent>
      </Sheet>

      {/* min-w-0 lets wide content (charts, video) shrink instead of overflowing. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onMenuClick={() => setIsSidebarOpen(true)} />
        {children}
      </div>
    </div>
  );
}
