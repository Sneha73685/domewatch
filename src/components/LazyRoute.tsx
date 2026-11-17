import { Component, ReactNode, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Wraps a lazily loaded route: shows a loading indicator while its code
// downloads, and a recoverable message if the download fails (for example when
// offline, or after a redeploy replaced the file).

function RouteLoadingFallback() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center bg-dome-dark">
      <Loader2 className="h-8 w-8 text-dome-purple animate-spin" aria-hidden="true" />
      <span className="sr-only">Loading page…</span>
    </div>
  );
}

interface RouteErrorBoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends Component<{ children: ReactNode }, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error("Failed to load page:", error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 bg-dome-dark p-4 text-center">
        <p className="text-white">This page could not be loaded.</p>
        <p className="text-sm text-muted-foreground">Check your connection and reload the page.</p>
        <Button
          className="bg-dome-purple hover:bg-dome-purple/90 text-white"
          onClick={() => window.location.reload()}
        >
          Reload page
        </Button>
      </div>
    );
  }
}

export function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteLoadingFallback />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}
