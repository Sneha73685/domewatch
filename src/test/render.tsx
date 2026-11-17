import { ReactElement } from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { MongoDBProvider } from "@/context/MongoDBContext";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import type { UserRole } from "@/hooks/use-user-role";

interface RenderOptions {
  /** Initial URL, e.g. "/login?type=personnel". Defaults to "/test". */
  route?: string;
  /** Path pattern the element is mounted at. Defaults to "*". */
  path?: string;
  /** Role stored before rendering, as the login forms would. */
  role?: UserRole;
  /** Additional routes, e.g. { "/dashboard": <p>Dashboard page</p> }, to observe navigation. */
  routes?: Record<string, ReactElement>;
  /** Options for userEvent.setup (e.g. fake-timer integration). */
  userOptions?: Parameters<typeof userEvent.setup>[0];
}

/**
 * Renders a page or component inside the same providers as App.tsx, plus the
 * real sonner toaster so tests can assert on visible notifications. A "/" route
 * renders "Landing page" so navigation to the home page can be observed.
 */
export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}) {
  const { route = "/test", path = "*", role, routes = {}, userOptions } = options;
  if (role) localStorage.setItem("userRole", role);

  const user = userEvent.setup(userOptions);
  const result = render(
    <MongoDBProvider>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              {path !== "/" && <Route path="/" element={<p>Landing page</p>} />}
              {Object.entries(routes).map(([routePath, element]) => (
                <Route key={routePath} path={routePath} element={element} />
              ))}
              <Route path={path} element={ui} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </ThemeProvider>
    </MongoDBProvider>
  );

  return { user, ...result };
}
